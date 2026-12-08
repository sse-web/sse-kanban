"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";

export default function Error500() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_0%,rgba(255,86,48,0.08),transparent_42%),#ffffff] px-5 text-center text-[#1c252e]">
      <div className="mx-auto flex max-w-md flex-col items-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ff5630]/12 text-[#ff5630]">
          <AlertTriangle className="h-7 w-7" />
        </span>
        <span className="mt-5 rounded-full bg-[#f4f6f8] px-3 py-1 text-xs font-extrabold tracking-widest text-[#637381]">
          ERROR 500
        </span>
        <h1 className="mt-3 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-[#1c252e]">
          Internal server error
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#637381]">
          Something went wrong while loading this workspace. Please try again or
          return home.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-400/35 bg-white px-4 py-2.5 text-sm font-bold text-[#1c252e] transition hover:bg-[#f4f6f8]"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1c252e] px-5 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-[#00a76f]"
          >
            <ArrowLeft className="h-4 w-4" />
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
