import React, { useEffect, useRef, useState } from "react";
import { FileDiffIcon, Loader2Icon, XIcon } from "lucide-react";
import api from "../api/api";
import toast from "react-hot-toast";

const DiffModal = ({ projectId, version, compareCurrent = false, onClose }) => {
    const [loading, setLoading] = useState(true);
    const [diffData, setDiffData] = useState(null);
    const [selectedPath, setSelectedPath] = useState(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!projectId || version == null) return;
        let active = true;
        setLoading(true);
        const query = compareCurrent ? "?compare=current" : "";
        api.get(`/api/projects/${projectId}/versions/${version}/diff${query}`)
            .then(({ data }) => {
                if (!active) return;
                setDiffData(data);
                setSelectedPath(data.files?.[0]?.path || null);
            })
            .catch((err) => {
                if (!active) return;
                console.error("Failed to load diff:", err);
                toast.error(err?.response?.data?.error || "Failed to load diff");
                onCloseRef.current?.();
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [projectId, version, compareCurrent]);

    const activeFileDiff = diffData?.files?.find((f) => f.path === selectedPath) || null;

    return (
        <div
            className="fixed inset-0 z-50 bg-[var(--backdrop)] backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 text-bone-50"
            onClick={onClose}
        >
            <div
                className="bg-ink-900 border border-draft-line-strong rounded-2xl w-full max-w-5xl h-[90dvh] sm:h-[80vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-draft-line">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <FileDiffIcon size={16} strokeWidth={1.5} className="text-ember-400 shrink-0" />
                        <h3 className="text-sm font-medium text-bone-50 truncate">
                            {diffData?.label || `Version v${version} diff`}
                        </h3>
                        {diffData && (
                            <span className="font-mono text-[11px] text-bone-400 tabular-nums shrink-0 hidden sm:inline">
                                {diffData.files.length} changed {diffData.files.length === 1 ? "file" : "files"}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close diff modal"
                        className="p-1.5 rounded-lg text-bone-400 hover:text-bone-50 hover:bg-ink-800 cursor-pointer shrink-0 transition-colors"
                    >
                        <XIcon size={16} strokeWidth={1.5} />
                    </button>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="flex-1 flex items-center justify-center text-bone-400">
                        <Loader2Icon size={20} strokeWidth={1.5} className="animate-spin" />
                    </div>
                ) : !diffData || diffData.files.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-sm text-bone-400 px-4 text-center">
                        No file differences found for this version.
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
                        {/* File list */}
                        <div className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-draft-line overflow-x-auto md:overflow-x-hidden overflow-y-auto p-2 flex md:block gap-1.5 md:space-y-1 bg-ink-950/60">
                            {diffData.files.map((file) => {
                                const isSelected = selectedPath === file.path;
                                return (
                                    <button
                                        key={file.path}
                                        type="button"
                                        onClick={() => setSelectedPath(file.path)}
                                        className={`shrink-0 md:w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors border ${
                                            isSelected
                                                ? "bg-ink-800 border-draft-line-strong text-bone-50"
                                                : "border-transparent text-bone-300 hover:bg-ink-850 hover:text-bone-50"
                                        }`}
                                    >
                                        <p className="truncate font-mono text-[12px] max-w-[200px] md:max-w-none">
                                            {file.path}
                                        </p>
                                        <div className="flex items-center gap-2.5 mt-1 font-mono text-[11px] tabular-nums">
                                            <span className="text-[#4cc38a]">+{file.additions}</span>
                                            <span className="text-[#e5484d]">-{file.deletions}</span>
                                            <span className="text-bone-400 capitalize">{file.status}</span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Diff lines */}
                        <div className="flex-1 overflow-auto bg-ink-950 text-bone-200 font-mono text-[12px] leading-relaxed">
                            {activeFileDiff && (
                                <table className="w-full border-collapse">
                                    <tbody>
                                        {activeFileDiff.lines.map((line, idx) => (
                                            <tr
                                                key={idx}
                                                className={
                                                    line.type === "add"
                                                        ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-fg)]"
                                                        : line.type === "remove"
                                                          ? "bg-[var(--diff-rem-bg)] text-[var(--diff-rem-fg)]"
                                                          : "text-bone-400"
                                                }
                                            >
                                                <td className="w-7 select-none text-center opacity-75 align-top px-1">
                                                    {line.type === "add" ? "+" : line.type === "remove" ? "-" : " "}
                                                </td>
                                                <td className="whitespace-pre pr-4">{line.text}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DiffModal;
