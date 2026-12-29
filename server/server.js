import express from "express";
import "dotenv/config";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { Project } from "./models/Project.js";
import { connectToDatabase } from "./config/db.js";
import authRouter from "./routes/authRoutes.js";
import projectRouter from "./routes/projectRoutes.js";
import { authMiddleware } from "./middleware/authMiddleware.js";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { getUsageSummary } from "./controllers/usageController.js";

const app = express();

// Trust Vercel / reverse-proxy headers so express-rate-limit identifies client IPs properly
app.set("trust proxy", 1);

const allowedOrigins = process.env.ORIGINS
    ? process.env.ORIGINS.split(",").map((origin) => origin.trim().replace(/\/+$/, "")).filter(Boolean)
    : [];

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : false, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));
app.use("/api", apiLimiter);

app.get("/", (_req, res) => res.send("Server is Live!"));
app.get("/api/health", (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));

// Ensure MongoDB connection before DB-backed routes (reuses cached connection in serverless)
app.use("/api", async (_req, _res, next) => {
    await connectToDatabase();
    next();
});

app.use("/api/auth", authRouter);
app.use("/api/projects", projectRouter);
app.get("/api/usage", authMiddleware, getUsageSummary);

// Centralized error handler
app.use((err, _req, res, _next) => {
    console.error(`[Error]`, err);
    const status = err.name === "CastError" ? 400 : err.status || 500;
    const message = status >= 500 ? "Internal server error" : err.message;
    res.status(status).json({ error: message });
});

const port = process.env.PORT || 3000;

if (!process.env.VERCEL) {
    await connectToDatabase();
    // Recover any projects left mid-flight when the previous process stopped
    await Promise.all([
        Project.updateMany(
            { status: { $in: ["pending", "generating"] } },
            { status: "failed", currentFile: null, error: "Server restarted during generation. Please retry." },
        ),
        Project.updateMany(
            { status: "revising" },
            { status: "completed", currentFile: null, error: "Server restarted during revision. Please retry." },
        ),
    ]);
    app.listen(port, () => {
        console.log(`Server is running at http://localhost:${port}`);
    });
}

export default app;
