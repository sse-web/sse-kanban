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

  const { taskId } = await req.json();
  if (!taskId) {
    return NextResponse.json({ message: "taskId is required" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromTask(taskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const source = await db.task.findUnique({
    where: { id: taskId },
    include: { subtasks: { orderBy: { position: "asc" } } },
  });
  if (!source) {
    return NextResponse.json({ message: "Task not found" }, { status: 404 });
  }

  const task = await db.$transaction(async (tx) => {
    await tx.task.updateMany({
      where: { columnId: source.columnId },
      data: { position: { increment: 1 } },
    });

    return tx.task.create({
      data: {
        name: `${source.name} (Copy)`,
        columnId: source.columnId,
        reporterId: session.user.id,
        completed: false,
        labels: source.labels,
        priority: source.priority,
        attachments: source.attachments,
        description: source.description,
        due: source.due,
        position: 0,
        subtasks:
          source.subtasks.length > 0
            ? {
                create: source.subtasks.map((st, idx) => ({
                  title: st.title,
                  completed: false,
                  position: idx,
                })),
              }
            : undefined,
      },
      omit: TASK_OMIT,
      include: TASK_INCLUDE,
    });
  });

  return NextResponse.json({ task }, { status: 201 });
}
