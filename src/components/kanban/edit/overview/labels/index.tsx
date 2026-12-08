import React, { useState } from "react";
import AutoResizingInput from "./auto-resize-input";

interface LabelsSectionProps {
  labels: string[];
  onChange: (newLabels: string[]) => void;
}

const LabelsSection = ({ labels, onChange }: LabelsSectionProps) => {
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
      !labels.some((lbl, idx) => idx !== editingIndex && lbl === trimmedValue)
    ) {
      updatedLabels[editingIndex] = trimmedValue;
      onChange(updatedLabels);
    }

    setEditingIndex(-1);
  };

  const handleAddNew = () => {
    const trimmedLabel = newLabel.trim();

    if (trimmedLabel) {
      if (!labels.includes(trimmedLabel)) {
        onChange([...labels, newLabel]);
      }
      setNewLabel("");
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    action: "edit" | "add",
  ) => {
    if (e.key === "Enter") {
      if (action === "edit") handleSaveEdit();
      if (action === "add") handleAddNew();
    }
  };

  return (
    <div className="MuiBox-root css-k008qs">
      <span className="css-bhf8v5">Labels</span>
      {labels.length > 0 && (
        <div className="MuiBox-root css-1jfvutk">
          {labels.map((label, index) => {
            const isEditing = editingIndex === index;

            return (
              <div
                key={index}
                onClick={() => !isEditing && handleStartEdit(index, label)}
                className="MuiChip-root MuiChip-soft MuiChip-sizeSmall MuiChip-colorInfo css-1gyk2mf"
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
              </div>
            );
          })}

          <div
            className="MuiChip-root MuiChip-soft MuiChip-sizeSmall css-1gyk2mf"
            style={
              newLabel.length > 0
                ? { cursor: "text" }
                : {
                    backgroundColor: "transparent",
                    border: "1px dashed rgba(145, 158, 171, 0.32)",
                  }
            }
          >
            <span className="MuiChip-label MuiChip-labelSmall css-1wc8lf5">
              <AutoResizingInput
                id={"add"}
                placeholder="+ Add"
                value={newLabel}
                onChange={setNewLabel}
                onBlur={handleAddNew}
                onKeyDown={(e) => handleKeyDown(e, "add")}
                textColor={
                  newLabel.length > 0
                    ? "inherit"
                    : "var(--palette-text-secondary)"
                } // Use variable or gray color
                minWidth="45px" // Ensures "+ Add" is visible when empty
              />
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default LabelsSection;
