import { BotIcon, BotMessageSquareIcon, UserIcon } from "lucide-react";
import React, { useEffect, useRef } from "react";
import PromptInput from "./PromptInput";

const ChatPanel = ({ messages, onSend, loading }) => {
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "auto" });
    }, [messages, loading]);

    return (
        <div className="flex flex-col h-full bg-ink-900">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5 hide-scrollbar">
                {messages.length === 0 && (
                    <div className="flex items-center justify-center h-full px-4">
                        <p className="text-bone-400 text-xs text-center leading-relaxed">
                            Describe a change to layout, copy, or components to create a new revision
                        </p>
                    </div>
                )}

                {messages.map((msg, i) => (
                    <div key={i} className="flex gap-2.5 items-start">
                        <div
                            className={`shrink-0 w-6 h-6 rounded-md border flex items-center justify-center mt-0.5 ${
                                msg.role === "user"
                                    ? "bg-ink-950 border-draft-line text-bone-300"
                                    : "bg-bone-50 border-bone-50 text-ink-950"
                            }`}
                        >
                            {msg.role === "user" ? (
                                <UserIcon size={13} strokeWidth={1.5} />
                            ) : (
                                <BotMessageSquareIcon size={13} strokeWidth={1.5} />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-mono text-[11px] font-medium text-bone-400 mb-1">
                                {msg.role === "user" ? "You" : "BuilderAI"}
                            </p>
                            <div className="text-[13px] text-bone-200 leading-[1.55] whitespace-pre-wrap wrap-break-word space-y-2">
                                {msg.content.split("- `/").map((text, idx) => (
                                    <span key={idx} className={idx === 0 ? "block" : "block pl-2 border-l border-draft-line-strong"}>
                                        {idx > 0 && <span className="font-mono text-[12px] text-bone-300">- `/</span>}
                                        {text}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                ))}

                {loading && (
                    <div className="flex gap-2.5 items-start">
                        <div className="shrink-0 w-6 h-6 rounded-md bg-bone-50 flex items-center justify-center mt-0.5 text-ink-950">
                            <BotIcon size={13} strokeWidth={1.5} />
                        </div>
                        <div className="flex-1">
                            <p className="font-mono text-[11px] font-medium text-bone-400 mb-2">
                                BuilderAI
                            </p>
                            <div className="dot-loader" aria-label="Generating revision">
                                <span></span>
                                <span></span>
                                <span></span>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="p-3 border-t border-draft-line bg-ink-950/50">
                <PromptInput
                    onSubmit={onSend}
                    loading={loading}
                    placeholder="Ask for a revision"
                    autoFocus
                />
            </div>
        </div>
    );
};

export default ChatPanel;
