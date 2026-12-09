import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask, checkSubtaskEditAccess } from "@/lib/board-access";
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
  let subtaskId = typeof body?.subtaskId === "string" ? body.subtaskId : "";
  const hintTaskId = typeof body?.taskId === "string" ? body.taskId : "";
  const hintTitle = typeof body?.matchTitle === "string" ? body.matchTitle.trim() : "";

  if (!subtaskId) {
    return NextResponse.json(
      { message: "subtaskId is required" },
      { status: 400 }
    );
  }

  let check = await checkSubtaskEditAccess(subtaskId, session.user);

  // If the subtask ID went stale after a remote GitHub sync, try resolving it by taskId + title
  if (check.status === "not_found" && hintTaskId) {
    const canEditParent = await canEditTask(hintTaskId, session.user);
    if (!canEditParent) {
      return NextResponse.json(
        { message: "Forbidden: read-only access" },
        { status: 403 }
      );
    }
    if (hintTitle) {
      const matched = await db.subtask.findFirst({
        where: { taskId: hintTaskId, title: hintTitle },
        select: { id: true, taskId: true },
      });
      if (matched) {
        subtaskId = matched.id;
        check = { status: "allowed", taskId: matched.taskId };
      }
    }
  }

  if (check.status === "not_found") {
    return NextResponse.json(
      {
        message: "Subtask no longer exists (refreshed by sync).",
        code: "SUBTASK_NOT_FOUND",
      },
      { status: 404 }
    );
  }

  if (check.status === "forbidden") {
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

  const check = await checkSubtaskEditAccess(subtaskId, session.user);
  if (check.status === "not_found") {
    return NextResponse.json(
      { ok: true, subtaskId, alreadyDeleted: true },
      { status: 200 }
    );
  }
  if (check.status === "forbidden") {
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
