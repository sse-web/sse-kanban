import {
  createSlice,
  type Dispatch,
  type PayloadAction,
} from "@reduxjs/toolkit";
import type {
  IKanbanBoard,
  IKanbanTask,
  IKanbanColumn,
  IKanbanState,
  IKanbanTopic,
  IKanbanComment,
  IKanbanSubtask,
  IKanbanAccess,
  IKanbanAccessError,
  IKanbanGitHubLink,
  IKanbanMoveDelta,
} from "../../types";
import { sort } from "../../utils/sort";
import type { Priority } from "@prisma/client";
import axios from "@/lib/axios";
import { emitKanbanMutation } from "@/lib/socket";

const normalizeTasks = (tasks: IKanbanTask[]): IKanbanTask[] => {
  const normalized = (tasks || []).map((task, index) => ({
    ...task,
    position: task.position ?? index,
    subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
    comments: Array.isArray(task.comments) ? task.comments : [],
    assignee: Array.isArray(task.assignee) ? task.assignee : [],
    _count: task._count || { taskLikes: 0 },
  }));
  return sort(normalized, { orderBy: "position" });
};

const normalizeColumns = (columns: IKanbanColumn[]): IKanbanColumn[] => {
  const normalized = (columns || []).map((column, index) => ({
    ...column,
    position: index,
    tasks: normalizeTasks(column.tasks),
  }));
  return sort(normalized, { orderBy: "position" });
};

function findTaskInTopic(
  topic: IKanbanTopic | null,
  taskId: string
): IKanbanTask | null {
  if (!topic) return null;
  for (const col of topic.columns) {
    const found = col.tasks.find((t) => t.id === taskId);
    if (found) return found;
  }
  return null;
}

const initialState: IKanbanState = {
  isLoading: false,
  error: null,
  accessError: null,
  access: null,
  githubLink: null,
  board: null,
  currentTopic: null,
  currentTask: null,
};

const slice = createSlice({
  name: "kanban",
  initialState,
  reducers: {
    startLoading(state) {
      state.isLoading = true;
    },

    hasError(state, action: PayloadAction<Error | string>) {
      state.isLoading = false;
      state.error = action.payload;
    },

    setAccessError(state, action: PayloadAction<IKanbanAccessError>) {
      state.isLoading = false;
      state.accessError = action.payload;
      if (action.payload) {
        state.currentTopic = null;
        state.board = null;
        state.access = null;
      }
    },

    setBoardAccess(state, action: PayloadAction<IKanbanAccess | null>) {
      state.access = action.payload;
    },

    setGitHubLink(state, action: PayloadAction<IKanbanGitHubLink | null>) {
      state.githubLink = action.payload;
    },

    updateBoardMetaSuccess(
      state,
      action: PayloadAction<{
        title?: string;
        description?: string;
        visibility?: "public" | "private" | "unlisted";
      }>
    ) {
      if (state.board) {
        if (action.payload.title !== undefined) state.board.title = action.payload.title;
        if (action.payload.description !== undefined)
          state.board.description = action.payload.description;
        if (action.payload.visibility !== undefined)
          state.board.visibility = action.payload.visibility;
      }
      if (state.access) {
        if (action.payload.title !== undefined) state.access.boardTitle = action.payload.title;
        if (action.payload.description !== undefined)
          state.access.boardDescription = action.payload.description;
        if (action.payload.visibility !== undefined)
          state.access.visibility = action.payload.visibility;
      }
    },

    updateTopicMetaSuccess(
      state,
      action: PayloadAction<{
        name?: string;
        description?: string | null;
        status?: "open" | "closed";
      }>
    ) {
      if (state.currentTopic) {
        if (action.payload.name !== undefined) state.currentTopic.name = action.payload.name;
        if (action.payload.description !== undefined)
          state.currentTopic.description = action.payload.description;
        if (action.payload.status !== undefined)
          state.currentTopic.status = action.payload.status;
      }
    },

    getBoardSuccess(
      state,
      action: PayloadAction<{
        board: IKanbanBoard;
        currentTopic: IKanbanTopic | null;
      }>
    ) {
      state.isLoading = false;
      state.board = action.payload.board;
      if (action.payload.currentTopic) {
        state.currentTopic = action.payload.currentTopic;
        state.currentTopic.columns = normalizeColumns(
          state.currentTopic.columns
        );
      }
    },

    setCurrentTopic(
      state,
      action: PayloadAction<
        IKanbanTopic & {
          access?: IKanbanAccess;
          githubLink?: IKanbanGitHubLink | null;
        }
      >
    ) {
      state.isLoading = false;
      state.accessError = null;
      if (action.payload.access) {
        state.access = action.payload.access;
      }
      if ("githubLink" in action.payload) {
        state.githubLink = action.payload.githubLink ?? null;
      }
      state.currentTopic = {
        ...action.payload,
        columns: normalizeColumns(action.payload.columns),
      };

      if (state.currentTask) {
        state.currentTask = findTaskInTopic(
          state.currentTopic,
          state.currentTask.id
        );
      }
    },

    createColumnSuccess(state, action: PayloadAction<IKanbanColumn>) {
      state.isLoading = false;
      if (state.currentTopic) {
        if (state.currentTopic.columns.some((c) => c.id === action.payload.id)) {
          return;
        }
        state.currentTopic.columns.push({
          ...action.payload,
          position: state.currentTopic.columns.length,
          tasks: [],
        });
        state.currentTopic.columns = normalizeColumns(
          state.currentTopic.columns
        );
      }
    },

    updateColumnSuccess(state, action: PayloadAction<IKanbanColumn>) {
      if (state.currentTopic) {
        const index = state.currentTopic.columns.findIndex(
          (c) => c.id === action.payload.id
        );
        if (index !== -1) {
          state.currentTopic.columns[index] = {
            ...state.currentTopic.columns[index],
            title: action.payload.title,
          };
        }
      }
      state.isLoading = false;
    },

    clearColumn(state, action: PayloadAction<string>) {
      state.isLoading = false;
      if (state.currentTopic) {
        state.currentTopic.columns = state.currentTopic.columns.map((column) =>
          column.id === action.payload ? { ...column, tasks: [] } : column
        );
        if (state.currentTask?.columnId === action.payload) {
          state.currentTask = null;
        }
      }
    },

    deleteColumnSuccess(state, action: PayloadAction<{ columnId: string }>) {
      state.isLoading = false;
      if (state.currentTopic) {
        state.currentTopic.columns = state.currentTopic.columns.filter(
          (c) => c.id !== action.payload.columnId
        );
        state.currentTopic.columns = normalizeColumns(
          state.currentTopic.columns
        );
        if (state.currentTask?.columnId === action.payload.columnId) {
          state.currentTask = null;
        }
      }
    },

    addTask(
      state,
      action: PayloadAction<{ columnId: string; card: IKanbanTask }>
    ) {
      state.isLoading = false;
      if (!state.currentTopic) return;
      const column = state.currentTopic.columns.find(
        (c) => c.id === action.payload.columnId
      );
      if (!column) return;
      if (column.tasks.some((t) => t.id === action.payload.card.id)) return;
      column.tasks.unshift(action.payload.card);
      column.tasks = normalizeTasks(column.tasks);
    },

    updateTask(state, action: PayloadAction<IKanbanTask>) {
      state.isLoading = false;
      const updated = action.payload;

      if (state.currentTopic) {
        for (const col of state.currentTopic.columns) {
          const idx = col.tasks.findIndex((t) => t.id === updated.id);
          if (idx !== -1) {
            if (col.id === updated.columnId) {
              col.tasks[idx] = updated;
            } else {
              col.tasks.splice(idx, 1);
              col.tasks = normalizeTasks(col.tasks);
              const destCol = state.currentTopic.columns.find(
                (c) => c.id === updated.columnId
              );
              if (destCol) {
                destCol.tasks.unshift(updated);
                destCol.tasks = normalizeTasks(destCol.tasks);
              }
            }
            break;
          }
        }
      }

      if (state.currentTask && state.currentTask.id === updated.id) {
        state.currentTask = updated;
      }
    },

    updateTaskLikeCount(
      state,
      action: PayloadAction<{ taskId: string; likeCount: number }>
    ) {
      const { taskId, likeCount } = action.payload;
      if (state.currentTask && state.currentTask.id === taskId) {
        state.currentTask._count = {
          ...(state.currentTask._count || { taskLikes: 0 }),
          taskLikes: likeCount,
        };
      }
      const inTopic = findTaskInTopic(state.currentTopic, taskId);
      if (inTopic) {
        inTopic._count = {
          ...(inTopic._count || { taskLikes: 0 }),
          taskLikes: likeCount,
        };
      }
    },

    addSubtaskSuccess(
      state,
      action: PayloadAction<{ taskId: string; subtask: IKanbanSubtask }>
    ) {
      const { taskId, subtask } = action.payload;
      if (state.currentTask && state.currentTask.id === taskId) {
        if (!(state.currentTask.subtasks || []).some((s) => s.id === subtask.id)) {
          state.currentTask.subtasks = [
            ...(state.currentTask.subtasks || []),
            subtask,
          ];
        }
      }
      const inTopic = findTaskInTopic(state.currentTopic, taskId);
      if (inTopic && !(inTopic.subtasks || []).some((s) => s.id === subtask.id)) {
        inTopic.subtasks = [...(inTopic.subtasks || []), subtask];
      }
    },

    updateSubtaskSuccess(
      state,
      action: PayloadAction<{ taskId: string; subtask: IKanbanSubtask }>
    ) {
      const { taskId, subtask } = action.payload;
      const apply = (task: IKanbanTask | null) => {
        if (!task) return;
        task.subtasks = (task.subtasks || []).map((st) =>
          st.id === subtask.id ? subtask : st
        );
      };
      if (state.currentTask?.id === taskId) apply(state.currentTask);
      apply(findTaskInTopic(state.currentTopic, taskId));
    },

    deleteSubtaskSuccess(
      state,
      action: PayloadAction<{ taskId: string; subtaskId: string }>
    ) {
      const { taskId, subtaskId } = action.payload;
      const apply = (task: IKanbanTask | null) => {
        if (!task) return;
        task.subtasks = (task.subtasks || []).filter(
          (st) => st.id !== subtaskId
        );
      };
      if (state.currentTask?.id === taskId) apply(state.currentTask);
      apply(findTaskInTopic(state.currentTopic, taskId));
    },

    deleteTask(
      state,
      action: PayloadAction<{ columnId: string; taskId: string }>
    ) {
      state.isLoading = false;
      if (state.currentTopic) {
        const column = state.currentTopic.columns.find(
          (c) => c.id === action.payload.columnId
        );
        if (column) {
          column.tasks = normalizeTasks(
            column.tasks.filter((t) => t.id !== action.payload.taskId)
          );
        }
      }
      if (state.currentTask?.id === action.payload.taskId) {
        state.currentTask = null;
      }
    },

    persistColumns(state, action: PayloadAction<IKanbanColumn[]>) {
      if (state.currentTopic) {
        state.currentTopic.columns = normalizeColumns(action.payload);
        if (state.currentTask) {
          state.currentTask = findTaskInTopic(
            state.currentTopic,
            state.currentTask.id
          );
        }
      }
    },

    previewColumns(state, action: PayloadAction<IKanbanColumn[]>) {
      if (state.currentTopic) {
        state.currentTopic.columns = normalizeColumns(action.payload);
      }
    },

    applyMoveDelta(state, action: PayloadAction<IKanbanMoveDelta>) {
      if (!state.currentTopic) return;
      const { type, sourceDroppableId, destDroppableId, sourceIndex, destIndex } =
        action.payload;
      const cols = state.currentTopic.columns;

      if (type === "column") {
        if (
          sourceIndex < 0 ||
          sourceIndex >= cols.length ||
          destIndex < 0 ||
          destIndex >= cols.length
        ) {
          return;
        }
        const [moved] = cols.splice(sourceIndex, 1);
        cols.splice(destIndex, 0, moved);
        cols.forEach((c, idx) => {
          c.position = idx;
        });
        return;
      }

      const sourceCol = cols.find((c) => c.id === sourceDroppableId);
      const destCol = cols.find((c) => c.id === destDroppableId);
      if (!sourceCol || !destCol) return;
      if (sourceIndex < 0 || sourceIndex >= sourceCol.tasks.length) return;

      const [movedTask] = sourceCol.tasks.splice(sourceIndex, 1);
      if (!movedTask) return;
      movedTask.columnId = destCol.id;
      const clampedDest = Math.max(0, Math.min(destIndex, destCol.tasks.length));
      destCol.tasks.splice(clampedDest, 0, movedTask);

      sourceCol.tasks.forEach((t, idx) => {
        t.position = idx;
      });
      if (destCol.id !== sourceCol.id) {
        destCol.tasks.forEach((t, idx) => {
          t.position = idx;
        });
      }
      if (state.currentTask && state.currentTask.id === movedTask.id) {
        state.currentTask.columnId = destCol.id;
      }
    },

    setTask(state, action: PayloadAction<string | null>) {
      const taskId = action.payload;
      if (!taskId) {
        state.currentTask = null;
        return;
      }
      state.currentTask = findTaskInTopic(state.currentTopic, taskId);
    },

    addComment(
      state,
      action: PayloadAction<{ taskId: string; comment: IKanbanComment }>
    ) {
      const { taskId, comment } = action.payload;
      if (state.currentTask && state.currentTask.id === taskId) {
        if (!(state.currentTask.comments || []).some((c) => c.id === comment.id)) {
          state.currentTask.comments = [
            ...(state.currentTask.comments || []),
            comment,
          ];
        }
      }
      const inTopic = findTaskInTopic(state.currentTopic, taskId);
      if (inTopic && !(inTopic.comments || []).some((c) => c.id === comment.id)) {
        inTopic.comments = [...(inTopic.comments || []), comment];
      }
    },
  },
});

export default slice.reducer;
export const { actions } = slice;
export const { previewColumns, applyMoveDelta } = slice.actions;

// ==============================================================================
// THUNKS
// ==============================================================================
export function getBoard(boardId: string) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    dispatch(actions.setAccessError(null));
    try {
      const response = await axios.get<IKanbanBoard & { access?: IKanbanAccess }>(
        `/api/kanban/${boardId}`
      );
      if (response.data.access) {
        dispatch(actions.setBoardAccess(response.data.access));
      }
      dispatch(
        actions.getBoardSuccess({ board: response.data, currentTopic: null })
      );
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401) dispatch(actions.setAccessError("unauthorized"));
      else if (status === 403) dispatch(actions.setAccessError("forbidden"));
      else if (status === 404) dispatch(actions.setAccessError("not_found"));
      else dispatch(actions.hasError(error as Error));
    }
  };
}

export function updateBoardDetails({
  boardId,
  title,
  description,
  visibility,
}: {
  boardId: string;
  title: string;
  description: string;
  visibility: "public" | "private" | "unlisted";
}) {
  return async (dispatch: Dispatch) => {
    try {
      await axios.patch(`/api/kanban/${boardId}`, {
        title,
        description,
        visibility,
      });
      dispatch(
        actions.updateBoardMetaSuccess({ title, description, visibility })
      );
      emitKanbanMutation("board:update");
      return true;
    } catch (error) {
      dispatch(actions.hasError(error as Error));
      return false;
    }
  };
}

export function createColumn(topicId: string, name: string) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      const res = await axios.post<{ column: IKanbanColumn }>(
        "/api/kanban/columns/create",
        { topicId, title: name }
      );
      dispatch(actions.createColumnSuccess(res.data.column));
      emitKanbanMutation("column:create", { topicId, entity: res.data.column });
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function updateColumn({
  columnId,
  title,
}: {
  columnId: string;
  title: string;
}) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.patch<{ column: IKanbanColumn }>(
        "/api/kanban/columns/update",
        { columnId, title }
      );
      dispatch(actions.updateColumnSuccess(res.data.column));
      emitKanbanMutation("column:update", { entity: res.data.column });
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function clearColumn(columnId: string) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      await axios.post("/api/kanban/columns/clear", { columnId });
      dispatch(actions.clearColumn(columnId));
      emitKanbanMutation("column:clear", { entity: { columnId } });
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function deleteColumn(columnId: string) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      await axios.post("/api/kanban/columns/delete", { columnId });
      dispatch(actions.deleteColumnSuccess({ columnId }));
      emitKanbanMutation("column:delete", { entity: { columnId } });
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function persistColumns(
  columns: IKanbanColumn[],
  options?: {
    remote?: boolean;
    movedTaskId?: string | null;
    destColumnId?: string | null;
  }
) {
  return async (dispatch: Dispatch, getState: () => any) => {
    const prevColumns = getState().kanban.currentTopic?.columns ?? [];
    dispatch(actions.persistColumns(columns));
    if (options?.remote) return;

    try {
      // Send only column/task IDs instead of full task objects & attachments
      const slimPayload = {
        columns: columns.map((col, idx) => ({
          id: col.id,
          position: idx,
          taskIds: (col.tasks || []).map((t) => t.id),
        })),
        movedTaskId: options?.movedTaskId ?? null,
        destColumnId: options?.destColumnId ?? null,
      };
      await axios.post("/api/kanban/reorder", slimPayload);
    } catch (error) {
      dispatch(actions.persistColumns(prevColumns));
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function addTask({ name, columnId }: { name: string; columnId: string }) {
  return async (dispatch: Dispatch) => {
    if (!name.trim()) return;
    dispatch(actions.startLoading());
    try {
      const res = await axios.post<{ task: IKanbanTask }>(
        "/api/kanban/tasks/create",
        { columnId, name: name.trim() }
      );
      dispatch(actions.addTask({ columnId, card: res.data.task }));
      emitKanbanMutation("task:create", { entity: { columnId, card: res.data.task } });
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function duplicateTask(taskId: string) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.post<{ task: IKanbanTask }>(
        "/api/kanban/tasks/duplicate",
        { taskId }
      );
      dispatch(
        actions.addTask({
          columnId: res.data.task.columnId,
          card: res.data.task,
        })
      );
      emitKanbanMutation("task:create", {
        entity: { columnId: res.data.task.columnId, card: res.data.task },
      });
      return res.data.task;
    } catch (error) {
      dispatch(actions.hasError(error as Error));
      return null;
    }
  };
}

export function deleteTask({
  taskId,
  columnId,
}: {
  taskId: string;
  columnId: string;
}) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      await axios.post("/api/kanban/tasks/delete", { columnId, taskId });
      dispatch(actions.deleteTask({ columnId, taskId }));
      emitKanbanMutation("task:delete", { entity: { columnId, taskId } });
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function setTopic(boardId: string, topicId: string) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      const response = await axios.get<IKanbanTopic & { access?: IKanbanAccess; githubLink?: IKanbanGitHubLink | null }>(
        `/api/kanban/${boardId}/${topicId}`
      );
      dispatch(actions.setCurrentTopic(response.data));
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401) dispatch(actions.setAccessError("unauthorized"));
      else if (status === 403) dispatch(actions.setAccessError("forbidden"));
      else if (status === 404) dispatch(actions.setAccessError("not_found"));
      else dispatch(actions.hasError(error as Error));
    }
  };
}

export function setCurrentTask(taskId: string | null) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.setTask(taskId));
  };
}

export function createComment({
  taskId,
  message,
}: {
  taskId: string;
  message: string;
}) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.post<{ comments: IKanbanComment }>(
        "/api/kanban/comments/create",
        { taskId, message }
      );
      dispatch(actions.addComment({ taskId, comment: res.data.comments }));
      emitKanbanMutation("comment:create", { entity: { taskId, comment: res.data.comments } });
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function updateTask({
  taskId,
  columnId,
  targetColumnId,
  data,
}: {
  taskId: string;
  columnId: string;
  targetColumnId?: string;
  data: {
    name?: string;
    dueDate?: Date[];
    description?: string | null;
    priority?: Priority;
    labels?: string[];
    attachments?: string[];
    completed?: boolean;
    githubMilestoneNumber?: number | null;
    githubMilestoneTitle?: string | null;
    githubAssignees?: string[];
  };
}) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.patch<{ task: IKanbanTask }>(
        "/api/kanban/tasks/update",
        { taskId, columnId, targetColumnId, data }
      );
      dispatch(actions.updateTask(res.data.task));
      emitKanbanMutation("task:update", { entity: res.data.task });
    } catch (error: any) {
      dispatch(actions.hasError(error?.message || "Update failed"));
    }
  };
}

export function toggleTaskLike(taskId: string) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.post<{ liked: boolean; likeCount: number }>(
        "/api/kanban/tasks/like",
        { taskId }
      );
      dispatch(
        actions.updateTaskLikeCount({
          taskId,
          likeCount: res.data.likeCount,
        })
      );
      emitKanbanMutation("task:like", { entity: { taskId, likeCount: res.data.likeCount } });
      return res.data;
    } catch (error) {
      dispatch(actions.hasError(error as Error));
      return null;
    }
  };
}

export function toggleTaskAssignee({
  taskId,
  userId,
}: {
  taskId: string;
  userId: string;
}) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.post<{ assigned: boolean; task: IKanbanTask }>(
        "/api/kanban/tasks/assignee",
        { taskId, userId }
      );
      if (res.data.task) {
        dispatch(actions.updateTask(res.data.task));
      }
      emitKanbanMutation("task:update", { entity: res.data.task });
      return res.data;
    } catch (error) {
      dispatch(actions.hasError(error as Error));
      return null;
    }
  };
}

export function createSubtask({
  taskId,
  title,
}: {
  taskId: string;
  title: string;
}) {
  return async (dispatch: Dispatch) => {
    if (!title.trim()) return null;
    try {
      const res = await axios.post<{ subtask: IKanbanSubtask }>(
        "/api/kanban/tasks/subtasks",
        { taskId, title: title.trim() }
      );
      dispatch(actions.addSubtaskSuccess({ taskId, subtask: res.data.subtask }));
      emitKanbanMutation("subtask:create", { entity: { taskId, subtask: res.data.subtask } });
      return res.data.subtask;
    } catch (error) {
      dispatch(actions.hasError(error as Error));
      return null;
    }
  };
}

export function toggleSubtask({
  taskId,
  subtaskId,
  completed,
  matchTitle,
}: {
  taskId: string;
  subtaskId: string;
  completed: boolean;
  matchTitle?: string;
}) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.patch<{ subtask: IKanbanSubtask }>(
        "/api/kanban/tasks/subtasks",
        { taskId, subtaskId, completed, matchTitle }
      );
      dispatch(
        actions.updateSubtaskSuccess({ taskId, subtask: res.data.subtask })
      );
      emitKanbanMutation("subtask:update", {
        entity: { taskId, subtask: res.data.subtask },
      });
      return res.data.subtask;
    } catch (error) {
      dispatch(actions.hasError(error as Error));
      return null;
    }
  };
}

export function deleteSubtask({
  taskId,
  subtaskId,
}: {
  taskId: string;
  subtaskId: string;
}) {
  return async (dispatch: Dispatch) => {
    try {
      await axios.delete(
        `/api/kanban/tasks/subtasks?subtaskId=${encodeURIComponent(subtaskId)}`
      );
      dispatch(actions.deleteSubtaskSuccess({ taskId, subtaskId }));
      emitKanbanMutation("subtask:delete", { entity: { taskId, subtaskId } });
      return true;
    } catch (error) {
      dispatch(actions.hasError(error as Error));
      return false;
    }
  };
}
