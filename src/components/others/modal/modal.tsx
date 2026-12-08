"use client";

import { useModalRegistry } from "@/context/modal";
import React, { useEffect, useId, useRef } from "react";
import DefaultModal from "./default-modal";

export interface ModalProps {
  open: boolean;
  children: React.ReactNode;
  onClose: () => void;
  style?: React.CSSProperties;
  classNames?: {
    root?: string;
    main?: string;
  };
}

export default function Modal({
  open,
  children,
  onClose,
  style,
  classNames,
}: ModalProps) {
  const { register, unregister } = useModalRegistry();
  const id = useId();

  useEffect(() => {
    if (!open) {
      unregister(id);
      return;
    }

    register(
      id,
      <DefaultModal
        onClose={() => {
          unregister(id);
          onClose();
        }}
        id={id}
        // disableClickAway={!isTopModal(id)}
        style={style}
        classNames={classNames}
      >
        {children}
      </DefaultModal>
    );

    return () => unregister(id);
  }, [id, register, unregister, onClose, children]);

  return null;
}
