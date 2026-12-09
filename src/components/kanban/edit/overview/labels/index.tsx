import React, { useMemo, useState } from "react";
import AutoResizingInput from "./auto-resize-input";

export interface GitHubLabelMeta {
  name: string;
  color: string;
  description: string | null;
}

interface LabelsSectionProps {
  labels: string[];
  readOnly?: boolean;
  githubLabels?: GitHubLabelMeta[];
  onChange: (newLabels: string[]) => void;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace(/^#/, "");
  if (clean.length !== 6) return `rgba(0, 184, 217, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return `rgba(0, 184, 217, ${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const LabelsSection = ({
  labels,
  readOnly = false,
  githubLabels = [],
  onChange,
}: LabelsSectionProps) => {
  const [editingIndex, setEditingIndex] = useState<number>(-1);
  const [editValue, setEditValue] = useState("");
  const [newLabel, setNewLabel] = useState("");

  const colorByLowerName = useMemo(() => {
    const map = new Map<string, string>();
    for (const gl of githubLabels) {
      if (gl.name && gl.color) {
        map.set(gl.name.toLowerCase(), gl.color);
      }
    }
    return map;
  }, [githubLabels]);

  const unselectedGithubLabels = useMemo(() => {
    const activeSet = new Set(labels.map((l) => l.toLowerCase()));
    return githubLabels.filter((gl) => !activeSet.has(gl.name.toLowerCase()));
  }, [githubLabels, labels]);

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

  const handleAddPresetLabel = (labelName: string) => {
    if (readOnly) return;
    if (labels.some((l) => l.toLowerCase() === labelName.toLowerCase())) return;
    onChange([...labels, labelName]);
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
      <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1, minWidth: 0 }}>
        <div className="MuiBox-root css-1jfvutk">
          {labels.map((label, index) => {
            const isEditing = editingIndex === index;
            const ghHex = colorByLowerName.get(label.toLowerCase());

            return (
              <div
                key={`${label}-${index}`}
                onClick={() =>
                  !readOnly && !isEditing && handleStartEdit(index, label)
                }
                className="MuiChip-root MuiChip-soft MuiChip-sizeSmall MuiChip-colorInfo css-1gyk2mf"
                style={{
                  gap: "4px",
                  paddingRight: isEditing ? undefined : "6px",
                  ...(ghHex
                    ? {
                        backgroundColor: hexToRgba(ghHex, 0.16),
                        color: "#1c252e",
                        border: `1px solid ${hexToRgba(ghHex, 0.45)}`,
                      }
                    : {}),
                }}
              >
                {ghHex && !isEditing && (
                  <span
                    style={{
                      width: "7px",
                      height: "7px",
                      borderRadius: "999px",
                      backgroundColor: `#${ghHex}`,
                      marginLeft: "6px",
                      flexShrink: 0,
                    }}
                  />
                )}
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

        {/* GitHub Repository Label Quick-Pick Chips */}
        {!readOnly && unselectedGithubLabels.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", alignItems: "center" }}>
            <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "#919eab" }}>
              GitHub labels:
            </span>
            {unselectedGithubLabels.slice(0, 12).map((gl) => (
              <button
                key={gl.name}
                type="button"
                title={gl.description || `Add "${gl.name}" label`}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleAddPresetLabel(gl.name);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "2px 7px",
                  borderRadius: "999px",
                  border: `1px dashed ${hexToRgba(gl.color, 0.55)}`,
                  background: hexToRgba(gl.color, 0.08),
                  color: "#454f5b",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "999px",
                    backgroundColor: `#${gl.color}`,
                  }}
                />
                + {gl.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LabelsSection;
