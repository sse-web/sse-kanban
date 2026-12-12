"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  BadgeCheck,
  Columns3,
  ExternalLink,
  Globe,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { getUserSession } from "@/context/session";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "U";
}

export function UserAvatarMenu({
  className = "",
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md";
}) {
  const { user, signOut } = getUserSession();
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [user?.image]);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(268, window.innerWidth - 24);
    const left = Math.max(
      12,
      Math.min(rect.right - width, window.innerWidth - width - 12)
    );
    setCoords({
      top: rect.bottom + 8,
      left,
      width,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  if (!user) return null;

  const accountsUrl = (
    process.env.NEXT_PUBLIC_SSE_ACCOUNTS_URL || "https://sse-account.vercel.app"
  ).replace(/\/+$/, "");

  const dimCls =
    size === "sm" ? "h-8.5 w-8.5" : "h-9 w-9 sm:h-9.5 sm:w-9.5";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Account menu for ${user.name}`}
        aria-expanded={open}
        title={user.name}
        className={cn(
          "relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 bg-[#f4f6f8] transition focus:outline-none",
          dimCls,
          open
            ? "border-[#00a76f] ring-3 ring-[#00a76f]/20"
            : "border-slate-400/35 hover:border-[#00a76f]/70",
          className
        )}
      >
        {user.image && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt={user.name}
            onError={() => setImgFailed(true)}
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          <span className="inline-flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-[#1c252e] to-[#007867] text-xs font-extrabold text-white">
            {getInitials(user.name)}
          </span>
        )}
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[1200] overflow-hidden rounded-2xl border border-slate-400/25 bg-white text-[#1c252e] shadow-[0_20px_54px_-12px_rgba(28,37,46,0.24)]"
          >
            <div className="flex items-center gap-3 border-b border-slate-400/20 bg-[#f9fafb] px-4 py-3.5">
              {user.image && !imgFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={user.name}
                  onError={() => setImgFailed(true)}
                  className="h-10 w-10 shrink-0 rounded-full border border-slate-400/25 object-cover"
                />
              ) : (
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1c252e] to-[#007867] text-xs font-extrabold text-white">
                  {getInitials(user.name)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate font-[family-name:var(--font-heading)] text-sm font-extrabold text-[#1c252e]">
                    {user.name}
                  </span>
                  {user.verified && (
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#00a76f]" />
                  )}
                </div>
                <div className="truncate text-[0.72rem] font-semibold text-[#637381]">
                  {user.username ? `@${user.username}` : user.email}
                </div>
                {user.username && user.email && (
                  <div className="truncate text-[0.68rem] text-[#919eab]">
                    {user.email}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-0.5 p-2">
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#1c252e] no-underline transition hover:bg-[#f4f6f8] hover:text-[#007867]"
              >
                <Columns3 className="h-4 w-4 text-[#00a76f]" />
                <span>My Kanban Boards</span>
              </Link>

              {user.username && (
                <Link
                  href={`/u/${encodeURIComponent(user.username)}`}
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#1c252e] no-underline transition hover:bg-[#f4f6f8] hover:text-[#007867]"
                >
                  <Globe className="h-4 w-4 text-[#00b8d9]" />
                  <span className="truncate">
                    Public Profile (/u/{user.username})
                  </span>
                </Link>
              )}

              <a
                href={`${accountsUrl}/account`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#1c252e] no-underline transition hover:bg-[#f4f6f8] hover:text-[#007867]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#8e33ff]" />
                  <span>Manage SSE Account</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-[#919eab]" />
              </a>
            </div>

            <div className="border-t border-slate-400/20 p-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  void signOut();
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#b71d18] transition hover:bg-[#ff5630]/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
