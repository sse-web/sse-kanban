import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditSubtask, canEditTask } from "@/lib/board-access";
import { pushTaskChangeToGitHub } from "@/lib/github-app";
import { after, NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const taskId = typeof body?.taskId === "string" ? body.taskId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";

  if (!taskId || !title) {
    return NextResponse.json(
      { message: "taskId and title are required" },
      { status: 400 }
    );
  }

  const [allowed, position] = await Promise.all([
    canEditTask(taskId, session.user),
    db.subtask.count({ where: { taskId } }),
  ]);
  if (!allowed) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const subtask = await db.subtask.create({
    data: { taskId, title, completed: false, position },
  });

  after(async () => {
    await pushTaskChangeToGitHub({ taskId, syncBody: true });
  });

  return NextResponse.json({ subtask }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const subtaskId = typeof body?.subtaskId === "string" ? body.subtaskId : "";
  if (!subtaskId) {
    return NextResponse.json(
      { message: "subtaskId is required" },
      { status: 400 }
    );
  }

  if (!(await canEditSubtask(subtaskId, session.user))) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const updates: { completed?: boolean; title?: string } = {};
  if (typeof body.completed === "boolean") updates.completed = body.completed;
  if (typeof body.title === "string" && body.title.trim()) {
    updates.title = body.title.trim();
  }

  const subtask = await db.subtask.update({
    where: { id: subtaskId },
    data: updates,
  });

  after(async () => {
    await pushTaskChangeToGitHub({ taskId: subtask.taskId, syncBody: true });
  });

  return NextResponse.json({ subtask });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const subtaskId = req.nextUrl.searchParams.get("subtaskId");
  if (!subtaskId) {
    return NextResponse.json(
      { message: "subtaskId is required" },
      { status: 400 }
    );
  }

  if (!(await canEditSubtask(subtaskId, session.user))) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const deleted = await db.subtask.delete({ where: { id: subtaskId } });

  after(async () => {
    await pushTaskChangeToGitHub({ taskId: deleted.taskId, syncBody: true });
  });

  return NextResponse.json({ ok: true, subtaskId });
}
