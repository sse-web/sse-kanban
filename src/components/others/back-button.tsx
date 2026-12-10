"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  fallbackHref?: string;
  label?: string;
  iconOnly?: boolean;
  className?: string;
  title?: string;
}

export function BackButton({
  fallbackHref = "/",
  label = "Back",
  iconOnly = false,
  className = "",
  title = "Go back",
}: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined") {
      const historyIdx =
        typeof window.history.state?.idx === "number"
          ? window.history.state.idx
          : -1;
      const sameOriginReferrer =
        Boolean(document.referrer) &&
        document.referrer.startsWith(window.location.origin);

      if (historyIdx > 0 || (window.history.length > 1 && sameOriginReferrer)) {
        router.back();
        return;
      }
    }
    router.push(fallbackHref);
  };

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={handleBack}
        title={title}
        aria-label={title}
        className={
          className ||
          "inline-flex h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-slate-400/30 bg-white text-[#1c252e] transition hover:bg-[#f4f6f8]"
        }
      >
        <ArrowLeft className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      title={title}
      aria-label={title}
      className={
        className ||
        "inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-400/35 bg-white px-3 py-1.5 text-xs font-bold text-[#1c252e] transition hover:bg-[#f4f6f8]"
      }
    >
      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
