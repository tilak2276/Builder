import React, { useEffect, useRef, useState } from "react";
import { LogOutIcon } from "lucide-react";
import { useAppContext } from "../context/AppContext";

const ProfileMenu = () => {
    const { user, logout } = useAppContext();
    const [open, setOpen] = useState(false);
    const [avatarError, setAvatarError] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        setAvatarError(false);
    }, [user?.avatar]);

    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === "Escape") setOpen(false);
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open]);

    const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

    return (
        <div ref={menuRef} className="relative shrink-0">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={open}
                title={user?.name || user?.email || "Account"}
                className="h-8 w-8 rounded-full bg-amber-400 text-[#171614] text-xs font-semibold inline-flex items-center justify-center overflow-hidden hover:brightness-95 active:scale-[0.96] transition-[filter,transform,box-shadow] cursor-pointer ring-offset-2 ring-offset-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500"
            >
                {user?.avatar && !avatarError ? (
                    <img
                        src={user.avatar}
                        alt={user?.name || "Profile"}
                        className="h-full w-full object-cover"
                        onError={() => setAvatarError(true)}
                    />
                ) : (
                    initial
                )}
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-draft-line-strong bg-ink-900 shadow-lg py-1.5 z-50"
                >
                    {(user?.name || user?.email) && (
                        <div className="px-3.5 py-2.5 border-b border-draft-line">
                            {user?.name && (
                                <p className="text-xs font-medium text-bone-50 truncate">
                                    {user.name}
                                </p>
                            )}
                            {user?.email && (
                                <p className="text-[11px] text-bone-400 truncate mt-0.5">
                                    {user.email}
                                </p>
                            )}
                        </div>
                    )}

                    <div className="p-1">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                logout();
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-bone-200 hover:bg-ink-850 hover:text-bone-50 transition-colors cursor-pointer"
                        >
                            <LogOutIcon size={14} strokeWidth={1.5} />
                            <span>Sign out</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProfileMenu;
