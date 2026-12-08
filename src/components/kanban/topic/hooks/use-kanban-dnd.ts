import { useEffect, useRef } from "react";
import type { DragUpdate, DropResult } from "@hello-pangea/dnd";
import { persistColumns } from "@/store/slice/kanban";
import type { AppDispatch } from "@/store";
import type { Socket } from "socket.io-client";
import type { IKanbanTopic } from "@/types";

interface UseKanbanDnDProps {
  topicId: string;
  currentTopic: IKanbanTopic | null;
  socket: Socket;
  dispatch: AppDispatch;
}

const PREVIEW_THROTTLE_MS = 60;

export function useKanbanDnD({
  topicId,
  currentTopic,
  socket,
  dispatch,
}: UseKanbanDnDProps) {
  const isDraggingRef = useRef(false);
  const previewRef = useRef(currentTopic?.columns);
  const lastEmitAtRef = useRef(0);
  const seqRef = useRef(0);

  useEffect(() => {
    const releaseIfDragging = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        socket.emit("kanban:sync-lock", { topicId, isLocked: false });
      }
    };
    const onVisibility = () => {
      if (document.hidden) releaseIfDragging();
    };
    window.addEventListener("beforeunload", releaseIfDragging);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      releaseIfDragging();
      window.removeEventListener("beforeunload", releaseIfDragging);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [socket, topicId]);

  const onDragStart = () => {
    isDraggingRef.current = true;
    seqRef.current = 0;
    socket.emit("kanban:sync-lock", { topicId, isLocked: true });
  };

  const onDragUpdate = (result: DragUpdate) => {
    const { destination, source, type } = result;
    if (!destination) return;

    const now = Date.now();
    if (now - lastEmitAtRef.current < PREVIEW_THROTTLE_MS) return;
    lastEmitAtRef.current = now;

    const columns = structuredClone(currentTopic?.columns || []);
    if (type === "column") {
      const [moved] = columns.splice(source.index, 1);
      columns.splice(destination.index, 0, moved);
    } else if (type === "task") {
      const sourceCol = columns.find((c: any) => c.id === source.droppableId);
      const destCol = columns.find((c: any) => c.id === destination.droppableId);
      if (!sourceCol || !destCol) return;
      const [task] = sourceCol.tasks.splice(source.index, 1);
      destCol.tasks.splice(destination.index, 0, task);
    }

    previewRef.current = columns;
    seqRef.current += 1;
    socket.emit("kanban:preview", { topicId, columns, seq: seqRef.current });
  };

  const onDragEnd = (result: DropResult) => {
    isDraggingRef.current = false;
    const { destination, source, type } = result;

    if (
      !destination ||
      (destination.droppableId === source.droppableId &&
        destination.index === source.index)
    ) {
      socket.emit("kanban:sync-lock", { topicId, isLocked: false });
      return;
    }

    const columns = currentTopic?.columns || [];

    if (type === "column") {
      const reorderedColumns = Array.from(columns);
      const [moved] = reorderedColumns.splice(source.index, 1);
      reorderedColumns.splice(destination.index, 0, moved);

      const reordered = reorderedColumns.map((col: any, index) => ({
        ...col,
        position: index,
      }));
      dispatch(persistColumns(reordered));
      socket.emit("kanban:commit", { topicId, columns: reordered });
      return;
    }

    const sourceColumnIndex = columns.findIndex(
      (c: any) => c.id === source.droppableId
    );
    const destColumnIndex = columns.findIndex(
      (c: any) => c.id === destination.droppableId
    );
    if (sourceColumnIndex === -1 || destColumnIndex === -1) {
      socket.emit("kanban:sync-lock", { topicId, isLocked: false });
      return;
    }

    const sourceColumn = columns[sourceColumnIndex];
    const destColumn = columns[destColumnIndex];
    const sourceTasks = Array.from(sourceColumn.tasks);
    const destTasks =
      sourceColumn.id === destColumn.id
        ? sourceTasks
        : Array.from(destColumn.tasks);

    const [movedTask] = sourceTasks.splice(source.index, 1);
    destTasks.splice(destination.index, 0, movedTask);

    const updatedColumns = columns.map((col: any) => {
      if (col.id === sourceColumn.id) {
        return {
          ...col,
          tasks: sourceTasks.map((t: any, i) => ({ ...t, position: i })),
        };
      }
      if (col.id === destColumn.id) {
        return {
          ...col,
          tasks: destTasks.map((t: any, i) => ({ ...t, position: i })),
        };
      }
      return col;
    });

    dispatch(persistColumns(updatedColumns));
    socket.emit("kanban:commit", { topicId, columns: updatedColumns });
  };

  return { onDragStart, onDragUpdate, onDragEnd };
}
