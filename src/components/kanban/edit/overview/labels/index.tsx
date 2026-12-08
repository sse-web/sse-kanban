import React, { useState } from "react";
import AutoResizingInput from "./auto-resize-input";

interface LabelsSectionProps {
  labels: string[];
  readOnly?: boolean;
  onChange: (newLabels: string[]) => void;
}

const LabelsSection = ({ labels, readOnly = false, onChange }: LabelsSectionProps) => {
  const [editingIndex, setEditingIndex] = useState<number>(-1);
  const [editValue, setEditValue] = useState("");
  const [newLabel, setNewLabel] = useState("");

  const handleStartEdit = (index: number, val: string) => {
    setEditingIndex(index);
    setEditValue(val);
  };

  const handleSaveEdit = () => {
    if (editingIndex === -1) return;

    const trimmedValue = editValue.trim();
    const updatedLabels = [...labels];

    if (trimmedValue === "") {
      updatedLabels.splice(editingIndex, 1);
      onChange(updatedLabels);
    } else if (
      trimmedValue !== labels[editingIndex] &&
      !labels.some(
        (lbl, idx) =>
          idx !== editingIndex &&
          lbl.toLowerCase() === trimmedValue.toLowerCase()
      )
    ) {
      updatedLabels[editingIndex] = trimmedValue;
      onChange(updatedLabels);
    }

    setEditingIndex(-1);
  };

  const handleRemoveLabel = (index: number) => {
    const updatedLabels = labels.filter((_, idx) => idx !== index);
    onChange(updatedLabels);
    if (editingIndex === index) setEditingIndex(-1);
  };

  const handleAddNew = () => {
    const parts = newLabel
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length > 0) {
      const next = [...labels];
      let changed = false;
      for (const item of parts) {
        if (!next.some((l) => l.toLowerCase() === item.toLowerCase())) {
          next.push(item);
          changed = true;
        }
      }
      if (changed) onChange(next);
      setNewLabel("");
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    action: "edit" | "add"
  ) => {
    if (e.key === "Enter" || (action === "add" && e.key === ",")) {
      e.preventDefault();
      if (action === "edit") handleSaveEdit();
      if (action === "add") handleAddNew();
    } else if (e.key === "Escape") {
      if (action === "edit") setEditingIndex(-1);
      if (action === "add") setNewLabel("");
    } else if (
      action === "add" &&
      e.key === "Backspace" &&
      newLabel === "" &&
      labels.length > 0
    ) {
      handleRemoveLabel(labels.length - 1);
    }
  };

  return (
    <div className="MuiBox-root css-k008qs">
      <span className="css-bhf8v5">Labels</span>
      <div className="MuiBox-root css-1jfvutk">
        {labels.map((label, index) => {
          const isEditing = editingIndex === index;

          return (
            <div
              key={`${label}-${index}`}
              onClick={() => !readOnly && !isEditing && handleStartEdit(index, label)}
              className="MuiChip-root MuiChip-soft MuiChip-sizeSmall MuiChip-colorInfo css-1gyk2mf"
              style={{ gap: "4px", paddingRight: isEditing ? undefined : "6px" }}
            >
              <span className="MuiChip-label MuiChip-labelSmall css-1wc8lf5">
                {isEditing ? (
                  <AutoResizingInput
                    id={index}
                    autoFocus
                    value={editValue}
                    onChange={setEditValue}
                    onBlur={handleSaveEdit}
                    onKeyDown={(e) => handleKeyDown(e, "edit")}
                  />
                ) : (
                  label
                )}
              </span>
              {!readOnly && !isEditing && (
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveLabel(index);
                  }}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "inherit",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0 2px",
                    fontSize: "13px",
                    lineHeight: 1,
                    opacity: 0.72,
                  }}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}

        {/* Always-visible inline box to type & press Enter to create a new label pill */}
        {!readOnly && (
        <div
          className="MuiChip-root MuiChip-soft MuiChip-sizeSmall MuiChip-colorInfo css-1gyk2mf"
          style={
            newLabel.length > 0
              ? { cursor: "text" }
              : {
                  backgroundColor: "transparent",
                  border: "1px dashed rgba(145, 158, 171, 0.42)",
                  cursor: "text",
                }
          }
        >
          <span className="MuiChip-label MuiChip-labelSmall css-1wc8lf5">
            <AutoResizingInput
              id="add-label"
              placeholder="+ Add label"
              value={newLabel}
              onChange={setNewLabel}
              onBlur={handleAddNew}
              onKeyDown={(e) => handleKeyDown(e, "add")}
              textColor={
                newLabel.length > 0
                  ? "inherit"
                  : "var(--palette-text-secondary)"
              }
              minWidth="74px"
            />
          </span>
        </div>
        )}
      </div>
    </div>
  );
};

export default LabelsSection;
