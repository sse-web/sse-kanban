"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { IGlobalSelectContext, ISelectOption, PositionProps } from "./types";
import MuiSelect from "./component";

interface SelectOverlayState {
  isOpen: boolean;
  options: ISelectOption[];
  selectedValue: string | number | null;
  position: PositionProps;
  onSelect: ((value: any) => void) | null;
}

type Listener = (state: SelectOverlayState) => void;

const CLOSED_STATE: SelectOverlayState = {
  isOpen: false,
  options: [],
  selectedValue: null,
  position: { top: 0, left: 0, transformOrigin: "top left" },
  onSelect: null,
};

// Lightweight subscriber isolated to the overlay so opening 3-dots NEVER re-renders {children}
function GlobalSelectOverlay({
  subscribe,
  closeSelect,
}: {
  subscribe: (fn: Listener) => () => void;
  closeSelect: () => void;
}) {
  const [state, setState] = useState<SelectOverlayState>(CLOSED_STATE);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => subscribe(setState), [subscribe]);

  useEffect(() => {
    if (!state.isOpen) return;
    const handleResize = () => closeSelect();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [state.isOpen, closeSelect]);

  const handleOptionClick = useCallback(
    (val: any) => {
      const cb = state.onSelect;
      closeSelect();
      if (cb) cb(val);
    },
    [state.onSelect, closeSelect]
  );

  if (!state.isOpen) return null;

  return (
    <MuiSelect
      menuRef={menuRef}
      isOpen={state.isOpen}
      position={state.position}
      options={state.options}
      selectedValue={state.selectedValue}
      handleOptionClick={handleOptionClick}
      closeSelect={closeSelect}
    />
  );
}

const GlobalSelectContext = React.createContext<IGlobalSelectContext | null>(
  null
);

export const GlobalSelectProvider = ({ children }: React.PropsWithChildren) => {
  const listenersRef = useRef<Set<Listener>>(new Set());

  const notify = useCallback((next: SelectOverlayState) => {
    listenersRef.current.forEach((fn) => fn(next));
  }, []);

  const subscribe = useCallback((fn: Listener) => {
    listenersRef.current.add(fn);
    return () => {
      listenersRef.current.delete(fn);
    };
  }, []);

  const closeSelect = useCallback(() => {
    notify(CLOSED_STATE);
  }, [notify]);

  const openSelect = useCallback<IGlobalSelectContext["openSelect"]>(
    ({ trigger, options, selectedValue, onSelect }) => {
      const rect = trigger.getBoundingClientRect();
      const menuWidth = 210;
      const estimatedHeight = Math.min(options.length * 40 + 16, 300);

      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight;
      const top = openUpward
        ? Math.max(8, rect.top - estimatedHeight - 6)
        : Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - estimatedHeight - 8));

      const preferRightAlign = rect.right > window.innerWidth - menuWidth;
      const rawLeft = preferRightAlign ? rect.right - menuWidth : rect.left;
      const left = Math.max(8, Math.min(rawLeft, window.innerWidth - menuWidth - 8));

      notify({
        isOpen: true,
        options,
        selectedValue: selectedValue ?? null,
        position: {
          top,
          left,
          transformOrigin: openUpward ? "bottom right" : "top left",
        },
        onSelect,
      });
    },
    [notify]
  );

  const contextValue = useMemo(
    () => ({ openSelect, closeSelect }),
    [openSelect, closeSelect]
  );

  return (
    <GlobalSelectContext.Provider value={contextValue}>
      {children}
      <GlobalSelectOverlay subscribe={subscribe} closeSelect={closeSelect} />
    </GlobalSelectContext.Provider>
  );
};

export const useGlobalSelect = () => {
  const context = React.useContext(GlobalSelectContext);
  if (!context) {
    throw new Error("useGlobalSelect must be used within GlobalSelectProvider");
  }
  return context;
};
