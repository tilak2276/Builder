import React from "react";

const Loading = () => {
    return (
        <div
            role="status"
            aria-label="Loading"
            className="h-[100dvh] flex flex-col items-center justify-center gap-4 bg-ink-950 text-bone-50 drafting-grid"
        >
            <img src="/logo.svg" alt="" className="brand-logo size-7 opacity-90" />
            <div className="flex items-center gap-2 font-mono text-xs text-bone-400">
                <span className="w-1.5 h-1.5 rounded-full bg-ember-500" />
                <span>Loading workspace</span>
            </div>
        </div>
    );
};

export default Loading;
