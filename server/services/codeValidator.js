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

// Safely self-close lowercase JSX void elements without breaking on `>` inside
// `{...}` expressions (e.g. `onChange={(e) => ...}`), strings, or comments.
function selfCloseVoidElements(code) {
    const fixedTags = new Set();
    let result = "";
    let i = 0;
    const len = code.length;

    const readQuotedString = (start, quote) => {
        let j = start + 1;
        while (j < len) {
            if (code[j] === "\\") {
                j += 2;
                continue;
            }
            if (code[j] === quote) {
                return j + 1;
            }
            j++;
        }
        return len;
    };

    const readTemplateLiteral = (start) => {
        let j = start + 1;
        while (j < len) {
            if (code[j] === "\\") {
                j += 2;
                continue;
            }
            if (code[j] === "`") {
                return j + 1;
            }
            if (code[j] === "$" && code[j + 1] === "{") {
                j = readBraceExpression(j + 1);
                continue;
            }
            j++;
        }
        return len;
    };

    const readBraceExpression = (start) => {
        let j = start + 1;
        let depth = 1;
        while (j < len && depth > 0) {
            const ch = code[j];
            if (ch === "'" || ch === '"') {
                j = readQuotedString(j, ch);
                continue;
            }
            if (ch === "`") {
                j = readTemplateLiteral(j);
                continue;
            }
            if (ch === "/" && code[j + 1] === "/") {
                const nl = code.indexOf("\n", j + 2);
                j = nl === -1 ? len : nl + 1;
                continue;
            }
            if (ch === "/" && code[j + 1] === "*") {
                const end = code.indexOf("*/", j + 2);
                j = end === -1 ? len : end + 2;
                continue;
            }
            if (ch === "{") depth++;
            else if (ch === "}") depth--;
            j++;
        }
        return j;
    };

    while (i < len) {
        const ch = code[i];

        // Skip comments and strings outside JSX tags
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
            const end = readQuotedString(i, ch);
            result += code.slice(i, end);
            i = end;
            continue;
        }
        if (ch === "`") {
            const end = readTemplateLiteral(i);
            result += code.slice(i, end);
            i = end;
            continue;
        }

        if (ch === "<" && code[i + 1] !== "/") {
            let nameEnd = i + 1;
            while (nameEnd < len && /[a-zA-Z]/.test(code[nameEnd])) {
                nameEnd++;
            }
            const tagName = code.slice(i + 1, nameEnd);
            const nextCh = code[nameEnd];

            if (VOID_ELEMENTS_SET.has(tagName) && (nextCh === ">" || nextCh === "/" || /\s/.test(nextCh))) {
                // Scan to the real closing `>` of this opening tag
                let j = nameEnd;
                let foundEnd = -1;
                while (j < len) {
                    const tc = code[j];
                    if (tc === "'" || tc === '"') {
                        j = readQuotedString(j, tc);
                        continue;
                    }
                    if (tc === "`") {
                        j = readTemplateLiteral(j);
                        continue;
                    }
                    if (tc === "{") {
                        j = readBraceExpression(j);
                        continue;
                    }
                    if (tc === "/" && code[j + 1] === "/") {
                        const nl = code.indexOf("\n", j + 2);
                        j = nl === -1 ? len : nl + 1;
                        continue;
                    }
                    if (tc === "/" && code[j + 1] === "*") {
                        const endIdx = code.indexOf("*/", j + 2);
                        j = endIdx === -1 ? len : endIdx + 2;
                        continue;
                    }
                    if (tc === ">") {
                        foundEnd = j;
                        break;
                    }
                    j++;
                }

                if (foundEnd !== -1) {
                    const inner = code.slice(i, foundEnd);
                    const trimmedEnd = inner.trimEnd();
                    if (!trimmedEnd.endsWith("/")) {
                        const sep = /\s$/.test(inner) ? "" : " ";
                        result += `${inner}${sep}/>`;
                        fixedTags.add(tagName);
                    } else {
                        result += `${inner}>`;
                    }
                    i = foundEnd + 1;
                    continue;
                }
            }
        }

        result += ch;
        i++;
    }

    return { code: result, fixedTags: [...fixedTags] };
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
        return { code, warnings };
    }

    // --- JS/JSX-specific fixes ---

    // 2. Fix `class=` → `className=` in JSX (but not inside strings or comments)
    // Match class= that appears inside JSX tags (after < and before >)
    const classFixRegex = /(<[a-zA-Z][^>]*?)\bclass=/g;
    if (classFixRegex.test(code)) {
        code = code.replace(/(<[a-zA-Z][^>]*?)\bclass=/g, "$1className=");
        warnings.push(`${filePath}: Fixed 'class=' → 'className='`);
    }

    // 3. Fix `for=` → `htmlFor=` in JSX labels
    const forFixRegex = /(<label[^>]*?)\bfor=/gi;
    if (forFixRegex.test(code)) {
        code = code.replace(/(<label[^>]*?)\bfor=/gi, "$1htmlFor=");
        warnings.push(`${filePath}: Fixed 'for=' → 'htmlFor='`);
    }

    // 4. Self-close void elements that aren't self-closed
    const selfCloseResult = selfCloseVoidElements(code);
    if (selfCloseResult.fixedTags.length > 0) {
        code = selfCloseResult.code;
        for (const tag of selfCloseResult.fixedTags) {
            warnings.push(`${filePath}: Self-closed <${tag}> elements`);
        }
    }

    // 5. Ensure exactly one default export exists
    const defaultExportCount = (code.match(/export\s+default\s+/g) || []).length;
    if (defaultExportCount === 0 && !filePath.endsWith(".css")) {
        // Try to find the main function/component and add default export
        const funcMatch = code.match(/^function\s+([A-Z]\w*)\s*\(/m);
        const constMatch = code.match(/^const\s+([A-Z]\w*)\s*=\s*(?:\(|function)/m);
        const componentName = funcMatch?.[1] || constMatch?.[1];

        if (componentName) {
            // Check if there's already a named export
            const namedExportRegex = new RegExp(`export\\s+(function|const)\\s+${componentName}`);
            if (namedExportRegex.test(code)) {
                // Convert `export function X` → `export default function X`
                code = code.replace(new RegExp(`export\\s+(function|const)\\s+${componentName}`), `export default $1 ${componentName}`);
            } else {
                // Add default export at the end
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
    // Remove `: React.FC` or `: FC` type annotations from function declarations
    code = code.replace(/:\s*React\.FC(?:<[^>]*>)?\s*=/g, (match) => {
        warnings.push(`${filePath}: Removed TypeScript React.FC annotation`);
        return " =";
    });

    // Remove simple type annotations from function parameters like (props: any)
    // But be careful not to break destructured defaults like { name = 'default' }
    code = code.replace(/(\([^)]*?)\s*:\s*(?:string|number|boolean|any|object|void)\s*([,)])/g, (match, before, after) => {
        warnings.push(`${filePath}: Removed TypeScript type annotation`);
        return `${before}${after}`;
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

    // For update ops (search/replace content), only apply safe fixes
    // that won't break the partial context
    const warnings = [];

    // Fix class → className
    const classFixRegex = /(<[a-zA-Z][^>]*?)\bclass=/g;
    if (classFixRegex.test(content)) {
        content = content.replace(/(<[a-zA-Z][^>]*?)\bclass=/g, "$1className=");
        warnings.push(`${filePath}: Fixed 'class=' → 'className=' in replacement`);
    }

    // Fix for → htmlFor
    const forFixRegex = /(<label[^>]*?)\bfor=/gi;
    if (forFixRegex.test(content)) {
        content = content.replace(/(<label[^>]*?)\bfor=/gi, "$1htmlFor=");
        warnings.push(`${filePath}: Fixed 'for=' → 'htmlFor=' in replacement`);
    }

    // Self-close void elements
    const selfCloseResult = selfCloseVoidElements(content);
    if (selfCloseResult.fixedTags.length > 0) {
        content = selfCloseResult.code;
        for (const tag of selfCloseResult.fixedTags) {
            warnings.push(`${filePath}: Self-closed <${tag}> in replacement`);
        }
    }

    return { content, warnings };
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
