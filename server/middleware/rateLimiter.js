import { ipKeyGenerator, rateLimit } from "express-rate-limit";

// shortcut: default MemoryStore is per-process; multi-instance/serverless deploys need a shared store (e.g. Redis).
export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down and try again shortly." },
});

export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 25,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many authentication attempts. Please try again in 15 minutes." },
});

export const aiLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    limit: parseInt(process.env.AI_RATE_LIMIT_PER_HOUR || "20", 10),
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.userId || ipKeyGenerator(req.ip),
    message: { error: "Hourly AI generation limit reached. Please wait before trying again." },
});
