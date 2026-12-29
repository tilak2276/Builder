import React from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { useAppContext } from "../context/AppContext";

const ThemeToggle = ({ className = "" }) => {
    const { theme, toggleTheme } = useAppContext();
    const isDark = theme === "dark";

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Light mode" : "Dark mode"}
            className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border border-draft-line bg-ink-900 text-bone-300 hover:border-draft-line-strong hover:text-bone-50 active:scale-[0.97] transition-[background-color,border-color,color,transform] cursor-pointer shrink-0 ${className}`}
        >
            {isDark ? (
                <SunIcon size={14} strokeWidth={1.5} />
            ) : (
                <MoonIcon size={14} strokeWidth={1.5} />
            )}
        </button>
    );
};

export default ThemeToggle;
