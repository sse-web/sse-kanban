import { useEffect, useMemo, useRef, useState } from "react";
import { getSocket, setActiveSocketTopic } from "@/lib/socket";
import { getUserSession } from "@/context/session";
import { useDispatch, useSelector } from "@/store";
import {
  getBoard,
  persistColumns,
  previewColumns,
  setTopic,
} from "@/store/slice/kanban";
import type { IKanbanColumn } from "@/types";

export function useKanbanData(boardId: string, topicId: string) {
  const dispatch = useDispatch();
  const { user, socketToken } = getUserSession();
  const [remoteLocked, setRemoteLocked] = useState(false);
  const lastPreviewSeqRef = useRef(0);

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

  const { board, currentTopic, isLoading } = useSelector(
    (state) => state.kanban
  );

  useEffect(() => {
    if (boardId && topicId) {
      dispatch(getBoard(boardId));
      dispatch(setTopic(boardId, topicId));
    }
  }, [dispatch, boardId, topicId]);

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

    if (socket.connected) joinRoom();

    const onConnect = () => {
      joinRoom();
      if (boardId && topicId) dispatch(setTopic(boardId, topicId));
    };

    const onDisconnect = () => setRemoteLocked(false);

    const onPreview = (
      payload: IKanbanColumn[] | { columns?: IKanbanColumn[]; seq?: number }
    ) => {
      const cols = Array.isArray(payload) ? payload : payload?.columns;
      const seq = Array.isArray(payload) ? Date.now() : payload?.seq ?? Date.now();
      if (!Array.isArray(cols)) return;
      if (seq < lastPreviewSeqRef.current) return;
      lastPreviewSeqRef.current = seq;
      dispatch(previewColumns(cols));
    };

    const onCommit = (payload: IKanbanColumn[] | { columns?: IKanbanColumn[] }) => {
      const cols = Array.isArray(payload) ? payload : payload?.columns;
      if (!Array.isArray(cols)) return;
      lastPreviewSeqRef.current = 0;
      dispatch(persistColumns(cols, { remote: true }));
    };

    const onSyncLock = (data: { isLocked: boolean }) => {
      setRemoteLocked(Boolean(data?.isLocked));
    };

    const onRemoteRefresh = (data: { topicId?: string }) => {
      if (!data?.topicId || data.topicId === topicId) {
        dispatch(setTopic(boardId, topicId));
      }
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
