import React from "react";
import AuthShowcase from "./AuthShowcase";

const LoginLeft = () => {
    return (
        <aside className="hidden lg:flex lg:w-[48%] xl:w-[50%] bg-ink-950 text-bone-50 drafting-grid border-r border-draft-line flex-col justify-between p-10 xl:p-12 shrink-0">
            <div className="flex items-center gap-2.5">
                <img src="/logo.svg" alt="BuilderAI logo" className="brand-logo size-6" />
                <span className="text-[18px] font-medium tracking-tight text-bone-50">
                    BuilderAI
                </span>
                <span className="h-3.5 w-px bg-draft-line-strong ml-1" />
                <span className="font-mono text-[11px] text-bone-400">Drafting Studio</span>
            </div>

            <div className="my-8 max-w-md xl:max-w-lg mx-auto w-full">
                <AuthShowcase />
            </div>

            <div className="flex items-end justify-between gap-6 border-t border-draft-line pt-6">
                <div className="max-w-md">
                    <h2 className="text-[20px] font-medium tracking-[-0.015em] text-bone-50">
                        Structured React, ready to edit and export
                    </h2>
                    <p className="text-[13px] text-bone-300 leading-relaxed mt-1.5">
                        Multi-file JSX generation with live sandboxing, AST syntax checks, and diffable version snapshots.
                    </p>
                </div>
                <span className="font-mono text-[11px] text-bone-400 shrink-0 tabular-nums">
                    {new Date().getFullYear()} BuilderAI
                </span>
            </div>
        </aside>
    );
};

export default LoginLeft;
