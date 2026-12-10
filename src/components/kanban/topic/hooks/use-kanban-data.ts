import { useEffect, useMemo, useRef, useState } from "react";
import { getSocket, setActiveSocketTopic } from "@/lib/socket";
import { getUserSession } from "@/context/session";
import { useDispatch, useSelector } from "@/store";
import {
  actions as kanbanActions,
  applyMoveDelta,
  persistColumns,
  previewColumns,
  setCurrentTask,
  setTopic,
} from "@/store/slice/kanban";
import type { IKanbanColumn, IKanbanMoveDelta } from "@/types";

export function useKanbanData(boardId: string, topicId: string) {
  const dispatch = useDispatch();
  const { user, socketToken } = getUserSession();
  const [remoteLocked, setRemoteLocked] = useState(false);
  const lastPreviewSeqRef = useRef(0);
  const autoSyncedTopicRef = useRef<string | null>(null);
  const hasConnectedOnceRef = useRef(false);
  const handledDeepLinkRef = useRef<string | null>(null);

  const socket = useMemo(
    () =>
      getSocket({
        token: socketToken,
        userId: user?.id,
        name: user?.name,
        image: user?.image,
      }),
    [socketToken, user?.id, user?.name, user?.image]
  );

  const { board, currentTopic, isLoading, githubLink } = useSelector(
    (state) => state.kanban
  );

  // Single request loads topic + board access metadata + GitHub link (no duplicate getBoard fetch)
  useEffect(() => {
    if (boardId && topicId) {
      autoSyncedTopicRef.current = null;
      handledDeepLinkRef.current = null;
      dispatch(setTopic(boardId, topicId));
    }
  }, [dispatch, boardId, topicId]);

  // Deep-link auto-open: ?column=<colId>&task=<taskId> (or ?row=<taskId> / ?card=<taskId> / ?issue=<num>)
  useEffect(() => {
    if (typeof window === "undefined" || !currentTopic) return;
    const params = new URLSearchParams(window.location.search);
    const taskParam =
      params.get("task") || params.get("card") || params.get("row") || "";
    const issueParam = params.get("issue") || "";
    const colParam = params.get("column") || "";

    if (!taskParam && !issueParam) return;
    const key = `${currentTopic.id}:${colParam}:${taskParam}:${issueParam}`;
    if (handledDeepLinkRef.current === key) return;

    let targetTaskId: string | null = null;
    const searchCols = colParam
      ? [
          ...currentTopic.columns.filter((c) => c.id === colParam),
          ...currentTopic.columns.filter((c) => c.id !== colParam),
        ]
      : currentTopic.columns;

    for (const col of searchCols) {
      const hit = col.tasks.find((t) => {
        if (taskParam && t.id === taskParam) return true;
        if (issueParam && String(t.githubIssueNumber || "") === issueParam) {
          return true;
        }
        return false;
      });
      if (hit) {
        targetTaskId = hit.id;
        break;
      }
    }

    if (targetTaskId) {
      handledDeepLinkRef.current = key;
      dispatch(setCurrentTask(targetTaskId));
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-task-id="${targetTaskId}"]`);
        el?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
      });
    }
  }, [dispatch, currentTopic]);

  // Automatic GitHub Issue sync when a linked board/topic is opened
  useEffect(() => {
    if (!boardId || !topicId || !githubLink || !githubLink.autoSync) return;
    if (autoSyncedTopicRef.current === `${topicId}:${githubLink.id}`) return;
    autoSyncedTopicRef.current = `${topicId}:${githubLink.id}`;

    let cancelled = false;
    fetch(`/api/kanban/${boardId}/github/sync`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topicId, force: false }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (
          !cancelled &&
          data?.synced &&
          ((data.created || 0) > 0 || (data.updated || 0) > 0)
        ) {
          dispatch(setTopic(boardId, topicId));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [dispatch, boardId, topicId, githubLink]);

  useEffect(() => {
    if (!topicId) return;
    setActiveSocketTopic(topicId);

    const joinRoom = () => {
      socket.emit("kanban:join", { topicId }, (ack?: { locked?: boolean }) => {
        if (ack && typeof ack.locked === "boolean") {
          setRemoteLocked(ack.locked);
        }
      });
    };

    if (socket.connected) {
      hasConnectedOnceRef.current = true;
      joinRoom();
    }

    const onConnect = () => {
      joinRoom();
      // Only refetch on reconnects (initial load already fetched via setTopic above)
      if (hasConnectedOnceRef.current && boardId && topicId) {
        dispatch(setTopic(boardId, topicId));
      }
      hasConnectedOnceRef.current = true;
    };

    const onDisconnect = () => setRemoteLocked(false);

    const onPreview = (
      payload:
        | IKanbanColumn[]
        | { delta?: IKanbanMoveDelta; columns?: IKanbanColumn[]; seq?: number }
    ) => {
      const seq = Array.isArray(payload) ? Date.now() : payload?.seq ?? Date.now();
      if (seq < lastPreviewSeqRef.current) return;
      lastPreviewSeqRef.current = seq;

      if (!Array.isArray(payload) && payload?.delta) {
        dispatch(applyMoveDelta(payload.delta));
        return;
      }
      const cols = Array.isArray(payload) ? payload : payload?.columns;
      if (Array.isArray(cols)) {
        dispatch(previewColumns(cols));
      }
    };

    const onCommit = (
      payload:
        | IKanbanColumn[]
        | { delta?: IKanbanMoveDelta; columns?: IKanbanColumn[] }
    ) => {
      lastPreviewSeqRef.current = 0;
      if (!Array.isArray(payload) && payload?.delta) {
        dispatch(applyMoveDelta(payload.delta));
        return;
      }
      const cols = Array.isArray(payload) ? payload : payload?.columns;
      if (Array.isArray(cols)) {
        dispatch(persistColumns(cols, { remote: true }));
      }
    };

    const onSyncLock = (data: { isLocked: boolean }) => {
      setRemoteLocked(Boolean(data?.isLocked));
    };

    // Patch Redux directly in memory when an entity payload is present (0 extra HTTP requests)
    const onRemoteRefresh = (data: {
      topicId?: string;
      action?: string;
      entity?: any;
    }) => {
      if (data?.topicId && data.topicId !== topicId) return;

      const { action, entity } = data || {};
      if (entity !== undefined) {
        switch (action) {
          case "column:create":
            dispatch(kanbanActions.createColumnSuccess(entity));
            return;
          case "column:update":
            dispatch(kanbanActions.updateColumnSuccess(entity));
            return;
          case "column:clear":
            if (entity?.columnId) {
              dispatch(kanbanActions.clearColumn(entity.columnId));
              return;
            }
            break;
          case "column:delete":
            if (entity?.columnId) {
              dispatch(
                kanbanActions.deleteColumnSuccess({ columnId: entity.columnId })
              );
              return;
            }
            break;
          case "task:create":
            if (entity?.columnId && entity?.card) {
              dispatch(kanbanActions.addTask(entity));
              return;
            }
            break;
          case "task:update":
            if (entity?.id) {
              dispatch(kanbanActions.updateTask(entity));
              return;
            }
            break;
          case "task:delete":
            if (entity?.columnId && entity?.taskId) {
              dispatch(kanbanActions.deleteTask(entity));
              return;
            }
            break;
          case "task:like":
            if (entity?.taskId && typeof entity?.likeCount === "number") {
              dispatch(kanbanActions.updateTaskLikeCount(entity));
              return;
            }
            break;
          case "comment:create":
            if (entity?.taskId && entity?.comment) {
              dispatch(kanbanActions.addComment(entity));
              return;
            }
            break;
          case "subtask:create":
            if (entity?.taskId && entity?.subtask) {
              dispatch(kanbanActions.addSubtaskSuccess(entity));
              return;
            }
            break;
          case "subtask:update":
            if (entity?.taskId && entity?.subtask) {
              dispatch(kanbanActions.updateSubtaskSuccess(entity));
              return;
            }
            break;
          case "subtask:delete":
            if (entity?.taskId && entity?.subtaskId) {
              dispatch(kanbanActions.deleteSubtaskSuccess(entity));
              return;
            }
            break;
          default:
            break;
        }
      }

      // Fallback for bulk actions like github:sync or board:update
      dispatch(setTopic(boardId, topicId));
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("kanban:preview", onPreview);
    socket.on("kanban:commit", onCommit);
    socket.on("kanban:sync-lock", onSyncLock);
    socket.on("kanban:remote-refresh", onRemoteRefresh);

    return () => {
      socket.emit("kanban:leave", { topicId });
      setActiveSocketTopic(null);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("kanban:preview", onPreview);
      socket.off("kanban:commit", onCommit);
      socket.off("kanban:sync-lock", onSyncLock);
      socket.off("kanban:remote-refresh", onRemoteRefresh);
    };
  }, [dispatch, socket, boardId, topicId]);

  return { board, currentTopic, isLoading, remoteLocked, socket, dispatch };
}
