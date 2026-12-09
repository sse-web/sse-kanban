import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask, ensureBoardMemberByUserId, resolveBoardIdFromTask } from "@/lib/board-access";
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

  const [allowed, existing] = await Promise.all([
    canEditTask(taskId, session.user),
    db.taskAssignee.findFirst({ where: { taskId, userId } }),
  ]);
  if (!allowed) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  let assigned = false;
  if (existing) {
    await db.taskAssignee.delete({ where: { id: existing.id } });
    assigned = false;
  } else {
    await db.taskAssignee.create({ data: { taskId, userId } });
    assigned = true;
    const bId = await resolveBoardIdFromTask(taskId);
    if (bId) {
      await ensureBoardMemberByUserId(bId, userId, session.user.id);
    }
  }

  const task = await db.task.findUnique({
    where: { id: taskId },
    omit: TASK_OMIT,
    include: TASK_INCLUDE,
  });

  return NextResponse.json({ assigned, task });
}
