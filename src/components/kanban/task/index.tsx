import { Draggable } from "@hello-pangea/dnd";
import {
  ArrowRightLeft,
  BellOff,
  CheckCircle2,
  Circle,
  GitMerge,
  GitPullRequest,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import type { IKanbanColumn, IKanbanLinkedPr, IKanbanTask } from "@/types";
import { useGlobalSelect } from "@/components/others/mui/select";
import { useDispatch, useSelector } from "@/store";
import { setCurrentTask, updateTask } from "@/store/slice/kanban";
import { isTaskCompleted } from "@/lib/task-stats";
import { TaskAssignees, TaskPriority, TaskStats } from "./components";

interface TaskProps {
  task: IKanbanTask;
  index: number;
  canEdit?: boolean;
  columnTitle?: string;
  allColumns?: IKanbanColumn[];
  onMoveTaskToColumn?: (
    taskId: string,
    sourceColumnId: string,
    targetColumnId: string
  ) => void;
}

export default function Task(props: TaskProps) {
  const dispatch = useDispatch();
  const { openSelect } = useGlobalSelect();
  const { currentTask, githubLink } = useSelector((state) => state.kanban);
  const isDetailOpen = currentTask && currentTask.id === props.task.id;
  const completed = isTaskCompleted(props.task, {
    columnId: props.task.columnId,
    columnTitle: props.columnTitle,
    doneColumnId: githubLink?.doneColumnId,
  });
  const canQuickMove = Boolean(
    props.canEdit !== false &&
      props.onMoveTaskToColumn &&
      props.allColumns &&
      props.allColumns.length > 1
  );

  const handleToggleCompleted = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (props.canEdit === false) return;
    const nextCompleted = !props.task.completed;
    dispatch(
      updateTask({
        taskId: props.task.id,
        columnId: props.task.columnId,
        data: { completed: nextCompleted },
      })
    );
    toast.success(nextCompleted ? "Marked task complete" : "Reopened task");
  };

  const handleOpenMoveMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!canQuickMove || !props.allColumns || !props.onMoveTaskToColumn) return;
    const targets = props.allColumns.filter((c) => c.id !== props.task.columnId);
    if (targets.length === 0) return;

    openSelect({
      trigger: e.currentTarget,
      options: targets.map((c) => ({
        id: c.id,
        label: `Move to ${c.title}`,
        value: c.id,
      })),
      onSelect: (targetColId) => {
        props.onMoveTaskToColumn?.(
          props.task.id,
          props.task.columnId,
          targetColId
        );
      },
    });
  };

  const isPr = props.task.githubItemType === "pr";
  const linkedPrs: IKanbanLinkedPr[] = Array.isArray(props.task.githubLinkedPrs)
    ? (props.task.githubLinkedPrs as unknown as IKanbanLinkedPr[])
    : [];

  const totalSubtasks = props.task.subtasks?.length || 0;
  const doneSubtasks =
    props.task.subtasks?.filter((s) => s.completed).length || 0;

  const hasFooterContent =
    (props.task.comments?.length || 0) > 0 ||
    (props.task.attachments?.length || 0) > 0 ||
    (props.task.assignee?.length || 0) > 0 ||
    (props.task._count?.taskLikes || 0) > 0 ||
    totalSubtasks > 0 ||
    linkedPrs.length > 0 ||
    props.canEdit !== false;

  const handleTaskClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    dispatch(setCurrentTask(props.task.id));
  };

  const ghBadgeBg = isPr
    ? props.task.githubPrMerged
      ? "rgba(142, 51, 255, 0.14)"
      : props.task.githubPrDraft
        ? "rgba(145, 158, 171, 0.2)"
        : props.task.githubState === "closed"
          ? "rgba(255, 86, 48, 0.14)"
          : "rgba(0, 167, 111, 0.14)"
    : props.task.githubState === "closed"
      ? "rgba(142, 51, 255, 0.12)"
      : "rgba(0, 167, 111, 0.12)";

  const ghBadgeColor = isPr
    ? props.task.githubPrMerged
      ? "#5119b7"
      : props.task.githubPrDraft
        ? "#637381"
        : props.task.githubState === "closed"
          ? "#b71d18"
          : "#007867"
    : props.task.githubState === "closed"
      ? "#5119b7"
      : "#007867";

  return (
    <Draggable
      draggableId={props.task.id}
      index={props.index}
      isDragDisabled={props.canEdit === false}
    >
      {(provided) => (
        <li
          data-task-id={props.task.id}
          className={`minimal__kanban__item__root ${
            isDetailOpen ? "--open-details" : ""
          } css-1wrbrwa`}
          ref={provided.innerRef}
          onClick={handleTaskClick}
          {...provided.dragHandleProps}
          {...provided.draggableProps}
        >
          {props.task.attachments && props.task.attachments.length > 0 && (
            <div className="MuiBox-root css-1fpbn3p">
              <img
                className="minimal__image__root MuiBox-root css-1sv1pbo"
                alt={props.task.attachments[0]}
                src={props.task.attachments[0]}
              />
            </div>
          )}
          <div className="css-m1s1we">
            <TaskPriority priority={props.task.priority} />

            {(props.task.githubIssueNumber ||
              props.task.githubMilestoneTitle ||
              props.task.githubLocked ||
              props.task.notificationsMuted) && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "4px",
                  marginBottom: "6px",
                  paddingRight: "22px",
                }}
              >
                {props.task.githubIssueNumber && props.task.githubIssueUrl && (
                  <a
                    href={props.task.githubIssueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    draggable={false}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: "relative",
                      zIndex: 2,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 9px",
                      borderRadius: "6px",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      lineHeight: 1.2,
                      textDecoration: "none",
                      cursor: "pointer",
                      touchAction: "manipulation",
                      background: ghBadgeBg,
                      color: ghBadgeColor,
                    }}
                  >
                    {isPr ? (
                      props.task.githubPrMerged ? (
                        <GitMerge size={11} />
                      ) : (
                        <GitPullRequest size={11} />
                      )
                    ) : null}
                    {isPr
                      ? `PR #${props.task.githubIssueNumber}${
                          props.task.githubPrMerged
                            ? " · Merged"
                            : props.task.githubPrDraft
                              ? " · Draft"
                              : ""
                        }`
                      : `GH #${props.task.githubIssueNumber}`}
                  </a>
                )}

                {props.task.githubMilestoneTitle && (
                  <span
                    style={{
                      padding: "2px 7px",
                      borderRadius: "6px",
                      fontSize: "0.66rem",
                      fontWeight: 700,
                      background: "rgba(0, 184, 217, 0.12)",
                      color: "#006c9c",
                      maxWidth: "120px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {props.task.githubMilestoneTitle}
                  </span>
                )}

                {props.task.githubLocked && (
                  <span
                    title={`Locked${
                      props.task.githubLockReason
                        ? ` (${props.task.githubLockReason})`
                        : ""
                    }`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "2px 5px",
                      borderRadius: "6px",
                      background: "rgba(255, 171, 0, 0.16)",
                      color: "#b76e00",
                    }}
                  >
                    <Lock size={11} />
                  </span>
                )}

                {props.task.notificationsMuted && (
                  <span
                    title="Notifications muted"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "2px 5px",
                      borderRadius: "6px",
                      background: "rgba(145, 158, 171, 0.16)",
                      color: "#637381",
                    }}
                  >
                    <BellOff size={11} />
                  </span>
                )}
              </div>
            )}

            <span
              className="MuiTypography-root MuiTypography-subtitle2 MuiTypography-noWrap css-r9of5j"
              style={
                completed
                  ? {
                      textDecoration: "line-through",
                      opacity: 0.72,
                    }
                  : undefined
              }
            >
              {props.task.name}
            </span>

            {isPr && props.task.githubPrHeadBranch && (
              <div
                style={{
                  marginTop: "4px",
                  fontFamily: "monospace",
                  fontSize: "0.66rem",
                  color: "#637381",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {props.task.githubPrHeadBranch}
                {props.task.githubPrBaseBranch
                  ? ` → ${props.task.githubPrBaseBranch}`
                  : ""}
              </div>
            )}

            {props.task.labels && props.task.labels.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "4px",
                  marginTop: "6px",
                }}
              >
                {props.task.labels.slice(0, 3).map((lbl) => (
                  <span
                    key={lbl}
                    style={{
                      padding: "1px 6px",
                      borderRadius: "5px",
                      background: "rgba(145, 158, 171, 0.14)",
                      color: "#454f5b",
                      fontSize: "0.66rem",
                      fontWeight: 700,
                    }}
                  >
                    {lbl}
                  </span>
                ))}
                {props.task.labels.length > 3 && (
                  <span
                    style={{
                      fontSize: "0.66rem",
                      fontWeight: 700,
                      color: "#919eab",
                    }}
                  >
                    +{props.task.labels.length - 3}
                  </span>
                )}
              </div>
            )}

            {hasFooterContent && (
              <div className="MuiBox-root css-1513z0b">
                <TaskStats task={props.task} />
                {totalSubtasks > 0 && (
                  <span
                    style={{
                      marginLeft: "8px",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color:
                        doneSubtasks === totalSubtasks ? "#00a76f" : "#637381",
                    }}
                  >
                    ☑ {doneSubtasks}/{totalSubtasks}
                  </span>
                )}
                {!isPr && linkedPrs.length > 0 && (
                  <span
                    title={`${linkedPrs.length} attached Pull Request${
                      linkedPrs.length === 1 ? "" : "s"
                    }`}
                    style={{
                      marginLeft: "8px",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "3px",
                      fontSize: "0.68rem",
                      fontWeight: 700,
                      color: "#5119b7",
                    }}
                  >
                    <GitPullRequest size={11} />
                    {linkedPrs.length}
                  </span>
                )}
                <span className="MuiBox-root css-i9gxme"></span>
                <TaskAssignees assignees={props.task.assignee} />
                {props.canEdit !== false && (
                  <div
                    className="ml-1.5 inline-flex shrink-0 items-center gap-1"
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={handleToggleCompleted}
                      title={
                        completed ? "Mark incomplete" : "Mark task complete"
                      }
                      aria-label={
                        completed ? "Mark incomplete" : "Mark task complete"
                      }
                      className={`inline-flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-md border transition ${
                        completed
                          ? "border-[#00a76f]/40 bg-[#00a76f]/12 text-[#007867]"
                          : "border-slate-400/25 bg-[#f9fafb] text-[#637381] hover:border-[#00a76f]/50 hover:text-[#007867]"
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Circle className="h-3.5 w-3.5" />
                      )}
                    </button>
                    {canQuickMove && (
                      <button
                        type="button"
                        onClick={handleOpenMoveMenu}
                        title="Move to another column"
                        aria-label="Move to another column"
                        className="inline-flex h-6.5 cursor-pointer items-center gap-0.5 rounded-md border border-slate-400/25 bg-[#f9fafb] px-1.5 text-[0.65rem] font-bold text-[#454f5b] transition hover:border-[#00a76f]/50 hover:text-[#007867]"
                      >
                        <ArrowRightLeft className="h-3 w-3" />
                        <span className="md:hidden">Move</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </li>
      )}
    </Draggable>
  );
}
