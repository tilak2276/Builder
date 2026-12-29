import { Project } from "../models/Project.js";
import { GenerationLog } from "../models/GenerationLog.js";
import { generateProject, isAbortError, MODEL } from "./ai.js";
import { hashContent } from "./diff.js";
import { broadcast, cleanupJob, registerJob } from "./eventBus.js";
import { createVersionSnapshot } from "../controllers/versionController.js";

// Background worker to progressively generate files, push SSE events, snapshot version, and log metrics.
export async function runBackgroundGeneration(projectId, userId, prompt, serializeProject) {
    const startedAt = Date.now();
    const controller = registerJob(projectId);

    // Serialize DB read-modify-save operations to avoid concurrent write races / VersionErrors
    let writeQueue = Promise.resolve();
    const enqueueWrite = (fn) => {
        const next = writeQueue.then(fn, fn);
        writeQueue = next;
        return next;
    };

    try {
        console.log(`[Background AI] Starting generation for project ${projectId}`);
        const result = await generateProject(
            prompt,
            {
                onPlan: async (plan) => {
                    console.log(`[Background AI] Plan created for project ${projectId}. Planned ${plan.files.length} files.`);
                    const fileList = plan.files.map((f) => `- \`${f.path}\`: ${f.description}`).join("\n");
                    const message = {
                        role: "assistant",
                        content: `Planned website structure:\n${fileList}`,
                        timestamp: new Date(),
                    };

                    let updatedPlanProject = null;
                    await enqueueWrite(async () => {
                        updatedPlanProject = await Project.findOneAndUpdate(
                            { _id: projectId, status: { $ne: "cancelled" } },
                            {
                                name: plan.projectName || "Generated Project",
                                status: "generating",
                                filesPlanned: plan.files,
                                $push: { messages: message },
                            },
                            { returnDocument: "after" },
                        );
                    });

                    if (updatedPlanProject) {
                        broadcast(projectId, "plan", {
                            name: plan.projectName || "Generated Project",
                            status: "generating",
                            filesPlanned: plan.files,
                            message,
                        });
                    }
                },
                onFileStart: async (path) => {
                    console.log(`[Background AI] Starting file ${path} for project ${projectId}`);
                    let updatedStart = null;
                    await enqueueWrite(async () => {
                        updatedStart = await Project.findOneAndUpdate(
                            { _id: projectId, status: { $ne: "cancelled" } },
                            { currentFile: path },
                        );
                    });
                    if (updatedStart) {
                        broadcast(projectId, "file_start", { path });
                    }
                },
                onFileRepair: async (path, attempt, error) => {
                    broadcast(projectId, "file_repair", { path, attempt, error });
                },
                onFileComplete: async (rawPath, code, metrics) => {
                    const path = rawPath.startsWith("/") ? rawPath : "/" + rawPath;
                    console.log(`[Background AI] Finished file ${path} for project ${projectId}`);
                    const message = {
                        role: "assistant",
                        content:
                            metrics?.repairAttempts > 0
                                ? `Created file "${path}" (auto-repaired syntax in ${metrics.repairAttempts} attempt${metrics.repairAttempts > 1 ? "s" : ""})`
                                : `Created file "${path}"`,
                        timestamp: new Date(),
                    };

                    let saved = false;
                    await enqueueWrite(async () => {
                        const project = await Project.findById(projectId);
                        if (!project || project.status === "cancelled") return;

                        project.files = project.files || {};
                        project.files[path] = { content: code, hash: hashContent(code) };
                        const existingGenerated = project.filesGenerated || [];
                        if (!existingGenerated.includes(path)) {
                            project.filesGenerated = [...existingGenerated, path];
                        }
                        project.messages.push(message);
                        project.currentFile = null;
                        project.markModified("files");
                        await project.save();
                        saved = true;
                    });

                    if (saved) {
                        broadcast(projectId, "file_complete", { path, code, message });
                    }
                },
            },
            controller.signal,
        );

        console.log(`[Background AI] Successfully generated project ${projectId}`);

        let savedProject = null;
        await enqueueWrite(async () => {
            const project = await Project.findById(projectId);
            if (!project || project.status === "cancelled") return;

            // Ensure any fallback placeholder files produced by generateProject are persisted
            project.files = project.files || {};
            let addedFallback = false;
            for (const [rawPath, content] of Object.entries(result.files || {})) {
                const path = rawPath.startsWith("/") ? rawPath : "/" + rawPath;
                if (!project.files[path]) {
                    project.files[path] = { content, hash: hashContent(content) };
                    addedFallback = true;
                }
            }
            if (addedFallback) {
                project.markModified("files");
            }

            project.status = "completed";
            project.version = 1;
            project.currentFile = null;
            if ((!project.name || project.name === "Planning project...") && result.description) {
                project.name = result.description;
            }
            project.messages.push({
                role: "assistant",
                content: "Website generation complete! You can view, edit, and compare versions.",
                timestamp: new Date(),
            });
            await project.save();
            await createVersionSnapshot(project, { label: "Initial generation", source: "generate" });
            savedProject = project;
        });

        if (savedProject) {
            await GenerationLog.create({
                user: userId,
                project: projectId,
                type: "generate",
                model: result.metrics?.model || MODEL,
                status: "completed",
                durationMs: Date.now() - startedAt,
                promptChars: prompt.length,
                filesCount: Object.keys(result.files || {}).length,
                syntaxErrorsFound: result.metrics?.syntaxErrorsFound || 0,
                syntaxErrorsFixed: result.metrics?.syntaxErrorsFixed || 0,
                repairAttempts: result.metrics?.repairAttempts || 0,
                inputTokens: result.metrics?.inputTokens || 0,
                outputTokens: result.metrics?.outputTokens || 0,
                totalTokens: result.metrics?.totalTokens || 0,
            });
            broadcast(projectId, "done", { project: serializeProject(savedProject) });
        }
    } catch (err) {
        const cancelled = isAbortError(err) || controller.signal.aborted;
        const durationMs = Date.now() - startedAt;

        if (cancelled) {
            console.log(`[Background AI] Generation cancelled for project ${projectId}`);
            // Atomically transition only if cancelProjectGeneration hasn't already marked it cancelled
            const updated = await Project.findOneAndUpdate(
                { _id: projectId, status: { $ne: "cancelled" } },
                {
                    status: "cancelled",
                    currentFile: null,
                    error: "Generation was cancelled.",
                    $push: {
                        messages: {
                            role: "assistant",
                            content: "Generation cancelled.",
                            timestamp: new Date(),
                        },
                    },
                },
                { returnDocument: "after" },
            );

            if (updated) {
                await GenerationLog.create({
                    user: userId,
                    project: projectId,
                    type: "generate",
                    model: MODEL,
                    status: "cancelled",
                    durationMs,
                    promptChars: prompt.length,
                    error: "Cancelled by user",
                });

                broadcast(projectId, "cancelled", { project: serializeProject(updated) });
            }
        } else {
            console.error(`[Background AI] Fatal generation error for project ${projectId}:`, err);
            const updated = await Project.findByIdAndUpdate(
                projectId,
                {
                    status: "failed",
                    currentFile: null,
                    error: err.message,
                    $push: {
                        messages: {
                            role: "assistant",
                            content: `Generation failed: ${err.message}`,
                            timestamp: new Date(),
                        },
                    },
                },
                { returnDocument: "after" },
            );

            if (updated) {
                await GenerationLog.create({
                    user: userId,
                    project: projectId,
                    type: "generate",
                    model: MODEL,
                    status: "failed",
                    durationMs,
                    promptChars: prompt.length,
                    error: err.message,
                });

                broadcast(projectId, "failed", {
                    error: err.message,
                    project: serializeProject(updated),
                });
            }
        }
    } finally {
        cleanupJob(projectId, controller);
    }
}
