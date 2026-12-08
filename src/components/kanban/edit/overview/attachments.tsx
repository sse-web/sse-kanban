import { IKanbanTask } from "@/types";
import Icons from "./icons";
import React, { useRef } from "react";
import { fileToBase64 } from "@/utils/data-convert";

const MAX_FILE_SIZE_MB = 2;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const AttachmentsSection = ({
  attachments,
  onChange,
}: {
  attachments: IKanbanTask["attachments"];
  onChange: (newAttachments: string[]) => void;
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const validFiles: File[] = [];
    const rejectedFiles: string[] = [];

    // 1. Validate File Sizes
    Array.from(files).forEach((file) => {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejectedFiles.push(file.name);
      } else {
        validFiles.push(file);
      }
    });

    if (rejectedFiles.length > 0) {
      alert(
        `The following files exceeded the ${MAX_FILE_SIZE_MB}MB limit and were skipped:\n- ${rejectedFiles.join(
          "\n- ",
        )}`,
      );
    }

    if (validFiles.length === 0) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      const base64Promises = validFiles.map((file) => fileToBase64(file));
      const base64Strings = await Promise.all(base64Promises);
      onChange([...attachments, ...base64Strings]);
    } catch (error) {
      console.error("Error converting images:", error);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemove = (indexToRemove: number) => {
    const updatedAttachments = attachments.filter(
      (_, index) => index !== indexToRemove,
    );
    onChange(updatedAttachments);
  };

  return (
    <div className="MuiBox-root css-k008qs">
      <span className="css-7wf9v8">Attachments</span>
      <ul className="minimal__upload__preview__multi css-ntb8ca">
        {attachments.map((url, index) => (
          <li className="css-1pxp2eh" key={`${index}-${url.substring(0, 15)}`}>
            <span
              className="minimal__file__thumbnail__root css-1nawtqu"
              // aria-label={url}
            >
              <img
                alt={index.toString()}
                className="minimal__file__thumbnail__img css-bwf7t3"
                src={url}
              />
              <button
                className="MuiButtonBase-root MuiIconButton-root css-b5qbfg"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(index);
                }}
              >
                <Icons.Remove />
              </button>
            </span>
          </li>
        ))}
        <li className="css-f4wrzc">
          <div
            role="presentation"
            tabIndex={0}
            className="minimal__upload__box css-1yv6vdv"
            onClick={(e) => {
              e.stopPropagation();
              handleTriggerUpload();
            }}
          >
            <input
              ref={fileInputRef}
              multiple
              type="file"
              accept="image/*"
              tabIndex={-1}
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
            <Icons.Upload />
          </div>
        </li>
      </ul>
    </div>
  );
};

export default AttachmentsSection;
