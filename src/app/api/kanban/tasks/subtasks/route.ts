import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  resolveBoardAccess,
  resolveBoardIdFromSubtask,
  resolveBoardIdFromTask,
} from "@/lib/board-access";
import { NextRequest, NextResponse } from "next/server";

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

  const boardId = await resolveBoardIdFromTask(taskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const position = await db.subtask.count({ where: { taskId } });
  const subtask = await db.subtask.create({
    data: { taskId, title, completed: false, position },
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
    return NextResponse.json({ message: "subtaskId is required" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromSubtask(subtaskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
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

  return NextResponse.json({ subtask });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const subtaskId = req.nextUrl.searchParams.get("subtaskId");
  if (!subtaskId) {
    return NextResponse.json({ message: "subtaskId is required" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromSubtask(subtaskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  await db.subtask.delete({ where: { id: subtaskId } });
  return NextResponse.json({ ok: true, subtaskId });
}
