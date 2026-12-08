import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess, resolveBoardIdFromTask } from "@/lib/board-access";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { taskId, userId } = await req.json();
  if (!taskId || !userId) {
    return NextResponse.json(
      { message: "taskId and userId are required" },
      { status: 400 }
    );
  }

  const boardId = await resolveBoardIdFromTask(taskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const existing = await db.taskAssignee.findFirst({
    where: { taskId, userId },
  });

  let assigned = false;
  if (existing) {
    await db.taskAssignee.delete({ where: { id: existing.id } });
    assigned = false;
  } else {
    await db.taskAssignee.create({ data: { taskId, userId } });
    assigned = true;
  }

  const task = await db.task.findUnique({
    where: { id: taskId },
    omit: TASK_OMIT,
    include: TASK_INCLUDE,
  });

  return NextResponse.json({ assigned, task });
}
