import type { IKanbanColumn } from "@/types";
import { Draggable, Droppable } from "@hello-pangea/dnd";
import KanbanColumnInput from "./input";
import Task from "../task";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useClickAnyWhere } from "@/hooks/useClickAnyWhere";
import { useDispatch } from "@/store";
import {
  addTask,
  clearColumn,
  deleteColumn,
  updateColumn,
} from "@/store/slice/kanban";
import KanbanColumnMenu from "./menu";

interface ColumnsProps {
  fixed: boolean;
  canEdit?: boolean;
  column: IKanbanColumn;
  allColumns?: IKanbanColumn[];
  index: number;
  mobileHidden?: boolean;
  isAddingTask: boolean;
  onOpenAdd: () => void;
  onCloseAdd: () => void;
  onMoveTaskToColumn?: (
    taskId: string,
    sourceColumnId: string,
    targetColumnId: string
  ) => void;
}

export default function Columns({
  column,
  allColumns,
  canEdit = true,
  mobileHidden = false,
  isAddingTask,
  onOpenAdd,
  onCloseAdd,
  onMoveTaskToColumn,
  ...props
}: ColumnsProps) {
  const [valueAddTask, setValueAddTask] = useState("");
  const [openMenu, setOpenMenu] = useState(false);
  const [addTaskfocused, setAddTaskFocused] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const addTaskRef = useRef<HTMLDivElement | null>(null);
  const addTaskInputRef = useRef<HTMLInputElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  const dispatch = useDispatch();

  useEffect(() => {
    if (isAddingTask) {
      requestAnimationFrame(() => addTaskInputRef.current?.focus());
    }
  }, [isAddingTask]);

  const handleRename = () => {
    setOpenMenu(false);
    setIsRenaming(true);
  };

  const handleUpdateColumnTitle = (newTitle: string) => {
    const cleaned = newTitle.trim();
    if (cleaned && cleaned !== column.title) {
      dispatch(updateColumn({ columnId: column.id, title: cleaned }));
      toast.success(`Renamed column to "${cleaned}"`);
    }
    setIsRenaming(false);
  };

  const handleCancelRename = () => {
    setIsRenaming(false);
  };

  const handleClear = () => {
    setOpenMenu(false);
    dispatch(clearColumn(column.id));
    toast.success(`Cleared "${column.title}"`);
  };

  const handleDelete = () => {
    setOpenMenu(false);
    dispatch(deleteColumn(column.id));
    toast.success(`Deleted "${column.title}"`);
  };

  useClickAnyWhere((event) => {
    if (!isAddingTask) return;
    if (
      addTaskRef.current &&
      addTaskRef.current.contains(event.target as Node)
    ) {
      return;
    }
    cancel();
  });

  const cancel = () => {
    onCloseAdd();
    setValueAddTask("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      cancel();
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const title = valueAddTask.trim();
      if (!title) return;
      dispatch(addTask({ columnId: column.id, name: title }));
      cancel();
    }
  };

  return (
    <Draggable draggableId={column.id} index={props.index} isDragDisabled={!canEdit}>
      {(provided) => (
        <li
          key={column.id}
          className={`minimal__kanban__column__wrapper css-1bsscdj ${
            mobileHidden ? "kanban-mobile-col-hidden" : ""
          }`}
          ref={provided.innerRef}
          {...provided.draggableProps}
        >
          <div className="minimal__kanban__column__root css-ul2ssc">
            <div
              className="MuiBox-root css-mf957i"
              {...provided.dragHandleProps}
            >
              <span className="MuiBox-root css-1ddom0u"></span>
              <span className="minimal__label__root css-glo0t8">
                {column.tasks.length}
              </span>

              <KanbanColumnInput
                column={column}
                isRenaming={isRenaming}
                onSave={handleUpdateColumnTitle}
                onCancel={handleCancelRename}
                onClick={() => canEdit && handleRename()}
              />

              {canEdit && (
                <>
              <button
                className="MuiButtonBase-root MuiIconButton-root MuiIconButton-colorInherit MuiIconButton-sizeSmall css-xliy90"
                tabIndex={0}
                type="button"
                title="Add task"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAdd();
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  role="img"
                  className="iconify iconify--solar minimal__iconify__root css-eadae1"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="currentColor"
                    fillRule="evenodd"
                    d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2S2 6.477 2 12s4.477 10 10 10m.75-13a.75.75 0 0 0-1.5 0v2.25H9a.75.75 0 0 0 0 1.5h2.25V15a.75.75 0 0 0 1.5 0v-2.25H15a.75.75 0 0 0 0-1.5h-2.25z"
                    clipRule="evenodd"
                  ></path>
                </svg>
              </button>

              <button
                ref={menuButtonRef}
                className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeSmall css-vbw9s8"
                tabIndex={0}
                type="button"
                title="Column options"
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = menuButtonRef.current?.getBoundingClientRect();
                  if (!rect) return;

                  const menuWidth = 156;
                  const top = Math.min(rect.bottom + 6, window.innerHeight - 160);
                  const left = Math.max(
                    8,
                    Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)
                  );
                  setMenuPosition({ top, left });
                  setOpenMenu(true);
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  role="img"
                  className="iconify iconify--solar minimal__iconify__root css-eadae1"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="currentColor"
                    d="M7 12a2 2 0 1 1-4 0a2 2 0 0 1 4 0m14 0a2 2 0 1 1-4 0a2 2 0 0 1 4 0"
                  ></path>
                  <path
                    fill="currentColor"
                    d="M14 12a2 2 0 1 1-4 0a2 2 0 0 1 4 0"
                    opacity="0.4"
                  ></path>
                </svg>
              </button>

              <button
                className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeSmall css-1o5odks"
                tabIndex={0}
                type="button"
                title="Drag column"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  role="img"
                  className="iconify iconify--custom minimal__iconify__root css-eadae1"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="currentColor"
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M11.0625 5.505C11.0625 4.5375 10.2225 3.75 9.1875 3.75C8.1525 3.75 7.3125 4.5375 7.3125 5.505C7.3125 6.474 8.1525 7.26 9.1875 7.26C10.2225 7.26 11.0625 6.474 11.0625 5.505ZM11.0625 18.495C11.0625 17.526 10.2225 16.74 9.1875 16.74C8.1525 16.74 7.3125 17.526 7.3125 18.495C7.3125 19.464 8.1525 20.25 9.1875 20.25C10.2225 20.25 11.0625 19.4625 11.0625 18.495ZM9.1875 10.245C10.2225 10.245 11.0625 11.0325 11.0625 12C11.0625 12.9675 10.2225 13.755 9.1875 13.755C8.1525 13.755 7.3125 12.9675 7.3125 12C7.3125 11.0325 8.1525 10.245 9.1875 10.245ZM16.6875 5.505C16.6875 4.5375 15.8475 3.75 14.8125 3.75C13.7775 3.75 12.9375 4.5375 12.9375 5.505C12.9375 6.474 13.7775 7.26 14.8125 7.26C15.8475 7.26 16.6875 6.474 16.6875 5.505ZM14.8125 16.74C15.8475 16.74 16.6875 17.526 16.6875 18.495C16.6875 19.464 15.8475 20.25 14.8125 20.25C13.7775 20.25 12.9375 19.4625 12.9375 18.495C12.9375 17.526 13.7775 16.74 14.8125 16.74ZM16.6875 12C16.6875 11.0325 15.8475 10.245 14.8125 10.245C13.7775 10.245 12.9375 11.0325 12.9375 12C12.9375 12.9675 13.7775 13.755 14.8125 13.755C15.8475 13.755 16.6875 12.9675 16.6875 12Z"
                  ></path>
                </svg>
              </button>
                </>
              )}

              {canEdit && openMenu && menuPosition && (
                <KanbanColumnMenu
                  distance={{
                    top: `${menuPosition.top}px`,
                    left: `${menuPosition.left}px`,
                  }}
                  onClose={() => setOpenMenu(false)}
                  onRename={handleRename}
                  onClear={handleClear}
                  onDelete={handleDelete}
                />
              )}
            </div>

            {isAddingTask && (
              <div className="css-xvyn2z">
                <div
                  className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation0 css-uxuk4k"
                  style={
                    {
                      "--Paper-shadow": "var(--shadows-0)",
                      "--Paper-overlay": "var(--overlays-0)",
                    } as React.CSSProperties
                  }
                >
                  <div
                    ref={addTaskRef}
                    className={`MuiInputBase-root MuiInputBase-colorPrimary MuiInputBase-fullWidth css-wmwx4f ${
                      addTaskfocused ? "Mui-focused" : ""
                    }`}
                  >
                    <input
                      ref={addTaskInputRef}
                      id={column.title}
                      placeholder="Task title..."
                      className="MuiInputBase-input css-1q1t8b5"
                      type="text"
                      value={valueAddTask}
                      onChange={(e) => setValueAddTask(e.target.value)}
                      onFocus={() => setAddTaskFocused(true)}
                      onBlur={() => setAddTaskFocused(false)}
                      onKeyDown={handleKeyDown}
                    />
                  </div>
                </div>
                <div className="MuiFormHelperText-root css-1ws5g87">
                  Press Enter to create the task.
                </div>
              </div>
            )}

            <Droppable droppableId={column.id} type="task" isDropDisabled={!canEdit}>
              {(columnProvided) => (
                <ul
                  ref={columnProvided.innerRef}
                  {...columnProvided.droppableProps}
                  className="minimal__kanban__column_list css-1rvuzlv"
                  data-auto-scrollable="true"
                >
                  {column.tasks.map((task, index) => (
                    <Task
                      key={task.id}
                      index={index}
                      task={task}
                      canEdit={canEdit}
                      columnTitle={column.title}
                      allColumns={allColumns}
                      onMoveTaskToColumn={onMoveTaskToColumn}
                    />
                  ))}
                  {columnProvided.placeholder}
                </ul>
              )}
            </Droppable>
          </div>
        </li>
      )}
    </Draggable>
  );
}
