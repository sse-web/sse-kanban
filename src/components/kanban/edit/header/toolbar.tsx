import React, { useState } from "react";
import { useDispatch, useSelector } from "@/store";
import { useDeleteModal } from "@/context/delete-modal";
import { deleteTask } from "@/store/slice/kanban";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { IKanbanColumn } from "@/types";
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
  const matches = useMediaQuery("(min-width: 600px)");
  const { currentTask, currentTopic } = useSelector((state) => state.kanban);
  const dispatch = useDispatch();
  const { openModal } = useDeleteModal();

  if (!currentTask || !currentTopic) return null;

  const [title, setTitle] = useState(
    currentTopic.columns.find(
      (col: IKanbanColumn) => col.id === currentTask.columnId
    )?.title || "Status"
  );

  const handleStatusChange = (columnId: string) => {
    setTitle(
      currentTopic.columns.find((col: IKanbanColumn) => col.id === columnId)
        ?.title || "Status"
    );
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
      selectedValue: currentTopic.columns.find(
        (col: IKanbanColumn) => col.title === title
      )?.id,
      onSelect: (val) => handleStatusChange(val),
    });
  };

  const handleDelete = () => {
    openModal(
      "Delete",
      `Are you sure want to delete <strong> ${currentTask.name} </strong>?`,
      () => {
        dispatch(
          deleteTask({ taskId: currentTask.id, columnId: currentTask.columnId })
        );
      }
    );
  };

  return (
    <>
      <div className="css-9qyqou">
        {!matches && (
          <button
            className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-jgkg1p"
            onClick={handleClose}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        )}

        <button
          onClick={handleOpenStatusMenu}
          className="MuiButtonBase-root MuiButton-root MuiButton-soft MuiButton-sizeSmall MuiButton-colorInherit css-1nyh9bv"
        >
          {/* To Do */}
          {title}
          <span className="MuiButton-icon MuiButton-endIcon css-1tjs6m6">
            <ArrowDownIcon />
          </span>
        </button>

        <span className="MuiBox-root css-i9gxme"></span>

        <div className="MuiBox-root css-k008qs">
          <button
            className={`MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium ${
              liked ? "css-1ax6mz8 MuiIconButton-colorPrimary" : "css-2qx3kq"
            }`}
            onClick={() => setLiked(!liked)}
            aria-label="Like"
          >
            <LikeIcon />
            <span className="MuiTouchRipple-root css-4mb1j7"></span>
          </button>

          <button
            className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-2qx3kq"
            onClick={handleDelete}
            aria-label="Delete task"
          >
            <TrashIcon />
          </button>

          <button className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-2qx3kq">
            <MenuIcon />
          </button>
        </div>
      </div>
    </>
  );
}
