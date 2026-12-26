import React, { useEffect, useState } from "react";
import { useAppContext } from "../context/AppContext";
import { useNavigate, useParams } from "react-router-dom";
import Loading from "../components/Loading";
import BuilderHeader from "../components/BuilderHeader";
import { EyeIcon, FolderTreeIcon, HistoryIcon, MessageSquareIcon } from "lucide-react";
import ChatPanel from "../components/ChatPanel";
import FileExplorer from "../components/FileExplorer";
import HistoryPanel from "../components/HistoryPanel";
import PreviewPanel from "../components/PreviewPanel";
import AgentProgressDashboard from "../components/AgentProgressDashboard";
import PublishModal from "../components/PublishModal";
import DiffModal from "../components/DiffModal";
import api from "../api/api";
import toast from "react-hot-toast";
import { exportProjectZip } from "../utils/exportProject";

const BuilderPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [leftTab, setLeftTab] = useState("chat");
    const [mobilePanel, setMobilePanel] = useState("preview");
    const [publishing, setPublishing] = useState(false);
    const [publishUrl, setPublishUrl] = useState(null);
    const [diffTarget, setDiffTarget] = useState(null);

    const {
        activeProject,
        loadingActiveProject,
        activeFile,
        showCode,
        repairingFile,
        cancelling,
        setActiveFile,
        setShowCode,
        loadProject,
        logout,
        chatLoading,
        handleChat,
        handleCancelGeneration,
        handleRollback,
    } = useAppContext();

    useEffect(() => {
        if (!id) return;
        loadProject(id);
    }, [id, loadProject]);

    const handleOpenPreview = () => {
        if (!id) return;
        window.open(`/preview/${id}`, "_blank");
    };

    const handlePublish = async () => {
        if (!id) return;
        setPublishing(true);
        try {
            await api.post(`/api/projects/${id}/publish`);
            const url = `${window.location.origin}/publish/${id}`;
            setPublishUrl(url);
            toast.success("Website published successfully!");
        } catch (err) {
            console.error("Publish failed:", err);
            toast.error(err?.response?.data?.error || "Publish failed");
        } finally {
            setPublishing(false);
        }
    };

    const handleDownload = async () => {
        if (!activeProject) return;
        try {
            await exportProjectZip(activeProject);
        } catch {
            toast.error("Failed to export project ZIP");
        }
    };

    if (loadingActiveProject || !activeProject) {
        return <Loading />;
    }

    const showBuildDashboard =
        activeProject.status === "pending" ||
        activeProject.status === "generating" ||
        activeProject.status === "failed" ||
        activeProject.status === "cancelled";

    const handleMobileTab = (tab) => {
        if (tab === "preview") {
            setMobilePanel("preview");
            return;
        }
        setLeftTab(tab);
        setMobilePanel("sidebar");
    };

    const handleToggleShowCode = () => {
        setShowCode(!showCode);
        setMobilePanel("preview");
    };

    return (
        <div className="h-[100dvh] flex flex-col bg-white overflow-hidden text-zinc-900 relative">
            {/* Top Bar Header */}
            <BuilderHeader
                projectName={activeProject.name}
                version={activeProject.version}
                showCode={showCode}
                publishing={publishing}
                onToggleShowCode={handleToggleShowCode}
                onOpenPreview={handleOpenPreview}
                onPublish={handlePublish}
                onDownload={handleDownload}
                onBack={() => navigate("/")}
                onLogout={logout}
            />

            {/* Main Layout */}
            <div className="flex-1 flex overflow-hidden min-h-0">
                {/* Left Sidebar (full-width on mobile when active, fixed 320px on md+) */}
                <div
                    className={`${
                        mobilePanel === "sidebar" ? "flex w-full" : "hidden"
                    } md:flex md:w-[320px] shrink-0 flex-col md:border-r border-zinc-200 bg-white min-h-0`}
                >
                    {/* Desktop Sidebar Tabs */}
                    <div className="hidden md:flex border-b border-zinc-100">
                        <button
                            onClick={() => setLeftTab("chat")}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium cursor-pointer ${leftTab === "chat" ? "text-zinc-900 border-b-2 border-zinc-900" : "text-zinc-400 hover:text-zinc-700"}`}
                        >
                            <MessageSquareIcon size={13} /> Chat
                        </button>

                        <button
                            onClick={() => setLeftTab("files")}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium cursor-pointer ${leftTab === "files" ? "text-zinc-900 border-b-2 border-zinc-900" : "text-zinc-400 hover:text-zinc-700"}`}
                        >
                            <FolderTreeIcon size={13} /> Files
                        </button>

                        <button
                            onClick={() => setLeftTab("history")}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium cursor-pointer ${leftTab === "history" ? "text-zinc-900 border-b-2 border-zinc-900" : "text-zinc-400 hover:text-zinc-700"}`}
                        >
                            <HistoryIcon size={13} /> History
                        </button>
                    </div>

                    {/* Sidebar Content */}
                    <div className="flex-1 overflow-hidden min-h-0">
                        {leftTab === "chat" ? (
                            <ChatPanel messages={activeProject.messages} onSend={handleChat} loading={chatLoading} />
                        ) : leftTab === "files" ? (
                            <FileExplorer
                                files={activeProject.files}
                                activeFile={activeFile}
                                onFileSelect={(path) => {
                                    setActiveFile(path);
                                    setShowCode(true);
                                    setMobilePanel("preview");
                                }}
                            />
                        ) : (
                            <HistoryPanel
                                projectId={activeProject._id}
                                currentVersion={activeProject.version}
                                onViewDiff={(version, compareCurrent) => setDiffTarget({ version, compareCurrent })}
                                onRollback={handleRollback}
                            />
                        )}
                    </div>
                </div>

                {/* Preview / Code Area */}
                <div className={`${mobilePanel === "preview" ? "flex" : "hidden"} md:flex flex-1 flex-col overflow-hidden min-w-0 min-h-0`}>
                    {showBuildDashboard ? (
                        <AgentProgressDashboard
                            project={activeProject}
                            repairingFile={repairingFile}
                            cancelling={cancelling}
                            onCancel={() => handleCancelGeneration(activeProject._id)}
                            onBack={() => navigate("/")}
                        />
                    ) : (
                        <PreviewPanel project={activeProject} activeFile={activeFile} showCode={showCode} />
                    )}
                </div>
            </div>

            {/* Mobile Bottom Navigation */}
            <nav className="md:hidden shrink-0 flex border-t border-zinc-200 bg-white">
                <button
                    onClick={() => handleMobileTab("chat")}
                    className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium cursor-pointer ${
                        mobilePanel === "sidebar" && leftTab === "chat" ? "text-zinc-900" : "text-zinc-400"
                    }`}
                >
                    <MessageSquareIcon size={16} />
                    Chat
                </button>
                <button
                    onClick={() => handleMobileTab("files")}
                    className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium cursor-pointer ${
                        mobilePanel === "sidebar" && leftTab === "files" ? "text-zinc-900" : "text-zinc-400"
                    }`}
                >
                    <FolderTreeIcon size={16} />
                    Files
                </button>
                <button
                    onClick={() => handleMobileTab("history")}
                    className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium cursor-pointer ${
                        mobilePanel === "sidebar" && leftTab === "history" ? "text-zinc-900" : "text-zinc-400"
                    }`}
                >
                    <HistoryIcon size={16} />
                    History
                </button>
                <button
                    onClick={() => handleMobileTab("preview")}
                    className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium cursor-pointer ${
                        mobilePanel === "preview" ? "text-zinc-900" : "text-zinc-400"
                    }`}
                >
                    <EyeIcon size={16} />
                    {showBuildDashboard ? "Build" : showCode ? "Editor" : "Preview"}
                </button>
            </nav>

            {publishUrl && <PublishModal publishUrl={publishUrl} onClose={() => setPublishUrl(null)} />}
            {diffTarget && (
                <DiffModal
                    projectId={activeProject._id}
                    version={diffTarget.version}
                    compareCurrent={diffTarget.compareCurrent}
                    onClose={() => setDiffTarget(null)}
                />
            )}
        </div>
    );
};

export default BuilderPage;
