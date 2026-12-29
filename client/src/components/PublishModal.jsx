import { CheckIcon, CopyIcon, ExternalLinkIcon, XIcon } from "lucide-react";
import React, { useState } from "react";
import toast from "react-hot-toast";

const PublishModal = ({ publishUrl, onClose }) => {
    const [copied, setCopied] = useState(false);

    const handleCopyLink = async () => {
        if (!publishUrl) return;
        try {
            await navigator.clipboard.writeText(publishUrl);
            setCopied(true);
            toast.success("Public link copied");
            setTimeout(() => setCopied(false), 1800);
        } catch {
            toast.error("Could not copy link. Please copy it manually.");
        }
    };

    return (
        <div
            className="fixed inset-0 bg-[var(--backdrop)] backdrop-blur-sm flex items-center justify-center z-50 p-4 text-bone-50"
            onClick={onClose}
        >
            <div
                className="bg-ink-900 border border-draft-line-strong rounded-2xl max-w-md w-full p-6 relative draft-frame"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close publish dialog"
                    className="absolute top-4 right-4 p-1.5 rounded-lg text-bone-400 hover:text-bone-50 hover:bg-ink-800 cursor-pointer transition-colors"
                >
                    <XIcon size={16} strokeWidth={1.5} />
                </button>

                <div className="mb-6 pr-8">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-bone-400 mb-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                        <span>Published</span>
                    </div>
                    <h3 className="text-lg font-medium text-bone-50 tracking-[-0.015em]">
                        Your website is live
                    </h3>
                    <p className="text-xs text-bone-300 mt-1 leading-relaxed">
                        Anyone with the link below can view the current published version.
                    </p>
                </div>

                <div className="space-y-4">
                    <div>
                        <label
                            htmlFor="published-link-input"
                            className="block text-xs text-bone-400 mb-1.5"
                        >
                            Published link
                        </label>
                        <input
                            id="published-link-input"
                            type="text"
                            readOnly
                            value={publishUrl}
                            className="w-full h-10 px-3 rounded-lg border border-draft-line-strong bg-ink-950 font-mono text-xs text-bone-200 outline-none"
                        />
                    </div>
                    <div className="flex gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={handleCopyLink}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 bg-ember-500 hover:bg-ember-600 text-white text-xs font-medium cursor-pointer rounded-lg transition-colors"
                        >
                            {copied ? (
                                <>
                                    <CheckIcon size={14} strokeWidth={1.5} />
                                    Copied
                                </>
                            ) : (
                                <>
                                    <CopyIcon size={14} strokeWidth={1.5} />
                                    Copy link
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => window.open(publishUrl, "_blank")}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 border border-draft-line-strong text-bone-200 hover:bg-ink-800 hover:text-bone-50 text-xs font-medium cursor-pointer rounded-lg transition-colors"
                        >
                            <ExternalLinkIcon size={14} strokeWidth={1.5} />
                            Open site
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PublishModal;
