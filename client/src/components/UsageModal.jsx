import React, { useEffect, useRef, useState } from "react";
import { ActivityIcon, Loader2Icon, XIcon } from "lucide-react";
import api from "../api/api";
import toast from "react-hot-toast";
import { formatRelativeTime } from "../utils/formatRelativeTime";

const UsageModal = ({ onClose }) => {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        let active = true;
        api.get("/api/usage")
            .then((res) => {
                if (active) setData(res.data);
            })
            .catch((err) => {
                if (!active) return;
                console.error("Failed to fetch usage metrics:", err);
                toast.error("Failed to load usage metrics");
                onCloseRef.current?.();
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const summary = data?.summary;
    const recentLogs = data?.recentLogs || [];

    return (
        <div
            className="fixed inset-0 z-50 bg-[var(--backdrop)] backdrop-blur-sm flex items-center justify-center p-4 text-bone-50"
            onClick={onClose}
        >
            <div
                className="bg-ink-900 border border-draft-line-strong rounded-2xl w-full max-w-3xl max-h-[90dvh] sm:max-h-[85vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-5 py-4 border-b border-draft-line">
                    <div className="flex items-center gap-2.5">
                        <ActivityIcon size={16} strokeWidth={1.5} className="text-ember-400" />
                        <h3 className="text-sm font-medium text-bone-50">
                            Generation metrics
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close metrics modal"
                        className="p-1.5 rounded-lg text-bone-400 hover:text-bone-50 hover:bg-ink-800 cursor-pointer transition-colors"
                    >
                        <XIcon size={16} strokeWidth={1.5} />
                    </button>
                </div>

                {loading ? (
                    <div className="py-16 flex items-center justify-center text-bone-400">
                        <Loader2Icon size={20} strokeWidth={1.5} className="animate-spin" />
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto p-5 space-y-6">
                        {/* Varied hierarchy stat row */}
                        <div className="grid grid-cols-2 sm:grid-cols-12 gap-3">
                            <div className="col-span-2 sm:col-span-4 p-4 rounded-xl border border-draft-line-strong bg-ink-850">
                                <p className="text-xs text-bone-300">Success rate</p>
                                <p className="font-mono text-[32px] font-medium leading-none tracking-tight text-bone-50 tabular-nums mt-2">
                                    {summary?.successRate ?? 0}%
                                </p>
                                <p className="font-mono text-[11px] text-bone-400 tabular-nums mt-2">
                                    {summary?.totalRuns ?? 0} total runs
                                </p>
                            </div>
                            <div className="sm:col-span-4 p-4 rounded-xl border border-draft-line bg-ink-900">
                                <p className="text-xs text-bone-400">Avg latency</p>
                                <p className="font-mono text-[28px] font-medium leading-none tracking-tight text-bone-50 tabular-nums mt-2">
                                    {summary?.avgDurationMs
                                        ? `${(summary.avgDurationMs / 1000).toFixed(1)}s`
                                        : "0.0s"}
                                </p>
                            </div>
                            <div className="sm:col-span-4 p-4 rounded-xl border border-draft-line bg-ink-900">
                                <p className="text-xs text-bone-400">Syntax auto-healed</p>
                                <p className="font-mono text-[28px] font-medium leading-none tracking-tight text-bone-50 tabular-nums mt-2">
                                    {summary?.totalSyntaxErrorsFixed ?? 0}
                                    <span className="text-bone-400 text-lg">
                                        /{summary?.totalSyntaxErrorsFound ?? 0}
                                    </span>
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-bone-400 border-y border-draft-line py-3">
                            <span>
                                Total tokens{" "}
                                <span className="font-mono text-bone-200 tabular-nums ml-1">
                                    {(summary?.totalTokens || 0).toLocaleString()}
                                </span>
                            </span>
                            <span>
                                Repair attempts{" "}
                                <span className="font-mono text-bone-200 tabular-nums ml-1">
                                    {summary?.totalRepairAttempts ?? 0}
                                </span>
                            </span>
                            <span>
                                Cancelled{" "}
                                <span className="font-mono text-bone-200 tabular-nums ml-1">
                                    {summary?.cancelledRuns ?? 0}
                                </span>
                            </span>
                        </div>

                        {/* Recent Logs */}
                        <div>
                            <h4 className="text-xs font-medium text-bone-300 mb-3">
                                Recent runs
                            </h4>
                            {recentLogs.length === 0 ? (
                                <p className="text-xs text-bone-400 py-8 text-center border border-draft-line rounded-xl bg-ink-950/40">
                                    No generation logs recorded yet. Build or revise a project to populate telemetry.
                                </p>
                            ) : (
                                <div className="border border-draft-line rounded-xl overflow-x-auto">
                                    <table className="w-full min-w-[460px] text-xs">
                                        <thead className="bg-ink-850 text-bone-400 text-left border-b border-draft-line">
                                            <tr>
                                                <th className="px-3.5 py-2.5 font-medium">Type</th>
                                                <th className="px-3.5 py-2.5 font-medium">Status</th>
                                                <th className="px-3.5 py-2.5 font-medium text-right">Duration</th>
                                                <th className="px-3.5 py-2.5 font-medium text-right">Tokens</th>
                                                <th className="px-3.5 py-2.5 font-medium text-right">Repairs</th>
                                                <th className="px-3.5 py-2.5 font-medium text-right">When</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-draft-line">
                                            {recentLogs.map((log) => (
                                                <tr key={log._id} className="hover:bg-ink-850/60 transition-colors">
                                                    <td className="px-3.5 py-2.5 capitalize text-bone-200">
                                                        {log.type}
                                                    </td>
                                                    <td className="px-3.5 py-2.5">
                                                        <span className="inline-flex items-center gap-1.5 text-[11px] text-bone-200">
                                                            <span
                                                                className={`w-1.5 h-1.5 rounded-full ${
                                                                    log.status === "completed"
                                                                        ? "bg-[#4cc38a]"
                                                                        : log.status === "cancelled"
                                                                          ? "bg-bone-400"
                                                                          : "bg-[#e5484d]"
                                                                }`}
                                                            />
                                                            {log.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-bone-200">
                                                        {(log.durationMs / 1000).toFixed(1)}s
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-bone-200">
                                                        {(log.totalTokens || 0).toLocaleString()}
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-bone-300">
                                                        {log.syntaxErrorsFixed || 0}/{log.syntaxErrorsFound || 0}
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right text-bone-400">
                                                        {formatRelativeTime(log.createdAt)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default UsageModal;
