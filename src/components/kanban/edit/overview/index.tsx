import type { IKanbanTask } from "@/types";
import { useAutoSave } from "@/hooks/autoSave";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "@/store";
import { updateTask } from "@/store/slice/kanban";
import { useDateRangePicker } from "@/components/others/date-picker";
import ReporterSection from "./reporter";
import AssigneeSection from "./assignee";
import LabelsSection from "./labels";
import PrioritySection from "./priority";
import DescriptionSection from "./description";
import AttachmentsSection from "./attachments";
import DatePicker from "./date";
import Modal from "@/components/others/modal";

export default function KanbanTaskDetails({ data }: { data: IKanbanTask }) {
  const dispatch = useDispatch();
  const { access, board } = useSelector((state) => state.kanban);
  const canEdit = Boolean(access?.canEdit);
  const boardId = access?.boardId || board?.id || "";
  const [focused, setFocused] = useState(false);

  const initialValues = useMemo(
    () => ({
      name: data.name,
      dueDate: (data.due || []).map((d) => new Date(d)),
      description: data.description,
      priority: data.priority,
      labels: data.labels || [],
      attachments: data.attachments || [],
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

  return (
    <>
      <div className="MuiBox-root css-twecvs">
        {data.githubIssueNumber && data.githubIssueUrl && (
          <a
            href={data.githubIssueUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              padding: "8px 12px",
              borderRadius: "10px",
              border: "1px solid rgba(145, 158, 171, 0.28)",
              background: "#f9fafb",
              color: "#1c252e",
              fontSize: "0.76rem",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            <span>
              GitHub Issue #{data.githubIssueNumber}
              {data.githubRepoFullName ? ` · ${data.githubRepoFullName}` : ""}
            </span>
            <span
              style={{
                padding: "2px 7px",
                borderRadius: "999px",
                fontSize: "0.68rem",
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
          </a>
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
        <AssigneeSection boardId={boardId} taskId={data.id} assignees={data.assignee} canEdit={canEdit} />
        <LabelsSection
          labels={taskData.labels}
          readOnly={!canEdit}
          onChange={(newLabels) => canEdit && handleChange("labels", newLabels)}
        />

        {/* Due Date Section */}
        <div className="MuiBox-root css-70qvj9">
          <span className="css-7wf9v8"> Due date </span>
          <button
            disabled={!canEdit}
            onClick={() => canEdit && dateProps.onOpen()}
            className="MuiButtonBase-root MuiButton-root MuiButton-text MuiButton-textInherit MuiButton-sizeSmall css-p6bh2o"
            type="button"
          >
            {dateProps.isError ? "Invalid" : dateProps.shortLabel || "Set Date"}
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
