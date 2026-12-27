import { IKanbanColumn } from "@/types";
import React, { useEffect, useRef, useState } from "react";

interface KanbanColumnInputProps {
  column: IKanbanColumn;
  isRenaming: boolean;
  onSave: (newTitle: string) => void;
  onCancel: () => void;
  onClick: () => void;
}

export default function KanbanColumnInput({
  column,
  isRenaming,
  onSave,
  onCancel,
  onClick,
}: KanbanColumnInputProps) {
  const [name, setName] = useState(column.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      // inputRef.current.select();
    }
  }, [isRenaming]);

  useEffect(() => {
    setName(column.title);
  }, [column.title]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      inputRef.current?.blur();
    } else if (e.key === "Escape") {
      setName(column.title);
      onCancel();
    }
  };

  const handleBlur = () => {
    if (name.trim().length > 0 && name !== column.title) {
      onSave(name);
    } else {
      setName(column.title);
      onCancel();
    }
  };

  return (
    <div
      onClick={onClick}
      className={`MuiInputBase-root MuiInputBase-colorPrimary css-wx0vdp ${
        isRenaming ? "Mui-focused" : ""
      }`}
    >
      <input
        ref={inputRef}
        id={`${column.title}-column-input`}
        placeholder="Column name"
        className="MuiInputBase-input css-1q1t8b5"
        type="text"
        value={name}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        readOnly={!isRenaming}
      />
    </div>
  );
}
