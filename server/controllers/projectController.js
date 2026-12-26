import { Project } from "../models/Project.js";
import { ProjectVersion } from "../models/ProjectVersion.js";
import { GenerationLog } from "../models/GenerationLog.js";
import { generateProject, isAbortError, MODEL } from "../services/ai.js";
import { hashContent } from "../services/diff.js";
import { broadcast, cancelJob, cleanupJob, registerJob, sendSSE, subscribe } from "../services/eventBus.js";
import { createVersionSnapshot } from "./versionController.js";

export function unwrapFiles(files = {}) {
    const filesObj = {};
    for (const [path, entry] of Object.entries(files || {})) {
        filesObj[path] = typeof entry === "string" ? entry : entry?.content ?? "";
    }
    return filesObj;
}

export function serializeProject(project) {
    return {
        _id: project._id,
        name: project.name,
        description: project.description,
        files: unwrapFiles(project.files),
        messages: project.messages,
        version: project.version,
        status: project.status,
        filesPlanned: project.filesPlanned,
        filesGenerated: project.filesGenerated,
        currentFile: project.currentFile,
        error: project.error,
        published: project.published,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
    };
}

// POST /api/projects
// Create a new project from an AI prompt.
export async function createProject(req, res) {
    const { prompt } = req.body;

    const project = await Project.create({
        name: "Planning project...",
        description: prompt,
        files: {},
        messages: [
            { role: "user", content: prompt },
            { role: "assistant", content: "Planning project structure..." },
        ],
        version: 0,
        owner: req.user.userId,
        status: "pending",
        filesPlanned: [],
        filesGenerated: [],
        currentFile: null,
        error: null,
    });

    // shortcut: fire-and-forget runs in-process (works on persistent Node hosts; serverless hosts need a queue/worker).
    runBackgroundGeneration(project._id.toString(), req.user.userId, prompt).catch((err) => {
        console.error(`[Background AI] Fatal generation error for project ${project._id}:`, err);
    });

    res.status(201).json(serializeProject(project));
}

// Background worker to progressively generate files, push SSE events, snapshot version, and log metrics.
async function runBackgroundGeneration(projectId, userId, prompt) {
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

        if (savedProject) {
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
                            content: `❌ Generation failed: ${err.message}`,
                            timestamp: new Date(),
                        },
                    },
                },
                { returnDocument: "after" },
            );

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
                project: updated ? serializeProject(updated) : null,
            });
        }
    } finally {
        cleanupJob(projectId, controller);
    }
}

// GET /api/projects/:id/stream
// Server-Sent Events endpoint for real-time project build progress.
export async function streamProject(req, res) {
    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    // Send initial snapshot so clients never miss state transitions
    sendSSE(res, "snapshot", { project: serializeProject(project) });

    const projectId = project._id.toString();
    const unsubscribe = subscribe(projectId, res);

    // Heartbeat to keep proxies/connections open
    const heartbeat = setInterval(() => {
        try {
            res.write(": ping\n\n");
        } catch {
            clearInterval(heartbeat);
        }
    }, 20000);

    req.on("close", () => {
        clearInterval(heartbeat);
        unsubscribe();
        res.end();
    });
}

// POST /api/projects/:id/cancel
// Abort an in-flight generation or revision job for this project.
export async function cancelProjectGeneration(req, res) {
    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
    }

    const wasActive = cancelJob(project._id.toString());
    const previousStatus = project.status;

    if (["pending", "generating", "revising"].includes(previousStatus)) {
        const isRevision = previousStatus === "revising";
        // For revisions on an already-built project, return to "completed" so the working site stays visible.
        const nextStatus = isRevision && project.version > 0 ? "completed" : "cancelled";
        const updated = await Project.findOneAndUpdate(
            { _id: project._id, status: { $in: ["pending", "generating", "revising"] } },
            {
                status: nextStatus,
                currentFile: null,
                error: isRevision ? "Revision was cancelled." : "Generation was cancelled.",
                $push: {
                    messages: {
                        role: "assistant",
                        content: isRevision ? "Revision cancelled." : "Generation cancelled.",
                        timestamp: new Date(),
                    },
                },
            },
            { returnDocument: "after" },
        );

        if (updated) {
            await GenerationLog.create({
                user: req.user.userId,
                project: updated._id,
                type: isRevision ? "revise" : "generate",
                model: MODEL,
                status: "cancelled",
                durationMs: Math.max(0, Date.now() - new Date(project.updatedAt || project.createdAt).getTime()),
                promptChars: (project.description || "").length,
                error: "Cancelled by user",
            });
            broadcast(updated._id.toString(), "cancelled", { project: serializeProject(updated) });
            return res.json({ success: true, cancelled: wasActive, project: serializeProject(updated) });
        }
    }

    const latest = await Project.findById(project._id);
    res.json({ success: true, cancelled: wasActive, project: serializeProject(latest || project) });
}

// GET /api/projects
// List all projects owned by the user (summary only, no file contents).
export async function listProjects(req, res) {
    const projects = await Project.find(
        { owner: req.user.userId },
        { name: 1, description: 1, version: 1, status: 1, createdAt: 1, updatedAt: 1 },
    ).sort({ updatedAt: -1 });

    res.json(projects);
}

// GET /api/projects/:id
// Get full project details.
export async function getProject(req, res) {
    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
    }

    res.json(serializeProject(project));
}

// DELETE /api/projects/:id
// Delete a project.
export async function deleteProject(req, res) {
    const result = await Project.findOneAndDelete({ _id: req.params.id, owner: req.user.userId });
    if (!result) {
        res.status(404).json({ error: "Project not found" });
        return;
    }
    cancelJob(req.params.id);
    await Promise.all([
        ProjectVersion.deleteMany({ project: result._id }),
        GenerationLog.deleteMany({ project: result._id }),
    ]);
    res.json({ success: true });
}

// PUT /api/projects/:id/files
// Update project files (manual edits).
export async function updateProjectFiles(req, res) {
    const { files, expectedVersion } = req.body;

    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
    }

    if (expectedVersion !== undefined && project.version !== expectedVersion) {
        return res.status(409).json({
            error: "Project has been updated since your edit. Please refresh and try again.",
        });
    }

    const newFiles = {};
    for (const [path, content] of Object.entries(files)) {
        if (typeof content === "string") {
            newFiles[path] = { content, hash: hashContent(content) };
        }
    }

    project.files = newFiles;
    project.markModified("files");
    await project.save();

    res.json(serializeProject(project));
}

// POST /api/projects/:id/publish
// Mark a project as publicly published.
export async function publishProject(req, res) {
    const project = await Project.findOneAndUpdate(
        { _id: req.params.id, owner: req.user.userId },
        { published: true },
        { returnDocument: "after" },
    );

    if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
    }

    res.json({ success: true, published: project.published });
}

// GET /api/projects/public/:id
// Get a publicly published project details (without auth).
export async function getPublicProject(req, res) {
    const project = await Project.findById(req.params.id);
    if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
    }

    if (!project.published) {
        res.status(403).json({ error: "Project is not published yet" });
        return;
    }

    res.json({
        _id: project._id,
        name: project.name,
        description: project.description,
        files: unwrapFiles(project.files),
        version: project.version,
    });
}
