import { Project } from "../models/Project.js";
import { ProjectVersion } from "../models/ProjectVersion.js";
import { computeFilesDiff } from "../services/versionDiff.js";
import { hashContent } from "../services/diff.js";

const MAX_VERSIONS_PER_PROJECT = 25;

// Persist a snapshot of the project's current files map, pruning old versions past cap.
export async function createVersionSnapshot(project, { label, source }) {
    const filesCopy = {};
    for (const [path, entry] of Object.entries(project.files || {})) {
        const content = typeof entry === "string" ? entry : entry?.content || "";
        filesCopy[path] = { content, hash: entry?.hash || hashContent(content) };
    }

    await ProjectVersion.create({
        project: project._id,
        version: project.version,
        label,
        source,
        files: filesCopy,
        fileCount: Object.keys(filesCopy).length,
    });

    // Keep only the most recent MAX_VERSIONS_PER_PROJECT snapshots
    const stale = await ProjectVersion.find({ project: project._id })
        .sort({ version: -1 })
        .skip(MAX_VERSIONS_PER_PROJECT)
        .select("_id")
        .lean();

    if (stale.length > 0) {
        await ProjectVersion.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
    }
}

// GET /api/projects/:id/versions
export async function listVersions(req, res) {
    if (!req.user) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId }).select("_id version");
    if (!project) {
        return res.status(404).json({ error: "Project not found" });
    }

    const versions = await ProjectVersion.find({ project: project._id })
        .sort({ version: -1 })
        .select("version label source fileCount createdAt")
        .lean();

    res.json({ currentVersion: project.version, versions });
}

// GET /api/projects/:id/versions/:version/diff
export async function getVersionDiff(req, res) {
    if (!req.user) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const versionNum = parseInt(req.params.version, 10);
    if (Number.isNaN(versionNum)) {
        return res.status(400).json({ error: "Invalid version number" });
    }

    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        return res.status(404).json({ error: "Project not found" });
    }

    const target = await ProjectVersion.findOne({ project: project._id, version: versionNum }).lean();
    if (!target) {
        return res.status(404).json({ error: "Version snapshot not found" });
    }

    const compareCurrent = req.query.compare === "current";
    let baseFiles = {};
    let baseVersion = null;

    if (compareCurrent) {
        baseFiles = target.files || {};
        const files = computeFilesDiff(baseFiles, project.files || {});
        return res.json({
            fromVersion: target.version,
            toVersion: project.version,
            label: `v${target.version} → Current (v${project.version})`,
            files,
        });
    }

    const previous = await ProjectVersion.findOne({
        project: project._id,
        version: { $lt: versionNum },
    })
        .sort({ version: -1 })
        .lean();

    if (previous) {
        baseFiles = previous.files || {};
        baseVersion = previous.version;
    }

    const files = computeFilesDiff(baseFiles, target.files || {});
    res.json({
        fromVersion: baseVersion,
        toVersion: target.version,
        label: baseVersion ? `v${baseVersion} → v${target.version}` : `Initial v${target.version}`,
        files,
    });
}

// POST /api/projects/:id/versions/:version/rollback
export async function rollbackVersion(req, res) {
    if (!req.user) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const versionNum = parseInt(req.params.version, 10);
    if (Number.isNaN(versionNum)) {
        return res.status(400).json({ error: "Invalid version number" });
    }

    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        return res.status(404).json({ error: "Project not found" });
    }

    const target = await ProjectVersion.findOne({ project: project._id, version: versionNum }).lean();
    if (!target) {
        return res.status(404).json({ error: "Version snapshot not found" });
    }

    const restoredFiles = {};
    for (const [path, entry] of Object.entries(target.files || {})) {
        const content = typeof entry === "string" ? entry : entry?.content || "";
        restoredFiles[path] = { content, hash: entry?.hash || hashContent(content) };
    }

    project.files = restoredFiles;
    project.markModified("files");
    project.version += 1;
    project.status = "completed";
    project.error = null;
    project.messages.push({
        role: "assistant",
        content: `Restored files from version v${versionNum} (saved as v${project.version}).`,
        timestamp: new Date(),
    });
    await project.save();

    await createVersionSnapshot(project, {
        label: `Rolled back to v${versionNum}`,
        source: "rollback",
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
        filesPlanned: project.filesPlanned,
        filesGenerated: project.filesGenerated,
        currentFile: project.currentFile,
        error: project.error,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
    });
}
