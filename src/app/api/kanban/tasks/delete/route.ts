import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask } from "@/lib/board-access";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { taskId, columnId } = await req.json();
  if (!taskId) {
    return NextResponse.json({ message: "taskId required" }, { status: 400 });
  }

  if (!(await canEditTask(taskId, session.user))) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  await db.task.delete({ where: { id: taskId, columnId } });
  return NextResponse.json({ message: "Task deleted" });
}
