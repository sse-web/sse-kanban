import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Columns3, FileText } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms & Conditions — SSE Kanban",
  description:
    "Terms and conditions governing use of SSE Kanban, SSE Accounts SSO, collaborative boards, and the GitHub App integration.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_12%_0%,rgba(0,167,111,0.08),transparent_36%),#ffffff] text-[#1c252e]">
      <header className="sticky top-0 z-30 border-b border-slate-400/20 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 no-underline"
          >
            <span className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#00a76f] to-[#007867] text-white">
              <Columns3 className="h-4 w-4" />
            </span>
            <span className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              SSE Kanban
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-slate-400/35 bg-white px-3 py-1.5 text-xs font-bold text-[#1c252e] no-underline hover:bg-[#f4f6f8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <article className="space-y-7 rounded-3xl border border-slate-400/25 bg-white p-6 shadow-[0_12px_28px_-18px_rgba(28,37,46,0.2)] sm:p-10">
          <div className="flex items-center gap-3.5 border-b border-slate-400/20 pb-6">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00a76f]/12 text-[#00a76f]">
              <FileText className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#1c252e] sm:text-3xl">
                Terms &amp; Conditions
              </h1>
              <p className="mt-0.5 text-xs font-semibold text-[#637381]">
                Last updated: December 8, 2026 · SSE Kanban (SSE World)
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing or using <strong>SSE Kanban</strong>, signing in via{" "}
              <strong>SSE Accounts</strong>, or installing our GitHub App, you
              agree to these Terms &amp; Conditions and our{" "}
              <Link href="/privacy" className="font-semibold text-[#00a76f] underline">
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              2. Accounts, Boards &amp; Collaborators
            </h2>
            <p>
              Board owners are responsible for managing visibility settings (
              <strong>Public</strong>, <strong>Unlisted</strong>, or{" "}
              <strong>Private</strong>) and collaborator invitations. Do not
              publish sensitive credentials, private API keys, or confidential
              personal data on Public or Unlisted boards.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              3. GitHub App Integration
            </h2>
            <p>
              When you link a GitHub repository to a board or topic, you confirm
              that you have permission to grant the SSE Kanban GitHub App access
              to that repository&apos;s issues. If you enable two-way sync, edits
              or column moves made by invited collaborators on the board may
              update or close issues on GitHub. You are responsible for ensuring
              linked private repositories are not exposed on Public boards if
              their issues are confidential.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              4. Acceptable Use
            </h2>
            <p>
              Abusing API endpoints, attempting unauthorized access to private
              boards, spamming webhooks or WebSocket connections, or uploading
              malicious content is prohibited and may result in suspension of
              your SSE Account across SSE services.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              5. Service Availability &amp; Disclaimers
            </h2>
            <p>
              SSE Kanban is provided &ldquo;as is&rdquo; without warranties of
              uninterrupted uptime or guaranteed data preservation. Please keep
              backups of critical project data and rely on GitHub as the source
              of truth for repository issues.
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-400/20 pt-5 text-xs text-[#637381]">
            <span>© {new Date().getFullYear()} SSE World · SSE Kanban</span>
            <Link
              href="/privacy"
              className="font-bold text-[#00a76f] hover:underline"
            >
              Read Privacy Policy →
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
