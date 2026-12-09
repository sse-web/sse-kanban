
"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import type { SelectProps } from "./types";

export default function MuiSelect({
  menuRef,
  isOpen,
  position,
  options,
  selectedValue,
  handleOptionClick,
  closeSelect,
}: SelectProps) {
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeSelect();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeSelect]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={menuRef}
      role="presentation"
      className="sse-global-popover fixed inset-0 z-[1500]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          closeSelect();
        }
      }}
    >
      <div
        role="menu"
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          top: `${position.top}px`,
          left: `${position.left}px`,
          transformOrigin: position.transformOrigin,
        }}
        className="fixed min-w-[188px] max-w-[260px] overflow-hidden rounded-xl border border-slate-400/25 bg-white p-1.5 text-[#1c252e] shadow-[0_16px_40px_-10px_rgba(28,37,46,0.28)]"
      >
        <ul className="m-0 list-none space-y-0.5 p-0">
          {options.map((opt) => {
            const isSelected =
              selectedValue !== null &&
              selectedValue !== undefined &&
              selectedValue === opt.id;

            const labelText =
              typeof opt.label === "string"
                ? opt.label
                : typeof opt.label === "number" ||
                    typeof opt.label === "bigint"
                  ? String(opt.label)
                  : "";

            const isDanger =
              String(opt.id).toLowerCase().includes("delete") ||
              labelText.toLowerCase().startsWith("delete");

            return (
              <li key={opt.id}>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleOptionClick(opt.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[0.82rem] font-semibold transition ${
                    isDanger
                      ? "text-[#b71d18] hover:bg-[#ff5630]/10"
                      : isSelected
                        ? "bg-[#00a76f]/12 text-[#007867]"
                        : "text-[#1c252e] hover:bg-[#f4f6f8]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>

                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#00a76f]" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body
  );
}
