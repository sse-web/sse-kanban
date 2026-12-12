"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Columns3,
  Eye,
  GitBranch,
  Layers,
  Lock,
  LogIn,
  MoreVertical,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getUserSession } from "@/context/session";
import { AppLauncher } from "@/components/others/app-launcher";
import { BackButton } from "@/components/others/back-button";
import { UserAvatarMenu } from "@/components/others/user-avatar-menu";
import { CustomDropdown } from "@/components/others/custom-dropdown";
import { useGlobalSelect } from "@/components/others/mui/select";
import { useDeleteModal } from "@/context/delete-modal";
import {
  EditBoardDetailsModal,
  EditTopicDetailsModal,
  InviteBoardMembersModal,
} from "@/components/kanban/others/board-modals";
import { GitHubIntegrationModal } from "@/components/kanban/others/github-modal";
import type { IKanbanColumn, IKanbanGitHubLink } from "@/types";

interface TopicItem {
  id: string;
  name: string;
  description: string | null;
  status: "open" | "closed";
  githubLink?: IKanbanGitHubLink | null;
  taskCount?: number;
  completedTaskCount?: number;
  incompleteTaskCount?: number;
  completionPercent?: number;
  _count?: { columns: number };
  columns?: Array<{
    id: string;
    title: string;
    position: number;
    _count: { tasks: number };
  }>;
}

interface BoardDetail {
  id: string;
  title: string;
  description: string;
  visibility: "public" | "private" | "unlisted";
  topic: TopicItem[];
  stats?: {
    totalTopics: number;
    totalColumns: number;
    totalTasks: number;
    completedTasks: number;
    incompleteTasks: number;
    completionPercent: number;
  };
  access?: {
    canEdit: boolean;
    canManage: boolean;
    ownerUsername: string | null;
  };
}

export default function BoardTopicsPage() {
  const params = useParams<{ boardId: string }>();
  const router = useRouter();
  const { user, signIn } = getUserSession();
  const { openSelect } = useGlobalSelect();
  const { openModal: openDeleteModal } = useDeleteModal();
  const boardId = params?.boardId || "";

  const [board, setBoard] = useState<BoardDetail | null>(null);
  const [statusError, setStatusError] = useState<401 | 403 | 404 | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showInvite, setShowInvite] = useState(false);

  const [editingTopic, setEditingTopic] = useState<TopicItem | null>(null);
  const [githubTopic, setGithubTopic] = useState<TopicItem | null>(null);

  const [topicName, setTopicName] = useState("");
  const [topicDesc, setTopicDesc] = useState("");
  const [topicGhMode, setTopicGhMode] = useState<string>("none");
  const [topicGhUrl, setTopicGhUrl] = useState("");
  const [topicGhInstId, setTopicGhInstId] = useState("");
  const [topicGhSyncPrs, setTopicGhSyncPrs] = useState(false);
  const [topicGhTwoWay, setTopicGhTwoWay] = useState(true);
  const [topicGhClosed, setTopicGhClosed] = useState(false);
  const [topicOpenColIdx, setTopicOpenColIdx] = useState(0);
  const [topicDoneColIdx, setTopicDoneColIdx] = useState(2);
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

  const loadBoard = useCallback(async () => {
    if (!boardId) return;
    setLoading(true);
    setStatusError(null);
    try {
      const res = await fetch(`/api/kanban/${boardId}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = (await res.json()) as BoardDetail;
        setBoard(data);
      } else {
        setBoard(null);
        if (res.status === 401 || res.status === 403) {
          setStatusError(res.status);
        } else {
          setStatusError(404);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    if (!showCreate) return;
    fetch("/api/github/repos", { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.repositories)) setGithubRepos(d.repositories);
      })
      .catch(() => {});
  }, [showCreate]);

  const canEdit = Boolean(board?.access?.canEdit);
  const canManage = Boolean(board?.access?.canManage);

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    const activeGhUrl = topicGhMode !== "none" ? topicGhUrl.trim() : "";
    if (!topicName.trim() && !activeGhUrl) {
      toast.error("Enter a topic name.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch(`/api/kanban/${boardId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: topicName.trim(),
          description: topicDesc.trim() || null,
          githubRepoUrl: activeGhUrl || undefined,
          githubInstallationId:
            activeGhUrl && topicGhInstId ? topicGhInstId : undefined,
          githubSyncPullRequests: activeGhUrl ? topicGhSyncPrs : false,
          githubTwoWaySync: activeGhUrl ? topicGhTwoWay : false,
          githubIncludeClosed: activeGhUrl ? topicGhClosed : false,
          openColumnIndex: topicOpenColIdx,
          doneColumnIndex: topicDoneColIdx,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Could not create topic.");
        return;
      }
      toast.success(`Topic "${data.topic?.name || topicName.trim()}" created`);
      setShowCreate(false);
      setTopicName("");
      setTopicDesc("");
      setTopicGhMode("none");
      setTopicGhUrl("");
      setTopicGhInstId("");
      setTopicGhSyncPrs(false);
      if (data.url) router.push(data.url);
      else await loadBoard();
    } finally {
      setCreating(false);
    }
  }

  function handleBoardMenu(e: React.MouseEvent<HTMLButtonElement>) {
    if (!board) return;
    const options: Array<{ id: string; label: string; value: string }> = [];
    if (canManage) {
      options.push({ id: "edit", label: "Edit board details", value: "edit" });
      options.push({
        id: "invite",
        label: "Invite & manage people",
        value: "invite",
      });
    } else if (canEdit) {
      options.push({
        id: "invite",
        label: "View board people",
        value: "invite",
      });
    }
    options.push({ id: "copy", label: "Copy board link", value: "copy" });

    openSelect({
      trigger: e.currentTarget,
      options,
      onSelect: async (val) => {
        if (val === "edit") setShowEdit(true);
        else if (val === "invite") setShowInvite(true);
        else if (val === "copy") {
          await navigator.clipboard
            .writeText(window.location.href)
            .catch(() => {});
          toast.success("Board link copied");
        }
      },
    });
  }

  function handleTopicCardMenu(
    e: React.MouseEvent<HTMLButtonElement>,
    topic: TopicItem
  ) {
    e.stopPropagation();
    const options: Array<{ id: string; label: string; value: string }> = [];
    if (canEdit) {
      options.push({ id: "edit", label: "Edit topic", value: "edit" });
    }
    if (canManage) {
      options.push({
        id: "github",
        label: topic.githubLink
          ? `GitHub (${topic.githubLink.repoName})`
          : "Connect GitHub Repo",
        value: "github",
      });
    }
    options.push({ id: "copy", label: "Copy topic link", value: "copy" });
    if (canManage) {
      options.push({ id: "delete", label: "Delete topic", value: "delete" });
    }

    openSelect({
      trigger: e.currentTarget,
      options,
      onSelect: async (val) => {
        if (val === "edit") {
          setEditingTopic(topic);
        } else if (val === "github") {
          setGithubTopic(topic);
        } else if (val === "copy") {
          try {
            await navigator.clipboard.writeText(
              `${window.location.origin}/kanban/${boardId}/${topic.id}`
            );
            toast.success("Topic link copied");
          } catch {
            toast.error("Could not copy link");
          }
        } else if (val === "delete") {
          openDeleteModal(
            "Delete Topic",
            `Permanently delete topic <strong>${topic.name}</strong> and all its columns &amp; tasks?`,
            async () => {
              const res = await fetch(`/api/kanban/${boardId}/${topic.id}`, {
                method: "DELETE",
                credentials: "include",
              });
              if (res.ok) {
                toast.success(`Deleted "${topic.name}"`);
                setBoard((prev) =>
                  prev
                    ? {
                        ...prev,
                        topic: prev.topic.filter((t) => t.id !== topic.id),
                      }
                    : prev
                );
              } else {
                const d = await res.json().catch(() => ({}));
                toast.error(d.message || "Could not delete topic.");
              }
            }
          );
        }
      },
    });
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_12%_0%,rgba(0,167,111,0.08),transparent_36%),#ffffff] text-[#1c252e]">
      <header className="sticky top-0 z-30 border-b border-slate-400/20 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <BackButton
            fallbackHref="/"
            label="Back"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-400/35 bg-white px-3.5 py-2 text-xs font-bold text-[#1c252e] transition hover:bg-[#f4f6f8]"
          />
          <div className="flex items-center gap-2">
            <AppLauncher />
            {user && <UserAvatarMenu size="sm" />}
            {board && !canEdit && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-400/15 px-2.5 py-1 text-xs font-bold text-[#454f5b]">
                <Eye className="h-3.5 w-3.5" />
                View Only
              </span>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#1c252e] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#00a76f]"
              >
                <Plus className="h-4 w-4" />
                New Topic
              </button>
            )}
            {board && (
              <button
                type="button"
                onClick={handleBoardMenu}
                aria-label="Board options"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-slate-400/35 bg-white text-[#1c252e] hover:bg-[#f4f6f8]"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-5">
        {loading ? (
          <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-[18px] bg-[#f4f6f8]"
              />
            ))}
          </div>
        ) : statusError === 401 ? (
          <div className="mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-3xl border border-dashed border-slate-400/35 bg-[#f9fafb] p-10 text-center">
            <Lock className="h-9 w-9 text-[#00a76f]" />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#1c252e]">
              Private Board
            </h2>
            <p className="text-xs text-[#637381]">
              Sign in with your SSE Account to access this private board.
            </p>
            <button
              type="button"
              onClick={() => signIn(`/kanban/${boardId}`)}
              className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1c252e] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00a76f]"
            >
              <LogIn className="h-4 w-4" />
              Sign in with SSE Accounts
            </button>
          </div>
        ) : statusError === 403 ? (
          <div className="mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-3xl border border-dashed border-slate-400/35 bg-[#f9fafb] p-10 text-center">
            <ShieldAlert className="h-9 w-9 text-[#b76e00]" />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#1c252e]">
              Invite Required
            </h2>
            <p className="text-xs text-[#637381]">
              You need an invite from the board owner to view this private
              board.
            </p>
            <Link
              href="/"
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#1c252e] px-5 py-2.5 text-xs font-bold text-white no-underline hover:bg-[#00a76f]"
            >
              Back to Home
            </Link>
          </div>
        ) : !board ? (
          <div className="flex flex-col items-center gap-3 rounded-[20px] border-[1.5px] border-dashed border-slate-400/35 bg-[#f9fafb] px-5 py-14 text-center">
            <Layers className="h-9 w-9 text-[#ff5630]" />
            <h3 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
              Board not found
            </h3>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white no-underline hover:bg-[#00a76f]"
            >
              Back to Home
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="space-y-4">
              <div>
                <h1 className="font-[family-name:var(--font-heading)] text-[clamp(1.55rem,2.8vw,2.1rem)] font-extrabold text-[#1c252e]">
                  {board.title}
                </h1>
                <p className="mt-1.5 text-sm text-[#637381]">
                  {board.description ||
                    "Select a topic to open its Kanban board."}
                </p>
              </div>

              {(() => {
                const totalTasks =
                  board.stats?.totalTasks ??
                  board.topic.reduce(
                    (s, t) =>
                      s +
                      (t.taskCount ??
                        (t.columns || []).reduce(
                          (a, c) => a + c._count.tasks,
                          0
                        )),
                    0
                  );
                const completedTasks =
                  board.stats?.completedTasks ??
                  board.topic.reduce(
                    (s, t) => s + (t.completedTaskCount ?? 0),
                    0
                  );
                const incompleteTasks =
                  board.stats?.incompleteTasks ??
                  Math.max(0, totalTasks - completedTasks);
                const pct =
                  board.stats?.completionPercent ??
                  (totalTasks > 0
                    ? Math.round((completedTasks / totalTasks) * 100)
                    : 0);

                return (
                  <div className="rounded-2xl border border-slate-400/20 bg-white p-4 shadow-[0_8px_20px_-14px_rgba(145,158,171,0.4)]">
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                      <div className="rounded-xl bg-[#f9fafb] px-3 py-2.5">
                        <div className="text-[0.68rem] font-bold uppercase tracking-wider text-[#637381]">
                          Total Tasks
                        </div>
                        <div className="mt-0.5 font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#1c252e]">
                          {totalTasks}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#00a76f]/10 px-3 py-2.5">
                        <div className="flex items-center gap-1 text-[0.68rem] font-bold uppercase tracking-wider text-[#007867]">
                          <CheckCircle2 className="h-3 w-3" />
                          Completed
                        </div>
                        <div className="mt-0.5 font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#007867]">
                          {completedTasks}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#ffab00]/14 px-3 py-2.5">
                        <div className="flex items-center gap-1 text-[0.68rem] font-bold uppercase tracking-wider text-[#b76e00]">
                          <Circle className="h-2.5 w-2.5" />
                          Incomplete
                        </div>
                        <div className="mt-0.5 font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#b76e00]">
                          {incompleteTasks}
                        </div>
                      </div>
                    </div>

                    {totalTasks > 0 && (
                      <div className="mt-3 flex items-center gap-2.5">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-400/20">
                          <div
                            className="h-full rounded-full bg-[#00a76f] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="shrink-0 font-mono text-xs font-extrabold text-[#007867]">
                          {pct}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {board.topic.length === 0 ? (
              <div className="flex flex-col items-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-slate-400/35 bg-[#f9fafb] px-5 py-14 text-center">
                <Columns3 className="h-9 w-9 text-[#00a76f]" />
                <h3 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                  No topics yet
                </h3>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setShowCreate(true)}
                    className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white hover:bg-[#00a76f]"
                  >
                    <Plus className="h-4 w-4" />
                    Create Topic
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
                {board.topic.map((t) => {
                  const colCount = t._count?.columns ?? 0;
                  const taskCount =
                    t.taskCount ??
                    (t.columns || []).reduce((acc, c) => acc + c._count.tasks, 0);
                  const completedCount = t.completedTaskCount ?? 0;
                  const incompleteCount =
                    t.incompleteTaskCount ?? Math.max(0, taskCount - completedCount);
                  const pct =
                    t.completionPercent ??
                    (taskCount > 0
                      ? Math.round((completedCount / taskCount) * 100)
                      : 0);
                  return (
                    <div
                      key={t.id}
                      className="flex flex-col gap-2.5 rounded-[18px] border border-slate-400/25 bg-white p-4.5 shadow-[0_10px_24px_-16px_rgba(28,37,46,0.2)] transition hover:-translate-y-0.5 hover:border-[#00a76f]/55"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[0.72rem] font-bold capitalize ${
                              t.status === "closed"
                                ? "bg-slate-400/15 text-[#637381]"
                                : "bg-[#00a76f]/12 text-[#007867]"
                            }`}
                          >
                            <Layers className="h-3 w-3" />
                            {t.status}
                          </span>
                          {t.githubLink && (
                            <span className="inline-flex max-w-[140px] items-center gap-1 truncate rounded-lg bg-[#1c252e]/8 px-2 py-1 font-mono text-[0.68rem] font-bold text-[#1c252e]">
                              <GitBranch className="h-3 w-3 shrink-0 text-[#00a76f]" />
                              <span className="truncate">
                                {t.githubLink.repoName}
                              </span>
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleTopicCardMenu(e, t)}
                          aria-label="Topic options"
                          title="Topic options"
                          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#637381] transition hover:bg-[#f4f6f8] hover:text-[#1c252e]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>

                      <h3 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                        {t.name}
                      </h3>
                      <p className="flex-1 text-xs leading-relaxed text-[#637381]">
                        {t.description || "Kanban topic workspace."}
                      </p>
                      <div className="mt-2 space-y-2 border-t border-dashed border-slate-400/25 pt-3">
                        <div className="flex flex-wrap items-center gap-1.5 text-[0.72rem] font-bold">
                          <span className="rounded-md bg-[#f4f6f8] px-2 py-0.5 text-[#637381]">
                            {colCount} {colCount === 1 ? "col" : "cols"}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#00a76f]/12 px-2 py-0.5 text-[#007867]">
                            <CheckCircle2 className="h-3 w-3" />
                            {completedCount} completed
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#ffab00]/15 px-2 py-0.5 text-[#b76e00]">
                            <Circle className="h-2.5 w-2.5" />
                            {incompleteCount} incomplete
                          </span>
                        </div>

                        {taskCount > 0 && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-400/20">
                            <div
                              className="h-full rounded-full bg-[#00a76f] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[0.72rem] font-semibold text-[#637381]">
                            {taskCount} {taskCount === 1 ? "task" : "tasks"}
                            {taskCount > 0 ? ` · ${pct}%` : ""}
                          </span>
                          <Link
                            href={`/kanban/${board.id}/${t.id}`}
                            className="inline-flex items-center gap-1 text-xs font-extrabold text-[#00a76f] no-underline hover:text-[#007867]"
                          >
                            Open Board
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Clean Create Topic Modal (no GitHub URL demand) */}
      {showCreate && canEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowCreate(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-[20px] bg-white p-5.5 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
                Create Topic
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTopic} className="flex max-h-[76vh] flex-col gap-3.5 overflow-y-auto pr-0.5">
              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                Topic Name{" "}
                {topicGhMode !== "none" && topicGhUrl.trim()
                  ? "(auto-filled from repo if blank)"
                  : "*"}
                <input
                  required={!(topicGhMode !== "none" && topicGhUrl.trim())}
                  minLength={
                    topicGhMode !== "none" && topicGhUrl.trim() ? undefined : 2
                  }
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. Sprint 14"
                  className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold text-[#454f5b]">
                Description
                <textarea
                  rows={2}
                  value={topicDesc}
                  onChange={(e) => setTopicDesc(e.target.value)}
                  placeholder="Optional topic notes..."
                  className="rounded-[10px] border border-slate-400/35 bg-white px-3 py-2.5 text-sm font-normal text-[#1c252e] outline-none focus:border-[#00a76f]"
                />
              </label>

              {/* Optional GitHub Repository Dropdown for Topic */}
              <div className="space-y-2 rounded-2xl border border-slate-400/25 bg-[#f9fafb] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1c252e]">
                    <GitBranch className="h-3.5 w-3.5 text-[#00a76f]" />
                    GitHub Repository (Optional)
                  </span>
                  <a
                    href={`/api/github/connect?boardId=${encodeURIComponent(
                      boardId
                    )}&returnTo=${encodeURIComponent(`/kanban/${boardId}`)}`}
                    className="text-[0.7rem] font-bold text-[#00a76f] no-underline hover:underline"
                  >
                    {githubRepos.length > 0
                      ? "Manage GitHub App"
                      : "Install GitHub App"}
                  </a>
                </div>

                <CustomDropdown
                  value={topicGhMode}
                  searchable
                  searchPlaceholder="Search repositories..."
                  onChange={(val) => {
                    setTopicGhMode(val);
                    if (val === "none" || val === "custom") {
                      setTopicGhUrl("");
                      setTopicGhInstId("");
                    } else {
                      const picked = githubRepos.find((r) => r.fullName === val);
                      setTopicGhUrl(val);
                      setTopicGhInstId(picked?.installationId || "");
                      if (picked && !topicName.trim()) {
                        setTopicName(picked.name);
                      }
                    }
                  }}
                  options={[
                    {
                      value: "none",
                      label: "None — Blank Topic",
                      description: "Create topic without GitHub",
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

                {topicGhMode === "custom" && (
                  <input
                    type="text"
                    value={topicGhUrl}
                    onChange={(e) => {
                      setTopicGhUrl(e.target.value);
                      setTopicGhInstId("");
                    }}
                    placeholder="https://github.com/owner/repo or owner/repo"
                    className="w-full rounded-[10px] border border-slate-400/35 bg-white px-3 py-2 text-xs text-[#1c252e] outline-none focus:border-[#00a76f]"
                  />
                )}

                {topicGhMode !== "none" && topicGhUrl.trim() && (
                  <div className="space-y-2 pt-1 text-[0.72rem] text-[#454f5b]">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1 font-bold">
                        <span>Issue Opener</span>
                        <CustomDropdown
                          value={String(topicOpenColIdx)}
                          onChange={(v) => setTopicOpenColIdx(Number(v))}
                          options={[
                            { value: "0", label: "To Do" },
                            { value: "1", label: "In Progress" },
                            { value: "2", label: "Done" },
                          ]}
                        />
                      </div>
                      <div className="flex flex-col gap-1 font-bold">
                        <span>Done Column</span>
                        <CustomDropdown
                          value={String(topicDoneColIdx)}
                          onChange={(v) => setTopicDoneColIdx(Number(v))}
                          options={[
                            { value: "0", label: "To Do" },
                            { value: "1", label: "In Progress" },
                            { value: "2", label: "Done" },
                          ]}
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={topicGhSyncPrs}
                        onChange={(e) => setTopicGhSyncPrs(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#00a76f]"
                      />
                      Sync &amp; manage Pull Requests
                    </label>
                    <label className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={topicGhTwoWay}
                        onChange={(e) => setTopicGhTwoWay(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#00a76f]"
                      />
                      Two-way sync
                    </label>
                    <label className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={topicGhClosed}
                        onChange={(e) => setTopicGhClosed(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#00a76f]"
                      />
                      Include closed issues / PRs
                    </label>
                  </div>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-4 py-2 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="cursor-pointer rounded-[10px] bg-[#1c252e] px-4 py-2 text-xs font-bold text-white hover:bg-[#00a76f] disabled:opacity-55"
                >
                  {creating ? "Creating..." : "Create Topic"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {board && (
        <>
          <EditBoardDetailsModal
            open={showEdit}
            boardId={board.id}
            initialTitle={board.title}
            initialDescription={board.description}
            initialVisibility={board.visibility}
            onClose={() => setShowEdit(false)}
            onSaved={(updated) =>
              setBoard((prev) => (prev ? { ...prev, ...updated } : prev))
            }
          />
          <InviteBoardMembersModal
            open={showInvite}
            boardId={board.id}
            boardTitle={board.title}
            onClose={() => setShowInvite(false)}
          />
        </>
      )}

      {board && editingTopic && (
        <EditTopicDetailsModal
          open={Boolean(editingTopic)}
          boardId={board.id}
          topicId={editingTopic.id}
          initialName={editingTopic.name}
          initialDescription={editingTopic.description || ""}
          initialStatus={editingTopic.status === "closed" ? "closed" : "open"}
          onClose={() => setEditingTopic(null)}
          onSaved={(updated) => {
            setBoard((prev) =>
              prev
                ? {
                    ...prev,
                    topic: prev.topic.map((item) =>
                      item.id === editingTopic.id
                        ? { ...item, ...updated }
                        : item
                    ),
                  }
                : prev
            );
          }}
        />
      )}

      {board && githubTopic && (
        <GitHubIntegrationModal
          open={Boolean(githubTopic)}
          boardId={board.id}
          topicId={githubTopic.id}
          columns={
            (githubTopic.columns || []).map((c) => ({
              id: c.id,
              title: c.title,
              position: c.position,
              tasks: [],
            })) as unknown as IKanbanColumn[]
          }
          currentLink={githubTopic.githubLink || null}
          onClose={() => setGithubTopic(null)}
          onSynced={(nextLink) => {
            setBoard((prev) =>
              prev
                ? {
                    ...prev,
                    topic: prev.topic.map((item) =>
                      item.id === githubTopic.id
                        ? { ...item, githubLink: nextLink }
                        : item
                    ),
                  }
                : prev
            );
          }}
        />
      )}
    </div>
  );
}
