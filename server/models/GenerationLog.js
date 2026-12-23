import mongoose, { Schema } from "mongoose";

const GenerationLogSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        type: { type: String, enum: ["generate", "revise"], required: true },
        model: { type: String, required: true },
        status: { type: String, enum: ["completed", "failed", "cancelled"], required: true },
        durationMs: { type: Number, default: 0 },
        promptChars: { type: Number, default: 0 },
        filesCount: { type: Number, default: 0 },
        syntaxErrorsFound: { type: Number, default: 0 },
        syntaxErrorsFixed: { type: Number, default: 0 },
        repairAttempts: { type: Number, default: 0 },
        inputTokens: { type: Number, default: 0 },
        outputTokens: { type: Number, default: 0 },
        totalTokens: { type: Number, default: 0 },
        error: { type: String, default: null },
    },
    { timestamps: true },
);

export const GenerationLog = mongoose.model("GenerationLog", GenerationLogSchema);
