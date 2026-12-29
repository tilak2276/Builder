import mongoose from "mongoose";
import { Project } from "../models/Project.js";
import { ProjectVersion } from "../models/ProjectVersion.js";
import { computeFilesDiff } from "../services/versionDiff.js";
import { normalizeFileMap } from "../services/diff.js";
import { serializeProject } from "./projectController.js";

const MAX_VERSIONS_PER_PROJECT = 25;

function parseVersionParam(raw) {
    if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;
    const num = Number(raw);
    return Number.isSafeInteger(num) ? num : null;
}

// Persist a snapshot of the project's current files map, pruning old versions past cap.
export async function createVersionSnapshot(project, { label, source }, session = null) {
    const filesCopy = normalizeFileMap(project.files);

    const doc = {
        project: project._id,
        version: project.version,
        label,
        source,
        files: filesCopy,
        fileCount: Object.keys(filesCopy).length,
    };

    if (session) {
        await ProjectVersion.create([doc], { session });
    } else {
        await ProjectVersion.create(doc);
    }

    // Keep only the most recent MAX_VERSIONS_PER_PROJECT snapshots
    const staleQuery = ProjectVersion.find({ project: project._id })
        .sort({ version: -1 })
        .skip(MAX_VERSIONS_PER_PROJECT)
        .select("_id")
        .lean();
    if (session) staleQuery.session(session);
    const stale = await staleQuery;

    if (stale.length > 0) {
        const ids = stale.map((s) => s._id);
        await ProjectVersion.deleteMany({ _id: { $in: ids } }, session ? { session } : undefined);
    }
}

// GET /api/projects/:id/versions
export async function listVersions(req, res) {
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
    const versionNum = parseVersionParam(req.params.version);
    if (versionNum === null) {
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
    const versionNum = parseVersionParam(req.params.version);
    if (versionNum === null) {
        return res.status(400).json({ error: "Invalid version number" });
    }

    const project = await Project.findOne({ _id: req.params.id, owner: req.user.userId });
    if (!project) {
        return res.status(404).json({ error: "Project not found" });
    }

    if (["pending", "generating", "revising"].includes(project.status)) {
        return res.status(409).json({ error: "Cannot rollback while a generation or revision is running." });
    }

    const target = await ProjectVersion.findOne({ project: project._id, version: versionNum }).lean();
    if (!target) {
        return res.status(404).json({ error: "Version snapshot not found" });
    }

    const restoredFiles = normalizeFileMap(target.files);

    let updated = null;
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            updated = await Project.findOneAndUpdate(
                { _id: project._id, version: project.version, status: { $nin: ["pending", "generating", "revising"] } },
                {
                    $set: { files: restoredFiles, status: "completed", error: null },
                    $inc: { version: 1 },
                    $push: {
                        messages: {
                            role: "assistant",
                            content: `Restored files from version v${versionNum} (saved as v${project.version + 1}).`,
                            timestamp: new Date(),
                        },
                    },
                },
                { returnDocument: "after", session },
            );

            if (!updated) return;

            await createVersionSnapshot(
                updated,
                {
                    label: `Rolled back to v${versionNum}`,
                    source: "rollback",
                },
                session,
            );
        });
    } finally {
        await session.endSession();
    }

    if (!updated) {
        return res.status(409).json({ error: "Project changed concurrently. Please refresh and try again." });
    }

    res.json(serializeProject(updated));
}
