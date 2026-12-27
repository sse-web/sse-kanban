import type { IKanbanLinkedPr, IKanbanTask } from "@/types";
import { useAutoSave } from "@/hooks/autoSave";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  ExternalLink,
  GitBranch,
  GitMerge,
  GitPullRequest,
  Lock,
  Plus,
  RefreshCw,
  Unlock,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useDispatch, useSelector } from "@/store";
import {
  actions as kanbanActions,
  setCurrentTask,
  updateTask,
} from "@/store/slice/kanban";
import { emitKanbanMutation } from "@/lib/socket";
import { useDateRangePicker } from "@/components/others/date-picker";
import ReporterSection from "./reporter";
import AssigneeSection from "./assignee";
import LabelsSection, { type GitHubLabelMeta } from "./labels";
import PrioritySection from "./priority";
import DescriptionSection from "./description";
import AttachmentsSection from "./attachments";
import DatePicker from "./date";
import Modal from "@/components/others/modal";
import { CustomDropdown } from "@/components/others/custom-dropdown";

interface GitHubMetaCacheItem {
  repoFullName: string;
  twoWaySync: boolean;
  isPublicOnly: boolean;
  labels: GitHubLabelMeta[];
  milestones: Array<{
    number: number;
    title: string;
    dueOn: string | null;
    state: string;
  }>;
  assignees: Array<{
    login: string;
    avatarUrl: string | null;
  }>;
}

const ghMetaCache = new Map<string, GitHubMetaCacheItem>();

function fmtDate(d?: Date | null): string {
  if (!d || Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function KanbanTaskDetails({ data }: { data: IKanbanTask }) {
  const dispatch = useDispatch();
  const { access, board, currentTopic, githubLink } = useSelector(
    (state) => state.kanban
  );
  const canEdit = Boolean(access?.canEdit);
  const boardId = access?.boardId || board?.id || "";
  const topicId = currentTopic?.id || "";
  const [focused, setFocused] = useState(false);

  const isPr = data.githubItemType === "pr";
  const hasGitHubItem = Boolean(data.githubIssueNumber && data.githubIssueUrl);
  const linkedPrs: IKanbanLinkedPr[] = useMemo(
    () =>
      Array.isArray(data.githubLinkedPrs)
        ? (data.githubLinkedPrs as unknown as IKanbanLinkedPr[])
        : [],
    [data.githubLinkedPrs]
  );

  // GitHub action UI states
  const [creatingIssue, setCreatingIssue] = useState(false);
  const [showLockOptions, setShowLockOptions] = useState(false);
  const [lockReason, setLockReason] = useState<string>("resolved");
  const [controlBusy, setControlBusy] = useState<string | null>(null);
  const [mergeMethod, setMergeMethod] = useState<"squash" | "merge" | "rebase">(
    "squash"
  );
  const [refreshingPrs, setRefreshingPrs] = useState(false);

  const [ghMeta, setGhMeta] = useState<GitHubMetaCacheItem | null>(() => {
    const key = topicId && githubLink ? `${topicId}:${githubLink.repoFullName}` : "";
    return key && ghMetaCache.has(key) ? ghMetaCache.get(key)! : null;
  });

  // Fetch GitHub repo labels, milestones & assignees once per linked topic
  useEffect(() => {
    if (!boardId || !topicId || !githubLink) {
      setGhMeta(null);
      return;
    }
    const cacheKey = `${topicId}:${githubLink.repoFullName}`;
    if (ghMetaCache.has(cacheKey)) {
      setGhMeta(ghMetaCache.get(cacheKey)!);
      return;
    }
    let cancelled = false;
    fetch(
      `/api/kanban/${boardId}/github/metadata?topicId=${encodeURIComponent(
        topicId
      )}`,
      { cache: "no-store", credentials: "include" }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!cancelled && res?.linked) {
          const item: GitHubMetaCacheItem = {
            repoFullName: res.repoFullName || githubLink.repoFullName,
            twoWaySync: Boolean(res.twoWaySync),
            isPublicOnly: Boolean(res.isPublicOnly),
            labels: Array.isArray(res.labels) ? res.labels : [],
            milestones: Array.isArray(res.milestones) ? res.milestones : [],
            assignees: Array.isArray(res.assignees) ? res.assignees : [],
          };
          ghMetaCache.set(cacheKey, item);
          setGhMeta(item);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [boardId, topicId, githubLink]);

  // Auto-refresh linked PRs once when opening a GitHub Issue drawer
  const refreshedPrTaskRef = useRef<string | null>(null);
  useEffect(() => {
    if (!hasGitHubItem || isPr || !githubLink) return;
    if (refreshedPrTaskRef.current === data.id) return;
    refreshedPrTaskRef.current = data.id;

    fetch("/api/kanban/tasks/github-controls", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: data.id, action: "refresh_prs" }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.task) {
          dispatch(kanbanActions.updateTask(res.task));
        }
      })
      .catch(() => {});
  }, [data.id, hasGitHubItem, isPr, githubLink, dispatch]);

  const initialValues = useMemo(
    () => ({
      name: data.name,
      dueDate: (data.due || []).map((d) => new Date(d)),
      description: data.description,
      priority: data.priority,
      labels: data.labels || [],
      attachments: data.attachments || [],
      githubMilestoneNumber: data.githubMilestoneNumber ?? null,
      githubMilestoneTitle: data.githubMilestoneTitle ?? null,
      githubAssignees: data.githubAssignees || [],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.id]
  );

  const handleAutoSave = useCallback(
    async (updatedData: typeof initialValues) => {
      if (!canEdit) return;
      try {
        dispatch(
          updateTask({
            taskId: data.id,
            columnId: data.columnId,
            data: {
              ...updatedData,
              dueDate: updatedData.dueDate,
            },
          })
        );
      } catch (err) {
        console.error("Auto-save failed", err);
      }
    },
    [dispatch, data.id, data.columnId, canEdit]
  );

  const [taskData, setTaskData] = useAutoSave(initialValues, handleAutoSave, {
    delay: 800,
  });

  const handleChange = <K extends keyof typeof initialValues>(
    field: K,
    value: (typeof initialValues)[K]
  ) => {
    setTaskData((prev) => ({ ...prev, [field]: value }));
  };

  const dateProps = useDateRangePicker(
    taskData.dueDate[0],
    taskData.dueDate[1]
  );

  const dateMountedRef = useRef(false);
  useEffect(() => {
    if (!dateMountedRef.current) {
      dateMountedRef.current = true;
      return;
    }
    if (!dateProps.isError && dateProps.startDate && dateProps.endDate) {
      handleChange("dueDate", [dateProps.startDate, dateProps.endDate]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateProps.isError, dateProps.startDate, dateProps.endDate]);

  const handleMilestoneChange = (rawVal: string) => {
    if (!canEdit) return;
    if (!rawVal) {
      setTaskData((prev) => ({
        ...prev,
        githubMilestoneNumber: null,
        githubMilestoneTitle: null,
      }));
      return;
    }
    const num = Number(rawVal);
    const hit = ghMeta?.milestones.find((m) => m.number === num);
    if (!hit) return;

    setTaskData((prev) => {
      const nextDue = [...prev.dueDate];
      if (hit.dueOn) {
        const dueDateObj = new Date(hit.dueOn);
        if (!Number.isNaN(dueDateObj.getTime())) {
          if (!nextDue[0]) nextDue[0] = new Date();
          nextDue[1] = dueDateObj;
        }
      }
      return {
        ...prev,
        githubMilestoneNumber: hit.number,
        githubMilestoneTitle: hit.title,
        dueDate: nextDue,
      };
    });
  };

  const handleToggleGitHubAssignee = (login: string) => {
    if (!canEdit) return;
    setTaskData((prev) => {
      const exists = prev.githubAssignees.includes(login);
      return {
        ...prev,
        githubAssignees: exists
          ? prev.githubAssignees.filter((a) => a !== login)
          : [...prev.githubAssignees, login],
      };
    });
  };

  // Manual "Create GitHub Issue" for unlinked tasks
  const handleCreateGitHubIssue = async () => {
    if (creatingIssue || !canEdit) return;
    setCreatingIssue(true);
    try {
      const res = await fetch("/api/kanban/tasks/github-issue", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: data.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Could not create GitHub issue");
        return;
      }
      if (json.task) {
        dispatch(kanbanActions.updateTask(json.task));
        emitKanbanMutation("task:update", { entity: json.task });
        toast.success(`Created GitHub Issue #${json.task.githubIssueNumber}`);
      }
    } finally {
      setCreatingIssue(false);
    }
  };

  // Unified GitHub Controls (lock/unlock, mute/unmute, PR merge/close/reopen, refresh PRs)
  const runGitHubControl = async (
    action:
      | "lock"
      | "unlock"
      | "mute"
      | "unmute"
      | "pr_merge"
      | "pr_close"
      | "pr_reopen"
      | "refresh_prs",
    extra?: Record<string, unknown>
  ) => {
    if (action === "refresh_prs") setRefreshingPrs(true);
    else setControlBusy(action);

    try {
      const res = await fetch("/api/kanban/tasks/github-controls", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: data.id, action, ...(extra || {}) }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Action failed");
        return;
      }
      if (json.task) {
        dispatch(kanbanActions.updateTask(json.task));
        emitKanbanMutation("task:update", { entity: json.task });
      }
      if (action === "lock") {
        setShowLockOptions(false);
        toast.success("GitHub issue locked");
      } else if (action === "unlock") {
        toast.success("GitHub issue unlocked");
      } else if (action === "mute") {
        toast.success("Notifications disabled for this task");
      } else if (action === "unmute") {
        toast.success("Notifications enabled for this task");
      } else if (action === "pr_merge") {
        toast.success(`Pull Request #${data.githubIssueNumber} merged`);
      } else if (action === "pr_close") {
        toast.success(`Pull Request #${data.githubIssueNumber} closed`);
      } else if (action === "pr_reopen") {
        toast.success(`Pull Request #${data.githubIssueNumber} reopened`);
      } else if (action === "refresh_prs") {
        toast.success(
          `Found ${Array.isArray(json.linkedPrs) ? json.linkedPrs.length : 0} linked PR(s)`
        );
      }
    } finally {
      setControlBusy(null);
      setRefreshingPrs(false);
    }
  };

  // Find a synced PR task card on the current board by PR number
  const findPrCardIdOnBoard = (prNumber: number): string | null => {
    if (!currentTopic) return null;
    for (const col of currentTopic.columns) {
      const hit = col.tasks.find(
        (t) => t.githubItemType === "pr" && t.githubIssueNumber === prNumber
      );
      if (hit) return hit.id;
    }
    return null;
  };

  const startDate = taskData.dueDate[0] ? new Date(taskData.dueDate[0]) : null;
  const endDate = taskData.dueDate[1]
    ? new Date(taskData.dueDate[1])
    : startDate;

  const canWriteGitHub = Boolean(
    githubLink && githubLink.installationId && githubLink.installationId !== "public"
  );

  return (
    <>
      <div className="MuiBox-root css-twecvs">
        {/* 1. UNLINKED TASK ON GITHUB BOARD: Manual "Create GitHub Issue" Option */}
        {!hasGitHubItem && githubLink && canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-dashed border-slate-400/40 bg-[#f9fafb] px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1c252e]">
                <GitBranch className="h-3.5 w-3.5 text-[#00a76f]" />
                Local Kanban Task
              </div>
              <div className="text-[0.7rem] text-[#637381]">
                Not linked to{" "}
                <span className="font-mono font-semibold">
                  {githubLink.repoFullName}
                </span>
                .
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={controlBusy === "mute" || controlBusy === "unmute"}
                onClick={() =>
                  void runGitHubControl(
                    data.notificationsMuted ? "unmute" : "mute"
                  )
                }
                title={
                  data.notificationsMuted
                    ? "Enable notifications"
                    : "Disable notifications"
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-400/35 bg-white px-2 py-1.5 text-[0.7rem] font-bold text-[#454f5b] hover:bg-[#f4f6f8]"
              >
                {data.notificationsMuted ? (
                  <BellOff className="h-3.5 w-3.5 text-[#b76e00]" />
                ) : (
                  <Bell className="h-3.5 w-3.5" />
                )}
              </button>
              {canWriteGitHub && (
                <button
                  type="button"
                  disabled={creatingIssue}
                  onClick={() => void handleCreateGitHubIssue()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#1c252e] px-2.5 py-1.5 text-[0.72rem] font-bold text-white transition hover:bg-[#00a76f] disabled:opacity-55"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {creatingIssue ? "Creating..." : "Create GitHub Issue"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* 2. LINKED GITHUB ISSUE OR PULL REQUEST CARD */}
        {hasGitHubItem && (
          <div className="space-y-2.5 rounded-xl border border-slate-400/30 bg-[#f9fafb] p-3">
            {/* Top Status Header — entire row including Open/Closed/Merged ↗ pill is clickable */}
            <a
              href={data.githubIssueUrl!}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="group -m-1 flex w-[calc(100%+0.5rem)] cursor-pointer items-center justify-between gap-2 rounded-lg p-1 text-xs font-extrabold text-[#1c252e] no-underline transition hover:bg-black/[0.04]"
            >
              <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 group-hover:text-[#00a76f]">
                {isPr ? (
                  data.githubPrMerged ? (
                    <GitMerge className="h-3.5 w-3.5 shrink-0 text-[#5119b7]" />
                  ) : (
                    <GitPullRequest className="h-3.5 w-3.5 shrink-0 text-[#00a76f]" />
                  )
                ) : (
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#00a76f]" />
                )}
                <span className="truncate">
                  {isPr ? "Pull Request" : "GitHub Issue"} #
                  {data.githubIssueNumber}
                  {data.githubRepoFullName ? ` · ${data.githubRepoFullName}` : ""}
                </span>
              </span>

              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold ${
                  isPr && data.githubPrMerged
                    ? "bg-[#8e33ff]/15 text-[#5119b7]"
                    : isPr && data.githubPrDraft
                      ? "bg-slate-400/20 text-[#637381]"
                      : data.githubState === "closed"
                        ? isPr
                          ? "bg-[#ff5630]/15 text-[#b71d18]"
                          : "bg-[#8e33ff]/15 text-[#5119b7]"
                        : "bg-[#00a76f]/15 text-[#007867]"
                }`}
              >
                {isPr && data.githubPrMerged
                  ? "Merged ↗"
                  : isPr && data.githubPrDraft
                    ? "Draft ↗"
                    : data.githubState === "closed"
                      ? "Closed ↗"
                      : "Open ↗"}
              </span>
            </a>

            {/* PR Branch Pill */}
            {isPr && data.githubPrHeadBranch && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-[0.7rem] text-[#454f5b] border border-slate-400/20">
                <span className="truncate">
                  {data.githubPrHeadBranch}
                  {data.githubPrBaseBranch
                    ? ` → ${data.githubPrBaseBranch}`
                    : ""}
                </span>
                <a
                  href={`${data.githubIssueUrl}/files`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-sans text-[0.68rem] font-bold text-[#00a76f] no-underline hover:underline"
                >
                  Files
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            )}

            {/* Lock / Unlock + Mute / Unmute Controls */}
            {canEdit && (
              <div className="flex flex-wrap items-center gap-1.5">
                {canWriteGitHub && (
                  <button
                    type="button"
                    disabled={
                      controlBusy === "lock" || controlBusy === "unlock"
                    }
                    onClick={() => {
                      if (data.githubLocked) {
                        void runGitHubControl("unlock");
                      } else {
                        setShowLockOptions((prev) => !prev);
                      }
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[0.7rem] font-bold transition ${
                      data.githubLocked
                        ? "border-[#ffab00]/50 bg-[#ffab00]/15 text-[#7a4100]"
                        : "border-slate-400/35 bg-white text-[#454f5b] hover:bg-[#f4f6f8]"
                    }`}
                  >
                    {data.githubLocked ? (
                      <>
                        <Unlock className="h-3 w-3" />
                        {controlBusy === "unlock"
                          ? "Unlocking..."
                          : `Unlock (${data.githubLockReason || "Locked"})`}
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        Lock {isPr ? "PR" : "Issue"}
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={
                    controlBusy === "mute" || controlBusy === "unmute"
                  }
                  onClick={() =>
                    void runGitHubControl(
                      data.notificationsMuted ? "unmute" : "mute"
                    )
                  }
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[0.7rem] font-bold transition ${
                    data.notificationsMuted
                      ? "border-slate-400/40 bg-slate-400/15 text-[#454f5b]"
                      : "border-slate-400/35 bg-white text-[#454f5b] hover:bg-[#f4f6f8]"
                  }`}
                >
                  {data.notificationsMuted ? (
                    <>
                      <BellOff className="h-3 w-3 text-[#b76e00]" />
                      Notifications Muted
                    </>
                  ) : (
                    <>
                      <Bell className="h-3 w-3 text-[#00a76f]" />
                      Mute Notifications
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Lock Reason Picker */}
            {showLockOptions && !data.githubLocked && canEdit && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#ffab00]/40 bg-white p-2">
                <div className="min-w-[140px] flex-1">
                  <CustomDropdown
                    value={lockReason}
                    onChange={setLockReason}
                    options={[
                      { value: "resolved", label: "Reason: Resolved" },
                      { value: "off-topic", label: "Reason: Off-topic" },
                      { value: "too heated", label: "Reason: Too heated" },
                      { value: "spam", label: "Reason: Spam" },
                      { value: "", label: "No reason" },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  disabled={controlBusy === "lock"}
                  onClick={() =>
                    void runGitHubControl("lock", {
                      lockReason: lockReason || null,
                    })
                  }
                  className="cursor-pointer rounded-lg bg-[#1c252e] px-3 py-1.5 text-[0.72rem] font-bold text-white hover:bg-[#b76e00] disabled:opacity-50"
                >
                  {controlBusy === "lock" ? "Locking..." : "Confirm Lock"}
                </button>
              </div>
            )}

            {/* Pull Request Management Controls (Merge / Close / Reopen) */}
            {isPr && canEdit && canWriteGitHub && !data.githubPrMerged && (
              <div className="space-y-2 border-t border-slate-400/20 pt-2.5">
                <div className="text-[0.7rem] font-extrabold uppercase tracking-wide text-[#637381]">
                  Manage Pull Request
                </div>
                {data.githubState === "open" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {!data.githubPrDraft && (
                      <>
                        <div className="min-w-[140px] flex-1">
                          <CustomDropdown
                            value={mergeMethod}
                            onChange={(v) =>
                              setMergeMethod(
                                v === "merge" || v === "rebase" ? v : "squash"
                              )
                            }
                            options={[
                              { value: "squash", label: "Squash & merge" },
                              { value: "merge", label: "Create merge commit" },
                              { value: "rebase", label: "Rebase & merge" },
                            ]}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={controlBusy === "pr_merge"}
                          onClick={() =>
                            void runGitHubControl("pr_merge", { mergeMethod })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#00a76f] px-3 py-1.5 text-[0.72rem] font-bold text-white hover:bg-[#007867] disabled:opacity-50"
                        >
                          <GitMerge className="h-3.5 w-3.5" />
                          {controlBusy === "pr_merge" ? "Merging..." : "Merge PR"}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={controlBusy === "pr_close"}
                      onClick={() => void runGitHubControl("pr_close")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#ff5630]/35 bg-[#ff5630]/10 px-2.5 py-1.5 text-[0.72rem] font-bold text-[#b71d18] hover:bg-[#ff5630]/15 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {controlBusy === "pr_close" ? "Closing..." : "Close PR"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={controlBusy === "pr_reopen"}
                    onClick={() => void runGitHubControl("pr_reopen")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#1c252e] px-3 py-1.5 text-[0.72rem] font-bold text-white hover:bg-[#00a76f] disabled:opacity-50"
                  >
                    <GitPullRequest className="h-3.5 w-3.5" />
                    {controlBusy === "pr_reopen" ? "Reopening..." : "Reopen PR"}
                  </button>
                )}
              </div>
            )}

            {/* Attached / Linked Pull Requests Panel (for GitHub Issues) */}
            {!isPr && (
              <div className="space-y-1.5 border-t border-slate-400/20 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[0.7rem] font-extrabold uppercase tracking-wide text-[#637381]">
                    <GitPullRequest className="h-3 w-3 text-[#5119b7]" />
                    Attached Pull Requests ({linkedPrs.length})
                  </span>
                  <button
                    type="button"
                    disabled={refreshingPrs}
                    onClick={() => void runGitHubControl("refresh_prs")}
                    title="Refresh attached Pull Requests"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.68rem] font-bold text-[#00a76f] hover:bg-[#00a76f]/10"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${refreshingPrs ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </button>
                </div>

                {linkedPrs.length === 0 ? (
                  <div className="text-[0.7rem] text-[#919eab]">
                    No pull requests linked to #{data.githubIssueNumber} yet.
                    Reference <code>#{data.githubIssueNumber}</code> in a PR
                    title or body to attach it automatically.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {linkedPrs.map((pr) => {
                      const prCardId = findPrCardIdOnBoard(pr.number);
                      return (
                        <div
                          key={pr.number}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-400/20 bg-white px-2.5 py-2"
                        >
                          <a
                            href={pr.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="group block min-w-0 flex-1 cursor-pointer no-underline"
                          >
                            <span className="block truncate text-xs font-bold text-[#1c252e] group-hover:text-[#00a76f]">
                              PR #{pr.number}: {pr.title}
                            </span>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.66rem]">
                              <span
                                className={`rounded-full px-1.5 py-0.5 font-bold ${
                                  pr.merged
                                    ? "bg-[#8e33ff]/15 text-[#5119b7]"
                                    : pr.draft
                                      ? "bg-slate-400/20 text-[#637381]"
                                      : pr.state === "closed"
                                        ? "bg-[#ff5630]/15 text-[#b71d18]"
                                        : "bg-[#00a76f]/15 text-[#007867]"
                                }`}
                              >
                                {pr.merged
                                  ? "Merged"
                                  : pr.draft
                                    ? "Draft"
                                    : pr.state === "closed"
                                      ? "Closed"
                                      : "Open"}
                              </span>
                              {pr.headRef && (
                                <span className="truncate font-mono text-[#637381]">
                                  {pr.headRef}
                                  {pr.baseRef ? ` → ${pr.baseRef}` : ""}
                                </span>
                              )}
                            </div>
                          </a>

                          <div className="flex shrink-0 items-center gap-1">
                            {prCardId && (
                              <button
                                type="button"
                                onClick={() =>
                                  dispatch(setCurrentTask(prCardId))
                                }
                                className="cursor-pointer rounded-md bg-[#1c252e] px-2 py-1 text-[0.68rem] font-bold text-white hover:bg-[#00a76f]"
                              >
                                Manage
                              </button>
                            )}
                            <a
                              href={pr.htmlUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Open PR on GitHub"
                              className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-md border border-slate-400/25 text-[#637381] hover:text-[#1c252e]"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Task Name Input */}
        <div
          className={`MuiInputBase-root MuiInputBase-colorPrimary css-1yvgeqb ${
            focused ? "Mui-focused" : ""
          }`}
        >
          <input
            placeholder="Task name"
            className="MuiInputBase-input css-1q1t8b5"
            type="text"
            readOnly={!canEdit}
            value={taskData.name}
            onChange={(e) => canEdit && handleChange("name", e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
        </div>

        <ReporterSection reporter={data.reporter} />
        <AssigneeSection
          boardId={boardId}
          taskId={data.id}
          assignees={data.assignee}
          canEdit={canEdit}
        />

        {/* GitHub Collaborator Assignees */}
        {githubLink &&
          ((ghMeta?.assignees.length || 0) > 0 ||
            taskData.githubAssignees.length > 0) && (
            <div className="MuiBox-root css-k008qs">
              <span className="css-7wf9v8">GH Assignees</span>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "6px",
                  flex: 1,
                }}
              >
                {(ghMeta?.assignees || []).map((a) => {
                  const active = taskData.githubAssignees.includes(a.login);
                  return (
                    <button
                      key={a.login}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => handleToggleGitHubAssignee(a.login)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "3px 8px 3px 4px",
                        borderRadius: "999px",
                        border: active
                          ? "1px solid #00a76f"
                          : "1px solid rgba(145, 158, 171, 0.32)",
                        background: active
                          ? "rgba(0, 167, 111, 0.12)"
                          : "transparent",
                        color: active ? "#007867" : "#454f5b",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        cursor: canEdit ? "pointer" : "default",
                      }}
                    >
                      {a.avatarUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={a.avatarUrl}
                          alt={a.login}
                          style={{
                            width: "18px",
                            height: "18px",
                            borderRadius: "999px",
                          }}
                        />
                      )}
                      @{a.login}
                    </button>
                  );
                })}
                {(!ghMeta || ghMeta.assignees.length === 0) &&
                  taskData.githubAssignees.map((login) => (
                    <span
                      key={login}
                      style={{
                        padding: "3px 8px",
                        borderRadius: "999px",
                        background: "#f4f6f8",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        color: "#454f5b",
                      }}
                    >
                      @{login}
                    </span>
                  ))}
              </div>
            </div>
          )}

        <LabelsSection
          labels={taskData.labels}
          readOnly={!canEdit}
          githubLabels={ghMeta?.labels || []}
          onChange={(newLabels) => canEdit && handleChange("labels", newLabels)}
        />

        {/* GitHub Milestone Selector */}
        {githubLink &&
          ((ghMeta?.milestones.length || 0) > 0 ||
            taskData.githubMilestoneTitle) && (
            <div className="MuiBox-root css-70qvj9">
              <span className="css-7wf9v8">Milestone</span>
              {canEdit && (ghMeta?.milestones.length || 0) > 0 ? (
                <div style={{ flex: 1, minWidth: 0 }}>
                  <CustomDropdown
                    value={
                      taskData.githubMilestoneNumber != null
                        ? String(taskData.githubMilestoneNumber)
                        : ""
                    }
                    onChange={(val) => handleMilestoneChange(val)}
                    options={[
                      { value: "", label: "No milestone" },
                      ...(ghMeta?.milestones || []).map((m) => ({
                        value: String(m.number),
                        label: m.title,
                        badge: m.dueOn
                          ? `Due ${fmtDate(new Date(m.dueOn))}`
                          : undefined,
                      })),
                    ]}
                  />
                </div>
              ) : (
                <span
                  style={{
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    color: "#1c252e",
                  }}
                >
                  {taskData.githubMilestoneTitle || "None"}
                </span>
              )}
            </div>
          )}

        {/* Start & End Date Section */}
        <div className="MuiBox-root css-70qvj9">
          <span className="css-7wf9v8">Start – End</span>
          <button
            disabled={!canEdit}
            onClick={() => canEdit && dateProps.onOpen()}
            className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeSmall css-p6bh2o"
            type="button"
            style={{ fontWeight: 700 }}
          >
            {dateProps.isError
              ? "Invalid dates"
              : startDate && endDate
                ? `${fmtDate(startDate)} → ${fmtDate(endDate)}`
                : dateProps.shortLabel || "Set Start & End Date"}
            <span className="MuiTouchRipple-root css-4mb1j7"></span>
          </button>
        </div>

        {/* Priority Section */}
        <PrioritySection
          currentPriority={taskData.priority}
          onChange={(val) => canEdit && handleChange("priority", val)}
        />

        {/* Description Section */}
        <DescriptionSection
          value={taskData.description}
          onChange={(val) => canEdit && handleChange("description", val)}
        />

        {/* Attachments Section */}
        <AttachmentsSection
          attachments={taskData.attachments}
          readOnly={!canEdit}
          onChange={(newAttachments) =>
            canEdit && handleChange("attachments", newAttachments)
          }
        />
      </div>

      {dateProps.open && (
        <Modal open={dateProps.open} onClose={() => dateProps.onClose()}>
          <DatePicker {...dateProps} />
        </Modal>
      )}
    </>
  );
}
