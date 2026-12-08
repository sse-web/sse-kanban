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
} from "../../types";
import { sort } from "../../utils/sort";
import type { Priority } from "@prisma/client";
import axios from "@/lib/axios";
import { emitKanbanMutation } from "@/lib/socket";

const normalizeTasks = (tasks: IKanbanTask[]): IKanbanTask[] => {
  const tasksNormailise = (tasks || []).map((task, index) => ({
    ...task,
    position: task.position ?? index,
  }));
  return sort(tasksNormailise, { orderBy: "position" });
};

const normalizeColumns = (columns: IKanbanColumn[]): IKanbanColumn[] => {
  const columnsNormailise = (columns || []).map((column, index) => ({
    ...column,
    position: index,
    tasks: normalizeTasks(column.tasks),
  }));
  return sort(columnsNormailise, { orderBy: "position" });
};

const initialState: IKanbanState = {
  isLoading: false,
  error: null,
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

    setCurrentTopic(state, action: PayloadAction<IKanbanTopic>) {
      state.isLoading = false;
      state.currentTopic = {
        ...action.payload,
        columns: normalizeColumns(action.payload.columns),
      };

      if (state.currentTask) {
        const activeId = state.currentTask.id;
        let updated: IKanbanTask | null = null;
        for (const col of state.currentTopic.columns) {
          const hit = col.tasks.find((t) => t.id === activeId);
          if (hit) {
            updated = hit;
            break;
          }
        }
        state.currentTask = updated;
      }
    },

    createColumnSuccess(state, action: PayloadAction<IKanbanColumn>) {
      state.isLoading = false;
      if (state.currentTopic) {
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
        if (index !== -1) state.currentTopic.columns[index] = action.payload;
      }
      state.isLoading = false;
    },

    clearColumn(state, action: PayloadAction<string>) {
      state.isLoading = false;
      if (state.currentTopic) {
        state.currentTopic.columns = state.currentTopic.columns.map((column) =>
          column.id === action.payload ? { ...column, tasks: [] } : column
        );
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
      column.tasks.unshift(action.payload.card);
      column.tasks = normalizeTasks(column.tasks);
    },

    updateTask(state, action: PayloadAction<IKanbanTask>) {
      state.isLoading = false;
      if (state.currentTopic) {
        const column = state.currentTopic.columns.find(
          (c) => c.id === action.payload.columnId
        );
        if (column) {
          const index = column.tasks.findIndex((t) => t.id === action.payload.id);
          if (index !== -1) column.tasks[index] = action.payload;
        }
      }
      if (state.currentTask && state.currentTask.id === action.payload.id) {
        state.currentTask = action.payload;
      }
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
      }
    },

    previewColumns(state, action: PayloadAction<IKanbanColumn[]>) {
      if (state.currentTopic) {
        state.currentTopic.columns = normalizeColumns(action.payload);
      }
    },

    setTask(state, action: PayloadAction<string | null>) {
      const taskId = action.payload;
      if (!state.currentTopic) {
        state.currentTask = null;
        return;
      }
      for (const column of state.currentTopic.columns) {
        const task = column.tasks.find((t) => t.id === taskId);
        if (task) {
          state.currentTask = task;
          return;
        }
      }
      state.currentTask = null;
    },

    addComment(
      state,
      action: PayloadAction<{ taskId: string; comment: IKanbanComment }>
    ) {
      const { taskId, comment } = action.payload;
      if (state.currentTask && state.currentTask.id === taskId) {
        if (!state.currentTask.comments) state.currentTask.comments = [];
        state.currentTask.comments.push(comment);
      }
      if (!state.currentTopic) return;
      for (const column of state.currentTopic.columns) {
        const task = column.tasks.find((t) => t.id === taskId);
        if (task) {
          if (!task.comments) task.comments = [];
          task.comments.push(comment);
          break;
        }
      }
    },
  },
});

export default slice.reducer;
export const { actions } = slice;
export const { previewColumns } = slice.actions;

export function getBoard(boardId: string) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      const response = await axios.get<IKanbanBoard>(`/api/kanban/${boardId}`);
      dispatch(actions.getBoardSuccess({ board: response.data, currentTopic: null }));
    } catch (error) {
      dispatch(actions.hasError(error as Error));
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
      emitKanbanMutation("column:create", topicId);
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
      emitKanbanMutation("column:clear");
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
      emitKanbanMutation("column:delete");
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function persistColumns(
  columns: IKanbanColumn[],
  options?: { remote?: boolean }
) {
  return async (dispatch: Dispatch, getState: () => any) => {
    const prevColumns = getState().kanban.currentTopic?.columns ?? [];
    dispatch(actions.persistColumns(columns));
    if (options?.remote) return;

    try {
      await axios.post("/api/kanban/reorder", columns);
    } catch (error) {
      dispatch(actions.persistColumns(prevColumns));
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function addTask({ name, columnId }: { name: string; columnId: string }) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      const res = await axios.post<{ task: IKanbanTask }>(
        "/api/kanban/tasks/create",
        { columnId, name }
      );
      dispatch(actions.addTask({ columnId, card: res.data.task }));
      emitKanbanMutation("task:create");
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function deleteTask({ taskId, columnId }: { taskId: string; columnId: string }) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      await axios.post("/api/kanban/tasks/delete", { columnId, taskId });
      dispatch(actions.deleteTask({ columnId, taskId }));
      emitKanbanMutation("task:delete");
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function setTopic(boardId: string, topicId: string) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.startLoading());
    try {
      const response = await axios.get<IKanbanTopic>(
        `/api/kanban/${boardId}/${topicId}`
      );
      dispatch(actions.setCurrentTopic(response.data));
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function setCurrentTask(taskId: string | null) {
  return async (dispatch: Dispatch) => {
    dispatch(actions.setTask(taskId));
  };
}

export function createComment({ taskId, message }: { taskId: string; message: string }) {
  return async (dispatch: Dispatch) => {
    try {
      const res = await axios.post<{ comments: IKanbanComment }>(
        "/api/kanban/comments/create",
        { taskId, message }
      );
      dispatch(actions.addComment({ taskId, comment: res.data.comments }));
      emitKanbanMutation("comment:create");
    } catch (error) {
      dispatch(actions.hasError(error as Error));
    }
  };
}

export function updateTask({
  taskId,
  columnId,
  data,
}: {
  taskId: string;
  columnId: string;
  data: {
    name: string;
    dueDate: Date[];
    description: string | null;
    priority: Priority;
    labels?: string[];
    attachments?: string[];
  };
}) {
  return async (dispatch: Dispatch) => {
    try {
      dispatch(actions.startLoading());
      const res = await axios.patch<{ task: IKanbanTask }>(
        "/api/kanban/tasks/update",
        { taskId, columnId, data }
      );
      dispatch(actions.updateTask(res.data.task));
      emitKanbanMutation("task:update");
    } catch (error: any) {
      dispatch(actions.hasError(error?.message || "Update failed"));
    }
  };
}
