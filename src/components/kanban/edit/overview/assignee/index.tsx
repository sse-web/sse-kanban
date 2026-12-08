import type { IKanbanTask } from "@/types";
import Icons from "../icons";
import { useState } from "react";
import Modal from "@/components/others/modal";
import AssigneePopup from "./popup";

const AssigneeSection = ({
  boardId,
  taskId,
  assignees,
  canEdit = true,
}: {
  boardId: string;
  taskId: string;
  assignees: IKanbanTask["assignee"];
  canEdit?: boolean;
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="css-k008qs">
        <span className="css-102i9je">Assignee</span>
        <div className="MuiBox-root css-1jfvutk">
          {assignees.map((assignee) => (
            <div
              key={assignee.id}
              title={assignee.user.name}
              className="MuiAvatar-root MuiAvatar-circular css-psasbh"
              style={
                !assignee.user.image
                  ? {
                      backgroundColor: "#1c252e",
                      color: "#ffffff",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                    }
                  : undefined
              }
            >
              {assignee.user.image ? (
                <img
                  alt={assignee.user.name}
                  className="MuiAvatar-img css-45do71"
                  src={assignee.user.image}
                />
              ) : (
                assignee.user.name.slice(0, 2).toUpperCase()
              )}
            </div>
          ))}
          {canEdit && (
            <button
              className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-6s39f4"
              type="button"
              aria-label="Add assignee"
              onClick={() => setOpen(true)}
            >
              <Icons.Add />
            </button>
          )}
        </div>
      </div>

      {open && canEdit && (
        <Modal open={open} onClose={() => setOpen(false)}>
          <AssigneePopup
            boardId={boardId}
            taskId={taskId}
            assignedList={assignees}
          />
        </Modal>
      )}
    </>
  );
};

export default AssigneeSection;
