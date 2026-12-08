"use client";

import Link from "next/link";
import { ArrowLeft, Columns3, Compass } from "lucide-react";

export default function Error404() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_0%,rgba(0,167,111,0.08),transparent_42%),#ffffff] px-5 text-center text-[#1c252e]">
      <div className="mx-auto flex max-w-md flex-col items-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00a76f]/12 text-[#00a76f]">
          <Compass className="h-7 w-7" />
        </span>
        <span className="mt-5 rounded-full bg-[#f4f6f8] px-3 py-1 text-xs font-extrabold tracking-widest text-[#637381]">
          ERROR 404
        </span>
        <h1 className="mt-3 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-[#1c252e]">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#637381]">
          The Kanban board or page you&apos;re looking for doesn&apos;t exist or
          may have been removed.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1c252e] px-5 py-2.5 text-sm font-bold text-white no-underline shadow-sm transition hover:bg-[#00a76f]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to SSE Kanban
          </Link>
        </div>
        <div className="mt-10 inline-flex items-center gap-2 text-xs font-semibold text-[#919eab]">
          <Columns3 className="h-4 w-4 text-[#00a76f]" />
          SSE Kanban Workspace
        </div>
      </div>
    </div>
  );
}
