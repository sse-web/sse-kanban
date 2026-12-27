"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X } from "lucide-react";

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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      className="MuiDialog-root fixed inset-0 z-[1550] flex items-center justify-center bg-[#141a21]/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] bg-white p-5.5 text-[#1c252e] shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ff5630]/12 text-[#ff5630]">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
            <h2 className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#1c252e]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-[#f4f6f8] text-[#637381] hover:text-[#1c252e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="mb-5 text-sm leading-relaxed text-[#637381]"
          dangerouslySetInnerHTML={{ __html: content }}
        />

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[10px] border border-slate-400/35 bg-white px-4 py-2 text-xs font-bold text-[#1c252e] hover:bg-[#f4f6f8]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer rounded-[10px] bg-[#ff5630] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#b71d18]"
          >
            Delete
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
