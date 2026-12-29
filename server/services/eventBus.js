// Lightweight in-memory SSE hub & job cancellation registry.
// shortcut: single-process Maps; multi-instance/serverless deploys need Redis/pub-sub.
// Tracks active clients subscribed to project updates and AbortControllers for in-flight AI jobs.

const subscribers = new Map(); // projectId -> Set<ServerResponse>
const activeJobs = new Map();  // projectId -> { controller: AbortController, startedAt: number }

export function subscribe(projectId, res) {
    const key = String(projectId);
    if (!subscribers.has(key)) {
        subscribers.set(key, new Set());
    }
    subscribers.get(key).add(res);

    return () => {
        const set = subscribers.get(key);
        if (!set) return;
        set.delete(res);
        if (set.size === 0) {
            subscribers.delete(key);
        }
    };
}

export function sendSSE(res, event, data) {
    try {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch {
        // Client connection already closed
    }
}

export function broadcast(projectId, event, data) {
    const key = String(projectId);
    const set = subscribers.get(key);
    if (!set || set.size === 0) return;

    for (const res of set) {
        sendSSE(res, event, data);
    }
}

export function registerJob(projectId) {
    const key = String(projectId);
    // Abort any stale controller for the same project
    const existing = activeJobs.get(key);
    if (existing) {
        existing.controller.abort();
    }
    const controller = new AbortController();
    activeJobs.set(key, { controller, startedAt: Date.now() });
    return controller;
}

export function getJobStartedAt(projectId) {
    return activeJobs.get(String(projectId))?.startedAt ?? null;
}

export function cancelJob(projectId) {
    const key = String(projectId);
    const existing = activeJobs.get(key);
    if (!existing) return false;
    existing.controller.abort();
    activeJobs.delete(key);
    return true;
}

export function cleanupJob(projectId, controller) {
    const key = String(projectId);
    const existing = activeJobs.get(key);
    if (!existing) return;
    if (!controller || existing.controller === controller) {
        activeJobs.delete(key);
    }
}
