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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 text-zinc-900">
            <div className="bg-white border border-zinc-200 rounded-2xl w-full max-w-3xl max-h-[90dvh] sm:max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
                <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-zinc-200">
                    <div className="flex items-center gap-2">
                        <ActivityIcon size={16} className="text-zinc-700" />
                        <h3 className="text-sm font-semibold">AI Observability & Usage</h3>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
                    >
                        <XIcon size={16} />
                    </button>
                </div>

                {loading ? (
                    <div className="py-16 flex items-center justify-center text-zinc-400">
                        <Loader2Icon size={20} className="animate-spin" />
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
                        {/* Stat Cards */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50">
                                <p className="text-[11px] text-zinc-500">Total Runs</p>
                                <p className="text-xl font-semibold mt-0.5">{summary?.totalRuns ?? 0}</p>
                            </div>
                            <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50">
                                <p className="text-[11px] text-zinc-500">Success Rate</p>
                                <p className="text-xl font-semibold mt-0.5">{summary?.successRate ?? 0}%</p>
                            </div>
                            <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50">
                                <p className="text-[11px] text-zinc-500">Avg Latency</p>
                                <p className="text-xl font-semibold mt-0.5">
                                    {summary?.avgDurationMs ? `${(summary.avgDurationMs / 1000).toFixed(1)}s` : "—"}
                                </p>
                            </div>
                            <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50">
                                <p className="text-[11px] text-zinc-500">Syntax Auto-Healed</p>
                                <p className="text-xl font-semibold mt-0.5">
                                    {summary?.totalSyntaxErrorsFixed ?? 0}/{summary?.totalSyntaxErrorsFound ?? 0}
                                </p>
                            </div>
                        </div>

                        <div className="text-xs text-zinc-500 flex flex-wrap gap-4">
                            <span>
                                Total tokens: <strong className="text-zinc-800">{(summary?.totalTokens || 0).toLocaleString()}</strong>
                            </span>
                            <span>
                                Repair attempts: <strong className="text-zinc-800">{summary?.totalRepairAttempts ?? 0}</strong>
                            </span>
                            <span>
                                Cancelled: <strong className="text-zinc-800">{summary?.cancelledRuns ?? 0}</strong>
                            </span>
                        </div>

                        {/* Recent Logs */}
                        <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">Recent Runs</h4>
                            {recentLogs.length === 0 ? (
                                <p className="text-xs text-zinc-400 py-6 text-center border border-dashed border-zinc-200 rounded-xl">
                                    No generation logs recorded yet. Generate or revise a project to populate telemetry.
                                </p>
                            ) : (
                                <div className="border border-zinc-200 rounded-xl overflow-x-auto">
                                    <table className="w-full min-w-[460px] text-xs">
                                        <thead className="bg-zinc-50 text-zinc-500 text-left">
                                            <tr>
                                                <th className="px-3 py-2 font-medium">Type</th>
                                                <th className="px-3 py-2 font-medium">Status</th>
                                                <th className="px-3 py-2 font-medium">Duration</th>
                                                <th className="px-3 py-2 font-medium">Tokens</th>
                                                <th className="px-3 py-2 font-medium">Repairs</th>
                                                <th className="px-3 py-2 font-medium">When</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-zinc-100">
                                            {recentLogs.map((log) => (
                                                <tr key={log._id} className="hover:bg-zinc-50/70">
                                                    <td className="px-3 py-2 capitalize font-medium">{log.type}</td>
                                                    <td className="px-3 py-2">
                                                        <span
                                                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                                                log.status === "completed"
                                                                    ? "bg-emerald-50 text-emerald-700"
                                                                    : log.status === "cancelled"
                                                                      ? "bg-zinc-100 text-zinc-600"
                                                                      : "bg-red-50 text-red-700"
                                                            }`}
                                                        >
                                                            {log.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2">{(log.durationMs / 1000).toFixed(1)}s</td>
                                                    <td className="px-3 py-2">{(log.totalTokens || 0).toLocaleString()}</td>
                                                    <td className="px-3 py-2">
                                                        {log.syntaxErrorsFixed || 0}/{log.syntaxErrorsFound || 0}
                                                    </td>
                                                    <td className="px-3 py-2 text-zinc-400">{formatRelativeTime(log.createdAt)}</td>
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
