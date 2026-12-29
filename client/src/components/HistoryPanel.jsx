import React, { useCallback, useEffect, useState } from "react";
import { GitCommitHorizontalIcon, GitCompareIcon, Loader2Icon, RotateCcwIcon } from "lucide-react";
import api from "../api/api";
import toast from "react-hot-toast";
import { formatRelativeTime } from "../utils/formatRelativeTime";

const SOURCE_LABELS = {
    generate: "Initial",
    revise: "Revision",
    rollback: "Rollback",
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
            await onRollback(version);
        } finally {
            setRestoringVersion(null);
        }
    };

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center text-bone-400">
                <Loader2Icon size={18} strokeWidth={1.5} className="animate-spin" />
            </div>
        );
    }

    if (versions.length === 0) {
        return (
            <div className="h-full flex flex-col items-center justify-center px-6 text-center text-bone-400">
                <GitCommitHorizontalIcon size={20} strokeWidth={1.5} className="mb-2 opacity-60" />
                <p className="text-xs font-medium text-bone-200">No snapshots yet</p>
                <p className="text-xs mt-1 leading-relaxed">
                    Generations and chat revisions are saved here automatically
                </p>
            </div>
        );
    }

    return (
        <div className="h-full overflow-y-auto p-3 space-y-2.5">
            {versions.map((v) => {
                const sourceLabel = SOURCE_LABELS[v.source] || v.source;
                const isCurrent = v.version === currentVersion;

                return (
                    <div
                        key={v.version}
                        className={`p-3 rounded-xl border transition-colors ${
                            isCurrent
                                ? "border-bone-50/70 bg-ink-850"
                                : "border-draft-line bg-ink-900 hover:border-draft-line-strong"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-xs font-medium text-bone-50 tabular-nums">
                                    v{v.version}
                                </span>
                                <span className="text-[11px] text-bone-300">
                                    {sourceLabel}
                                </span>
                                {isCurrent && (
                                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ember-400">
                                        <span className="w-1.5 h-1.5 rounded-full bg-ember-500" />
                                        Current
                                    </span>
                                )}
                            </div>
                            <span className="font-mono text-[11px] text-bone-400 tabular-nums shrink-0">
                                {v.fileCount} files
                            </span>
                        </div>

                        <p className="text-xs text-bone-200 leading-relaxed line-clamp-2">
                            {v.label}
                        </p>
                        <p className="text-[11px] text-bone-400 mt-1">
                            {formatRelativeTime(v.createdAt)}
                        </p>

                        <div className="flex items-center gap-2 mt-3">
                            <button
                                type="button"
                                onClick={() => onViewDiff(v.version, false)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 h-7 px-2 text-xs font-medium border border-draft-line rounded-md text-bone-200 hover:bg-ink-800 hover:text-bone-50 hover:border-draft-line-strong cursor-pointer transition-colors"
                            >
                                <GitCompareIcon size={12} strokeWidth={1.5} />
                                Diff
                            </button>
                            {!isCurrent && (
                                <button
                                    type="button"
                                    onClick={() => handleRestore(v.version)}
                                    disabled={restoringVersion === v.version}
                                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-7 px-2 text-xs font-medium border border-draft-line rounded-md text-bone-200 hover:bg-bone-50 hover:text-ink-950 hover:border-bone-50 cursor-pointer disabled:opacity-50 transition-colors"
                                >
                                    {restoringVersion === v.version ? (
                                        <Loader2Icon size={12} strokeWidth={1.5} className="animate-spin" />
                                    ) : (
                                        <RotateCcwIcon size={12} strokeWidth={1.5} />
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
