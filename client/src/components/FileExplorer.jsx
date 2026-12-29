import { FileCodeIcon, FileTextIcon, FolderOpenIcon } from "lucide-react";
import React, { useMemo } from "react";

function buildTree(paths) {
    const root = [];
    for (const filePath of paths.sort()) {
        const parts = filePath.split("/").filter(Boolean);
        let current = root;

        for (let i = 0; i < parts.length; i++) {
            const name = parts[i];
            const isLast = i === parts.length - 1;
            const fullPath = "/" + parts.slice(0, i + 1).join("/");
            let existing = current.find((n) => n.name === name);
            if (!existing) {
                existing = {
                    name,
                    path: fullPath,
                    isDir: !isLast,
                    children: [],
                };
                current.push(existing);
            }
            current = existing.children;
        }
    }
    return root;
}

function getFileIcon(name) {
    if (name.endsWith(".jsx") || name.endsWith(".js") || name.endsWith(".tsx") || name.endsWith(".ts")) {
        return <FileCodeIcon size={14} strokeWidth={1.5} className="shrink-0" />;
    }
    return <FileTextIcon size={14} strokeWidth={1.5} className="shrink-0" />;
}

function TreeItem({ node, activeFile, onFileSelect, depth = 0 }) {
    const isActive = node.path === activeFile;

    if (node.isDir) {
        return (
            <div>
                <div
                    className="flex items-center gap-2 h-8 px-2 text-xs text-bone-300 select-none"
                    style={{ paddingLeft: `${depth * 12 + 12}px` }}
                >
                    <FolderOpenIcon size={14} strokeWidth={1.5} className="text-bone-400 shrink-0" />
                    <span className="font-mono text-[12px] truncate">{node.name}</span>
                </div>
                {node.children.map((child) => (
                    <TreeItem
                        key={child.path}
                        node={child}
                        activeFile={activeFile}
                        onFileSelect={onFileSelect}
                        depth={depth + 1}
                    />
                ))}
            </div>
        );
    }

    return (
        <button
            type="button"
            onClick={() => onFileSelect(node.path)}
            className={`w-full flex items-center gap-2 h-8 px-2 text-xs transition-colors rounded-md cursor-pointer ${
                isActive
                    ? "bg-ink-850 text-bone-50 font-medium"
                    : "text-bone-300 hover:bg-ink-950/60 hover:text-bone-50"
            }`}
            style={{ paddingLeft: `${depth * 12 + 12}px` }}
        >
            <span className={isActive ? "text-ember-500" : "text-bone-400"}>
                {getFileIcon(node.name)}
            </span>
            <span className="font-mono text-[12px] truncate">{node.name}</span>
        </button>
    );
}

const FileExplorer = ({ files, activeFile, onFileSelect }) => {
    const tree = useMemo(() => buildTree(Object.keys(files)), [files]);
    return (
        <div className="h-full p-2 overflow-y-auto hide-scrollbar">
            <div className="flex items-center justify-between px-2 py-2 mb-1">
                <p className="text-xs font-medium text-bone-300">Project files</p>
                <span className="font-mono text-[11px] text-bone-400 tabular-nums">
                    {Object.keys(files).length}
                </span>
            </div>
            <div className="space-y-0.5">
                {tree.map((node) => (
                    <TreeItem
                        key={node.path}
                        node={node}
                        activeFile={activeFile}
                        onFileSelect={onFileSelect}
                    />
                ))}
            </div>
        </div>
    );
};

export default FileExplorer;
