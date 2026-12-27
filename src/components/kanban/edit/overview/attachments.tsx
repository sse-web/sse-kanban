import type { IKanbanTask } from "@/types";
import Icons from "./icons";
import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { fileToBase64 } from "@/utils/data-convert";
import Lightbox from "@/components/others/lightbox";

const MAX_FILE_SIZE_MB = 2;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const AttachmentsSection = ({
  attachments,
  readOnly = false,
  onChange,
}: {
  attachments: IKanbanTask["attachments"];
  readOnly?: boolean;
  onChange: (newAttachments: string[]) => void;
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lightboxIdx, setLightboxIdx] = useState(-1);

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const validFiles: File[] = [];
    const rejectedFiles: string[] = [];

    Array.from(files).forEach((file) => {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejectedFiles.push(file.name);
      } else {
        validFiles.push(file);
      }
    });

    if (rejectedFiles.length > 0) {
      toast.error(
        `Skipped files over ${MAX_FILE_SIZE_MB}MB: ${rejectedFiles.join(", ")}`
      );
    }

    if (validFiles.length === 0) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      const base64Strings = await Promise.all(
        validFiles.map((file) => fileToBase64(file))
      );
      onChange([...attachments, ...base64Strings]);
      toast.success(
        `Added ${base64Strings.length} attachment${base64Strings.length > 1 ? "s" : ""}`
      );
    } catch (error) {
      console.error("Error converting images:", error);
      toast.error("Could not upload attachment");
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemove = (indexToRemove: number) => {
    onChange(attachments.filter((_, index) => index !== indexToRemove));
  };

  return (
    <>
      <div className="MuiBox-root css-k008qs">
        <span className="css-7wf9v8">Attachments</span>
        <ul className="minimal__upload__preview__multi css-ntb8ca">
          {attachments.map((url, index) => (
            <li className="css-1pxp2eh" key={`${index}-${url.substring(0, 15)}`}>
              <span
                className="minimal__file__thumbnail__root css-1nawtqu"
                style={{ cursor: "pointer" }}
                onClick={() => setLightboxIdx(index)}
              >
                <img
                  alt={`Attachment ${index + 1}`}
                  className="minimal__file__thumbnail__img css-bwf7t3"
                  src={url}
                />
                {!readOnly && (
                <button
                  className="MuiButtonBase-root MuiIconButton-root css-b5qbfg"
                  type="button"
                  aria-label="Remove attachment"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(index);
                  }}
                >
                  <Icons.Remove />
                </button>
                )}
              </span>
            </li>
          ))}
          {!readOnly && (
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
          )}
        </ul>
      </div>

      <Lightbox
        index={lightboxIdx}
        slides={attachments.map((src) => ({ src }))}
        open={lightboxIdx >= 0}
        close={() => setLightboxIdx(-1)}
      />
    </>
  );
};

export default AttachmentsSection;
