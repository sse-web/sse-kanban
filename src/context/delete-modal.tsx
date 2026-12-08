"use client";

import DeleteModel from "@/components/kanban/others/delete-model";
import React, { PropsWithChildren } from "react";

interface DeleteModalState {
  open: boolean;
  title: string;
  content: string;
  onConfirm: () => void;
}

interface DeleteModalContextType {
  openModal: (title: string, content: string, onConfirm: () => void) => void;
}

const DeleteModalContext = React.createContext<DeleteModalContextType | null>(
  null
);

export function DeleteModalProvider({ children }: PropsWithChildren) {
  const [modal, setModal] = React.useState<DeleteModalState | null>(null);

  const openModal = (title: string, content: string, onConfirm: () => void) => {
    setModal({
      open: true,
      title,
      content,
      onConfirm,
    });
  };

  const onClick = () => {
    modal?.onConfirm();
    closeModal();
  };

  const closeModal = () => setModal(null);

  return (
    <DeleteModalContext.Provider value={{ openModal }}>
      {children}

      {modal && modal.open && (
        <DeleteModel
          title={modal.title}
          content={modal.content}
          onConfirm={onClick}
          onClose={closeModal}
        />
      )}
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
