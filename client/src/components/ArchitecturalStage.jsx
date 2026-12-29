import React, { useEffect, useState } from "react";
import { CheckIcon } from "lucide-react";

const LAYERS = [
    {
        id: "prompt",
        index: "01",
        label: "Prompt",
        file: "spec.md",
        summary: "Natural-language brief parsed into page sections and layout hierarchy",
    },
    {
        id: "plan",
        index: "02",
        label: "File tree",
        file: "plan.json",
        summary: "Modular React files scheduled and streamed live over SSE",
    },
    {
        id: "ast",
        index: "03",
        label: "AST check",
        file: "validate.js",
        summary: "Each generated module is parsed and self-healed before preview",
    },
    {
        id: "preview",
        index: "04",
        label: "Live UI",
        file: "/App.js",
        summary: "Sandboxed React render with instant edits, version diffs, and export",
    },
];

const BASE_ROTATE_X = 52;
const BASE_ROTATE_Z = -34;
const STEP_DURATION_MS = 2600;

export default function ArchitecturalStage({ compact = false, onSelectTag }) {
    const [activeIndex, setActiveIndex] = useState(0);
    const [pointerTilt, setPointerTilt] = useState({ x: 0, y: 0 });
    const [reducedMotion, setReducedMotion] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [cycleKey, setCycleKey] = useState(0);

    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return;
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        setReducedMotion(mq.matches);
        const onChange = (e) => setReducedMotion(e.matches);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);

    useEffect(() => {
        if (reducedMotion || isPaused) return;
        const id = setTimeout(() => {
            setActiveIndex((prev) => (prev + 1) % LAYERS.length);
            setCycleKey((k) => k + 1);
        }, STEP_DURATION_MS);
        return () => clearTimeout(id);
    }, [activeIndex, reducedMotion, isPaused, cycleKey]);

    const handleSelectLayer = (idx) => {
        setActiveIndex(idx);
        setCycleKey((k) => k + 1);
    };

    const handlePointerMove = (e) => {
        if (reducedMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        setPointerTilt({
            x: py * -8,
            y: px * 10,
        });
    };

    const handlePointerLeave = () => {
        setPointerTilt({ x: 0, y: 0 });
    };

    const activeLayer = LAYERS[activeIndex];
    const plateSpacing = compact ? 38 : 50;
    const baseOffset = -((LAYERS.length - 1) * plateSpacing) / 2;

    return (
        <div
            className="w-full select-none"
            onPointerEnter={() => setIsPaused(true)}
            onPointerLeave={() => {
                setIsPaused(false);
                setCycleKey((k) => k + 1);
                handlePointerLeave();
            }}
        >
            {/* Interactive 3D Blueprint Viewport (pipeline integrated inside frame) */}
            <div
                onPointerMove={handlePointerMove}
                className={`relative w-full iso-stage-perspective flex flex-col justify-between overflow-hidden rounded-2xl border border-draft-line-strong drafting-grid draft-frame ${
                    compact ? "h-[360px]" : "h-[330px] sm:h-[430px] lg:h-[470px]"
                }`}
                style={{
                    backgroundColor: "var(--stage-surface)",
                    boxShadow: "var(--stage-frame-shadow)",
                }}
            >
                {/* Active step spec note (top of frame) */}
                <div
                    key={activeLayer.id}
                    className="relative z-10 px-4 sm:px-5 pt-3.5 sm:pt-4 min-h-[34px] pointer-events-none studio-enter"
                >
                    <p className="text-[11px] sm:text-xs text-bone-200 truncate">
                        <span className="font-mono text-ember-400 mr-2">
                            <span className="sm:hidden">{activeLayer.label} · </span>
                            {activeLayer.file}
                        </span>
                        <span className="text-bone-300">{activeLayer.summary}</span>
                    </p>
                </div>

                {/* Right-edge architectural elevation scale */}
                <div
                    className="absolute right-3.5 top-1/2 -translate-y-[58%] z-10 hidden sm:flex flex-col items-end gap-3"
                    role="group"
                    aria-label="Elevation layers"
                >
                    {[...LAYERS].reverse().map((layer) => {
                        const idx = LAYERS.indexOf(layer);
                        const isActive = idx === activeIndex;
                        return (
                            <button
                                key={layer.id}
                                type="button"
                                onClick={() => handleSelectLayer(idx)}
                                aria-label={`Jump to layer ${layer.index}: ${layer.label}`}
                                aria-pressed={isActive}
                                className="group flex items-center gap-1.5 cursor-pointer"
                            >
                                <span
                                    className={`font-mono text-[10px] tabular-nums transition-colors ${
                                        isActive
                                            ? "text-ember-400 font-medium"
                                            : "text-bone-400/65 group-hover:text-bone-200"
                                    }`}
                                >
                                    {layer.index}
                                </span>
                                <span
                                    className={`h-px transition-[width,background-color] duration-300 ${
                                        isActive
                                            ? "w-4 bg-ember-500"
                                            : "w-2 bg-draft-line-strong group-hover:w-3 group-hover:bg-bone-300"
                                    }`}
                                />
                            </button>
                        );
                    })}
                </div>

                {/* Centered Isometric 3D Rig */}
                <div className="flex-1 flex items-center justify-center min-h-0">
                    <div
                        className={`iso-stage-rig relative ${
                            compact ? "w-[210px] h-[155px]" : "w-[188px] h-[138px] sm:w-[275px] sm:h-[198px]"
                        }`}
                        style={{
                            transform: reducedMotion
                                ? `rotateX(${BASE_ROTATE_X}deg) rotateZ(${BASE_ROTATE_Z}deg)`
                                : `rotateX(${BASE_ROTATE_X + pointerTilt.x}deg) rotateY(${pointerTilt.y}deg) rotateZ(${BASE_ROTATE_Z}deg)`,
                        }}
                    >
                    {/* Base shadow plate anchored on floor */}
                    <div
                        className="absolute inset-0 rounded-xl border border-draft-line-strong pointer-events-none"
                        style={{
                            backgroundColor: "var(--stage-floor)",
                            transform: `translateZ(${baseOffset - 28}px)`,
                        }}
                    />

                    {/* Vertical registration axis rods */}
                    {[
                        "top-0 left-0",
                        "top-0 right-0",
                        "bottom-0 left-0",
                        "bottom-0 right-0",
                    ].map((corner) => (
                        <span
                            key={corner}
                            className={`absolute w-1.5 h-1.5 rounded-full pointer-events-none ${corner}`}
                            style={{
                                background: "var(--draft-line-strong)",
                                transform: `translateZ(${baseOffset - 24}px)`,
                            }}
                        />
                    ))}

                    {LAYERS.map((layer, idx) => {
                        const isActive = idx === activeIndex;
                        const isAboveActive = idx > activeIndex;
                        const explodeLift = isActive ? 24 : isAboveActive ? 68 : -14;
                        const zPos = baseOffset + idx * plateSpacing + explodeLift;
                        const opacity = isAboveActive ? "var(--stage-ghost-opacity)" : 1;

                        return (
                            <button
                                key={layer.id}
                                type="button"
                                onClick={() => handleSelectLayer(idx)}
                                aria-label={`Inspect layer ${layer.index}: ${layer.label}`}
                                aria-pressed={isActive}
                                className={`iso-plate absolute inset-0 rounded-xl border text-left p-3 sm:p-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-ember-500 ${
                                    isActive
                                        ? "border-ember-500"
                                        : isAboveActive
                                          ? "border-dashed border-draft-line-strong hover:border-bone-300/70"
                                          : "border-draft-line-strong hover:border-bone-300/60"
                                }`}
                                style={{
                                    backgroundColor: isActive
                                        ? "var(--stage-plate-active)"
                                        : isAboveActive
                                          ? "transparent"
                                          : "var(--stage-plate-inactive)",
                                    transform: `translateZ(${zPos}px)`,
                                    opacity,
                                    boxShadow: isActive
                                        ? "var(--stage-plate-shadow)"
                                        : isAboveActive
                                          ? "none"
                                          : "var(--stage-plate-shadow-inactive)",
                                }}
                            >
                                <div className={`transition-opacity duration-300 ${isActive ? "opacity-100" : isAboveActive ? "opacity-0" : "opacity-30"}`}>
                                {/* Plate header */}
                                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-draft-line">
                                    <span className="font-mono text-[10px] sm:text-[11px] text-bone-300 tabular-nums">
                                        {layer.index} · {layer.file}
                                    </span>
                                    <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                            isActive ? "bg-ember-500" : "bg-bone-400/50"
                                        }`}
                                    />
                                </div>

                                {/* Plate-specific architectural wireframe content */}
                                {layer.id === "prompt" && (
                                    <div className="space-y-2">
                                        <div className="text-[10px] sm:text-[11px] font-mono text-bone-200 leading-snug">
                                            "Editorial architecture studio with case-study index"
                                        </div>
                                        <div className="flex gap-1.5 pt-1">
                                            <span className="h-1.5 w-10 rounded-sm bg-bone-50/20" />
                                            <span className="h-1.5 w-7 rounded-sm bg-ember-500/60" />
                                            <span className="h-1.5 w-12 rounded-sm bg-bone-50/12" />
                                        </div>
                                    </div>
                                )}

                                {layer.id === "plan" && (
                                    <div className="space-y-1.5 font-mono text-[9.5px] sm:text-[10.5px] text-bone-300">
                                        <div className="flex items-center justify-between">
                                            <span className="text-bone-50">/App.js</span>
                                            <span className="text-bone-400">entry</span>
                                        </div>
                                        <div className="flex items-center justify-between pl-2.5 border-l border-draft-line">
                                            <span>Header.jsx</span>
                                            <span className="text-bone-400">42 ln</span>
                                        </div>
                                        <div className="flex items-center justify-between pl-2.5 border-l border-draft-line">
                                            <span>Showcase.jsx</span>
                                            <span className="text-bone-400">96 ln</span>
                                        </div>
                                        <div className="flex items-center justify-between pl-2.5 border-l border-draft-line">
                                            <span>styles.css</span>
                                            <span className="text-bone-400">38 ln</span>
                                        </div>
                                    </div>
                                )}

                                {layer.id === "ast" && (
                                    <div className="space-y-1.5 font-mono text-[9.5px] sm:text-[10.5px]">
                                        {[
                                            "JSX syntax tree valid",
                                            "Imports resolved (4/4)",
                                            "Auto-repair queue: 0",
                                        ].map((line) => (
                                            <div key={line} className="flex items-center gap-1.5 text-bone-200">
                                                <CheckIcon
                                                    size={11}
                                                    strokeWidth={2}
                                                    className="shrink-0"
                                                    style={{ color: "var(--stage-check)" }}
                                                />
                                                <span className="truncate">{line}</span>
                                            </div>
                                        ))}
                                        <div className="pt-1.5">
                                            <div className="h-1 w-full rounded-sm bg-bone-50/12 overflow-hidden">
                                                <div
                                                    className="h-full w-full"
                                                    style={{ backgroundColor: "var(--stage-check)" }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {layer.id === "preview" && (
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <div className="h-1.5 w-8 rounded-sm bg-bone-50/75" />
                                            <div className="flex gap-1">
                                                <span className="h-1 w-4 rounded-sm bg-bone-50/20" />
                                                <span className="h-1 w-4 rounded-sm bg-bone-50/20" />
                                                <span className="h-1 w-4 rounded-sm bg-ember-500" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-5 gap-1.5 pt-0.5">
                                            <div className="col-span-3 space-y-1.5">
                                                <div className="h-2.5 w-4/5 rounded-sm bg-bone-50/80" />
                                                <div className="h-2 w-3/5 rounded-sm bg-bone-50/45" />
                                                <div className="h-1.5 w-full rounded-sm bg-bone-50/18 mt-1" />
                                                <div className="h-3.5 w-11 rounded-sm bg-ember-500 mt-1.5" />
                                            </div>
                                            <div className="col-span-2 rounded-md border border-draft-line-strong bg-ink-850 p-1.5 flex flex-col justify-between">
                                                <div className="h-5 rounded-sm bg-bone-50/14" />
                                                <div className="h-1.5 w-2/3 rounded-sm bg-bone-50/30" />
                                            </div>
                                        </div>
                                    </div>
                                )}
                                </div>
                            </button>
                        );
                    })}
                    </div>
                </div>

                {/* Integrated Blueprint Pipeline Rail (inside frame) */}
                <div
                    className="relative z-10 px-4 sm:px-5 pb-4 pt-3"
                    style={{
                        background: "linear-gradient(to top, var(--stage-rail-from), var(--stage-rail-mid) 65%, transparent)",
                    }}
                >
                    {/* Connected Drafting Timeline Track */}
                    <div
                        className="grid grid-cols-4 gap-0"
                        role="group"
                        aria-label="Build pipeline layers"
                    >
                        {LAYERS.map((layer, idx) => {
                            const isActive = idx === activeIndex;
                            const isDone = idx < activeIndex;
                            return (
                                <button
                                    key={layer.id}
                                    type="button"
                                    onClick={() => handleSelectLayer(idx)}
                                    aria-pressed={isActive}
                                    className="group relative flex flex-col items-start text-left pt-3 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ember-500 rounded-sm"
                                >
                                    {/* Track hairline */}
                                    <span className="absolute top-1 left-0 right-0 h-px bg-draft-line-strong" />

                                    {/* Active / completed ember progress fill */}
                                    {isDone && (
                                        <span className="absolute top-1 left-0 right-0 h-[1.5px] -mt-[0.25px] bg-ember-500/80" />
                                    )}
                                    {isActive && !reducedMotion && (
                                        <span
                                            key={cycleKey}
                                            className="stage-progress-bar absolute top-1 left-0 right-0 h-[1.5px] -mt-[0.25px] bg-ember-500"
                                            style={{ animationPlayState: isPaused ? "paused" : "running" }}
                                        />
                                    )}
                                    {isActive && reducedMotion && (
                                        <span className="absolute top-1 left-0 right-0 h-[1.5px] -mt-[0.25px] bg-ember-500" />
                                    )}

                                    {/* Registration pin node */}
                                    <span
                                        className={`absolute top-[1px] left-0 h-[7px] w-[7px] rounded-full border transition-colors ${
                                            isActive
                                                ? "bg-ember-500 border-ember-500"
                                                : isDone
                                                  ? "bg-ember-500/75 border-ember-500/75"
                                                  : "bg-ink-900 border-draft-line-strong group-hover:border-bone-200"
                                        }`}
                                    />

                                    {/* Step number & label (no enclosing box) */}
                                    <span className="flex items-baseline gap-1.5 min-w-0 pr-2 mt-0.5">
                                        <span
                                            className={`font-mono text-[10px] tabular-nums transition-colors ${
                                                isActive
                                                    ? "text-ember-400"
                                                    : isDone
                                                      ? "text-bone-300"
                                                      : "text-bone-400 group-hover:text-bone-200"
                                            }`}
                                        >
                                            {layer.index}
                                        </span>
                                        <span
                                            className={`hidden sm:inline text-xs font-medium truncate transition-colors ${
                                                isActive
                                                    ? "text-bone-50"
                                                    : isDone
                                                      ? "text-bone-200"
                                                      : "text-bone-400 group-hover:text-bone-200"
                                            }`}
                                        >
                                            {layer.label}
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {onSelectTag && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-bone-400 px-0.5">
                    <span>Try building the specimen shown above</span>
                    <button
                        type="button"
                        onClick={() =>
                            onSelectTag("Editorial architecture studio website with case-study index")
                        }
                        className="font-mono text-[11px] text-bone-200 hover:text-ember-400 transition-colors cursor-pointer shrink-0"
                    >
                        Use prompt →
                    </button>
                </div>
            )}
        </div>
    );
}
