import { IKanbanComment } from "@/types";
import { fToNow } from "@/utils/format-time";
import { useEffect, useState } from "react";

interface CommentProps {
  comment: IKanbanComment;
  handleOpenLightbox: (url: string) => void;
}

export default function Comment({ comment, handleOpenLightbox }: CommentProps) {
  const [time, setTime] = useState(() => fToNow(comment.updatedAt));

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(fToNow(comment.createdAt));
    }, 1000);

    return () => clearInterval(interval);
  }, [comment.createdAt]);

  return (
    <li className="MuiBox-root css-1w39m9o">
      <div className="MuiAvatar-root MuiAvatar-circular css-psasbh">
        <img className="MuiAvatar-img css-45do71" src={comment.user.image!} />
      </div>
      <div className="MuiBox-root css-nyozy6">
        <div className="MuiBox-root css-1lekzkb">
          <h6 className="MuiTypography-root MuiTypography-subtitle2 css-1u5vrqq">
            {comment.user.name}
          </h6>
          <span className="MuiTypography-root MuiTypography-caption css-y6ft5t">
            {time}
          </span>
        </div>

        {comment.messageType === "text" ? (
          <p className="MuiTypography-root MuiTypography-body2 css-1xg7yei">
            {comment.message}
          </p>
        ) : (
          <span className="minimal__image__root --loaded css-wyqj0a">
            <img
              onClick={() => handleOpenLightbox(comment.message)}
              alt={comment.message}
              className="minimal__image__img css-1wiuq18"
              src={comment.message}
            />
          </span>
        )}
      </div>
    </li>
  );
}
