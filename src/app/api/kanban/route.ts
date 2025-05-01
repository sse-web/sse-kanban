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
 * POST - Board
 *************************************** */
export async function POST(request: NextRequest) {
  try {
    const { userId, name } = await request.json();

    const board = await prisma.board.create({
      data: {
        name: name,
        userId,
        user: { connect: { id: userId } },
        tasks: [],
      },
    });

    loggerData("create-board", board);
    return response({ board }, STATUS.OK);
  } catch (error) {
    return handleError("Kanban - Post request", error);
  }
}
