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
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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
          onCloseRef.current();
        }}
        id={id}
        style={style}
        classNames={classNames}
      >
        {children}
      </DefaultModal>
    );
  }, [open, id, register, unregister, children, style, classNames]);

  useEffect(() => {
    return () => unregister(id);
  }, [id, unregister]);

  return null;
}
