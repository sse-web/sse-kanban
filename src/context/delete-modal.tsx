"use client";

import DeleteModel from "@/components/kanban/others/delete-model";
import React, {
  PropsWithChildren,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

interface DeleteModalState {
  open: boolean;
  title: string;
  content: string;
  onConfirm: () => void;
}

interface DeleteModalContextType {
  openModal: (title: string, content: string, onConfirm: () => void) => void;
}

type Listener = (state: DeleteModalState | null) => void;

function DeleteModalOverlay({
  subscribe,
  closeModal,
}: {
  subscribe: (fn: Listener) => () => void;
  closeModal: () => void;
}) {
  const [modal, setModal] = useState<DeleteModalState | null>(null);

  useEffect(() => subscribe(setModal), [subscribe]);

  if (!modal || !modal.open) return null;

  return (
    <DeleteModel
      title={modal.title}
      content={modal.content}
      onConfirm={() => {
        const cb = modal.onConfirm;
        closeModal();
        cb();
      }}
      onClose={closeModal}
    />
  );
}

const DeleteModalContext = React.createContext<DeleteModalContextType | null>(
  null
);

export function DeleteModalProvider({ children }: PropsWithChildren) {
  const listenersRef = useRef<Set<Listener>>(new Set());

  const notify = useCallback((next: DeleteModalState | null) => {
    listenersRef.current.forEach((fn) => fn(next));
  }, []);

  const subscribe = useCallback((fn: Listener) => {
    listenersRef.current.add(fn);
    return () => {
      listenersRef.current.delete(fn);
    };
  }, []);

  const closeModal = useCallback(() => notify(null), [notify]);

  const openModal = useCallback(
    (title: string, content: string, onConfirm: () => void) => {
      notify({ open: true, title, content, onConfirm });
    },
    [notify]
  );

  const value = useMemo(() => ({ openModal }), [openModal]);

  return (
    <DeleteModalContext.Provider value={value}>
      {children}
      <DeleteModalOverlay subscribe={subscribe} closeModal={closeModal} />
    </DeleteModalContext.Provider>
  );
}

export function useDeleteModal() {
  const ctx = React.useContext(DeleteModalContext);
  if (!ctx) {
    throw new Error("useDeleteModal must be used inside DeleteModalProvider");
  }
  return ctx;
}
