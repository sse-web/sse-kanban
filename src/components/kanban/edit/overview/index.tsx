import { IKanbanTask } from "@/types";
import { useAutoSave } from "@/hooks/autoSave";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch } from "@/store";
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
  const [focused, setFocused] = useState(false);

  // ----------------------------------------------------------------------
  // 1. Memoize initial state including ALL fields
  // ----------------------------------------------------------------------
  const initialValues = useMemo(
    () => ({
      name: data.name,
      dueDate: data.due.map((d) => new Date(d)),
      description: data.description,
      priority: data.priority,
      labels: data.labels,
      attachments: data.attachments,
    }),
    [
      data.id,
      data.name,
      data.due,
      data.description,
      data.priority,
      data.labels,
      data.attachments,
    ],
  );

  // ----------------------------------------------------------------------
  // 2. Handle Auto Save Logic
  // ----------------------------------------------------------------------
  const handleAutoSave = useCallback(
    async (updatedData: typeof initialValues) => {
      try {
        dispatch(
          updateTask({
            taskId: data.id,
            columnId: data.columnId,
            data: {
              ...updatedData,
              dueDate: updatedData.dueDate,
            },
          }),
        );
      } catch (err) {
        console.log("Auto-save failed", err);
      }
    },
    [dispatch, data.id, data.columnId],
  );

  const [taskData, setTaskData] = useAutoSave(
    initialValues,
    // () => console.log("test"),
    handleAutoSave,
    {
      delay: 3000,
    },
  );

  // 3. Handlers
  const handleChange = (field: keyof typeof initialValues, value: any) => {
    setTaskData((prev) => ({ ...prev, [field]: value }));
  };

  const dateProps = useDateRangePicker(
    taskData.dueDate[0],
    taskData.dueDate[1],
  );

  useEffect(() => {
    if (!dateProps.isError) {
      handleChange("dueDate", [dateProps.startDate, dateProps.endDate]);
    }
  }, [dateProps.isError, dateProps.startDate, dateProps.endDate]);

  return (
    <>
      <div className="MuiBox-root css-twecvs">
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
            value={taskData.name}
            onChange={(e) => handleChange("name", e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
        </div>

        <ReporterSection reporter={data.reporter} />
        <AssigneeSection assignees={data.assignee} />
        <LabelsSection
          labels={taskData.labels}
          onChange={(newLabels) => handleChange("labels", newLabels)}
        />

        {/* Due Date Section */}
        <div className="MuiBox-root css-70qvj9">
          <span className="css-7wf9v8"> Due date </span>
          <button
            onClick={() => dateProps.onOpen()}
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
          onChange={(val) => handleChange("priority", val)}
        />

        {/* Description Section */}
        <DescriptionSection
          value={taskData.description}
          onChange={(val) => handleChange("description", val)}
        />

        {/* Attachments Section */}
        <AttachmentsSection
          attachments={taskData.attachments}
          onChange={(newAttachments) =>
            handleChange("attachments", newAttachments)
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
