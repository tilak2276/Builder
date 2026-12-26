// Post-generation code validator and auto-fixer
// Repairs common AI code generation errors before saving to DB and validates syntax via AST parsing
import { parse } from "@babel/parser";

// Parse JS/JSX source with Babel to catch syntax errors before persisting or rendering.
export function validateSyntax(code, filePath = "file.js") {
    const isJS = filePath.endsWith(".js") || filePath.endsWith(".jsx");
    if (!isJS) {
        return { valid: true, error: null };
    }

    try {
        parse(code, {
            sourceType: "module",
            plugins: ["jsx"],
            errorRecovery: false,
        });
        return { valid: true, error: null };
    } catch (err) {
        const line = err.loc?.line ?? null;
        const column = err.loc?.column ?? null;
        const lines = code.split("\n");
        let snippet = "";
        if (line && line >= 1 && line <= lines.length) {
            const start = Math.max(0, line - 3);
            const end = Math.min(lines.length, line + 2);
            snippet = lines
                .slice(start, end)
                .map((text, idx) => {
                    const num = start + idx + 1;
                    const marker = num === line ? ">" : " ";
                    return `${marker} ${num} | ${text}`;
                })
                .join("\n");
        }
        return {
            valid: false,
            error: {
                message: err.message,
                line,
                column,
                snippet,
            },
        };
    }
}

// Void HTML elements that must be self-closed in JSX
const VOID_ELEMENTS = ["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"];
const VOID_ELEMENTS_SET = new Set(VOID_ELEMENTS);

// Shared JSX lexical scanners (strings, template literals, braces, comments)
function readQuotedString(code, start, quote) {
    let j = start + 1;
    while (j < code.length) {
        if (code[j] === "\\") {
            j += 2;
            continue;
        }
        if (code[j] === quote) return j + 1;
        j++;
    }
    return code.length;
}

function readTemplateLiteral(code, start) {
    let j = start + 1;
    while (j < code.length) {
        if (code[j] === "\\") {
            j += 2;
            continue;
        }
        if (code[j] === "`") return j + 1;
        if (code[j] === "$" && code[j + 1] === "{") {
            j = readBraceExpression(code, j + 1);
            continue;
        }
        j++;
    }
    return code.length;
}

function readBraceExpression(code, start) {
    let j = start + 1;
    let depth = 1;
    while (j < code.length && depth > 0) {
        const ch = code[j];
        if (ch === "'" || ch === '"') {
            j = readQuotedString(code, j, ch);
            continue;
        }
        if (ch === "`") {
            j = readTemplateLiteral(code, j);
            continue;
        }
        if (ch === "/" && code[j + 1] === "/") {
            const nl = code.indexOf("\n", j + 2);
            j = nl === -1 ? code.length : nl + 1;
            continue;
        }
        if (ch === "/" && code[j + 1] === "*") {
            const end = code.indexOf("*/", j + 2);
            j = end === -1 ? code.length : end + 2;
            continue;
        }
        if (ch === "{") depth++;
        else if (ch === "}") depth--;
        j++;
    }
    return j;
}

function findTagEnd(code, start) {
    let j = start;
    while (j < code.length) {
        const tc = code[j];
        if (tc === "'" || tc === '"') {
            j = readQuotedString(code, j, tc);
            continue;
        }
        if (tc === "`") {
            j = readTemplateLiteral(code, j);
            continue;
        }
        if (tc === "{") {
            j = readBraceExpression(code, j);
            continue;
        }
        if (tc === "/" && code[j + 1] === "/") {
            const nl = code.indexOf("\n", j + 2);
            j = nl === -1 ? code.length : nl + 1;
            continue;
        }
        if (tc === "/" && code[j + 1] === "*") {
            const endIdx = code.indexOf("*/", j + 2);
            j = endIdx === -1 ? code.length : endIdx + 2;
            continue;
        }
        if (tc === ">") return j;
        j++;
    }
    return -1;
}

// Safely transform JSX opening tags without touching strings, template literals, comments, or `{...}` expressions.
function mapJsxOpeningTags(code, transform) {
    let result = "";
    let i = 0;
    const len = code.length;

    while (i < len) {
        const ch = code[i];

        if (ch === "/" && code[i + 1] === "/") {
            const nl = code.indexOf("\n", i + 2);
            const end = nl === -1 ? len : nl + 1;
            result += code.slice(i, end);
            i = end;
            continue;
        }
        if (ch === "/" && code[i + 1] === "*") {
            const endIdx = code.indexOf("*/", i + 2);
            const end = endIdx === -1 ? len : endIdx + 2;
            result += code.slice(i, end);
            i = end;
            continue;
        }
        if (ch === "'" || ch === '"') {
            const end = readQuotedString(code, i, ch);
            result += code.slice(i, end);
            i = end;
            continue;
        }
        if (ch === "`") {
            const end = readTemplateLiteral(code, i);
            result += code.slice(i, end);
            i = end;
            continue;
        }

        if (ch === "<" && code[i + 1] !== "/" && /[a-zA-Z]/.test(code[i + 1] || "")) {
            let nameEnd = i + 1;
            while (nameEnd < len && /[a-zA-Z]/.test(code[nameEnd])) {
                nameEnd++;
            }
            const tagName = code.slice(i + 1, nameEnd);
            const nextCh = code[nameEnd];

            if (nextCh === ">" || nextCh === "/" || /\s/.test(nextCh)) {
                const foundEnd = findTagEnd(code, nameEnd);
                if (foundEnd !== -1) {
                    const inner = code.slice(i, foundEnd);
                    result += transform(tagName, inner);
                    i = foundEnd + 1;
                    continue;
                }
            }
        }

        result += ch;
        i++;
    }

    return result;
}

// Safely fix class=, for=, and unclosed void elements inside real JSX opening tags only.
function fixJsxTags(code, filePath, suffix = "") {
    const warnings = [];
    let fixedClass = false;
    let fixedFor = false;
    const fixedVoidTags = new Set();

    const rewriteAttrs = (tagName, inner) => {
        // Scan only top-level attribute text (skip strings and {...} expressions inside the tag)
        let out = "";
        let j = 0;
        while (j < inner.length) {
            const ch = inner[j];
            if (ch === "'" || ch === '"') {
                const end = readQuotedString(inner, j, ch);
                out += inner.slice(j, end);
                j = end;
                continue;
            }
            if (ch === "`") {
                const end = readTemplateLiteral(inner, j);
                out += inner.slice(j, end);
                j = end;
                continue;
            }
            if (ch === "{") {
                const end = readBraceExpression(inner, j);
                out += inner.slice(j, end);
                j = end;
                continue;
            }
            if (inner.startsWith("class=", j) && (j === 0 || /\s/.test(inner[j - 1]))) {
                out += "className=";
                j += 6;
                fixedClass = true;
                continue;
            }
            if (tagName.toLowerCase() === "label" && inner.startsWith("for=", j) && (j === 0 || /\s/.test(inner[j - 1]))) {
                out += "htmlFor=";
                j += 4;
                fixedFor = true;
                continue;
            }
            out += ch;
            j++;
        }

        if (VOID_ELEMENTS_SET.has(tagName) && !out.trimEnd().endsWith("/")) {
            const sep = /\s$/.test(out) ? "" : " ";
            fixedVoidTags.add(tagName);
            return `${out}${sep}/>`;
        }
        return `${out}>`;
    };

    const nextCode = mapJsxOpeningTags(code, rewriteAttrs);

    if (fixedClass) warnings.push(`${filePath}: Fixed 'class=' → 'className='${suffix}`);
    if (fixedFor) warnings.push(`${filePath}: Fixed 'for=' → 'htmlFor='${suffix}`);
    for (const tag of fixedVoidTags) {
        warnings.push(`${filePath}: Self-closed <${tag}>${suffix}`);
    }

    return { code: nextCode, warnings };
}

// Validate and auto-fix common AI-generated code issues
export function validateAndFixCode(code, filePath, context) {
    const warnings = [];
    const isCSS = filePath.endsWith(".css");
    const isJS = filePath.endsWith(".js") || filePath.endsWith(".jsx");

    // 1. Strip markdown code fences that some models wrap around code
    const fencePattern = /^```(?:jsx?|javascript|css|html|tsx?|react)?\s*\n([\s\S]*?)\n```\s*$/;
    const fenceMatch = code.match(fencePattern);
    if (fenceMatch) {
        code = fenceMatch[1];
        warnings.push(`${filePath}: Stripped markdown code fences`);
    }

    // Also handle cases where fences appear at the very start/end with other content
    code = code.replace(/^```(?:jsx?|javascript|css|html|tsx?|react)?\s*\n/, "");
    code = code.replace(/\n```\s*$/, "");

    if (isCSS) {
        // CSS-specific fixes — minimal, just trim and return
        const finalCode = code.trim() + "\n";
    const syntax = validateSyntax(finalCode, filePath);

    return {
        code: finalCode,
        warnings,
        syntaxValid: syntax.valid,
        syntaxError: syntax.error,
    };
    }

    if (!isJS) {
        return { code, warnings, syntaxValid: true, syntaxError: null };
    }

    // --- JS/JSX-specific fixes ---

    // 2-4. Fix `class=`, `for=`, and unclosed void elements inside real JSX tags only
    const jsxFixes = fixJsxTags(code, filePath);
    code = jsxFixes.code;
    warnings.push(...jsxFixes.warnings);

    // 5. Ensure exactly one default export exists
    const defaultExportCount = (code.match(/export\s+default\s+/g) || []).length;
    if (defaultExportCount === 0 && !filePath.endsWith(".css")) {
        // Try to find the main function/component and add default export
        const funcMatch = code.match(/^(?:export\s+)?function\s+([A-Z]\w*)\s*\(/m);
        const constMatch = code.match(/^(?:export\s+)?const\s+([A-Z]\w*)\s*=\s*(?:\(|function)/m);
        const componentName = funcMatch?.[1] || constMatch?.[1];

        if (componentName) {
            const namedFuncRegex = new RegExp(`^export\\s+function\\s+${componentName}\\b`, "m");
            if (namedFuncRegex.test(code)) {
                code = code.replace(namedFuncRegex, `export default function ${componentName}`);
            } else {
                // Works for both plain declarations and `export const X = ...` (avoids invalid `export default const`)
                code = code.trimEnd() + `\n\nexport default ${componentName};\n`;
            }
            warnings.push(`${filePath}: Added missing default export for '${componentName}'`);
        }
    }

    // 6. Remove stray HTML comments inside JSX return blocks
    // Pattern: <!-- comment --> which is invalid in JSX
    const htmlCommentRegex = /<!--[\s\S]*?-->/g;
    if (htmlCommentRegex.test(code)) {
        code = code.replace(htmlCommentRegex, "");
        warnings.push(`${filePath}: Removed HTML comments (invalid in JSX)`);
    }

    // 7. Fix common TypeScript syntax that slips in
    // Remove `: React.FC` or `: React.FC<Props>` type annotations
    code = code.replace(/:\s*React\.FC(?:<[^>]*>)?\s*=/g, () => {
        warnings.push(`${filePath}: Removed TypeScript React.FC annotation`);
        return " =";
    });

    // 8. Ensure React import exists if JSX is used
    const hasJSX = /<[A-Za-z]/.test(code);
    const hasReactImport = /import\s+React/.test(code);
    if (hasJSX && !hasReactImport) {
        code = `import React from 'react';\n${code}`;
        warnings.push(`${filePath}: Added missing React import`);
    }

    // 9. Fix import paths that point to incorrect folders/paths compared to what was planned
    if (context?.allPlannedFiles) {
        const fixResult = fixImportPaths(code, filePath, context.allPlannedFiles);
        code = fixResult.code;
        warnings.push(...fixResult.warnings);
    }

    const finalCode = code.trim() + "\n";
    const syntax = validateSyntax(finalCode, filePath);

    return {
        code: finalCode,
        warnings,
        syntaxValid: syntax.valid,
        syntaxError: syntax.error,
    };
}

// Validate and fix code specifically for revision operations
export function validateRevisionContent(content, filePath, op) {
    if (op === "delete") return { content, warnings: [] };

    if (op === "create") {
        const result = validateAndFixCode(content, filePath);
        return { content: result.code, warnings: result.warnings };
    }

    // For update ops (search/replace content), only apply safe JSX tag fixes
    // that won't break the partial context
    const { code, warnings } = fixJsxTags(content, filePath, " in replacement");
    return { content: code, warnings };
}

// --- Import Path Resolution Helpers ---

function getDir(p) {
    const parts = p.split("/");
    parts.pop();
    return parts.join("/") || "/";
}

function resolvePath(baseDir, relativePath) {
    const baseParts = baseDir.split("/").filter(Boolean);
    const relParts = relativePath.split("/").filter(Boolean);

    for (const part of relParts) {
        if (part === ".") {
            continue;
        } else if (part === "..") {
            baseParts.pop();
        } else {
            baseParts.push(part);
        }
    }
    return "/" + baseParts.join("/");
}

function getRelativePath(fromDir, toPath) {
    const fromParts = fromDir.split("/").filter(Boolean);
    const toParts = toPath.split("/").filter(Boolean);

    let commonLength = 0;
    while (commonLength < fromParts.length && commonLength < toParts.length && fromParts[commonLength] === toParts[commonLength]) {
        commonLength++;
    }

    const upCount = fromParts.length - commonLength;
    const remainingTo = toParts.slice(commonLength);

    const relParts = [];
    for (let i = 0; i < upCount; i++) {
        relParts.push("..");
    }
    if (relParts.length === 0) {
        relParts.push(".");
    }
    relParts.push(...remainingTo);
    return relParts.join("/");
}

function cleanExtension(p) {
    return p.replace(/\.(js|jsx|css|ts|tsx)$/, "");
}

function fixImportPaths(code, filePath, allPlannedFiles) {
    const warnings = [];
    if (!allPlannedFiles || allPlannedFiles.length === 0) {
        return { code, warnings };
    }

    const currentDir = getDir(filePath);
    const plannedPaths = allPlannedFiles.map((f) => (f.path.startsWith("/") ? f.path : "/" + f.path));

    // Matches lines like: import Header from './components/Header';
    // or import '../styles.css'; or require('./components/Header')
    const importRegex = /(from\s+['"]|import\s+['"])([^'"]+)(['"])/g;

    const newCode = code.replace(importRegex, (match, prefix, importTarget, suffix) => {
        // Skip absolute imports (non-relative packages like 'react')
        if (!importTarget.startsWith(".")) {
            return match;
        }

        // 1. Resolve relative import target path
        const resolvedTarget = resolvePath(currentDir, importTarget);
        const resolvedClean = cleanExtension(resolvedTarget);

        // Check if it already matches a planned file path exactly (with or without extension)
        const exactExists = plannedPaths.some((p) => cleanExtension(p) === resolvedClean);
        if (exactExists) {
            return match;
        }

        // 2. Mismatch! Try to find a planned file with the same filename
        const importFilename = resolvedClean.split("/").pop();
        if (!importFilename) {
            return match;
        }

        const foundPlannedPath = plannedPaths.find((p) => {
            const plannedClean = cleanExtension(p);
            const plannedFilename = plannedClean.split("/").pop();
            return plannedFilename === importFilename;
        });

        if (foundPlannedPath) {
            // Calculate relative path from current directory to actual planned file path
            const newRelative = getRelativePath(currentDir, foundPlannedPath);
            // Prefix relative prefix if missing
            const finalRelative = newRelative.startsWith(".") ? newRelative : "./" + newRelative;

            // Retain file extension if the original import target had it
            const hasExt = /\.(js|jsx|css|ts|tsx)$/.test(importTarget);
            const ext = hasExt ? "." + importTarget.split(".").pop() : "";

            const rewrittenTarget = cleanExtension(finalRelative) + ext;
            if (rewrittenTarget !== importTarget) {
                warnings.push(
                    `${filePath}: Corrected import '${importTarget}' to '${rewrittenTarget}' (file planned at '${foundPlannedPath}')`,
                );
                return `${prefix}${rewrittenTarget}${suffix}`;
            }
        }

        return match;
    });

    return { code: newCode, warnings };
}
