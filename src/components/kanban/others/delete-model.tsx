import React from "react";

interface DeleteModelProps {
  title: string;
  content: string;
  onConfirm?: () => void;
  onClose?: () => void;
}

export default function DeleteModel({
  title,
  content,
  onConfirm,
  onClose,
}: DeleteModelProps) {
  return (
    <div
      role="presentation"
      className="MuiDialog-root MuiModal-root css-1cwa94d"
    >
      <div
        aria-hidden="true"
        className="MuiBackdrop-root MuiModal-backdrop css-1wrnn7n"
        style={{
          opacity: "1",
          transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      ></div>
      <div tabIndex={0} data-testid="sentinelStart"></div>
      <div
        className="MuiDialog-container MuiDialog-scrollPaper css-fh1hs4"
        role="presentation"
        tabIndex={-1}
        style={{
          opacity: "1",
          transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <div
          className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation24 MuiDialog-paper MuiDialog-paperScrollPaper MuiDialog-paperWidthXs MuiDialog-paperFullWidth css-9jusjt"
          role="dialog"
          aria-labelledby="_r_in_"
          aria-modal="true"
          style={
            {
              "--Paper-shadow": "var(--shadows-24)",
              "--Paper-overlay": "var(--overlays-24)",
            } as React.CSSProperties
          }
        >
          <h2
            className="MuiTypography-root MuiTypography-h6 MuiDialogTitle-root css-11dzzv9"
            id="_r_in_"
          >
            {/* Delete */}
            {title}
          </h2>
          <div
            className="MuiDialogContent-root css-53tzms"
            dangerouslySetInnerHTML={{ __html: content }}
          >
            {/* Are you sure want to delete
            <strong> Design New Marketing Campaign </strong>? */}
          </div>
          <div className="MuiDialogActions-root css-128suac">
            <button
              className="MuiButtonBase-root MuiButton-root MuiButton-contained MuiButton-containedError MuiButton-sizeMedium MuiButton-containedSizeMedium MuiButton-colorError MuiButton-disableElevation MuiButton-root MuiButton-contained MuiButton-containedError MuiButton-sizeMedium MuiButton-containedSizeMedium MuiButton-colorError MuiButton-disableElevation css-1bjsq0m"
              tabIndex={0}
              type="button"
              onClick={onConfirm}
            >
              Delete
            </button>
            <button
              className="MuiButtonBase-root MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeMedium MuiButton-outlinedSizeMedium MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeMedium MuiButton-outlinedSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-9o6pgk"
              tabIndex={0}
              type="button"
              onClick={onClose}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
      <div tabIndex={0} data-testid="sentinelEnd"></div>
    </div>
  );
}
