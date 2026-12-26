import mongoose, { Schema } from "mongoose";

const ProjectVersionSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        version: { type: Number, required: true },
        label: { type: String, required: true, default: "Snapshot" },
        source: { type: String, enum: ["generate", "revise", "rollback"], required: true },
        files: { type: Schema.Types.Mixed, default: {} },
        fileCount: { type: Number, default: 0 },
    },
    { timestamps: true },
);

ProjectVersionSchema.index({ project: 1, version: -1 }, { unique: true });

export const ProjectVersion = mongoose.model("ProjectVersion", ProjectVersionSchema);
