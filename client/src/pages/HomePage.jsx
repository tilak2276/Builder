import React, { useEffect, useState } from "react";
import { useAppContext } from "../context/AppContext";
import PromptInput from "../components/PromptInput";
import ArchitecturalStage from "../components/ArchitecturalStage";
import { homeTags } from "../assets/assets";
import { useNavigate } from "react-router-dom";
import {
    ActivityIcon,
    ArrowUpRightIcon,
    ClockIcon,
    Trash2Icon,
} from "lucide-react";
import UsageModal from "../components/UsageModal";
import ThemeToggle from "../components/ThemeToggle";
import ProfileMenu from "../components/ProfileMenu";
import { formatRelativeTime } from "../utils/formatRelativeTime";

const HomePage = () => {
    const navigate = useNavigate();
    const [showUsage, setShowUsage] = useState(false);

    const {
        projects,
        loadingProjects,
        generatingProject,
        loadProjects,
        handleGenerate,
        handleDelete,
    } = useAppContext();

    useEffect(() => {
        loadProjects();
    }, [loadProjects]);

    return (
        <div className="min-h-[100dvh] bg-ink-950 text-bone-50 font-sans drafting-grid">
            {/* Top Bar */}
            <header className="sticky top-0 z-20 h-16 border-b border-draft-line bg-ink-950/90 backdrop-blur-md">
                <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center gap-2.5 shrink-0">
                        <img src="/logo.svg" alt="BuilderAI logo" className="brand-logo size-5" />
                        <span className="text-[16px] font-medium tracking-tight text-bone-50">
                            BuilderAI
                        </span>
                        <span className="hidden sm:inline-block h-3.5 w-px bg-draft-line-strong ml-1" />
                        <span className="hidden sm:inline font-mono text-[11px] text-bone-400">
                            Studio
                        </span>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setShowUsage(true)}
                            aria-label="Metrics"
                            title="Metrics"
                            className="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-3 rounded-lg border border-draft-line bg-ink-900 text-xs font-medium text-bone-200 hover:border-draft-line-strong hover:text-bone-50 active:scale-[0.98] transition-[background-color,border-color,color,transform] cursor-pointer shrink-0"
                        >
                            <ActivityIcon size={14} strokeWidth={1.5} />
                            <span className="hidden sm:inline">Metrics</span>
                        </button>
                        <ThemeToggle />
                        <ProfileMenu />
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                {/* Asymmetric Split Hero */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center py-8 sm:py-16 lg:py-20 studio-enter">
                    {/* Left: Copy + Prompt Console */}
                    <div className="lg:col-span-7 flex flex-col items-start min-w-0">
                        <div className="inline-flex items-center gap-2 font-mono text-[12px] text-bone-300 mb-4 sm:mb-5">
                            <span className="w-1.5 h-1.5 rounded-full bg-ember-500" />
                            <span>AST-validated React workspace</span>
                        </div>

                        <h1 className="text-[32px] sm:text-[48px] xl:text-[56px] font-medium leading-[1.06] tracking-[-0.028em] text-bone-50 max-w-2xl">
                            Draft multi-file React sites from a single brief
                        </h1>

                        <p className="mt-4 text-[15px] sm:text-[17px] leading-[1.6] text-bone-300 max-w-xl">
                            Describe the structure you need. BuilderAI plans modular components, validates JSX syntax as files stream in, and tracks every revision as a diffable snapshot.
                        </p>

                        <div className="w-full max-w-2xl mt-8">
                            <PromptInput
                                onSubmit={handleGenerate}
                                loading={generatingProject}
                                placeholder="Create a portfolio for an architectural photographer with case studies and contact sheet"
                                variant="studio"
                                autoFocus
                            />
                        </div>

                        {/* Static Starter Briefs */}
                        <div className="mt-5 w-full max-w-2xl">
                            <p className="font-mono text-[11px] text-bone-400 mb-2">
                                Starter briefs
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {homeTags.slice(0, 6).map((tag) => (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => handleGenerate(tag)}
                                        disabled={generatingProject}
                                        className="h-7 px-2.5 rounded-md border border-draft-line bg-ink-900/70 text-xs text-bone-200 hover:border-draft-line-strong hover:bg-ink-850 hover:text-bone-50 disabled:opacity-40 transition-colors cursor-pointer"
                                    >
                                        {tag}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Right: Interactive 3D Architectural Layer Stage */}
                    <div className="lg:col-span-5 w-full max-w-xl lg:max-w-none mx-auto">
                        <ArchitecturalStage
                            onSelectTag={(prompt) => handleGenerate(prompt)}
                        />
                    </div>
                </section>

                {/* Projects Index Register */}
                <section className="border-t border-draft-line py-12 pb-20">
                    <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
                        <div className="flex items-baseline gap-3">
                            <h2 className="text-[20px] font-medium tracking-[-0.015em] text-bone-50">
                                Projects
                            </h2>
                            <span className="font-mono text-xs text-bone-400 tabular-nums">
                                {loadingProjects
                                    ? "Loading"
                                    : `${projects.length} ${projects.length === 1 ? "project" : "projects"}`}
                            </span>
                        </div>
                        <span className="font-mono text-[11px] text-bone-400">
                            Select a project to open editor and preview
                        </span>
                    </div>

                    {loadingProjects ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {[0, 1, 2].map((skeleton) => (
                                <div
                                    key={skeleton}
                                    className="h-28 rounded-xl border border-draft-line bg-ink-900/50 p-5"
                                />
                            ))}
                        </div>
                    ) : projects.length === 0 ? (
                        <div className="rounded-xl border border-draft-line bg-ink-900/40 px-6 py-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div>
                                <p className="text-sm font-medium text-bone-50">
                                    No projects drafted yet
                                </p>
                                <p className="text-xs text-bone-400 mt-1">
                                    Enter a brief above or pick a starter to generate your first multi-file React app.
                                </p>
                            </div>
                            <span className="font-mono text-[11px] text-bone-400 shrink-0">
                                00 / ready
                            </span>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {projects.map((p, idx) => (
                                <div
                                    key={p._id}
                                    onClick={() => navigate(`/builder/${p._id}`)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            navigate(`/builder/${p._id}`);
                                        }
                                    }}
                                    role="button"
                                    tabIndex={0}
                                    className="group rounded-xl border border-draft-line bg-ink-900/75 p-5 flex flex-col justify-between min-h-[124px] hover:border-draft-line-strong hover:bg-ink-850 transition-colors cursor-pointer"
                                    style={{ boxShadow: "inset 0 1px 0 var(--surface-sheen)" }}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-baseline gap-2.5 min-w-0">
                                            <span className="font-mono text-[11px] text-bone-400 tabular-nums shrink-0">
                                                {String(idx + 1).padStart(2, "0")}
                                            </span>
                                            <p className="text-[15px] font-medium text-bone-50 truncate">
                                                {p.name}
                                            </p>
                                        </div>
                                        <ArrowUpRightIcon
                                            size={15}
                                            strokeWidth={1.5}
                                            className="text-bone-400 group-hover:text-ember-400 shrink-0 transition-colors"
                                        />
                                    </div>

                                    <div className="flex items-center justify-between gap-3 mt-6 pt-3 border-t border-draft-line">
                                        <div className="flex items-center gap-3 text-xs text-bone-400 min-w-0">
                                            <span className="inline-flex items-center gap-1.5 truncate">
                                                <ClockIcon size={12} strokeWidth={1.5} />
                                                {formatRelativeTime(p.updatedAt || p.createdAt)}
                                            </span>
                                            <span className="font-mono text-[11px] text-bone-300 tabular-nums shrink-0">
                                                v{p.version}
                                            </span>
                                        </div>

                                        <button
                                            type="button"
                                            aria-label={`Delete ${p.name}`}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDelete(p._id);
                                            }}
                                            className="p-1.5 rounded-md text-bone-400 hover:text-[#e5484d] hover:bg-ink-800 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-[opacity,color,background-color] cursor-pointer"
                                        >
                                            <Trash2Icon size={14} strokeWidth={1.5} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </main>

            {showUsage && <UsageModal onClose={() => setShowUsage(false)} />}
        </div>
    );
};

export default HomePage;
