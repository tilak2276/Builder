import { GenerationLog } from "../models/GenerationLog.js";
import mongoose from "mongoose";

// GET /api/usage
// Returns per-user AI generation metrics & recent generation logs.
export async function getUsageSummary(req, res) {
    if (!req.user) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const userId = new mongoose.Types.ObjectId(req.user.userId);

    const [stats] = await GenerationLog.aggregate([
        { $match: { user: userId } },
        {
            $group: {
                _id: null,
                totalRuns: { $sum: 1 },
                completedRuns: {
                    $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                failedRuns: {
                    $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] },
                },
                cancelledRuns: {
                    $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
                },
                avgDurationMs: { $avg: "$durationMs" },
                totalTokens: { $sum: "$totalTokens" },
                totalSyntaxErrorsFound: { $sum: "$syntaxErrorsFound" },
                totalSyntaxErrorsFixed: { $sum: "$syntaxErrorsFixed" },
                totalRepairAttempts: { $sum: "$repairAttempts" },
            },
        },
    ]);

    const recentLogs = await GenerationLog.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(15)
        .select("project type model status durationMs filesCount syntaxErrorsFound syntaxErrorsFixed repairAttempts totalTokens error createdAt")
        .lean();

    const totalRuns = stats?.totalRuns || 0;
    const completedRuns = stats?.completedRuns || 0;
    const successRate = totalRuns > 0 ? Math.round((completedRuns / totalRuns) * 100) : 0;

    res.json({
        summary: {
            totalRuns,
            completedRuns,
            failedRuns: stats?.failedRuns || 0,
            cancelledRuns: stats?.cancelledRuns || 0,
            successRate,
            avgDurationMs: Math.round(stats?.avgDurationMs || 0),
            totalTokens: stats?.totalTokens || 0,
            totalSyntaxErrorsFound: stats?.totalSyntaxErrorsFound || 0,
            totalSyntaxErrorsFixed: stats?.totalSyntaxErrorsFixed || 0,
            totalRepairAttempts: stats?.totalRepairAttempts || 0,
        },
        recentLogs,
    });
}
