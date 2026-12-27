"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Circle,
  Columns3,
  Globe,
  Layers,
  LogIn,
  Search,
  UserX,
} from "lucide-react";
import { getUserSession } from "@/context/session";
import { AppLauncher } from "@/components/others/app-launcher";
import { BackButton } from "@/components/others/back-button";
import { UserAvatarMenu } from "@/components/others/user-avatar-menu";

interface PublicProfileData {
  name: string;
  username: string;
  bio: string | null;
  image: string | null;
  role: string;
  verified: boolean;
}

interface PublicBoardItem {
  id: string;
  title: string;
  description: string;
  type: "board" | "topic";
  visibility: "public";
  topicCount: number;
  columnCount: number;
  taskCount: number;
  completedTaskCount?: number;
  incompleteTaskCount?: number;
  updatedAt: string;
  url: string;
}

export default function PublicUserBoardsPage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params?.username || "");
  const { user, signIn } = getUserSession();

  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [boards, setBoards] = useState<PublicBoardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    setNotFound(false);
    fetch(`/api/u/${encodeURIComponent(username)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = (await res.json()) as {
          profile?: PublicProfileData;
          boards?: PublicBoardItem[];
        };
        setProfile(data.profile || null);
        setBoards(Array.isArray(data.boards) ? data.boards : []);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [username]);

  const filteredBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        (b.description || "").toLowerCase().includes(q)
    );
  }, [boards, query]);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_12%_0%,rgba(0,167,111,0.08),transparent_36%),#ffffff] text-[#1c252e]">
      <header className="sticky top-0 z-30 border-b border-slate-400/20 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 no-underline"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#00a76f] to-[#007867] text-white shadow-[0_8px_18px_-4px_rgba(0,167,111,0.42)]">
              <Columns3 className="h-[18px] w-[18px]" />
            </span>
            <span className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1c252e]">
              SSE Kanban
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <AppLauncher />
            <BackButton
              fallbackHref="/"
              label="Back"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-400/35 bg-white px-3.5 py-2 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
            />
            {user ? (
              <UserAvatarMenu size="sm" />
            ) : (
              <button
                type="button"
                onClick={() => signIn(`/u/${encodeURIComponent(username)}`)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#1c252e] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#00a76f]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-5">
        {loading ? (
          <div className="space-y-5">
            <div className="h-32 animate-pulse rounded-3xl bg-[#f4f6f8]" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl bg-[#f4f6f8]" />
              ))}
            </div>
          </div>
        ) : notFound || !profile ? (
          <div className="mx-auto mt-12 flex max-w-md flex-col items-center gap-3 rounded-3xl border border-dashed border-slate-400/35 bg-[#f9fafb] p-10 text-center">
            <UserX className="h-10 w-10 text-[#919eab]" />
            <h1 className="font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#1c252e]">
              User @{username} not found
            </h1>
            <p className="text-xs leading-relaxed text-[#637381]">
              We couldn&apos;t find a public SSE Accounts profile or public
              Kanban boards for <strong>@{username}</strong>.
            </p>
            <Link
              href="/"
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#1c252e] px-4 py-2 text-xs font-bold text-white no-underline hover:bg-[#00a76f]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to SSE Kanban
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Profile Card */}
            <section className="flex flex-col justify-between gap-5 rounded-3xl border border-slate-400/25 bg-white p-6 shadow-[0_12px_28px_-18px_rgba(28,37,46,0.2)] sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {profile.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.image}
                    alt={profile.name}
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-sm"
                  />
                ) : (
                  <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#1c252e] font-[family-name:var(--font-heading)] text-xl font-extrabold text-white">
                    {profile.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h1 className="font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#1c252e] sm:text-2xl">
                      {profile.name}
                    </h1>
                    {profile.verified && (
                      <BadgeCheck className="h-5 w-5 shrink-0 text-[#00a76f]" />
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#637381]">
                    @{profile.username} · {boards.length} Public Board
                    {boards.length === 1 ? "" : "s"}
                  </div>
                  {profile.bio && (
                    <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#637381]">
                      {profile.bio}
                    </p>
                  )}
                </div>
              </div>

              {boards.length > 0 && (
                <div className="inline-flex w-full items-center gap-2 rounded-[11px] border border-slate-400/30 bg-[#f9fafb] px-3 py-2 text-[#637381] sm:w-64">
                  <Search className="h-4 w-4 shrink-0" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search public boards..."
                    className="w-full border-none bg-transparent text-xs text-[#1c252e] outline-none placeholder:text-[#919eab]"
                  />
                </div>
              )}
            </section>

            {/* Public Boards Grid */}
            {filteredBoards.length === 0 ? (
              <div className="flex flex-col items-center gap-2.5 rounded-3xl border-[1.5px] border-dashed border-slate-400/35 bg-[#f9fafb] px-5 py-14 text-center">
                <Globe className="h-9 w-9 text-[#00a76f]" />
                <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                  {boards.length === 0
                    ? "No public Kanban boards yet"
                    : "No matching boards"}
                </h2>
                <p className="text-xs text-[#637381]">
                  {boards.length === 0
                    ? `@${profile.username} hasn't published any public boards yet.`
                    : `No public boards matched "${query}".`}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredBoards.map((board) => (
                  <Link
                    key={board.id}
                    href={board.url}
                    className="group flex flex-col gap-2.5 rounded-[18px] border border-slate-400/25 bg-white p-4.5 no-underline shadow-[0_10px_24px_-16px_rgba(28,37,46,0.2)] transition duration-150 hover:-translate-y-0.5 hover:border-[#00a76f]/55 hover:shadow-[0_18px_34px_-18px_rgba(0,167,111,0.32)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#00a76f]/12 px-2 py-1 text-[0.72rem] font-bold text-[#007867]">
                        {board.type === "board" ? (
                          <Columns3 className="h-3 w-3" />
                        ) : (
                          <Layers className="h-3 w-3" />
                        )}
                        {board.type === "board" ? "Public Board" : "Public Topics"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4f6f8] px-2 py-0.5 text-[0.7rem] font-bold text-[#637381]">
                        <Globe className="h-3 w-3" />
                        Read-Only
                      </span>
                    </div>

                    <h3 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e] group-hover:text-[#00a76f]">
                      {board.title}
                    </h3>
                    <p className="flex-1 text-xs leading-relaxed text-[#637381]">
                      {board.description || "Public SSE Kanban roadmap."}
                    </p>

                    <div className="mt-2 space-y-2 border-t border-dashed border-slate-400/25 pt-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-[0.72rem] font-bold">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#00a76f]/12 px-2 py-0.5 text-[#007867]">
                          <CheckCircle2 className="h-3 w-3" />
                          {board.completedTaskCount ?? 0} done
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#ffab00]/15 px-2 py-0.5 text-[#b76e00]">
                          <Circle className="h-2.5 w-2.5" />
                          {board.incompleteTaskCount ??
                            Math.max(
                              0,
                              board.taskCount - (board.completedTaskCount ?? 0)
                            )}{" "}
                          incomplete
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#637381]">
                          {board.type === "topic"
                            ? `${board.topicCount} ${board.topicCount === 1 ? "topic" : "topics"}`
                            : `${board.columnCount} ${board.columnCount === 1 ? "col" : "cols"} · ${board.taskCount} ${board.taskCount === 1 ? "task" : "tasks"}`}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#00a76f]">
                          View Board
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-400/20 bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-[#637381]">
          <span>© {new Date().getFullYear()} SSE World · SSE Kanban</span>
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/privacy" className="text-[#637381] no-underline hover:text-[#00a76f]">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-[#637381] no-underline hover:text-[#00a76f]">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
