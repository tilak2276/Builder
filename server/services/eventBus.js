// Lightweight in-memory SSE hub & job cancellation registry.
// Tracks active clients subscribed to project updates and AbortControllers for in-flight AI jobs.

const subscribers = new Map(); // projectId -> Set<ServerResponse>
const activeJobs = new Map();  // projectId -> AbortController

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
        existing.abort();
    }
    const controller = new AbortController();
    activeJobs.set(key, controller);
    return controller;
}

export function cancelJob(projectId) {
    const key = String(projectId);
    const controller = activeJobs.get(key);
    if (!controller) return false;
    controller.abort();
    activeJobs.delete(key);
    return true;
}

export function cleanupJob(projectId, controller) {
    const key = String(projectId);
    if (!controller || activeJobs.get(key) === controller) {
        activeJobs.delete(key);
    }
}

export function isJobActive(projectId) {
    return activeJobs.has(String(projectId));
}
