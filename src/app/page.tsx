"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Columns3,
  FolderKanban,
  GitBranch,
  Globe,
  Layers,
  Lock,
  LogIn,
  MoreVertical,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getUserSession } from "@/context/session";
import { getSocketUrl } from "@/lib/socket";
import { useGlobalSelect } from "@/components/others/mui/select";
import { useDeleteModal } from "@/context/delete-modal";
import { AppLauncher } from "@/components/others/app-launcher";
import { CustomDropdown } from "@/components/others/custom-dropdown";
import { UserAvatarMenu } from "@/components/others/user-avatar-menu";
import {
  EditBoardDetailsModal,
  InviteBoardMembersModal,
} from "@/components/kanban/others/board-modals";

interface BoardSummary {
  id: string;
  title: string;
  description: string;
  type: "board" | "topic";
  visibility: "public" | "private" | "unlisted";
  isOwner: boolean;
  isInvited?: boolean;
  canManage?: boolean;
  memberCount?: number;
  owner?: { name?: string; username?: string | null };
  topicCount: number;
  columnCount: number;
  taskCount: number;
  completedTaskCount?: number;
  incompleteTaskCount?: number;
  updatedAt: string;
  url: string;
}

export default function HomePage() {
  const router = useRouter();
  const { openSelect } = useGlobalSelect();
  const { openModal: openDeleteModal } = useDeleteModal();
  const { user, isLoading, signIn } = getUserSession();

  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [loadingBoards, setLoadingBoards] = useState(false);
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "board" | "topic">("all");
  const [socketHealthy, setSocketHealthy] = useState<
    "checking" | "online" | "offline"
  >("checking");
  const [authError, setAuthError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [boardType, setBoardType] = useState<"board" | "topic">("board");
  const [visibility, setVisibility] = useState<"public" | "private" | "unlisted">(
    "public"
  );
  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [initialColumns, setInitialColumns] = useState<string[]>([
    "To Do",
    "In Progress",
    "Done",
  ]);
  const [newColDraft, setNewColDraft] = useState("");
  const [openColumnIndex, setOpenColumnIndex] = useState(0);
  const [doneColumnIndex, setDoneColumnIndex] = useState(2);
  const [prColumnIndex, setPrColumnIndex] = useState(0);
  const [githubRepoMode, setGithubRepoMode] = useState<"none" | "custom" | string>("none");
  const [githubRepoUrl, setGithubRepoUrl] = useState("");
  const [githubInstallationId, setGithubInstallationId] = useState<string>("");
  const [githubIncludeClosed, setGithubIncludeClosed] = useState(false);
  const [githubTwoWaySync, setGithubTwoWaySync] = useState(true);
  const [githubSyncPullRequests, setGithubSyncPullRequests] = useState(false);
  const [needsGithubInstall, setNeedsGithubInstall] = useState(false);
  const [githubRepos, setGithubRepos] = useState<
    Array<{
      fullName: string;
      name: string;
      description: string | null;
      installationId: string;
      openIssuesCount: number;
    }>
  >([]);
  const [creating, setCreating] = useState(false);

  const [editingBoard, setEditingBoard] = useState<BoardSummary | null>(null);
  const [invitingBoard, setInvitingBoard] = useState<BoardSummary | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    let dirty = false;
    const err = params.get("authError");
    if (err) {
      setAuthError(`SSE Accounts sign-in could not complete (${err}).`);
      params.delete("authError");
      dirty = true;
    }
    if (
      params.get("createWithGithub") === "1" ||
      params.get("githubConnected") === "1"
    ) {
      setShowCreate(true);
      setBoardType("board");
      setCreateStep(2);
      if (params.get("githubConnected") === "1") {
        toast.success("GitHub App connected! Pick or paste a repository below.");
      }
      params.delete("createWithGithub");
      params.delete("githubConnected");
      params.delete("installationId");
      dirty = true;
    }
    if (dirty) {
      const clean = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      window.history.replaceState({}, "", clean);
    }
  }, []);

  useEffect(() => {
    if (user && authError) {
      setAuthError(null);
    }
  }, [user, authError]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/github/repos", { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.repositories)) {
          setGithubRepos(data.repositories);
        }
      })
      .catch(() => {});
  }, [user, showCreate]);

  const loadBoards = useCallback(async () => {
    if (!user) return;
    setLoadingBoards(true);
    try {
      const res = await fetch("/api/kanban", {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = (await res.json()) as BoardSummary[];
        setBoards(Array.isArray(data) ? data : []);
      }
    } catch {
      toast.error("Could not load Kanban boards.");
    } finally {
      setLoadingBoards(false);
    }
  }, [user]);

  useEffect(() => {
    void loadBoards();
  }, [loadBoards]);

  useEffect(() => {
    const socketUrl = getSocketUrl();
    if (!socketUrl) {
      setSocketHealthy("offline");
      return;
    }
    fetch(`${socketUrl}/health`, { cache: "no-store" })
      .then((r) => setSocketHealthy(r.ok ? "online" : "offline"))
      .catch(() => setSocketHealthy("offline"));
  }, []);

  function resetCreateModal() {
    setShowCreate(false);
    setCreateStep(1);
    setName("");
    setDescription("");
    setBoardType("board");
    setVisibility("public");
    setInitialColumns(["To Do", "In Progress", "Done"]);
    setNewColDraft("");
    setOpenColumnIndex(0);
    setDoneColumnIndex(2);
    setPrColumnIndex(0);
    setGithubRepoMode("none");
    setGithubRepoUrl("");
    setGithubInstallationId("");
    setGithubIncludeClosed(false);
    setGithubTwoWaySync(true);
    setGithubSyncPullRequests(false);
    setNeedsGithubInstall(false);
  }

  async function submitCreateBoard(skipGithub = false) {
    const activeGithubUrl =
      !skipGithub && boardType === "board" && githubRepoMode !== "none"
        ? githubRepoUrl.trim()
        : "";

    if (!name.trim() && !activeGithubUrl) {
      toast.error("Enter a board name.");
      return;
    }

    const cleanedCols = initialColumns.map((c) => c.trim()).filter(Boolean);
    const finalCols =
      cleanedCols.length > 0 ? cleanedCols : ["To Do", "In Progress", "Done"];
    const safeOpenIdx = Math.min(openColumnIndex, finalCols.length - 1);
    const safeDoneIdx = Math.min(doneColumnIndex, finalCols.length - 1);
    const safePrIdx = Math.min(prColumnIndex, finalCols.length - 1);

    setCreating(true);
    setNeedsGithubInstall(false);
    try {
      const res = await fetch("/api/kanban/create", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          type: boardType,
          visibility,
          columns: boardType === "board" ? finalCols : undefined,
          openColumnIndex: boardType === "board" ? safeOpenIdx : undefined,
          doneColumnIndex: boardType === "board" ? safeDoneIdx : undefined,
          prColumnIndex: boardType === "board" ? safePrIdx : undefined,
          githubRepoUrl: activeGithubUrl || undefined,
          githubInstallationId:
            activeGithubUrl && githubInstallationId
              ? githubInstallationId
              : undefined,
          githubIncludeClosed: activeGithubUrl ? githubIncludeClosed : false,
          githubTwoWaySync: activeGithubUrl ? githubTwoWaySync : false,
          githubSyncPullRequests: activeGithubUrl
            ? githubSyncPullRequests
            : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsGitHubInstall) setNeedsGithubInstall(true);
        toast.error(data.message || "Could not create board.");
        return;
      }
      const ghSummary = data.githubSync
        ? ` · Synced ${data.githubSync.totalIssues} GitHub items`
        : "";
      toast.success(
        `Board "${data.board?.title || name.trim()}" created${ghSummary}`
      );
      resetCreateModal();
      if (data.url) {
        router.push(data.url);
      } else {
        await loadBoards();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleCreateBoard(e: React.FormEvent) {
    e.preventDefault();
    if (boardType === "board" && createStep === 1) {
      if (name.trim().length < 2) {
        toast.error("Enter a board name (at least 2 characters).");
        return;
      }
      setCreateStep(2);
      return;
    }
    await submitCreateBoard(false);
  }

  function handleOpenBoardCardMenu(
    e: React.MouseEvent<HTMLButtonElement>,
    board: BoardSummary
  ) {
    e.stopPropagation();
    const options: Array<{ id: string; label: string; value: string }> = [];
    if (board.isOwner) {
      options.push({ id: "edit", label: "Edit details", value: "edit" });
      options.push({ id: "invite", label: "Invite people", value: "invite" });
    } else {
      options.push({ id: "invite", label: "View people", value: "invite" });
    }
    options.push({ id: "copy", label: "Copy board link", value: "copy" });
    if (board.isOwner) {
      options.push({ id: "delete", label: "Delete board", value: "delete" });
    }

    openSelect({
      trigger: e.currentTarget,
      options,
      onSelect: async (action) => {
        if (action === "edit") setEditingBoard(board);
        else if (action === "invite") setInvitingBoard(board);
        else if (action === "copy") {
          try {
            await navigator.clipboard.writeText(
              `${window.location.origin}${board.url}`
            );
            toast.success("Board link copied");
          } catch {
            toast.error("Could not copy link");
          }
        } else if (action === "delete") {
          handleDeleteBoard(board);
        }
      },
    });
  }

  function handleDeleteBoard(board: BoardSummary) {
    openDeleteModal(
      "Delete Board",
      `Are you sure you want to permanently delete <strong>${board.title}</strong> and all its tasks?`,
      async () => {
        const res = await fetch(`/api/kanban/${board.id}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (res.ok) {
          toast.success(`Deleted "${board.title}"`);
          setBoards((prev) => prev.filter((b) => b.id !== board.id));
        } else {
          toast.error("Could not delete board.");
        }
      }
    );
  }

  async function handleDeleteAllBoards() {
    setClearingAll(true);
    try {
      const isAdmin = user?.role === "admin" || user?.role === "head";
      const res = await fetch(isAdmin ? "/api/kanban?all=1" : "/api/kanban", {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Deleted ${data.deletedCount ?? 0} previous board(s).`);
        setShowClearConfirm(false);
        await loadBoards();
      } else {
        toast.error(data.message || "Failed to delete boards.");
      }
    } finally {
      setClearingAll(false);
    }
  }

  const filteredBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return boards.filter((b) => {
      if (filterType !== "all" && b.type !== filterType) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        (b.description || "").toLowerCase().includes(q)
      );
    });
  }, [boards, query, filterType]);

  const taskTotals = useMemo(() => {
    let total = 0;
    let completed = 0;
    let incomplete = 0;
    for (const b of boards) {
      total += b.taskCount;
      const done = b.completedTaskCount ?? 0;
      const rem = b.incompleteTaskCount ?? Math.max(0, b.taskCount - done);
      completed += done;
      incomplete += rem;
    }
    return { total, completed, incomplete };
  }, [boards]);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_12%_0%,rgba(0,167,111,0.08),transparent_36%),radial-gradient(circle_at_90%_10%,rgba(0,184,217,0.07),transparent_34%),#ffffff] text-[#1c252e]">
      {/* Top Navbar (Compact single-row responsive layout on mobile) */}
      <header className="sticky top-0 z-30 border-b border-slate-400/20 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-4 sm:px-5 sm:py-3.5">
          <Link
            href="/"
            className="inline-flex min-w-0 shrink-0 items-center gap-2.5 no-underline sm:gap-3"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#00a76f] to-[#007867] text-white shadow-[0_8px_18px_-4px_rgba(0,167,111,0.42)] sm:h-9.5 sm:w-9.5">
              <Columns3 className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <div className="whitespace-nowrap font-[family-name:var(--font-heading)] text-[0.98rem] font-extrabold leading-tight text-[#1c252e] sm:text-[1.05rem]">
                SSE Kanban
              </div>
              <div className="hidden whitespace-nowrap text-[0.72rem] font-semibold text-[#637381] sm:block">
                Real-Time Boards
              </div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <AppLauncher />
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[0.7rem] font-bold sm:py-1.5 sm:text-[0.72rem] ${
                socketHealthy === "online"
                  ? "border-[#00a76f]/30 bg-[#00a76f]/10 text-[#007867]"
                  : socketHealthy === "checking"
                    ? "border-[#00b8d9]/30 bg-[#00b8d9]/10 text-[#006c9c]"
                    : "border-slate-400/30 bg-slate-400/15 text-[#637381]"
              }`}
              title={
                socketHealthy === "online"
                  ? "Render Socket.IO Connected"
                  : "Socket Sync Status"
              }
            >
              <Radio className="h-3 w-3 shrink-0" />
              <span className="sm:hidden">
                {socketHealthy === "online"
                  ? "Live"
                  : socketHealthy === "checking"
                    ? "Sync"
                    : "Offline"}
              </span>
              <span className="hidden sm:inline">
                {socketHealthy === "online"
                  ? "Socket Live"
                  : socketHealthy === "checking"
                    ? "Checking Sync"
                    : "Sync Offline"}
              </span>
            </span>

            {isLoading ? (
              <div className="h-9 w-9 animate-pulse rounded-full bg-[#f4f6f8]" />
            ) : user ? (
              <UserAvatarMenu />
            ) : (
              <button
                type="button"
                onClick={() => signIn("/")}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#1c252e] px-3 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(28,37,46,0.35)] transition hover:bg-[#00a76f] hover:shadow-[0_10px_22px_-6px_rgba(0,167,111,0.42)] sm:gap-2 sm:px-4 sm:text-[0.84rem]"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="sm:hidden">Sign in</span>
                <span className="hidden sm:inline">Sign in with SSE Accounts</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16 pt-9">
        {authError && !user && !isLoading && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-[14px] border border-[#ff5630]/30 bg-[#ff5630]/10 px-4 py-3 text-sm font-semibold text-[#b71d18]">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#b71d18] transition hover:bg-[#ff5630]/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {!user && !isLoading ? (
          <section className="grid grid-cols-1 items-center gap-9 pt-4 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00a76f]/12 px-3 py-1.5 text-xs font-bold text-[#007867]">
                <Sparkles className="h-3.5 w-3.5" />
                Powered by SSE Accounts SSO
              </span>

              <h1 className="mt-4 mb-3.5 font-[family-name:var(--font-heading)] text-[clamp(2rem,4vw,3rem)] font-extrabold leading-[1.12] tracking-tight text-[#1c252e]">
                Organize sprints, tasks &amp; teams in real time.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#637381]">
                Sign in once with your SSE Account to create drag-and-drop Kanban
                boards backed by a dedicated Render Socket.IO server for instant
                previews, live locks, and real-time sync.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => signIn("/")}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1c252e] px-5 py-3 text-[0.92rem] font-bold text-white shadow-[0_8px_18px_-6px_rgba(28,37,46,0.35)] transition hover:bg-[#00a76f] hover:shadow-[0_10px_22px_-6px_rgba(0,167,111,0.42)]"
                >
                  <ShieldCheck className="h-[17px] w-[17px]" />
                  Continue with SSE Accounts
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-400/20 bg-white p-4 shadow-[0_10px_24px_-16px_rgba(145,158,171,0.45)]">
                  <ShieldCheck className="h-[18px] w-[18px] text-[#00a76f]" />
                  <h3 className="mt-2.5 mb-1 text-sm font-bold text-[#1c252e]">
                    Unified SSE SSO
                  </h3>
                  <p className="text-xs leading-relaxed text-[#637381]">
                    OAuth 2.1 + PKCE sign-in directly via SSE Accounts.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-400/20 bg-white p-4 shadow-[0_10px_24px_-16px_rgba(145,158,171,0.45)]">
                  <Radio className="h-[18px] w-[18px] text-[#00b8d9]" />
                  <h3 className="mt-2.5 mb-1 text-sm font-bold text-[#1c252e]">
                    Render Socket Backend
                  </h3>
                  <p className="text-xs leading-relaxed text-[#637381]">
                    Throttled previews, room presence, and auto-expiring locks.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-400/20 bg-white p-4 shadow-[0_10px_24px_-16px_rgba(145,158,171,0.45)]">
                  <FolderKanban className="h-[18px] w-[18px] text-[#8e33ff]" />
                  <h3 className="mt-2.5 mb-1 text-sm font-bold text-[#1c252e]">
                    Minimal Kanban View
                  </h3>
                  <p className="text-xs leading-relaxed text-[#637381]">
                    Clean drag-and-drop columns, drawers, and comments.
                  </p>
                </div>
              </div>
            </div>

            {/* Minimal Kanban Board Preview Card */}
            <div className="grid grid-cols-2 gap-3.5 rounded-[22px] border border-slate-400/25 bg-[#f4f6f8] p-4.5 shadow-[0_24px_48px_-24px_rgba(28,37,46,0.22)]">
              <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-400/15 bg-white p-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#1c252e]">
                  <span className="inline-flex h-5.5 w-5.5 items-center justify-center rounded-full bg-slate-400/20 text-[0.72rem] text-[#454f5b]">
                    2
                  </span>
                  <span>To Do</span>
                </div>
                <div className="flex flex-col gap-2 rounded-xl border border-slate-400/20 bg-[#f9fafb] p-3">
                  <span className="h-1 w-7 rounded-full bg-[#ff5630]" />
                  <div className="text-xs font-bold leading-snug text-[#1c252e]">
                    Connect SSE Accounts SSO
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-[#00a76f]/12 px-1.5 py-0.5 text-[0.68rem] font-bold text-[#007867]">
                      OAuth 2.1
                    </span>
                    <span className="rounded-md bg-[#00a76f]/12 px-1.5 py-0.5 text-[0.68rem] font-bold text-[#007867]">
                      PKCE
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 rounded-xl border border-slate-400/20 bg-[#f9fafb] p-3">
                  <span className="h-1 w-7 rounded-full bg-[#ffab00]" />
                  <div className="text-xs font-bold leading-snug text-[#1c252e]">
                    Deploy Socket Server on Render
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-[#00a76f]/12 px-1.5 py-0.5 text-[0.68rem] font-bold text-[#007867]">
                      Socket.IO
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-400/15 bg-white p-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#1c252e]">
                  <span className="inline-flex h-5.5 w-5.5 items-center justify-center rounded-full bg-slate-400/20 text-[0.72rem] text-[#454f5b]">
                    1
                  </span>
                  <span>In Progress</span>
                </div>
                <div className="flex flex-col gap-2 rounded-xl border border-[#00a76f] bg-white p-3 shadow-[0_12px_24px_-12px_rgba(0,167,111,0.35)]">
                  <span className="h-1 w-7 rounded-full bg-[#00b8d9]" />
                  <div className="text-xs font-bold leading-snug text-[#1c252e]">
                    Live Drag &amp; Drop Sync
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-[#00a76f]/12 px-1.5 py-0.5 text-[0.68rem] font-bold text-[#007867]">
                      Real-time
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-[family-name:var(--font-heading)] text-[clamp(1.55rem,2.8vw,2.1rem)] font-extrabold text-[#1c252e]">
                  Welcome back, {user?.name || "Member"}
                </h1>
                <p className="mt-1.5 text-sm text-[#637381]">
                  Create a fresh board or open any active SSE Kanban workspace.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {user?.username && (
                  <Link
                    href={`/u/${encodeURIComponent(user.username)}`}
                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-slate-400/35 bg-white px-3.5 py-2 text-[0.82rem] font-bold text-[#1c252e] no-underline transition hover:bg-[#f4f6f8]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#00a76f]" />
                    /u/{user.username}
                  </Link>
                )}
                {boards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#ff5630]/35 bg-[#ff5630]/8 px-3.5 py-2 text-[0.82rem] font-bold text-[#b71d18] transition hover:bg-[#ff5630]/15"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete All Boards
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#1c252e] px-4 py-2 text-[0.84rem] font-bold text-white shadow-[0_8px_18px_-6px_rgba(28,37,46,0.35)] transition hover:bg-[#00a76f] hover:shadow-[0_10px_22px_-6px_rgba(0,167,111,0.42)]"
                >
                  <Plus className="h-4 w-4" />
                  New Board
                </button>
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5 rounded-2xl border border-slate-400/20 bg-white px-5 py-4.5 shadow-[0_8px_20px_-14px_rgba(145,158,171,0.45)]">
                <span className="text-[0.74rem] font-bold uppercase tracking-wider text-[#637381]">
                  Total Boards
                </span>
                <strong className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#1c252e]">
                  {boards.length}
                </strong>
              </div>
              <div className="flex flex-col gap-1.5 rounded-2xl border border-slate-400/20 bg-white px-5 py-4.5 shadow-[0_8px_20px_-14px_rgba(145,158,171,0.45)]">
                <span className="text-[0.74rem] font-bold uppercase tracking-wider text-[#637381]">
                  Tasks Overview
                </span>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#1c252e]">
                    {taskTotals.total}
                  </strong>
                  <div className="flex flex-wrap items-center gap-1.5 text-[0.72rem] font-bold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#00a76f]/12 px-2 py-0.5 text-[#007867]">
                      <CheckCircle2 className="h-3 w-3" />
                      {taskTotals.completed} done
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ffab00]/16 px-2 py-0.5 text-[#b76e00]">
                      <Circle className="h-2.5 w-2.5" />
                      {taskTotals.incomplete} incomplete
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1.5 rounded-2xl border border-slate-400/20 bg-white px-5 py-4.5 shadow-[0_8px_20px_-14px_rgba(145,158,171,0.45)]">
                <span className="text-[0.74rem] font-bold uppercase tracking-wider text-[#637381]">
                  Identity Provider
                </span>
                <strong className="inline-flex items-center gap-1.5 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#007867]">
                  <CheckCircle2 className="h-[18px] w-[18px]" />
                  SSE Accounts
                </strong>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex gap-1 rounded-xl border border-slate-400/20 bg-[#f4f6f8] p-1">
                {(["all", "board", "topic"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`cursor-pointer rounded-[9px] px-3 py-1.5 text-xs font-bold transition ${
                      filterType === t
                        ? "bg-white text-[#1c252e] shadow-xs"
                        : "text-[#637381] hover:text-[#1c252e]"
                    }`}
                  >
                    {t === "all"
                      ? "All Boards"
                      : t === "board"
                        ? "Direct Boards"
                        : "Topic Boards"}
                  </button>
                ))}
              </div>
              <div className="inline-flex w-full items-center gap-2 rounded-[11px] border border-slate-400/30 bg-white px-3 py-2 text-[#637381] sm:w-64">
                <Search className="h-4 w-4 shrink-0" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search boards..."
                  className="w-full border-none bg-transparent text-sm text-[#1c252e] outline-none placeholder:text-[#919eab]"
                />
              </div>
            </div>

            {/* Boards Grid */}
            {loadingBoards ? (
              <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-44 animate-pulse rounded-[18px] bg-[#f4f6f8]"
                  />
                ))}
              </div>
            ) : filteredBoards.length === 0 ? (
              <div className="flex flex-col items-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-slate-400/35 bg-[#f9fafb] px-5 py-14 text-center">
                <Columns3 className="h-9 w-9 text-[#00a76f]" />
                <h3 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                  No Kanban boards yet
                </h3>
                <p className="mb-2 text-sm text-[#637381]">
                  Start fresh by creating your first Kanban board.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#1c252e] px-4 py-2 text-sm font-bold text-white shadow-[0_8px_18px_-6px_rgba(28,37,46,0.35)] transition hover:bg-[#00a76f]"
                >
                  <Plus className="h-4 w-4" />
                  Create First Board
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredBoards.map((board) => (
                  <div
                    key={board.id}
                    className="flex flex-col gap-2.5 rounded-[18px] border border-slate-400/25 bg-white p-4.5 shadow-[0_10px_24px_-16px_rgba(28,37,46,0.2)] transition duration-150 hover:-translate-y-0.5 hover:border-[#00a76f]/55 hover:shadow-[0_18px_34px_-18px_rgba(0,167,111,0.32)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#00a76f]/12 px-2 py-1 text-[0.72rem] font-bold text-[#007867]">
                        {board.type === "board" ? (
                          <Columns3 className="h-3 w-3" />
                        ) : (
                          <Layers className="h-3 w-3" />
                        )}
                        {board.type === "board" ? "Board" : "Multi-Topic"}
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        {board.isInvited && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#8e33ff]/12 px-2 py-0.5 text-[0.68rem] font-bold text-[#5119b7]">
                            <Users className="h-3 w-3" />
                            Invited
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4f6f8] px-2 py-0.5 text-[0.7rem] font-bold capitalize text-[#637381]">
                          {board.visibility === "private" ? (
                            <Lock className="h-3 w-3" />
                          ) : (
                            <Globe className="h-3 w-3" />
                          )}
                          {board.visibility}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenBoardCardMenu(e, board)}
                          title="Board options"
                          aria-label="Board options"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#637381] transition hover:bg-[#f4f6f8] hover:text-[#1c252e]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <h3 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                      {board.title}
                    </h3>
                    <p className="flex-1 text-xs leading-relaxed text-[#637381]">
                      {board.description || "Collaborative SSE Kanban workspace."}
                    </p>

                    {(() => {
                      const done = board.completedTaskCount ?? 0;
                      const incomplete =
                        board.incompleteTaskCount ??
                        Math.max(0, board.taskCount - done);
                      const pct =
                        board.taskCount > 0
                          ? Math.round((done / board.taskCount) * 100)
                          : 0;
                      return (
                        <div className="mt-2 space-y-2 border-t border-dashed border-slate-400/25 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5 text-[0.72rem] font-bold">
                            <span className="rounded-md bg-[#f4f6f8] px-2 py-0.5 text-[#637381]">
                              {board.type === "topic"
                                ? `${board.topicCount} ${board.topicCount === 1 ? "topic" : "topics"}`
                                : `${board.columnCount} ${board.columnCount === 1 ? "col" : "cols"}`}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#00a76f]/12 px-2 py-0.5 text-[#007867]">
                              <CheckCircle2 className="h-3 w-3" />
                              {done} done
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#ffab00]/15 px-2 py-0.5 text-[#b76e00]">
                              <Circle className="h-2.5 w-2.5" />
                              {incomplete} incomplete
                            </span>
                          </div>

                          {board.taskCount > 0 && (
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-400/20">
                              <div
                                className="h-full rounded-full bg-[#00a76f] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[0.72rem] font-semibold text-[#637381]">
                              {board.taskCount}{" "}
                              {board.taskCount === 1 ? "task" : "tasks"} total
                              {board.taskCount > 0 ? ` · ${pct}%` : ""}
                            </span>
                            <Link
                              href={board.url}
                              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#00a76f] no-underline transition hover:text-[#007867]"
                            >
                              Open Kanban
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </div>
            )}
          </section>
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

      {/* Create Board Modal (2-Step Wizard for Direct Boards) */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) resetCreateModal();
          }}
        >
          <div
            className="w-full max-w-lg rounded-[20px] bg-white p-5.5 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                  Create New Kanban Board
                </h2>
                {boardType === "board" && (
                  <div className="mt-1 flex items-center gap-2 text-[0.72rem] font-bold">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                        createStep === 1
                          ? "bg-[#00a76f]/15 text-[#007867]"
                          : "bg-[#f4f6f8] text-[#637381]"
                      }`}
                    >
                      1. Details
                    </span>
                    <span className="text-[#919eab]">→</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                        createStep === 2
                          ? "bg-[#00a76f]/15 text-[#007867]"
                          : "bg-[#f4f6f8] text-[#637381]"
                      }`}
                    >
                      2. Columns &amp; GitHub (Optional)
                    </span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={resetCreateModal}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381] transition hover:text-[#1c252e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateBoard}
              className="flex max-h-[76vh] flex-col gap-3.5 overflow-y-auto pr-0.5"
            >
              {createStep === 1 ? (
                <>
                  <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                    Board Name *
                    <input
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. SSE Product Roadmap"
                      className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                    Description
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional summary of this board..."
                      className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                      <span>Layout Type</span>
                      <CustomDropdown
                        value={boardType}
                        onChange={(val) => {
                          const next = val === "topic" ? "topic" : "board";
                          setBoardType(next);
                          if (next === "topic") {
                            setCreateStep(1);
                            setGithubRepoMode("none");
                            setGithubRepoUrl("");
                            setGithubInstallationId("");
                          }
                        }}
                        options={[
                          {
                            value: "board",
                            label: "Direct Kanban Board",
                            description: "2-step setup with optional GitHub sync",
                          },
                          {
                            value: "topic",
                            label: "Multi-Topic Workspace",
                            description: "Multiple topics (each can link its own repo)",
                          },
                        ]}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                      <span>Visibility</span>
                      <CustomDropdown
                        value={visibility}
                        onChange={(val) =>
                          setVisibility(
                            val === "private" || val === "unlisted"
                              ? val
                              : "public"
                          )
                        }
                        options={[
                          {
                            value: "public",
                            label: "Public",
                            description: "Visible on /u/username (read-only)",
                          },
                          {
                            value: "private",
                            label: "Private",
                            description: "Only owner & invited people",
                          },
                          {
                            value: "unlisted",
                            label: "Unlisted",
                            description: "Anyone with link can view",
                          },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={resetCreateModal}
                      className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-3.5 py-2 text-xs font-bold text-[#1c252e] transition hover:bg-[#f4f6f8]"
                    >
                      Cancel
                    </button>
                    {boardType === "board" ? (
                      <>
                        <button
                          type="button"
                          disabled={creating || name.trim().length < 2}
                          onClick={() => void submitCreateBoard(true)}
                          className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-[#f4f6f8] px-3.5 py-2 text-xs font-bold text-[#1c252e] transition hover:bg-slate-200/70 disabled:opacity-50"
                        >
                          Skip &amp; Create Blank
                        </button>
                        <button
                          type="submit"
                          className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00a76f]"
                        >
                          Next: Columns &amp; GitHub →
                        </button>
                      </>
                    ) : (
                      <button
                        type="submit"
                        disabled={creating}
                        className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00a76f] disabled:opacity-55"
                      >
                        {creating ? "Creating..." : "Create Workspace"}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Step 2: Initial Columns */}
                  <div className="space-y-2 rounded-2xl border border-slate-400/20 bg-[#f9fafb] p-3">
                    <div className="text-xs font-extrabold text-[#1c252e]">
                      Initial Columns ({initialColumns.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {initialColumns.map((col, idx) => (
                        <span
                          key={`${col}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-400/30 bg-white px-2.5 py-1 text-xs font-bold text-[#1c252e]"
                        >
                          {col}
                          {initialColumns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = initialColumns.filter(
                                  (_, i) => i !== idx
                                );
                                setInitialColumns(next);
                                setOpenColumnIndex((p) =>
                                  Math.min(p, next.length - 1)
                                );
                                setDoneColumnIndex((p) =>
                                  Math.min(p, next.length - 1)
                                );
                                setPrColumnIndex((p) =>
                                  Math.min(p, next.length - 1)
                                );
                              }}
                              className="ml-0.5 cursor-pointer border-none bg-transparent text-[#919eab] hover:text-[#b71d18]"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newColDraft}
                        onChange={(e) => setNewColDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const t = newColDraft.trim();
                            if (t && initialColumns.length < 10) {
                              setInitialColumns([...initialColumns, t]);
                              setNewColDraft("");
                            }
                          }
                        }}
                        placeholder="Add another column (e.g. Review, PRs)..."
                        className="min-w-0 flex-1 rounded-[9px] border border-slate-400/30 bg-white px-2.5 py-1.5 text-xs text-[#1c252e] outline-none focus:border-[#00a76f]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const t = newColDraft.trim();
                          if (t && initialColumns.length < 10) {
                            setInitialColumns([...initialColumns, t]);
                            setNewColDraft("");
                          }
                        }}
                        className="cursor-pointer rounded-[9px] border border-slate-400/35 bg-white px-3 py-1.5 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {/* Step 2: Optional GitHub Repository Setup */}
                  <div className="space-y-2.5 rounded-2xl border border-slate-400/25 bg-[#f9fafb] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1c252e]">
                        <GitBranch className="h-3.5 w-3.5 text-[#00a76f]" />
                        GitHub Repository (Optional)
                      </span>
                      <a
                        href="/api/github/connect?returnTo=%2F%3FcreateWithGithub%3D1"
                        className="text-[0.7rem] font-bold text-[#00a76f] no-underline hover:underline"
                      >
                        {githubRepos.length > 0
                          ? "Manage GitHub App"
                          : "Install GitHub App"}
                      </a>
                    </div>

                    <CustomDropdown
                      value={githubRepoMode}
                      searchable
                      searchPlaceholder="Search GitHub repos..."
                      onChange={(val) => {
                        setGithubRepoMode(val);
                        setNeedsGithubInstall(false);
                        if (val === "none" || val === "custom") {
                          setGithubRepoUrl("");
                          setGithubInstallationId("");
                        } else {
                          const picked = githubRepos.find(
                            (r) => r.fullName === val
                          );
                          setGithubRepoUrl(val);
                          setGithubInstallationId(
                            picked?.installationId || ""
                          );
                          if (picked) {
                            if (!name.trim()) setName(picked.name);
                            if (!description.trim() && picked.description) {
                              setDescription(picked.description);
                            }
                          }
                        }
                      }}
                      options={[
                        {
                          value: "none",
                          label: "None — Blank Kanban Board",
                          description: "Skip GitHub integration for now",
                        },
                        {
                          value: "custom",
                          label: "Paste custom GitHub URL...",
                          description: "Enter https://github.com/owner/repo",
                        },
                        ...githubRepos.map((r) => ({
                          value: r.fullName,
                          label: r.fullName,
                          description: r.description,
                          badge: `${r.openIssuesCount} open`,
                        })),
                      ]}
                    />

                    {githubRepoMode === "custom" && (
                      <input
                        type="text"
                        value={githubRepoUrl}
                        onChange={(e) => {
                          setGithubRepoUrl(e.target.value);
                          setGithubInstallationId("");
                          setNeedsGithubInstall(false);
                        }}
                        placeholder="https://github.com/owner/repo or owner/repo"
                        className="w-full rounded-[10px] border border-slate-400/35 bg-white px-3 py-2 text-xs font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
                      />
                    )}

                    {githubRepoMode !== "none" && githubRepoUrl.trim() && (
                      <div className="space-y-2.5 pt-1">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div className="flex flex-col gap-1 text-[0.72rem] font-bold text-[#454f5b]">
                            <span>Issue Opener Column</span>
                            <CustomDropdown
                              value={String(openColumnIndex)}
                              onChange={(v) => setOpenColumnIndex(Number(v))}
                              options={initialColumns.map((c, idx) => ({
                                value: String(idx),
                                label: c,
                              }))}
                            />
                            <span className="text-[0.65rem] font-normal text-[#637381]">
                              Only tasks created here auto-open a GitHub issue.
                            </span>
                          </div>

                          <div className="flex flex-col gap-1 text-[0.72rem] font-bold text-[#454f5b]">
                            <span>Closed / Done Column</span>
                            <CustomDropdown
                              value={String(doneColumnIndex)}
                              onChange={(v) => setDoneColumnIndex(Number(v))}
                              options={initialColumns.map((c, idx) => ({
                                value: String(idx),
                                label: c,
                              }))}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5 text-[0.72rem] text-[#454f5b]">
                          <label className="flex items-center gap-2 font-semibold">
                            <input
                              type="checkbox"
                              checked={githubSyncPullRequests}
                              onChange={(e) =>
                                setGithubSyncPullRequests(e.target.checked)
                              }
                              className="h-3.5 w-3.5 accent-[#00a76f]"
                            />
                            Sync &amp; manage Pull Requests on this board
                          </label>

                          {githubSyncPullRequests && (
                            <div className="pl-5">
                              <CustomDropdown
                                value={String(prColumnIndex)}
                                onChange={(v) => setPrColumnIndex(Number(v))}
                                options={initialColumns.map((c, idx) => ({
                                  value: String(idx),
                                  label: `PR Column: ${c}`,
                                }))}
                              />
                            </div>
                          )}

                          <label className="flex items-center gap-2 font-semibold">
                            <input
                              type="checkbox"
                              checked={githubTwoWaySync}
                              onChange={(e) =>
                                setGithubTwoWaySync(e.target.checked)
                              }
                              className="h-3.5 w-3.5 accent-[#00a76f]"
                            />
                            Two-way sync (edits, dates, labels, subtasks &amp; comments)
                          </label>

                          <label className="flex items-center gap-2 font-semibold">
                            <input
                              type="checkbox"
                              checked={githubIncludeClosed}
                              onChange={(e) =>
                                setGithubIncludeClosed(e.target.checked)
                              }
                              className="h-3.5 w-3.5 accent-[#00a76f]"
                            />
                            Also import closed issues / PRs
                          </label>
                        </div>
                      </div>
                    )}

                    {needsGithubInstall && (
                      <a
                        href="/api/github/connect?returnTo=%2F%3FcreateWithGithub%3D1"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1c252e] px-3 py-1.5 text-[0.72rem] font-bold text-white no-underline hover:bg-[#00a76f]"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        Install GitHub App for Private Repo Access
                      </a>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCreateStep(1)}
                      className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-3.5 py-2 text-xs font-bold text-[#1c252e] transition hover:bg-[#f4f6f8]"
                    >
                      ← Back
                    </button>
                    <button
                      type="submit"
                      disabled={creating}
                      className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00a76f] disabled:opacity-55"
                    >
                      {creating
                        ? "Creating..."
                        : githubRepoMode !== "none" && githubRepoUrl.trim()
                          ? "Create & Sync Board"
                          : "Create Board"}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {editingBoard && (
        <EditBoardDetailsModal
          open={Boolean(editingBoard)}
          boardId={editingBoard.id}
          initialTitle={editingBoard.title}
          initialDescription={editingBoard.description}
          initialVisibility={editingBoard.visibility}
          onClose={() => setEditingBoard(null)}
          onSaved={(updated) => {
            setBoards((prev) =>
              prev.map((b) =>
                b.id === editingBoard.id ? { ...b, ...updated } : b
              )
            );
          }}
        />
      )}

      {invitingBoard && (
        <InviteBoardMembersModal
          open={Boolean(invitingBoard)}
          boardId={invitingBoard.id}
          boardTitle={invitingBoard.title}
          shareUrl={invitingBoard.url}
          onClose={() => setInvitingBoard(null)}
        />
      )}

      {/* Confirm Delete All Boards Modal */}
      {showClearConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
          onClick={() => setShowClearConfirm(false)}
        >
          <div
            className="w-full max-w-md rounded-[20px] bg-white p-5.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                Delete All Previous Boards?
              </h2>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-5 text-sm leading-relaxed text-[#637381]">
              This will permanently remove all previous boards, topics, columns,
              tasks, and comments from MongoDB so you can start with a clean
              slate.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-4 py-2 text-xs font-bold text-[#1c252e] transition hover:bg-[#f4f6f8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingAll}
                onClick={() => void handleDeleteAllBoards()}
                className="cursor-pointer rounded-[10px] bg-[#ff5630] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#b71d18] disabled:opacity-55"
              >
                {clearingAll ? "Deleting..." : "Yes, Delete All"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
