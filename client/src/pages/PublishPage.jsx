import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/api";
import Loading from "../components/Loading";
import { AlertCircleIcon } from "lucide-react";
import FullPagePreview from "../components/FullPagePreview";

const PublishPage = () => {
    const { id } = useParams();
    const [project, setProject] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!id) return;

        const fetchPublicProject = async () => {
            try {
                const { data } = await api.get(`/api/projects/public/${id}`);
                setProject(data);
            } catch (err) {
                console.error("Failed to load public project:", err);
                setError(
                    err?.response?.data?.error ||
                        "This website is not available or has not been published yet."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchPublicProject();
    }, [id]);

    if (loading) {
        return <Loading />;
    }

    if (error || !project) {
        return (
            <div className="h-[100dvh] w-screen flex flex-col items-center justify-center bg-ink-950 text-bone-50 drafting-grid px-6 text-center">
                <div className="max-w-sm w-full rounded-2xl border border-draft-line-strong bg-ink-900 p-8 draft-frame">
                    <div className="w-10 h-10 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 flex items-center justify-center text-[var(--status-err-fg)] mx-auto mb-4">
                        <AlertCircleIcon size={20} strokeWidth={1.5} />
                    </div>
                    <h1 className="text-lg font-medium tracking-[-0.015em] text-bone-50 mb-1.5">
                        Website unavailable
                    </h1>
                    <p className="text-xs text-bone-300 leading-relaxed mb-6">{error}</p>
                    <div className="flex items-center justify-center gap-2 pt-4 border-t border-draft-line">
                        <img src="/logo.svg" alt="BuilderAI logo" className="brand-logo size-4" />
                        <span className="font-mono text-[11px] text-bone-400">BuilderAI</span>
                    </div>
                </div>
            </div>
        );
    }

    return <FullPagePreview files={project.files} />;
};

export default PublishPage;
