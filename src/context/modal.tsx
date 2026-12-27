"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { createPortal } from "react-dom";

interface ModalItem {
  id: string;
  node: React.ReactNode;
}

type ModalContextType = {
  register: (id: string, node: React.ReactNode) => void;
  unregister: (id: string) => void;
  isTopModal: (id: string) => boolean;
};

const ModalContext = createContext<ModalContextType | null>(null);

export function ModalProvider({ children }: { children: React.ReactNode }) {
  const [modals, setModals] = useState<ModalItem[]>([]);

  const register = useCallback((id: string, node: React.ReactNode) => {
    setModals((prev) => {
      const existingIndex = prev.findIndex((m) => m.id === id);
      if (existingIndex !== -1 && prev[existingIndex].node === node) {
        return prev;
      }

      const filtered = prev.filter((m) => m.id !== id);
      return [...filtered, { id, node }];
    });
  }, []);

  const unregister = useCallback((id: string) => {
    setModals((prev) =>
      prev.some((m) => m.id === id) ? prev.filter((m) => m.id !== id) : prev
    );
  }, []);

  const isTopModal = (id: string) => {
    return modals.length > 0 && modals[modals.length - 1].id === id;
  };

  return (
    <ModalContext.Provider value={{ register, unregister, isTopModal }}>
      {children}

      {typeof window !== "undefined" &&
        createPortal(
          <>
            {modals.map((m) => (
              <React.Fragment key={m.id}>{m.node}</React.Fragment>
            ))}
          </>,
          document.body
        )}
    </ModalContext.Provider>
  );
}

export function useModalRegistry() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error("useModalRegistry must be inside ModalProvider");
  return ctx;
}
