import { Project } from "../models/Project.js";
import { GenerationLog } from "../models/GenerationLog.js";
import { isAbortError, MODEL, repairFileCode, reviseProject } from "../services/ai.js";
import { applyOperations, hashContent } from "../services/diff.js";
import { validateAndFixCode, validateSyntax } from "../services/codeValidator.js";
import { cleanupJob, registerJob } from "../services/eventBus.js";
import { createVersionSnapshot } from "./versionController.js";

const MAX_REPAIR_ATTEMPTS = parseInt(process.env.AI_MAX_REPAIR_ATTEMPTS || "2", 10);

export function buildManifest(files) {
    const manifest = [];
    for (const [path, entry] of Object.entries(files)) {
        manifest.push({ path, hash: entry.hash, size: entry.content.length });
    }
    return manifest;
}

// POST /api/projects/:id/chat
// Send a revision prompt, apply diff ops, AST-validate & self-heal touched files, snapshot version, and log metrics.
export async function chat(req, res) {
    const { prompt } = req.body;

    if (!req.user) {
        res.status(401).json({ error: "Unauthorized" });
        return;
    }

    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        res.status(404).json({ error: "Project not found" });
        return;
    }

    const startedAt = Date.now();
    const projectId = project._id.toString();
    const controller = registerJob(projectId);

    project.status = "revising";
    project.messages.push({ role: "user", content: prompt, timestamp: new Date() });
    await project.save();

    try {
        const manifest = buildManifest(project.files || {});
        const relevantFiles = {};
        for (const [path, entry] of Object.entries(project.files || {})) {
            relevantFiles[path] = entry.content;
        }

        const recentMessages = project.messages.slice(-4).map((m) => ({
            role: m.role,
            content: m.content,
        }));

        console.log(
            `[AI] Revising project ${project._id}: "${prompt.slice(0, 80)}..." ` +
                `(${manifest.length} files, manifest ~${JSON.stringify(manifest).length} chars)`,
        );

        const result = await reviseProject(prompt, manifest, relevantFiles, recentMessages, controller.signal);
        console.log(`[AI] Got ${result.operations.length} operations: ${result.description}`);

        const { files: updatedFiles, applied, errors } = applyOperations(project.files || {}, result.operations);
        const metrics = result.metrics || {
            model: MODEL,
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            syntaxErrorsFound: 0,
            syntaxErrorsFixed: 0,
            repairAttempts: 0,
        };

        // AST-validate every created/updated file and self-heal any syntax errors
        const touchedPaths = new Set(
            result.operations
                .filter((op) => op && (op.op === "create" || op.op === "update") && op.path)
                .map((op) => op.path),
        );

        for (const path of touchedPaths) {
            const entry = updatedFiles[path];
            if (!entry) continue;

            let syntax = validateSyntax(entry.content, path);
            if (!syntax.valid && syntax.error) {
                metrics.syntaxErrorsFound += 1;
                let code = entry.content;
                let fixed = false;

                for (let attempt = 1; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
                    if (controller.signal.aborted) break;
                    metrics.repairAttempts += 1;
                    console.warn(`[Self-Heal] Revision ${path} syntax error (attempt ${attempt}): ${syntax.error.message}`);
                    try {
                        const repaired = await repairFileCode(path, code, syntax.error, controller.signal);
                        metrics.inputTokens += repaired.usage.inputTokens;
                        metrics.outputTokens += repaired.usage.outputTokens;
                        metrics.totalTokens += repaired.usage.totalTokens;

                        const revalidated = validateAndFixCode(repaired.code, path);
                        code = revalidated.code;
                        if (revalidated.syntaxValid) {
                            fixed = true;
                            metrics.syntaxErrorsFixed += 1;
                            updatedFiles[path] = { content: code, hash: hashContent(code) };
                            break;
                        }
                        syntax = { valid: false, error: revalidated.syntaxError };
                    } catch (repairErr) {
                        if (isAbortError(repairErr)) throw repairErr;
                        console.warn(`[Self-Heal] Revision repair failed for ${path}: ${repairErr.message}`);
                    }
                }

                if (!fixed) {
                    errors.push(`Syntax error in ${path}: ${syntax.error?.message}`);
                }
            }
        }

        if (errors.length > 0) {
            console.warn(`[Diff] Errors applying operations:`, errors);
        }

        project.files = updatedFiles;
        project.markModified("files");
        project.version += 1;
        project.status = "completed";
        project.error = null;
        project.messages.push({
            role: "assistant",
            content: result.description + (errors.length > 0 ? `\n\nSome operations had issues: ${errors.join(", ")}` : ""),
            timestamp: new Date(),
        });
        await project.save();

        await createVersionSnapshot(project, {
            label: prompt.length > 60 ? `${prompt.slice(0, 57)}...` : prompt,
            source: "revise",
        });

        await GenerationLog.create({
            user: req.user.userId,
            project: project._id,
            type: "revise",
            model: metrics.model || MODEL,
            status: "completed",
            durationMs: Date.now() - startedAt,
            promptChars: prompt.length,
            filesCount: touchedPaths.size,
            syntaxErrorsFound: metrics.syntaxErrorsFound,
            syntaxErrorsFixed: metrics.syntaxErrorsFixed,
            repairAttempts: metrics.repairAttempts,
            inputTokens: metrics.inputTokens,
            outputTokens: metrics.outputTokens,
            totalTokens: metrics.totalTokens,
        });

        const filesObj = {};
        for (const [path, entry] of Object.entries(project.files)) {
            filesObj[path] = entry.content;
        }

        res.json({
            _id: project._id,
            name: project.name,
            description: project.description,
            files: filesObj,
            messages: project.messages,
            version: project.version,
            status: project.status,
            applied,
            errors,
            aiDescription: result.description,
        });
    } catch (err) {
        const cancelled = isAbortError(err) || controller.signal.aborted;
        console.error(`[AI Revision Error] ${err.message}`);
        project.status = cancelled ? "cancelled" : "completed";
        project.error = cancelled ? "Revision cancelled." : err.message || "Failed to process revision request";
        await project.save();

        await GenerationLog.create({
            user: req.user.userId,
            project: project._id,
            type: "revise",
            model: MODEL,
            status: cancelled ? "cancelled" : "failed",
            durationMs: Date.now() - startedAt,
            promptChars: prompt.length,
            error: err.message,
        });

        res.status(cancelled ? 499 : 500).json({ error: err.message || "Failed to process revision request" });
    } finally {
        cleanupJob(projectId, controller);
    }
}
