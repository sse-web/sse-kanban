import type { NextRequest } from "next/server";
import { db as prisma } from "@/utils/api/db";
import { STATUS, response, handleError } from "@/utils/api/response";
import { ENDPOINTS, loggerData } from "../route";
import { Task } from "@prisma/client";

/**
 * @interface
 */

type Params = { params: { boardId: string } };

/** **************************************
 * GET - Board
 *************************************** */
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const board = await prisma.board.findUnique({
      where: { id: params.boardId },
    });

    if (!board) {
      return response({ message: "Board not found!" }, STATUS.NOT_FOUND);
    }

    loggerData("Get Board", board);
    return response(board, STATUS.OK);
  } catch (error) {
    return handleError("Kanban - Get request", error);
  }
}

/** **************************************
 * POST - Handle actions based on the endpoint
 *************************************** */
export async function POST(req: NextRequest, params: Params) {
  try {
    const endpoint = req.nextUrl.searchParams.get("endpoint");

    switch (endpoint) {
      case ENDPOINTS.CREATE_COLUMN:
        return createColumn(req, params);
      case ENDPOINTS.UPDATE_COLUMN:
        return updateColumn(req);
      case ENDPOINTS.MOVE_COLUMN:
        await moveColumn(req);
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
        return response({ message: "Invalid endpoint!" }, STATUS.BAD_REQUEST);
    }
  } catch (error) {
    return handleError(`Kanban - Post request`, error);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { boardId } = params;
    const { userId } = await req.json();

    await prisma.board.delete({
      where: { id: boardId },
    });

    loggerData("deleted-board", boardId);
    return response({ message: "Board deleted successfully!" }, STATUS.OK);
  } catch (error) {
    return handleError(`Kanban - Delete request`, error);
  }
}

/** **************************************
 * COLUMN MANAGEMENT
 *************************************** */
async function createColumn(
  req: NextRequest,
  { params }: Params
): Promise<Response> {
  const { columnData } = await req.json();

  const column = await prisma.column.create({
    data: {
      name: columnData.name,
      boardId: params.boardId,
      order: columnData.order ?? 0,
    },
  });

  loggerData("created-column", column.name);
  return response({ column }, STATUS.OK);
}

async function updateColumn(req: NextRequest): Promise<Response> {
  const { columnId, columnName } = await req.json();

  const column = await prisma.column.update({
    where: { id: columnId },
    data: { name: columnName },
  });

  loggerData("updated-column", column.name);
  return response({ column }, STATUS.OK);
}

async function moveColumn(req: NextRequest): Promise<Response> {
  const { updateColumns } = await req.json();

  await Promise.all(
    updateColumns.map((columnId: string, index: number) => {
      return prisma.column.update({
        where: { id: columnId },
        data: { order: index },
      });
    })
  );

  loggerData("moved-columns", updateColumns);
  return response({ columns: updateColumns }, STATUS.OK);
}

async function clearColumn(req: NextRequest): Promise<Response> {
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
async function createTask(req: NextRequest): Promise<Response> {
  const { columnId, taskData } = await req.json();

  const task = await prisma.task.create({
    data: {
      name: taskData.name,
      description: taskData.description,
      priority: taskData.priority,
      status: taskData.status,
      column: { connect: { id: columnId } },
      reporter: { connect: { id: taskData.reporterId } },
      order: taskData.order ?? 0,
    },
  });

  loggerData("created-task", task.name);
  return response({ task }, STATUS.OK);
}

async function updateTask(req: NextRequest): Promise<Response> {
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
