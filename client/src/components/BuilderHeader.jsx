import { ArrowLeftIcon, Code2Icon, DownloadIcon, ExternalLinkIcon, EyeIcon, GlobeIcon, Loader2Icon, LogOutIcon } from 'lucide-react'
import React from 'react'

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
    onLogout,
}) => {
  return (
    <header className="h-12 shrink-0 flex items-center justify-between gap-2 px-2 sm:px-3 border-b border-zinc-200 bg-white">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button onClick={onBack} aria-label="Back to home" title="Back to home" className='p-1.5 rounded-md text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 cursor-pointer shrink-0'>
                <ArrowLeftIcon size={16} />
            </button>
            <img src="/logo.svg" alt="" className="invert size-5 shrink-0 hidden sm:block" />
            <span className="text-sm font-semibold truncate">{projectName}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-500 font-medium shrink-0">v{version}</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button onClick={onToggleShowCode}
            aria-label={showCode ? "Show preview" : "Show code"}
            title={showCode ? "Preview" : "Code"}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 lg:px-3 border border-zinc-200 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-xs font-medium rounded-lg cursor-pointer bg-white ${showCode ? "bg-zinc-100 text-zinc-900" : ""}`}>
                {showCode ? (
                    <>
                    <EyeIcon size={14}/> <span className="hidden lg:inline">Preview</span>
                    </>
                ) : (
                    <>
                    <Code2Icon size={14}/> <span className="hidden lg:inline">Code</span>
                    </>
                )}
            </button>
            <button onClick={onOpenPreview}
            aria-label="Open preview in new tab"
            title="Open Preview"
            className='inline-flex items-center justify-center gap-1.5 py-1.5 px-2 lg:px-3 border border-zinc-200 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-xs font-medium rounded-lg cursor-pointer bg-white'>
                <ExternalLinkIcon size={14} /> <span className="hidden lg:inline">Open Preview</span>
            </button>

            <button onClick={onPublish} disabled={publishing}
            aria-label="Publish project"
            title="Publish"
            className='inline-flex items-center justify-center gap-1.5 py-1.5 px-2 lg:px-3 border border-zinc-200 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-xs font-medium rounded-lg cursor-pointer bg-white disabled:opacity-60'>
                {publishing ? <Loader2Icon size={14} className="animate-spin"/> : <GlobeIcon size={14}/>} <span className="hidden lg:inline">Publish</span>
            </button>

            <button onClick={onDownload}
            aria-label="Export project ZIP"
            title="Export"
            className='inline-flex items-center justify-center gap-1.5 py-1.5 px-2 lg:px-3 border border-zinc-200 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-xs font-medium rounded-lg cursor-pointer bg-white'>
                <DownloadIcon size={14} /> <span className="hidden lg:inline">Export</span>
            </button>

            <button onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className='inline-flex items-center justify-center gap-1.5 py-1.5 px-2 lg:px-3 border border-zinc-200 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-xs font-medium rounded-lg cursor-pointer bg-white'>
                <LogOutIcon size={14} className="lg:hidden" /> <span className="hidden lg:inline">Sign out</span>
            </button>
        </div>
    </header>
  )
}

export default BuilderHeader