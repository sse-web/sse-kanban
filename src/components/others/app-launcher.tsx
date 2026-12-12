"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  ExternalLink,
  LayoutGrid,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface LauncherAppItem {
  id: string;
  name: string;
  href: string;
  domain: string;
  description: string;
  badge: string | null;
  icon: string | null;
  iconKind: "svg" | "url" | "text";
  accent: string;
}

interface LauncherAppsResponse {
  apps: LauncherAppItem[];
  totalCount: number;
  accountsUrl: string;
  directoryUrl: string;
  source: "sse-accounts" | "fallback";
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "APP";
}

function AppTileIcon({ app }: { app: LauncherAppItem }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (app.iconKind === "svg" && app.icon) {
    return (
      <div
        className="flex h-10 w-10 items-center justify-center rounded-xl p-2 [&>svg]:h-full [&>svg]:w-full"
        style={{
          backgroundColor: `${app.accent}18`,
          color: app.accent,
          border: `1px solid ${app.accent}38`,
        }}
        dangerouslySetInnerHTML={{ __html: app.icon }}
      />
    );
  }

  if (app.iconKind === "url" && app.icon && !imgFailed) {
    return (
      <div
        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl p-1.5"
        style={{
          backgroundColor: `${app.accent}14`,
          border: `1px solid ${app.accent}30`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={app.icon}
          alt={app.name}
          onError={() => setImgFailed(true)}
          className="h-full w-full rounded-lg object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className="flex h-10 w-10 items-center justify-center rounded-xl text-xs font-extrabold tracking-tight"
      style={{
        backgroundColor: `${app.accent}18`,
        color: app.accent,
        border: `1px solid ${app.accent}38`,
      }}
    >
      {app.iconKind === "text" && app.icon ? app.icon : getInitials(app.name)}
    </div>
  );
}

export function AppLauncher({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<LauncherAppsResponse | null>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const fetchedOnceRef = useRef(false);

  const loadApps = useCallback(async (fresh = false) => {
    setLoading(true);
    try {
      const res = await fetch(
        fresh ? "/api/launcher-apps?fresh=1" : "/api/launcher-apps",
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = (await res.json()) as LauncherAppsResponse;
        setData(json);
        fetchedOnceRef.current = true;
      }
    } catch {
      /* keep prior data if offline */
    } finally {
      setLoading(false);
    }
  }, []);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(324, window.innerWidth - 24);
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
    if (!fetchedOnceRef.current) {
      void loadApps(false);
    }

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
  }, [open, updatePosition, loadApps]);

  const currentHost =
    typeof window !== "undefined"
      ? window.location.hostname.replace(/^www\./i, "").toLowerCase()
      : "";

  const directoryUrl =
    data?.directoryUrl || "https://sse-account.vercel.app/apps";
  const apps = data?.apps || [];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open SSE App Launcher"
        aria-expanded={open}
        title="SSE Apps"
        className={cn(
          "inline-flex h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border transition sm:h-9 sm:w-9",
          open
            ? "border-[#00a76f] bg-[#00a76f]/10 text-[#007867] ring-2 ring-[#00a76f]/20"
            : "border-slate-400/35 bg-white text-[#1c252e] hover:border-[#00a76f]/60 hover:bg-[#f4f6f8] hover:text-[#007867]",
          className
        )}
      >
        <LayoutGrid className="h-4 w-4" />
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
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-400/20 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="font-[family-name:var(--font-heading)] text-xs font-extrabold tracking-tight text-[#1c252e]">
                  SSE Apps
                </span>
                {data && (
                  <span className="rounded-md bg-[#00a76f]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#007867]">
                    {apps.length}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void loadApps(true)}
                title="Refresh apps from SSE Accounts"
                className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1 text-[#637381] transition hover:bg-[#f4f6f8] hover:text-[#007867] disabled:opacity-45"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            {/* 3-Column App Grid (Up to 6 Pinned Studio Apps) */}
            <div className="p-3">
              {loading && apps.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-[#637381]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#00a76f]" />
                  Loading apps...
                </div>
              ) : apps.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#637381]">
                  No launcher apps configured yet.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {apps.map((app) => {
                    const isCurrent =
                      Boolean(currentHost) &&
                      app.domain.toLowerCase() === currentHost;
                    return (
                      <a
                        key={app.id}
                        href={app.href}
                        target={isCurrent ? undefined : "_blank"}
                        rel={isCurrent ? undefined : "noopener noreferrer"}
                        title={app.description || app.name}
                        onClick={() => setOpen(false)}
                        className={`group relative flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center no-underline transition ${
                          isCurrent
                            ? "border-[#00a76f]/45 bg-[#00a76f]/8"
                            : "border-transparent hover:border-slate-400/30 hover:bg-[#f4f6f8]"
                        }`}
                      >
                        <AppTileIcon app={app} />
                        <span className="w-full truncate text-[11px] font-bold text-[#1c252e] group-hover:text-[#007867]">
                          {app.name}
                        </span>
                        {isCurrent ? (
                          <span className="rounded bg-[#00a76f]/15 px-1.5 py-0.5 text-[8px] font-extrabold uppercase text-[#007867]">
                            Here
                          </span>
                        ) : app.badge ? (
                          <span className="max-w-full truncate rounded bg-[#f4f6f8] px-1.5 py-0.5 text-[8px] font-bold uppercase text-[#637381]">
                            {app.badge}
                          </span>
                        ) : null}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer: More Apps -> SSE Accounts Public /apps Directory */}
            <div className="border-t border-slate-400/20 bg-[#f9fafb] p-2.5">
              <a
                href={directoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-400/30 bg-white py-2 text-xs font-bold text-[#1c252e] no-underline transition hover:border-[#00a76f]/60 hover:bg-[#00a76f]/6 hover:text-[#007867]"
              >
                <span>More Apps</span>
                {data && data.totalCount > apps.length ? (
                  <span className="font-mono text-[10px] text-[#637381]">
                    ({data.totalCount})
                  </span>
                ) : null}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <div className="mt-1.5 flex items-center justify-center">
                <a
                  href={data?.accountsUrl || "https://sse-account.vercel.app"}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#637381] no-underline hover:text-[#007867]"
                >
                  <span>Powered by SSE Accounts</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
