import { CheckCircle2Icon, CircleIcon, Loader2Icon, OctagonXIcon, SparklesIcon, WrenchIcon } from "lucide-react";

export default function AgentProgressDashboard({ project, repairingFile, onCancel, cancelling, onBack }) {
    const planned = project.filesPlanned || [];
    const completed = project.filesGenerated || [];
    const current = project.currentFile;
    const isFailed = project.status === "failed";
    const isCancelled = project.status === "cancelled";
    const isActive = project.status === "pending" || project.status === "generating";

    return (
        <div className="h-full w-full bg-zinc-50 flex flex-col items-center justify-center p-4 sm:p-6 md:p-12 overflow-y-auto">
            <div className="max-w-xl w-full bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 md:p-8 relative overflow-hidden">
                {/* Status Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                    <div>
                        <h2 className="text-base font-medium text-zinc-800 flex items-center gap-2">
                            {isFailed
                                ? "Generation Failed"
                                : isCancelled
                                  ? "Generation Cancelled"
                                  : project.status === "pending"
                                    ? "Planning Architecture..."
                                    : "AI Agent is Building..."}
                        </h2>
                        <p className="text-xs text-zinc-500 mt-0.5">
                            {isFailed
                                ? "An error occurred during build"
                                : isCancelled
                                  ? "Build was stopped before completion"
                                  : "Streaming live updates via SSE · AST-validated JSX"}
                        </p>
                    </div>

                    {isActive && onCancel && (
                        <button
                            onClick={onCancel}
                            disabled={cancelling}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium cursor-pointer disabled:opacity-60 shrink-0"
                        >
                            {cancelling ? <Loader2Icon size={13} className="animate-spin" /> : <OctagonXIcon size={13} />}
                            Cancel
                        </button>
                    )}

                    {(isFailed || isCancelled) && onBack && (
                        <button
                            onClick={onBack}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 text-xs font-medium cursor-pointer shrink-0"
                        >
                            Back to Home
                        </button>
                    )}
                </div>

                {/* Live AST Self-Healing Banner */}
                {repairingFile && isActive && (
                    <div className="mb-5 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-amber-800">
                        <WrenchIcon size={15} className="shrink-0 mt-0.5 animate-pulse" />
                        <div className="text-xs min-w-0">
                            <p className="font-medium">
                                Auto-repairing syntax in <span className="font-mono">{repairingFile.path}</span> (attempt{" "}
                                {repairingFile.attempt})
                            </p>
                            <p className="text-amber-700/80 truncate mt-0.5">{repairingFile.error}</p>
                        </div>
                    </div>
                )}

                {isFailed && project.error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-lg text-sm text-red-700 font-medium">
                        Error: {project.error}
                    </div>
                )}

                {isCancelled && (
                    <div className="mb-6 p-4 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-600">
                        {completed.length} of {planned.length || 0} planned file(s) completed before cancellation.
                    </div>
                )}

                {/* Progress bar */}
                {planned.length > 0 && !isFailed && !isCancelled && (
                    <div className="mb-6">
                        <div className="flex justify-between text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                            <span className="inline-flex items-center gap-1.5">
                                <SparklesIcon size={12} /> Progress
                            </span>
                            <span>{Math.round((completed.length / planned.length) * 100)}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-200 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-zinc-700 transition-all duration-500 ease-out"
                                style={{ width: `${(completed.length / planned.length) * 100}%` }}
                            />
                        </div>
                    </div>
                )}

                {/* Files checklist */}
                {planned.length > 0 ? (
                    <div>
                        <span className="block text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-3">
                            Planned Files ({completed.length}/{planned.length})
                        </span>
                        <div className="space-y-2.5 max-h-75 overflow-y-auto pr-1">
                            {planned.map((file) => {
                                const isCompleted = completed.includes(file.path);
                                const isGenerating = isActive && current === file.path;
                                const isRepairing = isActive && repairingFile?.path === file.path;

                                return (
                                    <div
                                        key={file.path}
                                        className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all ${
                                            isRepairing
                                                ? "bg-amber-50/60 border-amber-200"
                                                : isGenerating
                                                  ? "bg-zinc-50/50 border-zinc-300"
                                                  : isCompleted
                                                    ? "bg-white border-zinc-100"
                                                    : "bg-white border-zinc-100 opacity-60"
                                        }`}
                                    >
                                        {isCompleted ? (
                                            <CheckCircle2Icon size={16} className="text-emerald-500 shrink-0" />
                                        ) : isRepairing ? (
                                            <WrenchIcon size={15} className="animate-pulse text-amber-600 shrink-0" />
                                        ) : isGenerating ? (
                                            <Loader2Icon size={16} className="animate-spin text-zinc-900 shrink-0" />
                                        ) : (
                                            <CircleIcon size={16} className="text-zinc-300 shrink-0" />
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <p
                                                className={`text-xs font-medium truncate ${isGenerating ? "text-zinc-800" : "text-zinc-700"}`}
                                            >
                                                {file.path}
                                            </p>
                                            <p className="text-[10px] text-zinc-400 truncate mt-0.5">{file.description}</p>
                                        </div>
                                        {isRepairing ? (
                                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-semibold uppercase tracking-wider">
                                                Healing
                                            </span>
                                        ) : (
                                            isGenerating && (
                                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 font-semibold animate-pulse uppercase tracking-wider">
                                                    Active
                                                </span>
                                            )
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    !isFailed &&
                    !isCancelled && (
                        <div className="flex flex-col items-center justify-center py-6 text-zinc-400">
                            <Loader2Icon size={24} className="animate-spin mb-2" />
                            <p className="text-xs">Analyzing requirements and designing project structure...</p>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
