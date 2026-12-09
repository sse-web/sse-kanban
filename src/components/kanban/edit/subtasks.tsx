import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useDispatch, useSelector } from "@/store";
import {
  createSubtask,
  deleteSubtask,
  toggleSubtask,
} from "@/store/slice/kanban";

export default function Subtasks() {
  const dispatch = useDispatch();
  const { currentTask, access } = useSelector((state) => state.kanban);
  const canEdit = Boolean(access?.canEdit);
  const [newTitle, setNewTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!currentTask) return null;

  const subTasks = currentTask.subtasks || [];
  const totalTasks = subTasks.length;
  const completedTasks = subTasks.filter((t) => t.completed).length;
  const progressPercentage =
    totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const handleToggle = async (
    subtaskId: string,
    nextCompleted: boolean,
    matchTitle: string
  ) => {
    setBusyId(subtaskId);
    try {
      const updated = await dispatch(
        toggleSubtask({
          taskId: currentTask.id,
          subtaskId,
          completed: nextCompleted,
          matchTitle,
        })
      );
      if (!updated) {
        toast.error("Could not update subtask. Try refreshing the board.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (subtaskId: string) => {
    setBusyId(subtaskId);
    try {
      const ok = await dispatch(
        deleteSubtask({ taskId: currentTask.id, subtaskId })
      );
      if (ok) toast.success("Subtask removed");
    } finally {
      setBusyId(null);
    }
  };

  const handleAddSubtask = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned || adding) return;
    setAdding(true);
    try {
      const created = await dispatch(
        createSubtask({ taskId: currentTask.id, title: cleaned })
      );
      if (created) {
        setNewTitle("");
      } else {
        toast.error("Could not add subtask");
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="MuiBox-root css-twecvs">
      <div>
        <p className="MuiTypography-root MuiTypography-body2 css-12otq59">
          {completedTasks} of {totalTasks}
        </p>
        <span
          className="MuiLinearProgress-root MuiLinearProgress-colorInherit MuiLinearProgress-determinate css-r1tftk"
          role="progressbar"
          aria-valuenow={Math.round(progressPercentage)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span
            className="MuiLinearProgress-bar MuiLinearProgress-bar1 MuiLinearProgress-barColorInherit MuiLinearProgress-bar1Determinate css-3zs2hl"
            style={{ transform: `translateX(-${100 - progressPercentage}%)` }}
          ></span>
        </span>
      </div>

      {subTasks.length > 0 ? (
        <div className="MuiFormGroup-root css-1ytbthu">
          {subTasks.map((task) => (
            <div
              key={task.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <label
                className="MuiFormControlLabel-root MuiFormControlLabel-labelPlacementEnd css-1xns2wo"
                style={{ flex: 1, minWidth: 0, marginRight: 0 }}
              >
                <span
                  className={`MuiButtonBase-root MuiCheckbox-root MuiCheckbox-colorPrimary MuiCheckbox-sizeSmall PrivateSwitchBase-root ${
                    task.completed ? "Mui-checked" : ""
                  } css-6ov7ep`}
                >
                  <input
                    className="PrivateSwitchBase-input css-j8yymo"
                    type="checkbox"
                    disabled={!canEdit || busyId === task.id}
                    checked={task.completed}
                    onChange={() => void handleToggle(task.id, !task.completed, task.title)}
                    name={task.title}
                  />
                  {task.completed ? (
                    <svg
                      className="MuiSvgIcon-root MuiSvgIcon-fontSizeSmall css-qgieeu"
                      focusable="false"
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                    >
                      <path d="M17 2a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm-1.625 7.255-4.13 4.13-1.75-1.75a.881.881 0 0 0-1.24 0c-.34.34-.34.89 0 1.24l2.38 2.37c.17.17.39.25.61.25.23 0 .45-.08.62-.25l4.75-4.75c.34-.34.34-.89 0-1.24a.881.881 0 0 0-1.24 0Z"></path>
                    </svg>
                  ) : (
                    <svg
                      className="MuiSvgIcon-root MuiSvgIcon-fontSizeSmall css-qgieeu"
                      focusable="false"
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                    >
                      <path d="M17.9 2.318A5 5 0 0 1 22.895 7.1l.005.217v10a5 5 0 0 1-4.783 4.995l-.217.005h-10a5 5 0 0 1-4.995-4.783l-.005-.217v-10a5 5 0 0 1 4.783-4.996l.217-.004h10Zm-.5 1.5h-9a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-9a4 4 0 0 0-4-4Z"></path>
                    </svg>
                  )}
                </span>
                <span
                  className="MuiTypography-root MuiTypography-body1 MuiFormControlLabel-label css-1o5e1s4"
                  style={{
                    textDecoration: task.completed ? "line-through" : "none",
                    opacity: task.completed ? 0.55 : 1,
                    wordBreak: "break-word",
                  }}
                >
                  {task.title}
                </span>
              </label>

              {canEdit && (
              <button
                type="button"
                disabled={busyId === task.id}
                onClick={() => void handleDelete(task.id)}
                aria-label="Delete subtask"
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#919eab",
                  cursor: "pointer",
                  padding: "4px",
                  borderRadius: "6px",
                  display: "inline-flex",
                  alignItems: "center",
                  flexShrink: 0,
                }}
              >
                <Trash2 size={15} />
              </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p style={{ margin: 0, fontSize: "0.84rem", color: "#637381" }}>
          No subtasks yet. Type below to create your first checklist item.
        </p>
      )}

      {/* Clean inline input box to create subtasks (replaces window.prompt) */}
      {canEdit && (
      <form
        onSubmit={handleAddSubtask}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          marginTop: "6px",
        }}
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Write a subtask & press Enter..."
          disabled={adding}
          style={{
            flex: 1,
            minWidth: 0,
            padding: "9px 12px",
            borderRadius: "8px",
            border: "1px solid rgba(145, 158, 171, 0.32)",
            fontSize: "0.875rem",
            outline: "none",
            background: "transparent",
            color: "inherit",
          }}
        />
        <button
          className="MuiButtonBase-root MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeMedium MuiButton-outlinedSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-g4mmzg"
          style={{ flexShrink: 0, whiteSpace: "nowrap" }}
          tabIndex={0}
          type="submit"
          disabled={!newTitle.trim() || adding}
        >
          <span className="MuiButton-icon MuiButton-startIcon MuiButton-iconSizeMedium css-cveorv">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              role="img"
              className="iconify iconify--mingcute minimal__iconify__root css-eadae1"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                d="M11 20a1 1 0 1 0 2 0v-7h7a1 1 0 1 0 0-2h-7V4a1 1 0 1 0-2 0v7H4a1 1 0 1 0 0 2h7z"
              ></path>
            </svg>
          </span>
          {adding ? "Adding..." : "Add"}
        </button>
      </form>
      )}
    </div>
  );
}
