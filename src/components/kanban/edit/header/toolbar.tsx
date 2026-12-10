import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { useDispatch, useSelector } from "@/store";
import { useDeleteModal } from "@/context/delete-modal";
import {
  deleteTask,
  duplicateTask,
  toggleTaskLike,
  updateTask,
} from "@/store/slice/kanban";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { IKanbanColumn } from "@/types";
import {
  ArrowDownIcon,
  CloseIcon,
  LikeIcon,
  MenuIcon,
  TrashIcon,
} from "./icons";
import { useGlobalSelect } from "@/components/others/mui/select";

type ToolbarProps = {
  handleClose: () => void;
};

export default function KanbanHeaderToolbar({ handleClose }: ToolbarProps) {
  const { openSelect } = useGlobalSelect();
  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const matches = useMediaQuery("(min-width: 600px)");
  const { currentTask, currentTopic, access } = useSelector((state) => state.kanban);
  const canEdit = Boolean(access?.canEdit);
  const dispatch = useDispatch();
  const { openModal } = useDeleteModal();

  const taskId = currentTask?.id;

  // Load real liked status for the currently open task
  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;
    fetch(`/api/kanban/tasks/like?taskId=${encodeURIComponent(taskId)}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.liked === "boolean") {
          setLiked(data.liked);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [taskId]);

  if (!currentTask || !currentTopic) return null;

  const currentColTitle =
    currentTopic.columns.find(
      (col: IKanbanColumn) => col.id === currentTask.columnId
    )?.title || "Status";

  const handleStatusChange = (targetColumnId: string) => {
    if (!targetColumnId || targetColumnId === currentTask.columnId) return;
    const destCol = currentTopic.columns.find((c) => c.id === targetColumnId);
    dispatch(
      updateTask({
        taskId: currentTask.id,
        columnId: currentTask.columnId,
        targetColumnId,
        data: {},
      })
    );
    if (destCol) {
      toast.success(`Moved to "${destCol.title}"`);
    }
  };

  const handleOpenStatusMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    const options = currentTopic.columns.map((col) => ({
      id: col.id,
      label: col.title,
      value: col.id,
    }));

    openSelect({
      trigger: e.currentTarget,
      options,
      selectedValue: currentTask.columnId,
      onSelect: (val) => handleStatusChange(String(val)),
    });
  };

  const handleLikeToggle = async () => {
    if (likeBusy) return;
    setLikeBusy(true);
    const optimistic = !liked;
    setLiked(optimistic);
    try {
      const res = await dispatch(toggleTaskLike(currentTask.id));
      if (res && typeof res.liked === "boolean") {
        setLiked(res.liked);
      } else {
        setLiked(!optimistic);
      }
    } finally {
      setLikeBusy(false);
    }
  };

  const handleDelete = () => {
    openModal(
      "Delete",
      `Are you sure want to delete <strong> ${currentTask.name} </strong>?`,
      () => {
        dispatch(
          deleteTask({ taskId: currentTask.id, columnId: currentTask.columnId })
        );
        toast.success("Task deleted");
      }
    );
  };

  const handleOpenMoreMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    openSelect({
      trigger: e.currentTarget,
      options: [
        {
          id: "toggle-complete",
          label: currentTask.completed ? "Mark as incomplete" : "Mark as complete",
          value: "toggle-complete",
        },
        {
          id: "duplicate",
          label: "Duplicate task",
          value: "duplicate",
        },
        {
          id: "copy-link",
          label: "Copy task link",
          value: "copy-link",
        },
        {
          id: "delete",
          label: "Delete task",
          value: "delete",
        },
      ],
      onSelect: async (action) => {
        if (action === "toggle-complete") {
          const nextCompleted = !currentTask.completed;
          dispatch(
            updateTask({
              taskId: currentTask.id,
              columnId: currentTask.columnId,
              data: { completed: nextCompleted },
            })
          );
          toast.success(
            nextCompleted ? "Task marked complete" : "Task reopened"
          );
        } else if (action === "duplicate") {
          const copy = await dispatch(duplicateTask(currentTask.id));
          if (copy) toast.success("Task duplicated");
        } else if (action === "copy-link") {
          try {
            const deepUrl = `${window.location.origin}${window.location.pathname}?column=${encodeURIComponent(
              currentTask.columnId
            )}&task=${encodeURIComponent(currentTask.id)}`;
            await navigator.clipboard.writeText(deepUrl);
            toast.success("Task link copied");
          } catch {
            toast.error("Could not copy link");
          }
        } else if (action === "delete") {
          handleDelete();
        }
      },
    });
  };

  return (
    <div className="css-9qyqou">
      {!matches && (
        <button
          className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-jgkg1p"
          onClick={handleClose}
          aria-label="Close"
          type="button"
        >
          <CloseIcon />
        </button>
      )}

      <button
        type="button"
        disabled={!canEdit}
        onClick={canEdit ? handleOpenStatusMenu : undefined}
        className="MuiButtonBase-root MuiButton-root MuiButton-soft MuiButton-sizeSmall MuiButton-colorInherit css-1nyh9bv"
      >
        {currentColTitle}
        <span className="MuiButton-icon MuiButton-endIcon css-1tjs6m6">
          <ArrowDownIcon />
        </span>
      </button>

      <span className="MuiBox-root css-i9gxme"></span>

      {canEdit ? (
      <div className="MuiBox-root css-k008qs">
        <button
          type="button"
          disabled={likeBusy}
          className={`MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium ${
            liked ? "css-1ax6mz8 MuiIconButton-colorPrimary" : "css-2qx3kq"
          }`}
          onClick={() => void handleLikeToggle()}
          aria-label="Like task"
          title={liked ? "Unlike task" : "Like task"}
        >
          <LikeIcon />
          <span className="MuiTouchRipple-root css-4mb1j7"></span>
        </button>

        <button
          type="button"
          className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-2qx3kq"
          onClick={handleDelete}
          aria-label="Delete task"
          title="Delete task"
        >
          <TrashIcon />
        </button>

        <button
          type="button"
          className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-2qx3kq"
          onClick={handleOpenMoreMenu}
          aria-label="More actions"
          title="More actions"
        >
          <MenuIcon />
        </button>
      </div>
      ) : (
        <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#637381" }}>
          View Only
        </span>
      )}
    </div>
  );
}
