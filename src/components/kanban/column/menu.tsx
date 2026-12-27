"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Eraser, Pencil, Trash2 } from "lucide-react";

interface MenuProps {
  distance: { top: string; left: string };
  onClose: () => void;
  onRename: () => void;
  onClear: () => void;
  onDelete: () => void;
}

export default function KanbanColumnMenu({
  distance,
  onClear,
  onClose,
  onDelete,
  onRename,
}: MenuProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      className="sse-global-popover fixed inset-0 z-[1500]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div
        role="menu"
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{ top: distance.top, left: distance.left }}
        className="fixed min-w-[156px] overflow-hidden rounded-xl border border-slate-400/25 bg-white p-1.5 text-[#1c252e] shadow-[0_16px_40px_-10px_rgba(28,37,46,0.28)]"
      >
        <ul className="m-0 list-none space-y-0.5 p-0">
          <li>
            <button
              type="button"
              role="menuitem"
              onClick={onRename}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[0.82rem] font-semibold text-[#1c252e] transition hover:bg-[#f4f6f8]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#637381]" />
              Rename
            </button>
          </li>
          <li>
            <button
              type="button"
              role="menuitem"
              onClick={onClear}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[0.82rem] font-semibold text-[#1c252e] transition hover:bg-[#f4f6f8]"
            >
              <Eraser className="h-3.5 w-3.5 text-[#637381]" />
              Clear
            </button>
          </li>
          <li>
            <button
              type="button"
              role="menuitem"
              onClick={onDelete}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[0.82rem] font-semibold text-[#b71d18] transition hover:bg-[#ff5630]/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </li>
        </ul>
      </div>
    </div>,
    document.body
  );
}
