import React, { useEffect, useState } from "react";
import { FileDiffIcon, Loader2Icon, XIcon } from "lucide-react";
import api from "../api/api";
import toast from "react-hot-toast";

const DiffModal = ({ projectId, version, compareCurrent = false, onClose }) => {
    const [loading, setLoading] = useState(true);
    const [diffData, setDiffData] = useState(null);
    const [selectedPath, setSelectedPath] = useState(null);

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
                onClose();
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [projectId, version, compareCurrent, onClose]);

    const activeFileDiff = diffData?.files?.find((f) => f.path === selectedPath) || null;

    return (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white border border-zinc-200 rounded-2xl w-full max-w-5xl h-[80vh] flex flex-col overflow-hidden shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
                    <div className="flex items-center gap-2">
                        <FileDiffIcon size={16} className="text-zinc-700" />
                        <h3 className="text-sm font-semibold text-zinc-900">{diffData?.label || `Version v${version} Diff`}</h3>
                        {diffData && (
                            <span className="text-xs text-zinc-400">
                                {diffData.files.length} changed file{diffData.files.length === 1 ? "" : "s"}
                            </span>
                        )}
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
                    >
                        <XIcon size={16} />
                    </button>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="flex-1 flex items-center justify-center text-zinc-400">
                        <Loader2Icon size={20} className="animate-spin" />
                    </div>
                ) : !diffData || diffData.files.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-sm text-zinc-400">
                        No file differences found for this version.
                    </div>
                ) : (
                    <div className="flex-1 flex overflow-hidden">
                        {/* File list */}
                        <div className="w-60 shrink-0 border-r border-zinc-200 overflow-y-auto p-2 space-y-1 bg-zinc-50/50">
                            {diffData.files.map((file) => (
                                <button
                                    key={file.path}
                                    onClick={() => setSelectedPath(file.path)}
                                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                                        selectedPath === file.path
                                            ? "bg-zinc-900 text-white"
                                            : "text-zinc-700 hover:bg-zinc-200/60"
                                    }`}
                                >
                                    <p className="truncate font-medium font-mono">{file.path}</p>
                                    <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                                        <span className={selectedPath === file.path ? "text-emerald-300" : "text-emerald-600"}>
                                            +{file.additions}
                                        </span>
                                        <span className={selectedPath === file.path ? "text-red-300" : "text-red-600"}>
                                            -{file.deletions}
                                        </span>
                                        <span className="opacity-60 uppercase">{file.status}</span>
                                    </div>
                                </button>
                            ))}
                        </div>

                        {/* Diff lines */}
                        <div className="flex-1 overflow-auto bg-zinc-950 text-zinc-100 font-mono text-[12px] leading-relaxed">
                            {activeFileDiff && (
                                <table className="w-full border-collapse">
                                    <tbody>
                                        {activeFileDiff.lines.map((line, idx) => (
                                            <tr
                                                key={idx}
                                                className={
                                                    line.type === "add"
                                                        ? "bg-emerald-950/70 text-emerald-200"
                                                        : line.type === "remove"
                                                          ? "bg-red-950/70 text-red-200"
                                                          : "text-zinc-400"
                                                }
                                            >
                                                <td className="w-7 select-none text-center opacity-70 align-top px-1">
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
