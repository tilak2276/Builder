import React, { useEffect, useState } from "react";
import LoginLeft from "../components/LoginLeft";
import ThemeToggle from "../components/ThemeToggle";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { EyeIcon, EyeOffIcon, Loader2Icon } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api/api";
import { useAppContext } from "../context/AppContext";

const OAUTH_ERROR_MESSAGES = {
    github_auth_failed: "GitHub sign-in failed or was cancelled. Please try again.",
    github_email_required: "A verified email address is required on your GitHub account.",
    oauth_not_configured: "GitHub sign-in is not configured on the server yet.",
};

const GitHubIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
);

const AuthPage = ({ mode }) => {
    const { login, register } = useAppContext();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const resetToken = searchParams.get("token") || "";
    const oauthError = searchParams.get("error") || "";
    const apiBaseUrl = (import.meta.env.VITE_BASE_URL || "").replace(/\/+$/, "");

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const isLogin = mode === "login";
    const isRegister = mode === "register";
    const isForgot = mode === "forgot";
    const isReset = mode === "reset";

    useEffect(() => {
        setError(oauthError ? OAUTH_ERROR_MESSAGES[oauthError] || "Sign-in failed. Please try again." : "");
        setNotice("");
    }, [mode, oauthError]);

    const eyebrow = isForgot
        ? "01 / Password recovery"
        : isReset
          ? "02 / New password"
          : isLogin
            ? "01 / Workspace access"
            : "01 / New account";

    const heading = isForgot
        ? "Reset your password"
        : isReset
          ? "Set a new password"
          : isLogin
            ? "Sign in to BuilderAI"
            : "Create your workspace";

    const subtitle = isForgot
        ? "Enter your account email and we will generate a one-time reset link."
        : isReset
          ? "Choose a new password of at least 6 characters for your account."
          : isLogin
            ? "Enter your credentials to open your saved projects and editor."
            : "Set up an account to generate and version React websites.";

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setNotice("");

        if (isReset) {
            if (!resetToken) {
                setError("Missing reset token. Please request a new reset link.");
                return;
            }
            if (password.length < 6) {
                setError("Password must be at least 6 characters");
                return;
            }
            if (password !== confirmPassword) {
                setError("Passwords do not match");
                return;
            }
        }

        setLoading(true);

        try {
            if (isLogin) {
                await login(email, password);
            } else if (isRegister) {
                await register(name, email, password);
            } else if (isForgot) {
                const { data } = await api.post("/api/auth/forgot-password", { email });
                setNotice(data.message);
                toast.success("Reset request processed");
            } else if (isReset) {
                const { data } = await api.post("/api/auth/reset-password", {
                    token: resetToken,
                    password,
                });
                toast.success(data.message || "Password updated");
                navigate("/login");
            }
        } catch (err) {
            setError(
                err?.response?.data?.error ||
                    err.message ||
                    (isLogin ? "Invalid email or password" : "Request failed")
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-[100dvh] bg-ink-950 flex text-bone-50 font-sans">
            {/* Left Panel - Drafting Studio + 3D Stage */}
            <LoginLeft />

            {/* Right Panel - Auth Form */}
            <div className="flex-1 flex flex-col justify-between p-6 sm:p-10">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 lg:hidden">
                        <img src="/logo.svg" alt="BuilderAI logo" className="brand-logo size-5" />
                        <span className="text-[16px] font-medium tracking-tight text-bone-50">
                            BuilderAI
                        </span>
                    </div>
                    <ThemeToggle className="ml-auto" />
                </div>

                <div className="w-full max-w-sm mx-auto my-auto py-8 studio-enter">
                    <div className="mb-8">
                        <p className="font-mono text-[11px] text-bone-400 mb-2">
                            {eyebrow}
                        </p>
                        <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-bone-50">
                            {heading}
                        </h1>
                        <p className="text-[14px] text-bone-300 mt-2 leading-relaxed">
                            {subtitle}
                        </p>
                    </div>

                    {error && (
                        <div className="mb-6 px-3.5 py-2.5 border border-[#dc2626]/30 bg-[#dc2626]/10 text-[var(--status-err-fg)] text-xs rounded-lg">
                            {error}
                        </div>
                    )}

                    {notice && (
                        <div className="mb-6 px-3.5 py-2.5 border border-[#16a34a]/30 bg-[#16a34a]/10 text-bone-50 text-xs rounded-lg leading-relaxed">
                            {notice}
                        </div>
                    )}

                    <form className="space-y-5" onSubmit={handleSubmit}>
                        {isRegister && (
                            <div>
                                <label
                                    htmlFor="auth-name"
                                    className="block text-[13px] font-medium text-bone-200 mb-1.5"
                                >
                                    Full name
                                </label>
                                <input
                                    id="auth-name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                    autoComplete="name"
                                    className="w-full h-10 px-3 rounded-lg border border-draft-line-strong bg-ink-900 focus:outline-none focus:border-bone-200/60 text-sm text-bone-50 placeholder:text-bone-400 transition-colors"
                                    placeholder="Ada Lovelace"
                                />
                            </div>
                        )}

                        {!isReset && (
                            <div>
                                <label
                                    htmlFor="auth-email"
                                    className="block text-[13px] font-medium text-bone-200 mb-1.5"
                                >
                                    Email address
                                </label>
                                <input
                                    id="auth-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    autoComplete="email"
                                    className="w-full h-10 px-3 rounded-lg border border-draft-line-strong bg-ink-900 focus:outline-none focus:border-bone-200/60 text-sm text-bone-50 placeholder:text-bone-400 transition-colors"
                                    placeholder="you@studio.com"
                                />
                            </div>
                        )}

                        {!isForgot && (
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <label
                                        htmlFor="auth-password"
                                        className="block text-[13px] font-medium text-bone-200"
                                    >
                                        {isReset ? "New password" : "Password"}
                                    </label>
                                    {isLogin && (
                                        <Link
                                            to="/forgot-password"
                                            className="text-xs text-bone-300 hover:text-bone-50 underline underline-offset-4 decoration-draft-line-strong hover:decoration-bone-50 transition-colors"
                                        >
                                            Forgot password?
                                        </Link>
                                    )}
                                </div>
                                <div className="relative">
                                    <input
                                        id="auth-password"
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        autoComplete={isLogin ? "current-password" : "new-password"}
                                        className="w-full h-10 px-3 pr-10 rounded-lg border border-draft-line-strong bg-ink-900 focus:outline-none focus:border-bone-200/60 text-sm text-bone-50 placeholder:text-bone-400 transition-colors"
                                        placeholder={isReset ? "At least 6 characters" : "Enter password"}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-bone-400 hover:text-bone-50 flex items-center justify-center cursor-pointer transition-colors"
                                    >
                                        {showPassword ? (
                                            <EyeOffIcon size={16} strokeWidth={1.5} />
                                        ) : (
                                            <EyeIcon size={16} strokeWidth={1.5} />
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}

                        {isReset && (
                            <div>
                                <label
                                    htmlFor="auth-confirm-password"
                                    className="block text-[13px] font-medium text-bone-200 mb-1.5"
                                >
                                    Confirm new password
                                </label>
                                <input
                                    id="auth-confirm-password"
                                    type={showPassword ? "text" : "password"}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                    autoComplete="new-password"
                                    className="w-full h-10 px-3 rounded-lg border border-draft-line-strong bg-ink-900 focus:outline-none focus:border-bone-200/60 text-sm text-bone-50 placeholder:text-bone-400 transition-colors"
                                    placeholder="Re-enter new password"
                                />
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-10 bg-ember-500 hover:bg-ember-600 active:scale-[0.99] text-white text-sm font-medium disabled:opacity-45 flex items-center justify-center gap-2 cursor-pointer mt-2 rounded-lg transition-[background-color,transform,opacity]"
                        >
                            {loading && (
                                <Loader2Icon
                                    size={15}
                                    strokeWidth={1.5}
                                    className="animate-spin"
                                />
                            )}
                            {isForgot
                                ? "Send reset link"
                                : isReset
                                  ? "Update password"
                                  : isLogin
                                    ? "Sign in"
                                    : "Create account"}
                        </button>
                    </form>

                    {(isLogin || isRegister) && (
                        <div className="mt-5">
                            <div className="flex items-center gap-3 mb-4">
                                <span className="h-px flex-1 bg-draft-line" />
                                <span className="font-mono text-[10.5px] text-bone-400">or</span>
                                <span className="h-px flex-1 bg-draft-line" />
                            </div>
                            <a
                                href={`${apiBaseUrl}/api/auth/github`}
                                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg border border-draft-line-strong bg-ink-900 hover:bg-ink-850 text-sm font-medium text-bone-50 active:scale-[0.99] transition-[background-color,transform]"
                            >
                                <GitHubIcon />
                                <span>Continue with GitHub</span>
                            </a>
                        </div>
                    )}

                    <p className="text-[13px] text-bone-300 mt-8 pt-6 border-t border-draft-line">
                        {isLogin ? (
                            <>
                                New to BuilderAI?{" "}
                                <Link
                                    to="/register"
                                    className="text-bone-50 font-medium underline underline-offset-4 decoration-draft-line-strong hover:decoration-bone-50"
                                >
                                    Create an account
                                </Link>
                            </>
                        ) : isRegister ? (
                            <>
                                Already have an account?{" "}
                                <Link
                                    to="/login"
                                    className="text-bone-50 font-medium underline underline-offset-4 decoration-draft-line-strong hover:decoration-bone-50"
                                >
                                    Sign in
                                </Link>
                            </>
                        ) : (
                            <>
                                Remember your password?{" "}
                                <Link
                                    to="/login"
                                    className="text-bone-50 font-medium underline underline-offset-4 decoration-draft-line-strong hover:decoration-bone-50"
                                >
                                    Back to sign in
                                </Link>
                            </>
                        )}
                    </p>
                </div>

                <div className="hidden lg:block h-4" />
            </div>
        </div>
    );
};

export default AuthPage;
