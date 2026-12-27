import { IKanbanColumn } from "@/types";
import React, { useState } from "react";

export default function KanbanTaskAdd({ column }: { column: IKanbanColumn }) {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);

  return (
    <div className="css-xvyn2z">
      <div
        className="MuiPaper-root MuiPaper-elevation MuiPaper-rounded MuiPaper-elevation0 css-uxuk4k"
        style={
          {
            "--Paper-shadow": "var(--shadows-0)",
            "--Paper-overlay": "var(--overlays-0)",
          } as React.CSSProperties
        }
      >
        <div
          className={`MuiInputBase-root MuiInputBase-colorPrimary MuiInputBase-fullWidth css-wmwx4f ${
            focused ? "Mui-focused" : ""
          }`}
        >
          <input
            id={column.title}
            placeholder="Untitled"
            className="MuiInputBase-input css-1q1t8b5"
            type="text"
            onChange={(e) => setValue(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
        </div>
      </div>
      <div className="MuiFormHelperText-root css-1ws5g87">
        Press Enter to create the task.
      </div>
    </div>
  );
}
