import type { IKanbanTask } from "@/types";
import { useAutoSave } from "@/hooks/autoSave";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "@/store";
import { updateTask } from "@/store/slice/kanban";
import { useDateRangePicker } from "@/components/others/date-picker";
import ReporterSection from "./reporter";
import AssigneeSection from "./assignee";
import LabelsSection, { type GitHubLabelMeta } from "./labels";
import PrioritySection from "./priority";
import DescriptionSection from "./description";
import AttachmentsSection from "./attachments";
import DatePicker from "./date";
import Modal from "@/components/others/modal";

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

  const [ghMeta, setGhMeta] = useState<GitHubMetaCacheItem | null>(() =>
    topicId && ghMetaCache.has(topicId) ? ghMetaCache.get(topicId)! : null
  );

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

  const startDate = taskData.dueDate[0] ? new Date(taskData.dueDate[0]) : null;
  const endDate = taskData.dueDate[1]
    ? new Date(taskData.dueDate[1])
    : startDate;

  return (
    <>
      <div className="MuiBox-root css-twecvs">
        {data.githubIssueNumber && data.githubIssueUrl && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              padding: "10px 12px",
              borderRadius: "12px",
              border: "1px solid rgba(145, 158, 171, 0.28)",
              background: "#f9fafb",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <a
                href={data.githubIssueUrl}
                target="_blank"
                rel="noreferrer"
                style={{
                  color: "#1c252e",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                GitHub Issue #{data.githubIssueNumber}
                {data.githubRepoFullName ? ` · ${data.githubRepoFullName}` : ""}
              </a>
              <span
                style={{
                  padding: "2px 7px",
                  borderRadius: "999px",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  background:
                    data.githubState === "closed"
                      ? "rgba(142, 51, 255, 0.14)"
                      : "rgba(0, 167, 111, 0.14)",
                  color:
                    data.githubState === "closed" ? "#5119b7" : "#007867",
                }}
              >
                {data.githubState === "closed" ? "Closed ↗" : "Open ↗"}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                fontSize: "0.7rem",
                color: "#637381",
              }}
            >
              <span>
                {ghMeta?.twoWaySync
                  ? "Two-way sync active: edits, dates, labels, subtasks & comments sync to GitHub."
                  : ghMeta?.isPublicOnly
                    ? "Imported in public read-only mode. Install GitHub App to sync edits back."
                    : "Synced from GitHub repository."}
              </span>
              {ghMeta?.isPublicOnly && access?.canManage && (
                <a
                  href={`/api/github/connect?boardId=${encodeURIComponent(
                    boardId
                  )}&topicId=${encodeURIComponent(
                    topicId
                  )}&returnTo=${encodeURIComponent(
                    typeof window !== "undefined" ? window.location.pathname : "/"
                  )}`}
                  style={{
                    color: "#00a76f",
                    fontWeight: 700,
                    textDecoration: "none",
                    whiteSpace: "nowrap",
                  }}
                >
                  Enable Two-Way →
                </a>
              )}
            </div>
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

        {/* GitHub Collaborator Assignees (shown on GitHub-linked boards) */}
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
                <select
                  value={taskData.githubMilestoneNumber ?? ""}
                  onChange={(e) => handleMilestoneChange(e.target.value)}
                  style={{
                    flex: 1,
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid rgba(145, 158, 171, 0.35)",
                    background: "#ffffff",
                    color: "#1c252e",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    outline: "none",
                  }}
                >
                  <option value="">No milestone</option>
                  {(ghMeta?.milestones || []).map((m) => (
                    <option key={m.number} value={m.number}>
                      {m.title}
                      {m.dueOn ? ` (Due ${fmtDate(new Date(m.dueOn))})` : ""}
                    </option>
                  ))}
                </select>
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
