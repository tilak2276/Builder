import {
    ArrowLeftIcon,
    Code2Icon,
    DownloadIcon,
    ExternalLinkIcon,
    EyeIcon,
    GlobeIcon,
    Loader2Icon,
} from "lucide-react";
import React from "react";
import ThemeToggle from "./ThemeToggle";
import ProfileMenu from "./ProfileMenu";

const BuilderHeader = ({
    projectName,
    version,
    showCode,
    publishing,
    onToggleShowCode,
    onOpenPreview,
    onPublish,
    onDownload,
    onBack,
}) => {
    return (
        <header className="h-14 shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-4 border-b border-draft-line bg-ink-900">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <button
                    type="button"
                    onClick={onBack}
                    aria-label="Back to home"
                    title="Back to home"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-bone-300 hover:text-bone-50 hover:bg-ink-850 active:scale-[0.97] transition-[background-color,color,transform] cursor-pointer shrink-0"
                >
                    <ArrowLeftIcon size={16} strokeWidth={1.5} />
                </button>
                <span className="hidden sm:block h-4 w-px bg-draft-line shrink-0" />
                <img
                    src="/logo.svg"
                    alt="BuilderAI"
                    className="brand-logo size-4 shrink-0 hidden sm:block"
                />
                <span className="text-sm font-medium text-bone-50 truncate">
                    {projectName}
                </span>
                <span className="hidden sm:inline-flex font-mono text-[11px] px-1.5 py-0.5 rounded-md border border-draft-line bg-ink-950 text-bone-300 tabular-nums shrink-0">
                    v{version}
                </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                    type="button"
                    onClick={onToggleShowCode}
                    aria-label={showCode ? "Show preview" : "Show code"}
                    title={showCode ? "Preview" : "Code"}
                    className={`inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-2.5 lg:px-3 border text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                        showCode
                            ? "border-bone-50 bg-bone-50 text-ink-950"
                            : "border-draft-line bg-ink-900 text-bone-200 hover:bg-ink-850 hover:text-bone-50 hover:border-draft-line-strong"
                    }`}
                >
                    {showCode ? (
                        <>
                            <EyeIcon size={14} strokeWidth={1.5} />
                            <span className="hidden lg:inline">Preview</span>
                        </>
                    ) : (
                        <>
                            <Code2Icon size={14} strokeWidth={1.5} />
                            <span className="hidden lg:inline">Code</span>
                        </>
                    )}
                </button>

                <button
                    type="button"
                    onClick={onOpenPreview}
                    aria-label="Open preview in new tab"
                    title="Open preview"
                    className="hidden sm:inline-flex items-center justify-center gap-1.5 h-8 px-2.5 lg:px-3 border border-draft-line text-bone-200 hover:bg-ink-850 hover:text-bone-50 hover:border-draft-line-strong text-xs font-medium rounded-lg cursor-pointer bg-ink-900 transition-colors"
                >
                    <ExternalLinkIcon size={14} strokeWidth={1.5} />
                    <span className="hidden lg:inline">Open</span>
                </button>

                <button
                    type="button"
                    onClick={onDownload}
                    aria-label="Export project ZIP"
                    title="Export"
                    className="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-2.5 lg:px-3 border border-draft-line text-bone-200 hover:bg-ink-850 hover:text-bone-50 hover:border-draft-line-strong text-xs font-medium rounded-lg cursor-pointer bg-ink-900 transition-colors"
                >
                    <DownloadIcon size={14} strokeWidth={1.5} />
                    <span className="hidden lg:inline">Export</span>
                </button>

                <button
                    type="button"
                    onClick={onPublish}
                    disabled={publishing}
                    aria-label="Publish project"
                    title="Publish"
                    className="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-2.5 lg:px-3 bg-ember-500 hover:bg-ember-600 active:scale-[0.98] text-white text-xs font-medium rounded-lg cursor-pointer disabled:opacity-50 transition-[background-color,transform,opacity]"
                >
                    {publishing ? (
                        <Loader2Icon size={14} strokeWidth={1.5} className="animate-spin" />
                    ) : (
                        <GlobeIcon size={14} strokeWidth={1.5} />
                    )}
                    <span className="hidden lg:inline">Publish</span>
                </button>

                <span className="hidden sm:block h-4 w-px bg-draft-line mx-0.5 shrink-0" />

                <ThemeToggle />

                <ProfileMenu />
            </div>
        </header>
    );
};

export default BuilderHeader;
