import React, { useEffect, useRef, useState } from "react";
import { CheckIcon, Code2Icon, GripVerticalIcon } from "lucide-react";

const ArchIllustration = ({ variant = "arch" }) => {
    if (variant === "arch") {
        return (
            <svg viewBox="0 0 120 84" className="w-full h-full" aria-hidden="true">
                <rect width="120" height="84" fill="var(--stage-surface)" />
                <path
                    d="M28 84V44C28 26.3 42.3 12 60 12C77.7 12 92 26.3 92 44V84H74V46C74 38.3 67.7 32 60 32C52.3 32 46 38.3 46 46V84H28Z"
                    fill="var(--bone-50)"
                    fillOpacity="0.14"
                />
                <path
                    d="M42 84V48C42 38.1 50.1 30 60 30C69.9 30 78 38.1 78 48V84"
                    stroke="var(--bone-50)"
                    strokeOpacity="0.35"
                    strokeWidth="1.2"
                    fill="none"
                />
                <circle cx="88" cy="22" r="6" fill="var(--ember-500)" fillOpacity="0.85" />
            </svg>
        );
    }

    if (variant === "grid") {
        return (
            <svg viewBox="0 0 120 84" className="w-full h-full" aria-hidden="true">
                <rect width="120" height="84" fill="var(--stage-surface)" />
                <rect x="14" y="16" width="26" height="52" rx="2" fill="var(--bone-50)" fillOpacity="0.12" />
                <rect x="47" y="26" width="26" height="42" rx="2" fill="var(--bone-50)" fillOpacity="0.22" />
                <rect x="80" y="12" width="26" height="56" rx="2" fill="var(--bone-50)" fillOpacity="0.16" />
                <line x1="10" y1="68" x2="110" y2="68" stroke="var(--bone-50)" strokeOpacity="0.25" strokeWidth="1" />
                <rect x="47" y="16" width="12" height="4" rx="1" fill="var(--ember-500)" fillOpacity="0.85" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 120 84" className="w-full h-full" aria-hidden="true">
            <rect width="120" height="84" fill="var(--stage-surface)" />
            <circle cx="60" cy="42" r="24" stroke="var(--bone-50)" strokeOpacity="0.25" strokeWidth="1.2" fill="none" />
            <circle cx="60" cy="42" r="14" fill="var(--bone-50)" fillOpacity="0.12" />
            <line x1="16" y1="42" x2="104" y2="42" stroke="var(--bone-50)" strokeOpacity="0.18" strokeWidth="1" />
            <line x1="60" y1="10" x2="60" y2="74" stroke="var(--bone-50)" strokeOpacity="0.18" strokeWidth="1" />
            <circle cx="60" cy="42" r="4" fill="var(--ember-500)" />
        </svg>
    );
};

const RenderedSite = () => (
    <div className="h-full w-full flex flex-col p-4 bg-ink-900">
        {/* Nav */}
        <div className="flex items-center justify-between pb-2.5 border-b border-draft-line">
            <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-bone-50" />
                <span className="w-12 h-1.5 rounded-full bg-bone-50/80" />
            </div>
            <div className="flex items-center gap-2.5">
                <span className="w-7 h-1.5 rounded-full bg-bone-300/60" />
                <span className="w-7 h-1.5 rounded-full bg-bone-300/60" />
                <span className="w-11 h-4 rounded-sm bg-ember-500" />
            </div>
        </div>

        {/* Hero */}
        <div className="grid grid-cols-12 gap-3.5 py-3 items-center">
            <div className="col-span-7 space-y-2">
                <span className="inline-block w-14 h-1.5 rounded-full bg-ember-500/80" />
                <div className="space-y-1.5">
                    <span className="block w-full h-3 rounded-sm bg-bone-50/90" />
                    <span className="block w-4/5 h-3 rounded-sm bg-bone-50/90" />
                </div>
                <div className="space-y-1 pt-0.5">
                    <span className="block w-11/12 h-1.5 rounded-full bg-bone-300/55" />
                    <span className="block w-3/4 h-1.5 rounded-full bg-bone-300/45" />
                </div>
                <div className="flex items-center gap-2 pt-1.5">
                    <span className="w-16 h-5 rounded-md bg-ember-500" />
                    <span className="w-12 h-5 rounded-md border border-draft-line-strong bg-ink-850" />
                </div>
            </div>
            <div className="col-span-5 aspect-[4/3] rounded-lg overflow-hidden border border-draft-line">
                <ArchIllustration variant="arch" />
            </div>
        </div>

        {/* 3-card specimen strip */}
        <div className="grid grid-cols-3 gap-2.5 mt-auto pt-3 border-t border-draft-line">
            {[
                { v: "grid", w: "w-10" },
                { v: "arch", w: "w-12" },
                { v: "dial", w: "w-9" },
            ].map((card) => (
                <div key={card.v} className="space-y-1.5">
                    <div className="aspect-[4/3] rounded-md overflow-hidden border border-draft-line">
                        <ArchIllustration variant={card.v} />
                    </div>
                    <span className={`block h-1.5 ${card.w} rounded-full bg-bone-50/60`} />
                    <span className="block h-1 w-full rounded-full bg-bone-300/35" />
                </div>
            ))}
        </div>
    </div>
);

const WireframeSite = () => (
    <div
        className="h-full w-full flex flex-col p-4 bg-ink-850 drafting-grid"
    >
        {/* Nav wireframe */}
        <div className="relative flex items-center justify-between pb-2.5 border-b border-dashed border-draft-line-strong">
            <span className="font-mono text-[9.5px] text-ember-400">&lt;Header /&gt;</span>
            <div className="flex items-center gap-2">
                <span className="w-7 h-2 rounded-sm border border-dashed border-draft-line-strong" />
                <span className="w-7 h-2 rounded-sm border border-dashed border-draft-line-strong" />
                <span className="w-11 h-4 rounded-sm border border-ember-500/60" />
            </div>
        </div>

        {/* Hero wireframe */}
        <div className="relative grid grid-cols-12 gap-3.5 py-3 items-center">
            <div className="col-span-7 space-y-2">
                <span className="font-mono text-[9.5px] text-ember-400">&lt;HeroBrief /&gt;</span>
                <div className="space-y-1.5">
                    <span className="block w-full h-3 rounded-sm border border-dashed border-draft-line-strong" />
                    <span className="block w-4/5 h-3 rounded-sm border border-dashed border-draft-line-strong" />
                </div>
                <div className="space-y-1 pt-0.5">
                    <span className="block w-11/12 h-1.5 rounded-sm border border-draft-line-strong" />
                    <span className="block w-3/4 h-1.5 rounded-sm border border-draft-line-strong" />
                </div>
                <div className="flex items-center gap-2 pt-1.5">
                    <span className="w-16 h-5 rounded-md border border-ember-500/70 bg-ember-500/10" />
                    <span className="w-12 h-5 rounded-md border border-dashed border-draft-line-strong" />
                </div>
            </div>
            <div className="col-span-5 aspect-[4/3] rounded-lg border border-dashed border-draft-line-strong flex items-center justify-center">
                <span className="font-mono text-[9px] text-bone-400">4 : 3</span>
            </div>
        </div>

        {/* 3-card wireframe */}
        <div className="relative grid grid-cols-3 gap-2.5 mt-auto pt-3 border-t border-dashed border-draft-line-strong">
            <span className="absolute -top-2 right-0 px-1.5 font-mono text-[9px] text-ember-400 bg-ink-850">
                &lt;Grid cols=&#123;3&#125; /&gt;
            </span>
            {["01", "02", "03"].map((n) => (
                <div key={n} className="space-y-1.5">
                    <div className="aspect-[4/3] rounded-md border border-dashed border-draft-line-strong flex items-center justify-center">
                        <span className="font-mono text-[9px] text-bone-400 tabular-nums">{n}</span>
                    </div>
                    <span className="block h-1.5 w-10 rounded-sm border border-draft-line-strong" />
                    <span className="block h-1 w-full rounded-sm border border-draft-line" />
                </div>
            ))}
        </div>
    </div>
);

export default function AuthShowcase() {
    const [split, setSplit] = useState(46);
    const [isInteracting, setIsInteracting] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);
    const frameRef = useRef(null);

    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return;
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        setReducedMotion(mq.matches);
        const onChange = (e) => setReducedMotion(e.matches);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);

    useEffect(() => {
        if (isInteracting || reducedMotion) return;
        let forward = true;
        const id = setInterval(() => {
            setSplit(forward ? 68 : 26);
            forward = !forward;
        }, 2800);
        return () => clearInterval(id);
    }, [isInteracting, reducedMotion]);

    const updateSplitFromPointer = (clientX) => {
        const rect = frameRef.current?.getBoundingClientRect();
        if (!rect || rect.width === 0) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        setSplit(Math.max(10, Math.min(90, pct)));
    };

    return (
        <div className="w-full select-none space-y-3">
            {/* Browser Studio Frame */}
            <div
                className="rounded-2xl border border-draft-line-strong overflow-hidden draft-frame"
                style={{
                    backgroundColor: "var(--stage-surface)",
                    boxShadow: "var(--stage-frame-shadow)",
                }}
            >
                {/* Top Browser Chrome */}
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-draft-line bg-ink-900">
                    <div className="flex items-center gap-1.5 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-draft-line-strong" />
                        <span className="w-2 h-2 rounded-full bg-draft-line-strong" />
                        <span className="w-2 h-2 rounded-full bg-draft-line-strong" />
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1 rounded-md border border-draft-line bg-ink-950/70 min-w-0">
                        <Code2Icon size={11} strokeWidth={1.5} className="text-ember-400 shrink-0" />
                        <span className="font-mono text-[10.5px] text-bone-300 truncate">
                            studio.builderai.app/preview
                        </span>
                    </div>

                    <span className="inline-flex items-center gap-1 font-mono text-[10px] shrink-0" style={{ color: "var(--stage-check)" }}>
                        <CheckIcon size={11} strokeWidth={2} />
                        AST ok
                    </span>
                </div>

                {/* Split Blueprint ↔ Rendered Canvas */}
                <div
                    ref={frameRef}
                    onPointerEnter={() => setIsInteracting(true)}
                    onPointerMove={(e) => updateSplitFromPointer(e.clientX)}
                    onPointerLeave={() => setIsInteracting(false)}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowLeft") setSplit((s) => Math.max(10, s - 6));
                        if (e.key === "ArrowRight") setSplit((s) => Math.min(90, s + 6));
                    }}
                    tabIndex={0}
                    role="slider"
                    aria-label="Compare React wireframe and rendered preview"
                    aria-valuemin={10}
                    aria-valuemax={90}
                    aria-valuenow={Math.round(split)}
                    className="relative h-[280px] sm:h-[340px] lg:h-[355px] cursor-ew-resize touch-none overflow-hidden focus-visible:outline-2 focus-visible:outline-ember-500"
                >
                    {/* Base: Rendered Live Website */}
                    <RenderedSite />

                    {/* Clipped Overlay: Blueprint Wireframe */}
                    <div
                        className="absolute inset-0 overflow-hidden"
                        style={{
                            clipPath: `inset(0 ${100 - split}% 0 0)`,
                            transition: isInteracting ? "none" : "clip-path 1800ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                    >
                        <WireframeSite />
                    </div>

                    {/* Divider Handle */}
                    <div
                        className="absolute inset-y-0 w-[1.5px] bg-ember-500 pointer-events-none"
                        style={{
                            left: `${split}%`,
                            transition: isInteracting ? "none" : "left 1800ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                    >
                        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-8 rounded-md bg-ink-900 border border-ember-500 text-ember-400 flex items-center justify-center shadow-md">
                            <GripVerticalIcon size={12} strokeWidth={1.75} />
                        </div>
                    </div>
                </div>
            </div>

            {/* Minimal axis caption */}
            <div className="flex items-center justify-between px-1 font-mono text-[10.5px] text-bone-400">
                <span>Blueprint JSX</span>
                <span className="text-bone-400/75 hidden sm:inline">Move pointer to compare</span>
                <span>Rendered UI</span>
            </div>
        </div>
    );
}
