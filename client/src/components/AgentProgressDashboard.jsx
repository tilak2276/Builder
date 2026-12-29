import { CheckCircle2Icon, CircleIcon, Loader2Icon, OctagonXIcon, WrenchIcon } from "lucide-react";

export default function AgentProgressDashboard({
    project,
    repairingFile,
    onCancel,
    cancelling,
    onBack,
}) {
    const planned = project.filesPlanned || [];
    const completed = project.filesGenerated || [];
    const current = project.currentFile;
    const isFailed = project.status === "failed";
    const isCancelled = project.status === "cancelled";
    const isActive = project.status === "pending" || project.status === "generating";
    const pct = planned.length > 0 ? Math.round((completed.length / planned.length) * 100) : 0;

    return (
        <div className="h-full w-full bg-ink-950 text-bone-50 drafting-grid flex flex-col items-center justify-center p-4 sm:p-6 md:p-12 overflow-y-auto">
            <div className="max-w-xl w-full bg-ink-900 border border-draft-line-strong rounded-2xl p-6 sm:p-8 draft-frame">
                {/* Status Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
                    <div>
                        <div className="flex items-center gap-2 font-mono text-[11px] text-bone-400 mb-1.5">
                            <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                    isFailed
                                        ? "bg-[#e5484d]"
                                        : isCancelled
                                          ? "bg-bone-400"
                                          : "bg-ember-500"
                                }`}
                            />
                            <span>
                                {isFailed
                                    ? "Build failed"
                                    : isCancelled
                                      ? "Build stopped"
                                      : project.status === "pending"
                                        ? "Phase 01 / Planning"
                                        : "Phase 02 / Streaming"}
                            </span>
                        </div>
                        <h2 className="text-lg font-medium tracking-[-0.015em] text-bone-50">
                            {isFailed
                                ? "Generation failed"
                                : isCancelled
                                  ? "Generation cancelled"
                                  : project.status === "pending"
                                    ? "Planning file architecture"
                                    : "Building React modules"}
                        </h2>
                        <p className="text-xs text-bone-400 mt-1">
                            {isFailed
                                ? "An error interrupted the build pipeline"
                                : isCancelled
                                  ? "Stopped before all planned files completed"
                                  : "Streaming live over SSE with AST syntax validation"}
                        </p>
                    </div>

                    {isActive && onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={cancelling}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#e5484d]/35 text-[var(--status-err-fg)] hover:bg-[#e5484d]/10 text-xs font-medium cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
                        >
                            {cancelling ? (
                                <Loader2Icon size={13} strokeWidth={1.5} className="animate-spin" />
                            ) : (
                                <OctagonXIcon size={13} strokeWidth={1.5} />
                            )}
                            Cancel
                        </button>
                    )}

                    {(isFailed || isCancelled) && onBack && (
                        <button
                            type="button"
                            onClick={onBack}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-draft-line-strong text-bone-200 hover:bg-ink-800 hover:text-bone-50 text-xs font-medium cursor-pointer shrink-0 transition-colors"
                        >
                            Back to studio
                        </button>
                    )}
                </div>

                {/* Live AST Self-Healing Banner */}
                {repairingFile && isActive && (
                    <div className="mb-5 p-3.5 bg-[#d99b26]/10 border border-[#d99b26]/30 rounded-xl flex items-start gap-2.5 text-[var(--status-warn-fg)]">
                        <WrenchIcon size={15} strokeWidth={1.5} className="shrink-0 mt-0.5" />
                        <div className="text-xs min-w-0">
                            <p className="font-medium">
                                Repairing syntax in{" "}
                                <span className="font-mono">{repairingFile.path}</span> (attempt{" "}
                                <span className="font-mono tabular-nums">{repairingFile.attempt}</span>)
                            </p>
                            <p className="opacity-80 truncate mt-0.5 font-mono text-[11px]">
                                {repairingFile.error}
                            </p>
                        </div>
                    </div>
                )}

                {isFailed && project.error && (
                    <div className="mb-6 p-4 bg-[#e5484d]/10 border border-[#e5484d]/30 rounded-xl text-xs text-[var(--status-err-fg)] font-mono leading-relaxed">
                        {project.error}
                    </div>
                )}

                {isCancelled && (
                    <div className="mb-6 p-4 bg-ink-850 border border-draft-line rounded-xl text-xs text-bone-300 tabular-nums">
                        {completed.length} of {planned.length || 0} planned file(s) completed before cancellation.
                    </div>
                )}

                {/* Progress bar */}
                {planned.length > 0 && !isFailed && !isCancelled && (
                    <div className="mb-6">
                        <div className="flex justify-between items-baseline text-xs mb-2">
                            <span className="text-bone-300 font-medium">Progress</span>
                            <span className="font-mono text-bone-50 tabular-nums">{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-ink-800 rounded-sm overflow-hidden">
                            <div
                                className="h-full bg-ember-500 transition-[width] duration-300"
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                    </div>
                )}

                {/* Files checklist */}
                {planned.length > 0 ? (
                    <div>
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-medium text-bone-300">Planned files</span>
                            <span className="font-mono text-[11px] text-bone-400 tabular-nums">
                                {completed.length} / {planned.length}
                            </span>
                        </div>
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {planned.map((file) => {
                                const isCompleted = completed.includes(file.path);
                                const isGenerating = isActive && current === file.path;
                                const isRepairing = isActive && repairingFile?.path === file.path;

                                return (
                                    <div
                                        key={file.path}
                                        className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                                            isRepairing
                                                ? "bg-[#d99b26]/8 border-[#d99b26]/30"
                                                : isGenerating
                                                  ? "bg-ink-800 border-draft-line-strong"
                                                  : isCompleted
                                                    ? "bg-ink-900 border-draft-line"
                                                    : "bg-ink-900/50 border-draft-line opacity-60"
                                        }`}
                                    >
                                        {isCompleted ? (
                                            <CheckCircle2Icon size={15} strokeWidth={1.5} className="text-[#4cc38a] shrink-0" />
                                        ) : isRepairing ? (
                                            <WrenchIcon size={15} strokeWidth={1.5} className="text-[var(--status-warn-fg)] shrink-0" />
                                        ) : isGenerating ? (
                                            <Loader2Icon size={15} strokeWidth={1.5} className="animate-spin text-ember-400 shrink-0" />
                                        ) : (
                                            <CircleIcon size={15} strokeWidth={1.5} className="text-bone-400/50 shrink-0" />
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <p className="font-mono text-xs text-bone-50 truncate">
                                                {file.path}
                                            </p>
                                            <p className="text-[11px] text-bone-400 truncate mt-0.5">
                                                {file.description}
                                            </p>
                                        </div>
                                        {isRepairing ? (
                                            <span className="font-mono text-[11px] text-[var(--status-warn-fg)] shrink-0">
                                                Healing
                                            </span>
                                        ) : (
                                            isGenerating && (
                                                <span className="font-mono text-[11px] text-ember-400 shrink-0">
                                                    Writing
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
                        <div className="flex flex-col items-center justify-center py-8 text-bone-400">
                            <Loader2Icon size={20} strokeWidth={1.5} className="animate-spin mb-3 text-ember-400" />
                            <p className="text-xs">Analyzing brief and drafting file structure</p>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
