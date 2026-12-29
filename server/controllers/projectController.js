import { Project } from "../models/Project.js";
import { ProjectVersion } from "../models/ProjectVersion.js";
import { GenerationLog } from "../models/GenerationLog.js";
import { MODEL } from "../services/ai.js";
import { extractContent, normalizeFileMap } from "../services/diff.js";
import { broadcast, cancelJob, getJobStartedAt, sendSSE, subscribe } from "../services/eventBus.js";
import { runBackgroundGeneration } from "../services/generationWorker.js";

export function unwrapFiles(files = {}) {
    const filesObj = {};
    for (const [path, entry] of Object.entries(files || {})) {
        filesObj[path] = extractContent(entry);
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
    runBackgroundGeneration(project._id.toString(), req.user.userId, prompt, serializeProject).catch((err) => {
        console.error(`[Background AI] Fatal generation error for project ${project._id}:`, err);
    });

    res.status(201).json(serializeProject(project));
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

    const jobStartedAt = getJobStartedAt(project._id.toString());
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
            const originTs =
                jobStartedAt ?? new Date(isRevision ? project.updatedAt || project.createdAt : project.createdAt).getTime();
            await GenerationLog.create({
                user: req.user.userId,
                project: updated._id,
                type: isRevision ? "revise" : "generate",
                model: MODEL,
                status: "cancelled",
                durationMs: Math.max(0, Date.now() - originTs),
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
// Atomically update project files (manual edits) only when not busy and version matches.
export async function updateProjectFiles(req, res) {
    const { files, expectedVersion } = req.body;
    const newFiles = normalizeFileMap(files);

    const filter = {
        _id: req.params.id,
        owner: req.user.userId,
        status: { $nin: ["pending", "generating", "revising"] },
    };
    if (expectedVersion !== undefined) {
        filter.version = expectedVersion;
    }

    const updated = await Project.findOneAndUpdate(
        filter,
        { $set: { files: newFiles } },
        { returnDocument: "after" },
    );

    if (!updated) {
        const exists = await Project.exists({ _id: req.params.id, owner: req.user.userId });
        if (!exists) {
            return res.status(404).json({ error: "Project not found" });
        }
        return res.status(409).json({
            error: "Project is busy or has been updated since your edit. Please refresh and try again.",
        });
    }

    res.json(serializeProject(updated));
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
