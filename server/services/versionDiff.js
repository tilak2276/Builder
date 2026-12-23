import { diffLines } from "diff";

// Extract plain string content from either `{ content, hash }` or raw string entries
function extractContent(entry) {
    if (typeof entry === "string") return entry;
    return entry?.content ?? "";
}

// Compute structured per-file diffs comparing `targetFiles` against `baseFiles`.
export function computeFilesDiff(baseFiles = {}, targetFiles = {}) {
    const allPaths = Array.from(new Set([...Object.keys(baseFiles), ...Object.keys(targetFiles)])).sort();
    const files = [];

    for (const path of allPaths) {
        const hasBase = Object.prototype.hasOwnProperty.call(baseFiles, path);
        const hasTarget = Object.prototype.hasOwnProperty.call(targetFiles, path);
        const baseContent = hasBase ? extractContent(baseFiles[path]) : "";
        const targetContent = hasTarget ? extractContent(targetFiles[path]) : "";

        if (baseContent === targetContent && hasBase && hasTarget) {
            continue;
        }

        const status = !hasBase ? "added" : !hasTarget ? "removed" : "modified";
        const parts = diffLines(baseContent, targetContent);

        let additions = 0;
        let deletions = 0;
        const lines = [];

        for (const part of parts) {
            const rawLines = part.value.split("\n");
            // Drop trailing empty string produced by a terminating newline
            if (rawLines.length > 0 && rawLines[rawLines.length - 1] === "") {
                rawLines.pop();
            }

            const type = part.added ? "add" : part.removed ? "remove" : "context";
            if (part.added) additions += rawLines.length;
            if (part.removed) deletions += rawLines.length;

            for (const text of rawLines) {
                lines.push({ type, text });
            }
        }

        files.push({
            path,
            status,
            additions,
            deletions,
            lines,
        });
    }

    return files;
}
