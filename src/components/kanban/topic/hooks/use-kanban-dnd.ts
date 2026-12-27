import { useEffect, useRef } from "react";
import type { DragUpdate, DropResult } from "@hello-pangea/dnd";
import { persistColumns } from "@/store/slice/kanban";
import type { AppDispatch } from "@/store";
import type { Socket } from "socket.io-client";
import type { IKanbanMoveDelta, IKanbanTopic } from "@/types";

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
  const lastEmitAtRef = useRef(0);
  const seqRef = useRef(0);
  const lastPreviewPosRef = useRef<{
    droppableId: string;
    index: number;
  } | null>(null);

  useEffect(() => {
    const releaseIfDragging = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        lastPreviewPosRef.current = null;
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
    lastPreviewPosRef.current = null;
    socket.emit("kanban:sync-lock", { topicId, isLocked: true });
  };

  const onDragUpdate = (result: DragUpdate) => {
    const { destination, source, type } = result;
    if (!destination) return;
    if (type !== "column" && type !== "task") return;

    const now = Date.now();
    if (now - lastEmitAtRef.current < PREVIEW_THROTTLE_MS) return;

    const prevPos = lastPreviewPosRef.current || {
      droppableId: source.droppableId,
      index: source.index,
    };

    if (
      prevPos.droppableId === destination.droppableId &&
      prevPos.index === destination.index
    ) {
      return;
    }

    lastEmitAtRef.current = now;
    lastPreviewPosRef.current = {
      droppableId: destination.droppableId,
      index: destination.index,
    };

    // Emit ~120-byte delta instead of cloning & serializing the entire board
    const delta: IKanbanMoveDelta = {
      type,
      sourceDroppableId: prevPos.droppableId,
      destDroppableId: destination.droppableId,
      sourceIndex: prevPos.index,
      destIndex: destination.index,
    };

    seqRef.current += 1;
    socket.emit("kanban:preview", { topicId, delta, seq: seqRef.current });
  };

  const onDragEnd = (result: DropResult) => {
    isDraggingRef.current = false;
    const prevPos = lastPreviewPosRef.current;
    lastPreviewPosRef.current = null;

    const { destination, source, type } = result;

    if (
      !destination ||
      (destination.droppableId === source.droppableId &&
        destination.index === source.index)
    ) {
      // If remote clients received a preview step before drag cancelled, revert them cleanly
      if (
        prevPos &&
        (type === "column" || type === "task") &&
        (prevPos.droppableId !== source.droppableId ||
          prevPos.index !== source.index)
      ) {
        const revertDelta: IKanbanMoveDelta = {
          type,
          sourceDroppableId: prevPos.droppableId,
          destDroppableId: source.droppableId,
          sourceIndex: prevPos.index,
          destIndex: source.index,
        };
        socket.emit("kanban:commit", { topicId, delta: revertDelta });
      } else {
        socket.emit("kanban:sync-lock", { topicId, isLocked: false });
      }
      return;
    }

    const columns = currentTopic?.columns || [];

    if (type === "column") {
      const reorderedColumns = Array.from(columns);
      const [moved] = reorderedColumns.splice(source.index, 1);
      reorderedColumns.splice(destination.index, 0, moved);

      const reordered = reorderedColumns.map((col, index) => ({
        ...col,
        position: index,
      }));
      dispatch(persistColumns(reordered));

      const commitFrom = prevPos || {
        droppableId: source.droppableId,
        index: source.index,
      };
      const delta: IKanbanMoveDelta = {
        type: "column",
        sourceDroppableId: commitFrom.droppableId,
        destDroppableId: destination.droppableId,
        sourceIndex: commitFrom.index,
        destIndex: destination.index,
      };
      socket.emit("kanban:commit", { topicId, delta });
      return;
    }

    const sourceColumnIndex = columns.findIndex(
      (c) => c.id === source.droppableId
    );
    const destColumnIndex = columns.findIndex(
      (c) => c.id === destination.droppableId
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
    if (!movedTask) {
      socket.emit("kanban:sync-lock", { topicId, isLocked: false });
      return;
    }
    destTasks.splice(destination.index, 0, {
      ...movedTask,
      columnId: destColumn.id,
    });

    const updatedColumns = columns.map((col) => {
      if (col.id === sourceColumn.id) {
        return {
          ...col,
          tasks: sourceTasks.map((t, i) => ({ ...t, position: i })),
        };
      }
      if (col.id === destColumn.id) {
        return {
          ...col,
          tasks: destTasks.map((t, i) => ({ ...t, position: i })),
        };
      }
      return col;
    });

    dispatch(
      persistColumns(updatedColumns, {
        movedTaskId: movedTask.id,
        destColumnId: destColumn.id,
      })
    );

    const commitFrom = prevPos || {
      droppableId: source.droppableId,
      index: source.index,
    };
    const delta: IKanbanMoveDelta = {
      type: "task",
      sourceDroppableId: commitFrom.droppableId,
      destDroppableId: destination.droppableId,
      sourceIndex: commitFrom.index,
      destIndex: destination.index,
    };
    socket.emit("kanban:commit", { topicId, delta });
  };

  return { onDragStart, onDragUpdate, onDragEnd };
}
