import type { NextRequest } from "next/server";
import { db as prisma } from "@/utils/api/db";
import { logger } from "@/utils/api/logger";
import { STATUS, response, handleError } from "@/utils/api/response";

// ----------------------------------------------------------------------
export const runtime = "edge";

export const ENDPOINTS = {
  CREATE_COLUMN: "create-column",
  UPDATE_COLUMN: "update-column",
  MOVE_COLUMN: "move-column",
  CLEAR_COLUMN: "clear-column",
  DELETE_COLUMN: "delete-column",
  CREATE_TASK: "create-task",
  UPDATE_TASK: "update-task",
  MOVE_TASK: "move-task",
  DELETE_TASK: "delete-task",
};

export function loggerData(action?: string, value?: unknown) {
  logger(`[Kanban] ${action}`, value);
}

/** **************************************
 * GET - Board
 *************************************** */
export async function GET(request: NextRequest) {
  try {
    const { userId } = await request.json();

    const boards = await prisma.board.findMany({ where: { userId } });

    loggerData("get-boards", boards);
    return response({ boards }, STATUS.OK);
  } catch (error) {
    return handleError("Kanban - Get request", error);
  }
}

/** **************************************
 * GET - All Boards for a User
 *************************************** */
async function getUserBoards(req: NextRequest) {
  const { userId } = await req.json();

  const boards = await prisma.board.findMany({
    where: { userId: userId },
  });

  loggerData("get-user-boards", boards);
  return response({ boards }, STATUS.OK);
}

/** **************************************
 * POST - Handle actions based on the endpoint
 *************************************** */
export async function POST(req: NextRequest) {
  try {
    const endpoint = req.nextUrl.searchParams.get("endpoint");

    switch (endpoint) {
      case ENDPOINTS.CREATE_COLUMN:
        return createColumn(req);
      case ENDPOINTS.UPDATE_COLUMN:
        return updateColumn(req);
      case ENDPOINTS.MOVE_COLUMN:
        return moveColumn(req);
      case ENDPOINTS.CLEAR_COLUMN:
        return clearColumn(req);
      case ENDPOINTS.DELETE_COLUMN:
        return deleteColumn(req);
      case ENDPOINTS.CREATE_TASK:
        return createTask(req);
      case ENDPOINTS.UPDATE_TASK:
        return updateTask(req);
      case ENDPOINTS.MOVE_TASK:
        return moveTask(req);
      case ENDPOINTS.DELETE_TASK:
        return deleteTask(req);
      default:
        return response({ message: "Endpoint not found!" }, STATUS.NOT_FOUND);
    }
  } catch (error) {
    return handleError(`Kanban - Post request`, error);
  }
}

/** **************************************
 * COLUMN MANAGEMENT
 *************************************** */
async function createColumn(req: NextRequest) {
  const { boardId, columnData } = await req.json();

  const column = await prisma.column.create({
    data: {
      name: columnData.name,
      boardId: boardId,
    },
  });

  loggerData("created-column", column.name);
  return response({ column }, STATUS.OK);
}

async function updateColumn(req: NextRequest) {
  const { columnId, columnName } = await req.json();

  const column = await prisma.column.update({
    where: { id: columnId },
    data: { name: columnName },
  });

  loggerData("updated-column", columnName);
  return response({ columnId, columnName }, STATUS.OK);
}

async function moveColumn(req: NextRequest) {
  const { updateColumns } = await req.json();

  await Promise.all(
    updateColumns.map((columnId: string, index: number) => {
      return prisma.column.update({
        where: { id: columnId },
        data: { order: index },
      });
    })
  );

  loggerData("moved-column", "success!");
  return response({ columns: updateColumns }, STATUS.OK);
}

async function clearColumn(req: NextRequest) {
  const { columnId } = await req.json();

  await prisma.task.deleteMany({
    where: { columnId: columnId },
  });

  loggerData("cleared-column", "success!");
  return response({ columnId }, STATUS.OK);
}

async function deleteColumn(req: NextRequest) {
  const { columnId } = await req.json();

  await prisma.column.delete({
    where: { id: columnId },
  });

  loggerData("deleted-column", columnId);
  return response({ columnId }, STATUS.OK);
}

/** **************************************
 * TASK MANAGEMENT
 *************************************** */

async function createTask(req: NextRequest) {
  const { columnId, taskData } = await req.json();

  const task = await prisma.task.create({
    data: {
      name: taskData.name,
      description: taskData.description,
      priority: taskData.priority,
      status: taskData.status,
      column: { connect: { id: columnId } },
      reporter: { connect: { id: taskData.reporterId } },
    },
  });

  loggerData("created-task", task.name);
  return response({ columnId, task }, STATUS.OK);
}

async function updateTask(req: NextRequest) {
  const { taskId, taskData } = await req.json();

  const task = await prisma.task.update({
    where: { id: taskId },
    data: { ...taskData },
  });

  loggerData("updated-task", task.name);
  return response({ task }, STATUS.OK);
}

async function moveTask(req: NextRequest) {
  const { updateTasks } = await req.json();

  await Promise.all(
    updateTasks.map(async (taskUpdate: any) => {
      return prisma.task.update({
        where: { id: taskUpdate.id },
        data: { columnId: taskUpdate.columnId },
      });
    })
  );

  loggerData("moved-task", "success!");
  return response({ tasks: updateTasks }, STATUS.OK);
}

async function deleteTask(req: NextRequest) {
  const { taskId } = await req.json();

  await prisma.task.delete({
    where: { id: taskId },
  });

  loggerData("deleted-task", taskId);
  return response({ taskId }, STATUS.OK);
}
