import type { IKanbanTask } from "@/types";
import {
  AttachmentIcon,
  CommentIcon,
  HighPriorityIcon,
  LikeIcon,
  LowPriorityIcon,
  MediumPriorityIcon,
} from "./icons";
import type { Priority } from "@prisma/client";

export const TaskPriority = ({ priority }: { priority: Priority }) => {
  if (priority === "high") return <HighPriorityIcon />;
  if (priority === "medium") return <MediumPriorityIcon />;
  return <LowPriorityIcon />;
};

export const TaskStats = ({ task }: { task: IKanbanTask }) => {
  return (
    <div className="MuiBox-root css-tb6f1o">
      {task.comments && task.comments.length > 0 && (
        <div className="MuiBox-root css-1pn5yx4">
          <CommentIcon />
          <span className="MuiBox-root css-0">{task.comments.length}</span>
        </div>
      )}

      {task.attachments && task.attachments.length > 0 && (
        <div className="MuiBox-root css-1pn5yx4">
          <AttachmentIcon />
          <span className="MuiBox-root css-0">{task.attachments.length}</span>
        </div>
      )}

      {(task._count?.taskLikes || 0) > 0 && (
        <div className="MuiBox-root css-1pn5yx4">
          <LikeIcon />
          <span className="MuiBox-root css-0">{task._count.taskLikes}</span>
        </div>
      )}
    </div>
  );
};

export const TaskAssignees = ({
  assignees,
}: {
  assignees: IKanbanTask["assignee"];
}) => {
  if (!assignees || assignees.length === 0) return null;

  const seenUsers = new Set<string>();
  const uniqueAssignees = assignees.filter((a) => {
    const key = a.user?.id || a.id;
    if (seenUsers.has(key)) return false;
    seenUsers.add(key);
    return true;
  });
  const displayAssignees = uniqueAssignees.slice(0, 3).reverse();
  const extraCount = uniqueAssignees.length - 3;

  return (
    <div
      className="MuiAvatarGroup-root css-1opegdp"
      style={{ "--AvatarGroup-spacing": "-8px" } as React.CSSProperties}
    >
      {extraCount > 0 && (
        <div className="MuiAvatar-root MuiAvatar-circular MuiAvatar-colorDefault MuiAvatarGroup-avatar css-z6gbkl">
          <span className="MuiBox-root css-175zfux">+{extraCount}</span>
        </div>
      )}

      {displayAssignees.map((author) => (
        <div
          key={author.id}
          title={author.user.name}
          className="MuiAvatar-root MuiAvatar-circular MuiAvatarGroup-avatar css-psasbh"
          style={
            !author.user.image
              ? {
                  backgroundColor: "#1c252e",
                  color: "#ffffff",
                  fontSize: "0.65rem",
                  fontWeight: 700,
                }
              : undefined
          }
        >
          {author.user.image ? (
            <img
              alt={author.user.name}
              className="MuiAvatar-img css-45do71"
              src={author.user.image}
            />
          ) : (
            author.user.name.slice(0, 2).toUpperCase()
          )}
        </div>
      ))}
    </div>
  );
};
