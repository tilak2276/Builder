import mongoose from "mongoose";
import { z } from "zod";

export function validateBody(schema) {
    return (req, res, next) => {
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
            const firstIssue = parsed.error.issues[0];
            const message = firstIssue
                ? `${firstIssue.path.join(".") || "body"}: ${firstIssue.message}`
                : "Invalid request body";
            return res.status(400).json({ error: message });
        }
        req.body = parsed.data;
        next();
    };
}

export function validateObjectId(paramName = "id") {
    return (req, res, next) => {
        const value = req.params[paramName];
        if (!value || !mongoose.Types.ObjectId.isValid(value)) {
            return res.status(400).json({ error: `Invalid ${paramName}` });
        }
        next();
    };
}

// --- Shared Request Schemas ---

export const registerSchema = z.object({
    name: z.string().trim().min(1, "Name is required").max(100),
    email: z.string().trim().email("Valid email is required").max(254),
    password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export const loginSchema = z.object({
    email: z.string().trim().email("Valid email is required").max(254),
    password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({
    email: z.string().trim().email("Valid email is required").max(254),
});

export const resetPasswordSchema = z.object({
    token: z.string().trim().min(1, "Reset token is required").max(256),
    password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export const promptSchema = z.object({
    prompt: z.string().trim().min(3, "Prompt must be at least 3 characters").max(4000),
});

const FORBIDDEN_FILE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function isSafeFilePath(filePath) {
    if (typeof filePath !== "string" || filePath.length === 0 || filePath.includes("\\") || filePath.includes("\0")) {
        return false;
    }
    const parts = filePath.split("/").filter(Boolean);
    if (parts.length === 0) return false;
    return parts.every((seg) => seg !== ".." && seg !== "." && !FORBIDDEN_FILE_KEYS.has(seg));
}

export const updateFilesSchema = z.object({
    files: z
        .record(z.string(), z.string())
        .refine(
            (obj) => Object.keys(obj).every(isSafeFilePath),
            "Invalid file path in files map",
        ),
    expectedVersion: z.number().int().nonnegative().optional(),
});
