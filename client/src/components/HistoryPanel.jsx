import React, { useCallback, useEffect, useState } from "react";
import { GitCommitHorizontalIcon, GitCompareIcon, Loader2Icon, RotateCcwIcon } from "lucide-react";
import moment from "moment";
import api from "../api/api";
import toast from "react-hot-toast";

const SOURCE_LABELS = {
    generate: { text: "Initial", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    revise: { text: "Revision", cls: "bg-blue-50 text-blue-700 border-blue-200" },
    rollback: { text: "Rollback", cls: "bg-amber-50 text-amber-700 border-amber-200" },
};

const HistoryPanel = ({ projectId, currentVersion, onViewDiff, onRollback }) => {
    const [versions, setVersions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [restoringVersion, setRestoringVersion] = useState(null);

    const fetchVersions = useCallback(async () => {
        if (!projectId) return;
        setLoading(true);
        try {
            const { data } = await api.get(`/api/projects/${projectId}/versions`);
            setVersions(data.versions || []);
        } catch (err) {
            console.error("Failed to load version history:", err);
            toast.error("Failed to load version history");
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        fetchVersions();
    }, [fetchVersions, currentVersion]);

    const handleRestore = async (version) => {
        setRestoringVersion(version);
        try {
            const updated = await onRollback(version);
            if (updated) {
                fetchVersions();
            }
        } finally {
            setRestoringVersion(null);
        }
    };

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center text-zinc-400">
                <Loader2Icon size={18} className="animate-spin" />
            </div>
        );
    }

    if (versions.length === 0) {
        return (
            <div className="h-full flex flex-col items-center justify-center px-6 text-center text-zinc-400">
                <GitCommitHorizontalIcon size={24} className="mb-2 opacity-50" />
                <p className="text-xs font-medium text-zinc-500">No snapshots yet</p>
                <p className="text-[11px] mt-1">New generations and chat revisions are automatically saved here.</p>
            </div>
        );
    }

    return (
        <div className="h-full overflow-y-auto p-3 space-y-2">
            {versions.map((v) => {
                const badge = SOURCE_LABELS[v.source] || { text: v.source, cls: "bg-zinc-50 text-zinc-600 border-zinc-200" };
                const isCurrent = v.version === currentVersion;

                return (
                    <div
                        key={v.version}
                        className={`p-3 rounded-xl border transition-colors ${
                            isCurrent ? "border-zinc-900 bg-zinc-50/70" : "border-zinc-200 bg-white hover:border-zinc-300"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs font-semibold text-zinc-900">v{v.version}</span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${badge.cls}`}>
                                    {badge.text}
                                </span>
                                {isCurrent && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-white font-medium">
                                        Current
                                    </span>
                                )}
                            </div>
                            <span className="text-[10px] text-zinc-400 shrink-0">{v.fileCount} files</span>
                        </div>

                        <p className="text-xs text-zinc-700 leading-snug line-clamp-2">{v.label}</p>
                        <p className="text-[10px] text-zinc-400 mt-1">{moment(v.createdAt).fromNow()}</p>

                        <div className="flex items-center gap-1.5 mt-2.5">
                            <button
                                onClick={() => onViewDiff(v.version, false)}
                                className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 text-[11px] font-medium border border-zinc-200 rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
                            >
                                <GitCompareIcon size={12} /> Diff
                            </button>
                            {!isCurrent && (
                                <button
                                    onClick={() => handleRestore(v.version)}
                                    disabled={restoringVersion === v.version}
                                    className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 text-[11px] font-medium border border-zinc-200 rounded-md text-zinc-700 hover:bg-zinc-900 hover:text-white hover:border-zinc-900 cursor-pointer disabled:opacity-50"
                                >
                                    {restoringVersion === v.version ? (
                                        <Loader2Icon size={12} className="animate-spin" />
                                    ) : (
                                        <RotateCcwIcon size={12} />
                                    )}
                                    Restore
                                </button>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default HistoryPanel;
