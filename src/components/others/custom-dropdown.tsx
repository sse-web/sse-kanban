"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export interface CustomDropdownOption {
  value: string;
  label: string;
  description?: string | null;
  badge?: string | null;
  icon?: React.ReactNode;
}

interface CustomDropdownProps {
  value: string;
  options: CustomDropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  emptyText?: string;
  className?: string;
}

export function CustomDropdown({
  value,
  options,
  onChange,
  placeholder = "Select an option...",
  searchable = false,
  searchPlaceholder = "Search...",
  disabled = false,
  emptyText = "No options found",
  className = "",
}: CustomDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description || "").toLowerCase().includes(q) ||
        (o.badge || "").toLowerCase().includes(q)
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    if (searchable) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, searchable]);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border bg-white px-3 py-2 text-left text-xs font-semibold text-[#1c252e] transition outline-none ${
          open
            ? "border-[#00a76f] ring-2 ring-[#00a76f]/15"
            : "border-slate-400/35 hover:border-slate-400/60"
        } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selectedOption?.icon && (
            <span className="shrink-0">{selectedOption.icon}</span>
          )}
          <span
            className={`truncate ${
              selectedOption ? "text-[#1c252e]" : "font-normal text-[#919eab]"
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {selectedOption?.badge && (
            <span className="rounded-md bg-[#f4f6f8] px-1.5 py-0.5 text-[0.66rem] font-bold text-[#637381]">
              {selectedOption.badge}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-[#637381] transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 right-0 z-[1600] mt-1.5 overflow-hidden rounded-xl border border-slate-400/25 bg-white shadow-[0_14px_34px_-8px_rgba(28,37,46,0.22)]"
        >
          {searchable && (
            <div className="flex items-center gap-2 border-b border-slate-400/15 bg-[#f9fafb] px-2.5 py-2 text-[#637381]">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full border-none bg-transparent text-xs text-[#1c252e] outline-none placeholder:text-[#919eab]"
              />
            </div>
          )}

          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[#637381]">
                {emptyText}
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                      isSelected
                        ? "bg-[#00a76f]/12 text-[#007867]"
                        : "text-[#1c252e] hover:bg-[#f4f6f8]"
                    }`}
                  >
                    <span className="flex min-w-0 flex-1 items-start gap-2">
                      {opt.icon && (
                        <span className="mt-0.5 shrink-0">{opt.icon}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold">
                          {opt.label}
                        </span>
                        {opt.description && (
                          <span className="block truncate text-[0.68rem] font-normal text-[#637381]">
                            {opt.description}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {opt.badge && (
                        <span className="rounded-md bg-[#f4f6f8] px-1.5 py-0.5 text-[0.66rem] font-bold text-[#637381]">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 text-[#00a76f]" />
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
