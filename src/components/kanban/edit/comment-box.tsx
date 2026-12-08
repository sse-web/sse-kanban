import { getUserSession } from "@/context/session";
import { useDispatch, useSelector } from "@/store";
import { createComment } from "@/store/slice/kanban";
import { fileToBase64 } from "@/utils/data-convert";
import { useRef, useState } from "react";

export default function () {
  const { user } = getUserSession();
  const dispatch = useDispatch();
  const { currentTask } = useSelector((state) => state.kanban);

  const [message, setMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!user || !currentTask) return;

  // ---------------------------------------------
  // Send text or image (base64)
  // ---------------------------------------------
  const sendMessage = (value: string) => {
    if (!value.trim() || isUploading) return;

    dispatch(
      createComment({
        taskId: currentTask.id,
        message: value,
      })
    );
  };

  // ---------------------------------------------
  // Send text comment
  // ---------------------------------------------
  const handleTextSend = () => {
    if (!message.trim()) return;
    sendMessage(message);
    setMessage("");
  };

  // ---------------------------------------------
  // Handle image attachment
  // ---------------------------------------------
  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Only image files are allowed");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("Image must be under 2MB");
      return;
    }

    setIsUploading(true);

    try {
      const base64 = await fileToBase64(file);
      sendMessage(base64);
      setMessage("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="MuiBox-root css-16rw7qm">
      {/* User Avatar */}
      <div className="MuiAvatar-root MuiAvatar-circular css-psasbh">
        <img
          alt={user.name}
          className="MuiAvatar-img css-45do71"
          src={user.image!}
        />
      </div>

      {/* Input Container */}
      <div className="MuiPaper-root MuiPaper-outlined MuiPaper-rounded css-23e15o">
        <div className="MuiInputBase-root MuiInputBase-colorPrimary MuiInputBase-fullWidth MuiInputBase-multiline css-5biabo">
          <textarea
            rows={2}
            placeholder="Type a message (Url having image extension considered as the image)"
            className="MuiInputBase-input MuiInputBase-inputMultiline css-1v3y9pb"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            style={{ height: "48px" }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleTextSend();
              }
            }}
            disabled={isUploading}
          />
          <textarea
            aria-hidden="true"
            className="MuiInputBase-input MuiInputBase-inputMultiline css-1v3y9pb"
            readOnly
            tabIndex={-1}
            style={{
              visibility: "hidden",
              position: "absolute",
              overflow: "hidden",
              height: "0px",
              top: "0px",
              left: "0px",
              transform: "translateZ(0px)",
              paddingTop: "0px",
              paddingBottom: "0px",
              width: "340.8px",
            }}
          />
        </div>

        {/* Actions */}
        <div className="MuiBox-root css-70qvj9">
          <div className="MuiBox-root css-1l0r181">
            <button
              className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-2qx3kq"
              tabIndex={0}
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                xmlnsXlink="http://www.w3.org/1999/xlink"
                aria-hidden="true"
                role="img"
                className="iconify iconify--solar minimal__iconify__root css-eadae1"
                id="_r_5e_"
                width="1em"
                height="1em"
                viewBox="0 0 24 24"
              >
                <path
                  fill="currentColor"
                  d="M22 12.698c-.002 1.47-.013 2.718-.096 3.743c-.097 1.19-.296 2.184-.74 3.009a4.2 4.2 0 0 1-.73.983c-.833.833-1.893 1.21-3.237 1.39C15.884 22 14.2 22 12.053 22h-.106c-2.148 0-3.83 0-5.144-.177c-1.343-.18-2.404-.557-3.236-1.39c-.738-.738-1.12-1.656-1.322-2.795c-.2-1.12-.236-2.512-.243-4.241Q1.999 12.737 2 12v-.054c0-2.148 0-3.83.177-5.144c.18-1.343.557-2.404 1.39-3.236s1.893-1.21 3.236-1.39c1.168-.157 2.67-.175 4.499-.177a.697.697 0 1 1 0 1.396c-1.855.002-3.234.018-4.313.163c-1.189.16-1.906.464-2.436.994S3.72 5.8 3.56 6.99C3.397 8.2 3.395 9.788 3.395 12v.784l.932-.814a2.14 2.14 0 0 1 2.922.097l3.99 3.99a1.86 1.86 0 0 0 2.385.207l.278-.195a2.79 2.79 0 0 1 3.471.209l2.633 2.37c.265-.557.423-1.288.507-2.32c.079-.972.09-2.152.091-3.63a.698.698 0 0 1 1.396 0"
                ></path>
                <path
                  fill="currentColor"
                  fillRule="evenodd"
                  d="M17.5 11c-2.121 0-3.182 0-3.841-.659S13 8.621 13 6.5s0-3.182.659-3.841S15.379 2 17.5 2s3.182 0 3.841.659S22 4.379 22 6.5s0 3.182-.659 3.841S19.621 11 17.5 11m.75-6.5a.75.75 0 0 0-1.5 0v1.25H15.5a.75.75 0 0 0 0 1.5h1.25V8.5a.75.75 0 0 0 1.5 0V7.25h1.25a.75.75 0 0 0 0-1.5h-1.25z"
                  clipRule="evenodd"
                ></path>
              </svg>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleImagePick}
              />
            </button>

            <button
              className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-2qx3kq"
              tabIndex={0}
              type="button"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                xmlnsXlink="http://www.w3.org/1999/xlink"
                aria-hidden="true"
                role="img"
                className="iconify iconify--eva minimal__iconify__root css-eadae1"
                id="_r_5g_"
                width="1em"
                height="1em"
                viewBox="0 0 24 24"
              >
                <path
                  fill="currentColor"
                  d="M12 22a5.86 5.86 0 0 1-6-5.7V6.13A4.24 4.24 0 0 1 10.33 2a4.24 4.24 0 0 1 4.34 4.13v10.18a2.67 2.67 0 0 1-5.33 0V6.92a1 1 0 0 1 1-1a1 1 0 0 1 1 1v9.39a.67.67 0 0 0 1.33 0V6.13A2.25 2.25 0 0 0 10.33 4A2.25 2.25 0 0 0 8 6.13V16.3a3.86 3.86 0 0 0 4 3.7a3.86 3.86 0 0 0 4-3.7V6.13a1 1 0 1 1 2 0V16.3a5.86 5.86 0 0 1-6 5.7"
                ></path>
              </svg>
            </button>
          </div>
          <button
            className="MuiButtonBase-root MuiButton-root MuiButton-contained MuiButton-containedInherit MuiButton-sizeMedium MuiButton-containedSizeMedium MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-contained MuiButton-containedInherit MuiButton-sizeMedium MuiButton-containedSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-179uav4"
            tabIndex={0}
            type="button"
            onClick={handleTextSend}
            disabled={!message.trim() || isUploading}
          >
            {isUploading ? "Uploading..." : "Comment"}
          </button>
        </div>
      </div>
    </div>
  );
}
