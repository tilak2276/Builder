import { createOpenAI } from "@ai-sdk/openai";
import { generateObject } from "ai";
import pMap from "p-map";
import { FileCodeSchema, FilePlanSchema, RevisionResultSchema } from "./aiSchemas.js";
import { buildFileCodeSystem, FILE_PLAN_SYSTEM, REVISE_SYSTEM } from "./prompts.js";
import { normalizeContent } from "./contentNormalizer.js";
import { validateAndFixCode, validateRevisionContent, validateSyntax } from "./codeValidator.js";

// --- OpenRouter Model Client Setup ---
export const MODEL = process.env.OPENROUTER_MODEL?.trim() || "openrouter/free";
const MAX_CONCURRENCY = parseInt(process.env.AI_MAX_CONCURRENCY || "6", 10);
const MAX_REPAIR_ATTEMPTS = parseInt(process.env.AI_MAX_REPAIR_ATTEMPTS || "2", 10);

const openrouter = createOpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
});

const model = openrouter(MODEL);

function createAbortError() {
    const err = new Error("Generation cancelled by user");
    err.name = "AbortError";
    return err;
}

export function isAbortError(err) {
    return err?.name === "AbortError" || err?.code === "ABORT_ERR";
}

function extractUsage(usage) {
    if (!usage) return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
    const inputTokens = usage.inputTokens ?? usage.promptTokens ?? 0;
    const outputTokens = usage.outputTokens ?? usage.completionTokens ?? 0;
    const totalTokens = usage.totalTokens ?? inputTokens + outputTokens;
    return {
        inputTokens: Number.isFinite(inputTokens) ? inputTokens : 0,
        outputTokens: Number.isFinite(outputTokens) ? outputTokens : 0,
        totalTokens: Number.isFinite(totalTokens) ? totalTokens : 0,
    };
}

function addUsage(target, delta) {
    target.inputTokens += delta.inputTokens;
    target.outputTokens += delta.outputTokens;
    target.totalTokens += delta.totalTokens;
}

// Ask the model to repair a file's syntax error reported by Babel AST parsing.
export async function repairFileCode(filePath, brokenCode, syntaxError, abortSignal) {
    const location = syntaxError.line ? `line ${syntaxError.line}${syntaxError.column != null ? `, col ${syntaxError.column}` : ""}` : "unknown location";
    const repairPrompt = [
        `The file ${filePath} failed Babel JSX syntax validation.`,
        `Error at ${location}: ${syntaxError.message}`,
        syntaxError.snippet ? `\nError context:\n\`\`\`jsx\n${syntaxError.snippet}\n\`\`\`` : "",
        `\nFull file:\n\`\`\`jsx\n${brokenCode}\n\`\`\``,
        `\nFix ONLY the syntax error(s) and return the complete, valid JavaScript/JSX file. Do not omit any existing sections.`,
    ]
        .filter(Boolean)
        .join("\n");

    const { object, usage } = await generateObject({
        model,
        schema: FileCodeSchema,
        system: "You are a senior React engineer. Return ONLY the complete, syntactically valid JS/JSX code fixing the reported Babel syntax error. Do not use TypeScript annotations or markdown fences.",
        prompt: repairPrompt,
        maxRetries: 1,
        abortSignal,
    });

    return {
        code: normalizeContent(object.code),
        usage: extractUsage(usage),
    };
}

// Generate a single file's code with deterministic fixes + AST-backed self-healing loop
async function generateSingleFile(file, allFiles, prompt, alreadyGeneratedFiles, callbacks, abortSignal) {
    if (abortSignal?.aborted) throw createAbortError();

    const system = buildFileCodeSystem(allFiles, alreadyGeneratedFiles);
    const userMsg = `Project: ${prompt}\n\nWrite the complete code for: ${file.path}\nPurpose: ${file.description}`;

    console.log(`[AI] Creating file: ${file.path}...`);
    const { object, usage } = await generateObject({
        model,
        schema: FileCodeSchema,
        system,
        prompt: userMsg,
        maxRetries: 2,
        abortSignal,
    });

    const metrics = {
        ...extractUsage(usage),
        syntaxErrorsFound: 0,
        syntaxErrorsFixed: 0,
        repairAttempts: 0,
    };

    let code = normalizeContent(object.code);
    if (code.trim().length === 0) {
        throw new Error("Generated code is empty after normalization");
    }

    // Apply deterministic post-generation fixes and AST validation
    let validation = validateAndFixCode(code, file.path, { allPlannedFiles: allFiles });
    code = validation.code;

    if (validation.warnings.length > 0) {
        console.log(`[Validator] Code adjustments for ${file.path}:\n  - ${validation.warnings.join("\n  - ")}`);
    }

    // Self-healing loop: if Babel reports a syntax error, feed it back to the LLM
    if (!validation.syntaxValid && validation.syntaxError) {
        metrics.syntaxErrorsFound += 1;
        for (let attempt = 1; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
            if (abortSignal?.aborted) throw createAbortError();

            console.warn(
                `[Self-Heal] ${file.path} syntax error (attempt ${attempt}/${MAX_REPAIR_ATTEMPTS}): ${validation.syntaxError.message}`,
            );
            metrics.repairAttempts += 1;

            if (callbacks?.onFileRepair) {
                await callbacks.onFileRepair(file.path, attempt, validation.syntaxError.message);
            }

            try {
                const repaired = await repairFileCode(file.path, code, validation.syntaxError, abortSignal);
                addUsage(metrics, repaired.usage);
                const revalidated = validateAndFixCode(repaired.code, file.path, { allPlannedFiles: allFiles });
                code = revalidated.code;
                validation = revalidated;

                if (validation.syntaxValid) {
                    metrics.syntaxErrorsFixed += 1;
                    console.log(`[Self-Heal] Successfully repaired ${file.path} on attempt ${attempt}`);
                    break;
                }
            } catch (err) {
                if (isAbortError(err)) throw err;
                console.warn(`[Self-Heal] Repair attempt ${attempt} failed for ${file.path}: ${err.message}`);
            }
        }
    }

    // Double-check final AST validity so retries can catch unrecoverable failures
    const finalSyntax = validateSyntax(code, file.path);
    if (!finalSyntax.valid) {
        throw new Error(`Syntax error persisted after ${MAX_REPAIR_ATTEMPTS} repair attempts: ${finalSyntax.error?.message}`);
    }

    console.log(`[AI] Created file: ${file.path} (${code.length} chars)`);
    return { path: file.path, code, metrics };
}

// Generate project files: plan first, then build files in parallel with self-healing & fallback retries
export async function generateProject(prompt, callbacks, abortSignal) {
    if (abortSignal?.aborted) throw createAbortError();

    const totalMetrics = {
        model: MODEL,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        syntaxErrorsFound: 0,
        syntaxErrorsFixed: 0,
        repairAttempts: 0,
    };

    // Phase 1: Plan
    console.log(`[AI] Phase 1: Planning file structure for: "${prompt.slice(0, 80)}..."`);
    const { object: plan, usage: planUsage } = await generateObject({
        model,
        schema: FilePlanSchema,
        system: FILE_PLAN_SYSTEM,
        prompt: `Plan a React website for: ${prompt}`,
        maxRetries: 2,
        abortSignal,
    });
    addUsage(totalMetrics, extractUsage(planUsage));

    // Normalize every planned path once so SSE, DB, and FileExplorer agree on leading "/"
    for (const f of plan.files) {
        if (f.path && !f.path.startsWith("/")) {
            f.path = "/" + f.path;
        }
    }

    if (!plan.files.find((f) => f.path === "/App.js")) {
        plan.files.unshift({
            path: "/App.js",
            description: "Main application entry point",
            exports: "default App",
            imports: ["./styles.css"],
        });
    }

    if (!plan.files.find((f) => f.path === "/styles.css")) {
        plan.files.push({
            path: "/styles.css",
            description: "Global CSS: Google Font import, keyframe animations, utility classes",
            exports: "none",
            imports: [],
        });
    }

    if (callbacks?.onPlan) {
        await callbacks.onPlan(plan);
    }

    console.log(
        `[AI] Phase 2: Generating ${plan.files.length} files in parallel (concurrency=${MAX_CONCURRENCY}): ${plan.files.map((f) => f.path).join(", ")}`,
    );

    const files = {};
    let pendingFiles = plan.files.map((f) => ({ ...f }));
    const maxRetryRounds = 2;

    for (let round = 0; round <= maxRetryRounds; round++) {
        if (pendingFiles.length === 0) break;
        if (abortSignal?.aborted) throw createAbortError();

        if (round > 0) {
            console.log(
                `[AI] Retry round ${round}/${maxRetryRounds} for ${pendingFiles.length} failed files: ${pendingFiles.map((f) => f.path).join(", ")}`,
            );
        }

        const results = await pMap(
            pendingFiles,
            async (file) => {
                if (abortSignal?.aborted) {
                    return { success: false, file, error: createAbortError() };
                }
                try {
                    if (callbacks?.onFileStart) {
                        await callbacks.onFileStart(file.path);
                    }

                    const singleResult = await generateSingleFile(
                        file,
                        plan.files,
                        prompt,
                        files,
                        callbacks,
                        abortSignal,
                    );

                    // Expose finished file immediately so later sibling files in the same round can read its exports
                    const normalizedPath = singleResult.path.startsWith("/") ? singleResult.path : "/" + singleResult.path;
                    files[normalizedPath] = singleResult.code;

                    if (callbacks?.onFileComplete) {
                        await callbacks.onFileComplete(normalizedPath, singleResult.code, singleResult.metrics);
                    }
                    return { success: true, file, result: singleResult };
                } catch (err) {
                    return { success: false, file, error: err };
                }
            },
            { concurrency: MAX_CONCURRENCY },
        );

        if (abortSignal?.aborted) {
            throw createAbortError();
        }

        const failedFiles = [];
        for (const entry of results) {
            if (entry.success) {
                const { path, code, metrics } = entry.result;
                files[path.startsWith("/") ? path : "/" + path] = code;
                addUsage(totalMetrics, metrics);
                totalMetrics.syntaxErrorsFound += metrics.syntaxErrorsFound;
                totalMetrics.syntaxErrorsFixed += metrics.syntaxErrorsFixed;
                totalMetrics.repairAttempts += metrics.repairAttempts;
            } else {
                if (isAbortError(entry.error)) {
                    throw entry.error;
                }
                console.warn(`[AI] File ${entry.file.path} failed in round ${round}: ${entry.error?.message || entry.error}`);
                failedFiles.push(entry.file);
            }
        }
        pendingFiles = failedFiles;
    }

    if (pendingFiles.length > 0) {
        const failedPaths = pendingFiles.map((f) => f.path).join(", ");
        console.error(`[AI] Failed to generate ${pendingFiles.length} files after all retry rounds: ${failedPaths}`);

        for (const file of pendingFiles) {
            if (file.path === "/App.js") {
                continue;
            }
            const ext = file.path.split(".").pop()?.toLowerCase();

            if (ext === "css") {
                files[file.path] = `/* ${file.description} — Generation failed, please retry */\n`;
            } else {
                files[file.path] =
                    "import React from 'react';\n\n" +
                    `// ⚠️ This file could not be generated. Please retry.\n` +
                    `// Purpose: ${file.description}\n\n` +
                    "export default function Placeholder() {\n" +
                    "  return (\n" +
                    "    <div className='p-8 text-center text-zinc-400'>\n" +
                    "      <p>⚠️ Component failed to generate. Please try again.</p>\n" +
                    "    </div>\n" +
                    "  );\n" +
                    "}\n";
            }
            if (callbacks?.onFileComplete) {
                await callbacks.onFileComplete(file.path, files[file.path], {
                    inputTokens: 0,
                    outputTokens: 0,
                    totalTokens: 0,
                    syntaxErrorsFound: 0,
                    syntaxErrorsFixed: 0,
                    repairAttempts: 0,
                });
            }
        }
    }

    if (!files["/App.js"]) {
        throw new Error("AI did not generate /App.js entry point");
    }

    return { files, description: plan.projectDescription, metrics: totalMetrics };
}

export async function reviseProject(prompt, manifest, relevantFiles, recentMessages, abortSignal) {
    if (abortSignal?.aborted) throw createAbortError();

    const contextParts = [];

    contextParts.push("## Current Project Files (manifest)");
    contextParts.push("```");
    for (const f of manifest) {
        contextParts.push(`${f.path} (${f.hash}, ${f.size}B)`);
    }
    contextParts.push("```");

    if (Object.keys(relevantFiles).length > 0) {
        contextParts.push("\n## File Contents (for reference)");
        for (const [path, content] of Object.entries(relevantFiles)) {
            contextParts.push(`\n### ${path}\n\`\`\`\n${content}\n\`\`\``);
        }
    }

    if (recentMessages.length > 0) {
        contextParts.push("\n## Recent Conversation");
        for (const msg of recentMessages.slice(-3)) {
            contextParts.push(`${msg.role}: ${msg.content}`);
        }
    }

    contextParts.push(`\n## Revision Request\n${prompt}`);

    console.log("[AI] Revising project...");

    const { object: rawParsed, usage } = await generateObject({
        model,
        schema: RevisionResultSchema,
        system: REVISE_SYSTEM,
        prompt: contextParts.join("\n"),
        maxRetries: 2,
        abortSignal,
    });

    const metrics = {
        model: MODEL,
        ...extractUsage(usage),
        syntaxErrorsFound: 0,
        syntaxErrorsFixed: 0,
        repairAttempts: 0,
    };

    if (rawParsed && Array.isArray(rawParsed.operations)) {
        rawParsed.operations = rawParsed.operations.map((op) => {
            if (!op || typeof op !== "object") return op;

            const opStr = String(op.op || "").trim().toLowerCase();

            if (["create", "add", "new"].includes(opStr)) op.op = "create";
            else if (["update", "edit", "modify", "patch"].includes(opStr)) op.op = "update";
            else if (["delete", "remove", "del", "rm"].includes(opStr)) op.op = "delete";

            if (op.path && typeof op.path === "string" && !op.path.startsWith("/")) {
                op.path = "/" + op.path;
            }

            if (op.content) op.content = normalizeContent(op.content);
            if (op.search) op.search = normalizeContent(op.search);
            if (op.replace) op.replace = normalizeContent(op.replace);

            if (op.op === "create" && op.content) {
                const validation = validateRevisionContent(op.content, op.path, "create");
                op.content = validation.content;
                if (validation.warnings.length > 0) {
                    console.log(`[Validator] Revision Create adjustments for ${op.path}:\n  - ${validation.warnings.join("\n  - ")}`);
                }
            } else if (op.op === "update" && op.replace) {
                const validation = validateRevisionContent(op.replace, op.path, "update");
                op.replace = validation.content;
                if (validation.warnings.length > 0) {
                    console.log(`[Validator] Revision Update adjustments for ${op.path}:\n  - ${validation.warnings.join("\n  - ")}`);
                }
            }
            return op;
        });
    }

    return { ...rawParsed, metrics };
}
