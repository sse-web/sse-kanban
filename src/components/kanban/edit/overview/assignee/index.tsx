import { IKanbanTask } from "@/types";
import Icons from "../icons";
import { useState } from "react";
import Modal from "@/components/others/modal";
import AssigneePopup from "./popup";

const AssigneeSection = ({
  assignees,
}: {
  assignees: IKanbanTask["assignee"];
}) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="css-k008qs">
        <span className="css-102i9je">Assignee</span>
        <div className="MuiBox-root css-1jfvutk">
          {assignees.map((assignee, index) => (
            <div
              key={index}
              className="MuiAvatar-root MuiAvatar-circular css-psasbh"
            >
              <img
                alt={assignee.user.name}
                className="MuiAvatar-img css-45do71"
                src={assignee.user.image!}
              />
            </div>
          ))}
          <button
            className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-6s39f4"
            type="button"
            aria-label="Add assignee"
            onClick={() => setOpen(true)}
          >
            <Icons.Add />
          </button>
        </div>
      </div>

      {open && (
        <Modal open={open} onClose={() => setOpen(false)}>
          <AssigneePopup />
        </Modal>
      )}
    </>
  );
};

export default AssigneeSection;
