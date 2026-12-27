import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";

export default function Forbidden() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-5 text-center text-[#1c252e]">
      <div className="mx-auto flex max-w-md flex-col items-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffab00]/15 text-[#b76e00]">
          <ShieldAlert className="h-7 w-7" />
        </span>
        <span className="mt-5 rounded-full bg-[#f4f6f8] px-3 py-1 text-xs font-extrabold tracking-widest text-[#637381]">
          ERROR 403
        </span>
        <h1 className="mt-3 font-[family-name:var(--font-heading)] text-3xl font-extrabold text-[#1c252e]">
          Access forbidden
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#637381]">
          Your SSE Account does not have permission to view this Kanban board.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1c252e] px-5 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-[#00a76f]"
        >
          <ArrowLeft className="h-4 w-4" />
          Return Home
        </Link>
      </div>
    </div>
  );
}
