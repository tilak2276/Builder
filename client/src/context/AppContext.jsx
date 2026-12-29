import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import api from "../api/api";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

const AppContext = createContext(undefined);

export function AppContextProvider({ children }) {
    const navigate = useNavigate();

    // Theme State
    const [theme, setTheme] = useState(() => {
        try {
            return localStorage.getItem("builderai-theme") === "light" ? "light" : "dark";
        } catch {
            return "dark";
        }
    });

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = theme === "light" ? "#f6f4f0" : "#0c0d10";
        try {
            localStorage.setItem("builderai-theme", theme);
        } catch {
            // ignore storage quota / privacy mode errors
        }
    }, [theme]);

    const toggleTheme = useCallback(() => {
        setTheme((prev) => (prev === "dark" ? "light" : "dark"));
    }, []);

    // Auth States
    const [user, setUser] = useState(null);
    const [loadingUser, setLoadingUser] = useState(true);

    // States
    const [projects, setProjects] = useState([]);
    const [loadingProjects, setLoadingProjects] = useState(true);
    const [activeProject, setActiveProject] = useState(null);
    const [loadingActiveProject, setLoadingActiveProject] = useState(true);
    const [chatLoading, setChatLoading] = useState(false);
    const [generatingProject, setGeneratingProject] = useState(false);
    const [activeFile, setActiveFile] = useState("/App.js");
    const [showCode, setShowCode] = useState(false);
    const [repairingFile, setRepairingFile] = useState(null);
    const [cancelling, setCancelling] = useState(false);

    // Auth Actions
    const checkSession = async () => {
        try {
            const { data } = await api.get("/api/auth/me");
            setUser(data.user);
        } catch {
            setUser(null);
        } finally {
            setLoadingUser(false);
        }
    };

    useEffect(() => {
        checkSession();
    }, []);

    const login = async (email, password) => {
        try {
            const { data } = await api.post("/api/auth/login", { email, password });
            setUser(data.user);
            toast.success("Welcome back!");
            navigate("/");
        } catch (err) {
            console.error("Login failed:", err);
            const errMsg = err?.response?.data?.error || "Invalid email or password";
            toast.error(errMsg);
            throw new Error(errMsg);
        }
    };

    const register = async (name, email, password) => {
        try {
            const { data } = await api.post("/api/auth/register", { name, email, password });
            setUser(data.user);
            toast.success("Account created successfully!");
            navigate("/");
        } catch (err) {
            console.error("Registration failed:", err);
            const errMsg = err?.response?.data?.error || "Registration failed";
            toast.error(errMsg);
            throw new Error(errMsg);
        }
    };

    const logout = async () => {
        cancelPendingSave();
        try {
            await api.post("/api/auth/logout");
            setUser(null);
            setProjects([]);
            setActiveProject(null);
            toast.success("Logged out successfully");
            navigate("/login");
        } catch (err) {
            console.error("Logout failed:", err);
            toast.error("Logout failed");
        }
    };

    // Projects Actions
    const loadProjects = useCallback(async () => {
        if (!user) return;
        try {
            const { data } = await api.get("/api/projects");
            setProjects(data);
        } catch (err) {
            console.error("Failed to list projects:", err);
            toast.error("Failed to load projects list");
        } finally {
            setLoadingProjects(false);
        }
    }, [user]);

    const applyActiveFileFallback = useCallback((filesObj) => {
        const files = Object.keys(filesObj || {});
        if (files.length === 0) return;
        setActiveFile((prev) => {
            if (files.includes(prev)) return prev;
            if (files.includes("/App.js")) return "/App.js";
            return files[0];
        });
    }, []);

    const loadProject = useCallback(
        async (id, silent = false) => {
            if (!user) return;
            if (!silent) setLoadingActiveProject(true);
            try {
                const { data } = await api.get(`/api/projects/${id}`);
                setActiveProject(data);
                applyActiveFileFallback(data.files);
            } catch (err) {
                console.error("Failed to load project:", err);
                if (!silent) {
                    toast.error("Failed to load project details");
                    navigate("/");
                }
            } finally {
                if (!silent) setLoadingActiveProject(false);
            }
        },
        [user, navigate, applyActiveFileFallback],
    );

    const activeProjectId = activeProject?._id;
    const isStreaming = activeProject?.status === "pending" || activeProject?.status === "generating";
    const isRevising = activeProject?.status === "revising";

    // Real-time Server-Sent Events subscription while project is pending or generating.
    // Depends on the boolean `isStreaming` so `pending` -> `generating` keeps the same stream open.
    useEffect(() => {
        if (!activeProjectId || !user) return;

        if (!isStreaming && !isRevising) {
            setChatLoading(false);
            setRepairingFile(null);
            return;
        }

        setChatLoading(true);
        if (!isStreaming) {
            return;
        }

        const baseUrl = import.meta.env.VITE_BASE_URL || "";
        const streamUrl = `${baseUrl}/api/projects/${activeProjectId}/stream`;
        const es = new EventSource(streamUrl, { withCredentials: true });
        let fallbackInterval = null;

        const startFallbackPolling = () => {
            if (fallbackInterval) return;
            fallbackInterval = setInterval(() => {
                loadProject(activeProjectId, true);
            }, 3000);
        };

        es.addEventListener("snapshot", (e) => {
            const { project } = JSON.parse(e.data);
            if (project) {
                setActiveProject(project);
                applyActiveFileFallback(project.files);
            }
        });

        es.addEventListener("plan", (e) => {
            const { name, status, filesPlanned, message } = JSON.parse(e.data);
            setActiveProject((prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    name,
                    status,
                    filesPlanned,
                    messages: message ? [...(prev.messages || []), message] : prev.messages,
                };
            });
        });

        es.addEventListener("file_start", (e) => {
            const { path } = JSON.parse(e.data);
            setActiveProject((prev) => (prev ? { ...prev, currentFile: path } : prev));
        });

        es.addEventListener("file_repair", (e) => {
            const { path, attempt, error } = JSON.parse(e.data);
            setRepairingFile({ path, attempt, error });
        });

        es.addEventListener("file_complete", (e) => {
            const { path, code, message } = JSON.parse(e.data);
            setRepairingFile((prev) => (prev?.path === path ? null : prev));
            setActiveProject((prev) => {
                if (!prev) return prev;
                const nextGenerated = prev.filesGenerated?.includes(path)
                    ? prev.filesGenerated
                    : [...(prev.filesGenerated || []), path];
                return {
                    ...prev,
                    currentFile: null,
                    files: { ...(prev.files || {}), [path]: code },
                    filesGenerated: nextGenerated,
                    messages: message ? [...(prev.messages || []), message] : prev.messages,
                };
            });
        });

        es.addEventListener("done", (e) => {
            const { project } = JSON.parse(e.data);
            setRepairingFile(null);
            setChatLoading(false);
            if (project) {
                setActiveProject(project);
                applyActiveFileFallback(project.files);
            }
            es.close();
        });

        es.addEventListener("failed", (e) => {
            const { project } = JSON.parse(e.data);
            setRepairingFile(null);
            setChatLoading(false);
            if (project) {
                setActiveProject(project);
            }
            es.close();
        });

        es.addEventListener("cancelled", (e) => {
            const { project } = JSON.parse(e.data);
            setRepairingFile(null);
            setChatLoading(false);
            if (project) {
                setActiveProject(project);
            }
            es.close();
        });

        es.onerror = () => {
            // Fall back to gentle polling if SSE drops temporarily
            startFallbackPolling();
        };

        return () => {
            es.close();
            if (fallbackInterval) clearInterval(fallbackInterval);
        };
    }, [activeProjectId, isStreaming, isRevising, loadProject, user, applyActiveFileFallback]);

    const handleGenerate = useCallback(
        async (prompt) => {
            if (!user) return;

            setGeneratingProject(true);
            try {
                const { data } = await api.post("/api/projects", { prompt });
                toast.success("AI Agent is planning structure...");
                navigate(`/builder/${data._id}`);
            } catch (err) {
                console.error("Failed to generate project:", err);
                toast.error(err?.response?.data?.error || "Failed to generate project");
            } finally {
                setGeneratingProject(false);
            }
        },
        [navigate, user],
    );

    const handleCancelGeneration = useCallback(
        async (id) => {
            const projectId = id || activeProject?._id;
            if (!projectId || !user) return;
            setCancelling(true);
            try {
                const { data } = await api.post(`/api/projects/${projectId}/cancel`);
                if (data.project) {
                    setActiveProject(data.project);
                }
                setRepairingFile(null);
                setChatLoading(false);
                toast.success("Generation cancelled");
            } catch (err) {
                console.error("Failed to cancel generation:", err);
                toast.error(err?.response?.data?.error || "Failed to cancel generation");
            } finally {
                setCancelling(false);
            }
        },
        [activeProject?._id, user],
    );

    const handleDelete = useCallback(
        async (id) => {
            if (!user) return;

            try {
                await api.delete(`/api/projects/${id}`);
                setProjects((prev) => prev.filter((p) => p._id !== id));
                toast.success("Project deleted successfully");
            } catch (err) {
                console.error("Failed to delete project:", err);
                toast.error("Failed to delete project");
            }
        },
        [user],
    );

    const saveTimerRef = useRef(null);
    const pendingSaveRef = useRef(null);

    const cancelPendingSave = useCallback(() => {
        if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
        }
        pendingSaveRef.current = null;
    }, []);

    const flushPendingSave = useCallback(() => {
        if (!pendingSaveRef.current) return;
        const { files, id, expectedVersion } = pendingSaveRef.current;
        cancelPendingSave();
        api.put(`/api/projects/${id}/files`, { files, expectedVersion }).catch((err) => {
            console.error("Failed to auto-save files:", err);
            toast.error(err?.response?.data?.error || "Failed to save code modifications");
        });
    }, [cancelPendingSave]);

    const flushPendingSaveRef = useRef(flushPendingSave);
    useEffect(() => {
        flushPendingSaveRef.current = flushPendingSave;
    }, [flushPendingSave]);

    useEffect(() => () => flushPendingSaveRef.current(), []);

    const handleChat = useCallback(
        async (prompt) => {
            if (!activeProject || !user) return;
            // Drop any queued manual edit save so it cannot overwrite the newer AI revision
            cancelPendingSave();
            setChatLoading(true);
            try {
                const { data } = await api.post(`/api/projects/${activeProject._id}/chat`, { prompt });
                setActiveProject(data);
                applyActiveFileFallback(data.files);
                if (data.errors && data.errors.length > 0) {
                    toast.error(`${data.errors.length} revision issue(s) reported`);
                } else {
                    toast.success(`Updated to version ${data.version}`);
                }
            } catch (err) {
                console.error("Revision request failed:", err);
                toast.error(err?.response?.data?.error || "Revision request failed");
            } finally {
                setChatLoading(false);
            }
        },
        [activeProject, user, applyActiveFileFallback, cancelPendingSave],
    );

    const handleRollback = useCallback(
        async (version) => {
            if (!activeProject || !user) return;
            cancelPendingSave();
            try {
                const { data } = await api.post(`/api/projects/${activeProject._id}/versions/${version}/rollback`);
                setActiveProject(data);
                applyActiveFileFallback(data.files);
                toast.success(`Restored v${version} as v${data.version}`);
                return data;
            } catch (err) {
                console.error("Rollback failed:", err);
                toast.error(err?.response?.data?.error || "Rollback failed");
                return null;
            }
        },
        [activeProject, user, applyActiveFileFallback, cancelPendingSave],
    );

    const updateProjectFiles = useCallback(
        async (files) => {
            if (!activeProject || !user) return;
            pendingSaveRef.current = {
                files,
                id: activeProject._id,
                expectedVersion: activeProject.version,
            };
            if (saveTimerRef.current) {
                clearTimeout(saveTimerRef.current);
            }
            saveTimerRef.current = setTimeout(flushPendingSave, 1000);
        },
        [activeProject, user, flushPendingSave],
    );

    return (
        <AppContext.Provider
            value={{
                theme,
                toggleTheme,
                user,
                loadingUser,
                login,
                register,
                projects,
                loadingProjects,
                activeProject,
                loadingActiveProject,
                chatLoading,
                generatingProject,
                activeFile,
                showCode,
                repairingFile,
                cancelling,
                setActiveFile,
                setShowCode,
                loadProjects,
                loadProject,
                handleGenerate,
                handleCancelGeneration,
                handleDelete,
                handleRollback,
                logout,
                updateProjectFiles,
                handleChat,
            }}
        >
            {children}
        </AppContext.Provider>
    );
}

export function useAppContext() {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error("useAppContext must be used within an AppContextProvider");
    }
    return context;
}
