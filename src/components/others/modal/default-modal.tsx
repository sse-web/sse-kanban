"use client";

import React, { useEffect, useRef } from "react";
import { useModalRegistry } from "@/context/modal";
import ClickAwayListener from "../click-away-listener";

export interface DefaultModalProps {
  id: string;

  children: React.ReactNode;
  onClose: () => void;

  style?: React.CSSProperties;
  classNames?: {
    root?: string;
    main?: string;
  };
}

export default function DefaultModal({
  id,
  children,
  onClose,
  classNames,
}: DefaultModalProps) {
  const { isTopModal } = useModalRegistry();
  const isTop = isTopModal(id);
  const isReadyToClose = useRef(false);

  useEffect(() => {
    if (isTop) {
      // Wait 100ms before allowing this modal to be closed.
      // This absorbs the "Ghost Clicks" (mousedown/click) that fire
      // immediately after the touch event that closed the previous modal.
      const timer = setTimeout(() => {
        isReadyToClose.current = true;
      }, 100);

      return () => {
        clearTimeout(timer);
        isReadyToClose.current = false;
      };
    } else {
      isReadyToClose.current = false;
    }
  }, [isTop]);

  const handleClickAway = (event: MouseEvent | TouchEvent) => {
    if (!isReadyToClose.current) {
      console.log(`[Modal ${id}] 🛡️ Ghost click ignored (warming up).`);
      return;
    }

    if (!isTopModal(id)) return;

    console.log(`[Modal ${id}] ✅ Closing now.`);
    onClose();
  };

  return (
    <div
      role="presentation"
      className={`MuiDialog-root MuiModal-root ${
        classNames && classNames.root ? classNames.root : "css-1cwa94d"
      }`}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="MuiBackdrop-root MuiModal-backdrop css-1wrnn7n"
        style={{
          opacity: "1",
          transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      />

      <div tabIndex={0} data-testid="sentinelStart" />

      <div
        className={
          classNames && classNames.main
            ? classNames.main
            : "MuiDialog-container MuiDialog-scrollPaper css-fh1hs4"
        }
        role="presentation"
        tabIndex={-1}
        style={{
          opacity: "1",
          transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <ClickAwayListener
          onClickAway={handleClickAway}
          mouseEvent={isTop ? "onMouseDown" : false}
          touchEvent={isTop ? "onTouchEnd" : false}
        >
          <div style={{ display: "contents" }}>{children}</div>
        </ClickAwayListener>
      </div>

      <div tabIndex={0} data-testid="sentinelEnd" />
    </div>
  );
}
