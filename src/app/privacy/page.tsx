import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Columns3, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy — SSE Kanban",
  description:
    "How SSE Kanban collects, uses, and protects your SSE Accounts SSO profile, boards, and optional GitHub App repository data.",
};

export default function PrivacyPolicyPage() {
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
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#1c252e] sm:text-3xl">
                Privacy Policy
              </h1>
              <p className="mt-0.5 text-xs font-semibold text-[#637381]">
                Last updated: December 8, 2026 · SSE Kanban (SSE World)
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              1. Information We Collect
            </h2>
            <p>
              When you sign in to <strong>SSE Kanban</strong> via{" "}
              <strong>SSE Accounts</strong> (OAuth 2.1 / OIDC), we receive and
              store your basic identity profile: user ID, display name, email
              address, username, avatar URL, and SSE role metadata. We do not
              store your password.
            </p>
            <p>
              We also store workspace data you create or collaborate on,
              including boards, topics, columns, tasks, subtasks, labels,
              attachments, comments, likes, and board collaborator invitations.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              2. GitHub App Integration Data
            </h2>
            <p>
              Connecting the optional <strong>SSE Kanban GitHub App</strong> is
              strictly opt-in. When you install the GitHub App and select
              specific repositories, we store your GitHub installation ID,
              account login, selected repository metadata, and synced issue
              content (title, body, labels, open/closed status, and issue URL).
            </p>
            <p>
              GitHub installation access tokens are generated on demand using
              our server-side private key, cached briefly in memory, and never
              exposed to browsers. We do not access source code or repositories
              you did not explicitly authorize. You can disconnect a repository
              anytime from the board menu or uninstall the app directly from
              your GitHub Settings.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              3. Board Visibility &amp; Public Profiles
            </h2>
            <p>
              Boards marked <strong>Public</strong> are viewable without login
              and are listed on your public profile URL (
              <code>/u/[username]</code>) in read-only mode. Boards marked{" "}
              <strong>Unlisted</strong> are viewable only via their direct link
              in read-only mode. Boards marked <strong>Private</strong> are
              accessible only to you and invited collaborators.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              4. Cookies, Real-Time Sync &amp; Third-Party Infrastructure
            </h2>
            <p>
              We use strictly necessary HTTP-only signed session cookies to keep
              you signed in and secure OAuth / GitHub setup flows. Real-time
              drag-and-drop previews and board sync events travel over encrypted
              WebSockets hosted on Render. We do not sell your data or run
              third-party ad trackers.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#454f5b]">
            <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              5. Your Controls &amp; Deletion
            </h2>
            <p>
              You can delete individual boards, delete all of your boards from
              the home workspace, disconnect linked GitHub repositories, or
              revoke SSE Kanban&apos;s OAuth access at any time from your SSE
              Accounts Connected Apps page.
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-400/20 pt-5 text-xs text-[#637381]">
            <span>© {new Date().getFullYear()} SSE World · SSE Kanban</span>
            <Link
              href="/terms"
              className="font-bold text-[#00a76f] hover:underline"
            >
              Read Terms &amp; Conditions →
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
