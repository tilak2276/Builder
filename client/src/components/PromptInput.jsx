import React, { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, CornerDownLeftIcon, Loader2Icon } from "lucide-react";

const PromptInput = ({
    onSubmit,
    loading = false,
    placeholder = "Describe the website you want to build",
    large = false,
    autoFocus = false,
    variant = "default",
}) => {
    const [value, setValue] = useState("");
    const textareaRef = useRef(null);

    useEffect(() => {
        if (autoFocus && textareaRef.current) {
            textareaRef.current.focus();
        }
    }, [autoFocus]);

    const handleSubmit = (e) => {
        if (e) e.preventDefault();
        const trimmed = value.trim();
        if (!trimmed || loading) return;
        onSubmit(trimmed);
        setValue("");
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    };

    if (variant === "studio" || variant === "glass") {
        return (
            <form
                onSubmit={handleSubmit}
                className="w-full rounded-xl border border-draft-line-strong bg-ink-900 draft-frame focus-within:border-bone-200/40 transition-colors"
                style={{ boxShadow: "inset 0 1px 0 var(--surface-sheen)" }}
            >
                <div className="flex items-center justify-between px-4 pt-3 pb-1">
                    <label
                        htmlFor="studio-prompt-input"
                        className="font-mono text-[11px] text-bone-400"
                    >
                        prompt.spec
                    </label>
                    <span className="font-mono text-[11px] text-bone-400 tabular-nums">
                        {value.length > 0 ? `${value.length} chars` : "ready"}
                    </span>
                </div>

                <textarea
                    id="studio-prompt-input"
                    ref={textareaRef}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    disabled={loading}
                    rows={3}
                    className="w-full px-4 py-2 resize-none bg-transparent outline-none focus:outline-none focus-visible:outline-none text-bone-50 placeholder:text-bone-400 text-[15px] leading-relaxed"
                />

                <div className="flex items-center justify-between gap-3 px-3 pb-3 pt-2 border-t border-draft-line">
                    <div className="flex items-center gap-2 text-[11px] text-bone-400">
                        <span className="keycap inline-flex items-center gap-1">
                            <CornerDownLeftIcon size={11} strokeWidth={1.5} />
                            Enter
                        </span>
                        <span className="hidden sm:inline">to generate</span>
                        <span className="hidden sm:inline text-draft-line-strong">/</span>
                        <span className="hidden sm:inline font-mono">Shift+Enter newline</span>
                    </div>

                    <button
                        type="submit"
                        disabled={!value.trim() || loading}
                        className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-lg bg-ember-500 text-white text-xs font-medium hover:bg-ember-600 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition-[background-color,transform,opacity] cursor-pointer shrink-0"
                    >
                        {loading ? (
                            <>
                                <Loader2Icon size={14} strokeWidth={1.5} className="animate-spin" />
                                Planning
                            </>
                        ) : (
                            <>
                                Build site
                                <ArrowRightIcon size={14} strokeWidth={1.5} />
                            </>
                        )}
                    </button>
                </div>
            </form>
        );
    }

    return (
        <div
            className={`bg-ink-900 border border-draft-line-strong rounded-xl flex items-end gap-2 focus-within:border-bone-200/50 transition-colors ${
                large ? "p-4" : "p-2.5"
            }`}
        >
            <textarea
                ref={textareaRef}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                disabled={loading}
                rows={large ? 5 : 1}
                className={`flex-1 bg-transparent border-none outline-none focus:outline-none focus-visible:outline-none resize-none text-bone-50 placeholder:text-bone-400 leading-5 ${
                    large ? "text-base" : "text-sm py-1 pl-1"
                }`}
            />

            <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={!value.trim() || loading}
                aria-label="Send message"
                className="inline-flex items-center justify-center bg-bone-50 text-ink-950 hover:opacity-90 active:scale-[0.97] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer rounded-lg shrink-0 transition-[transform,opacity]"
                style={{
                    width: large ? 36 : 28,
                    height: large ? 36 : 28,
                }}
            >
                {loading ? (
                    <Loader2Icon size={large ? 18 : 14} strokeWidth={1.5} className="animate-spin" />
                ) : (
                    <ArrowRightIcon size={large ? 18 : 14} strokeWidth={1.5} />
                )}
            </button>
        </div>
    );
};

export default PromptInput;
