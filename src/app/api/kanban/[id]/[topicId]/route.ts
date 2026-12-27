import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess } from "@/lib/board-access";
import { SAFE_USER_OMIT, TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; topicId: string }> }
) {
  const { id: boardId, topicId } = await params;
  const session = await getServerSession(req);

  try {
    // Run access check and topic query concurrently to cut board load latency in half
    const [access, topic] = await Promise.all([
      resolveBoardAccess(boardId, session?.user ?? null),
      db.topic.findFirst({
        where: { boardId, id: topicId },
        omit: { userId: true, boardId: true },
        include: {
          user: { omit: SAFE_USER_OMIT },
          githubLink: {
            select: {
              id: true,
              installationId: true,
              repoOwner: true,
              repoName: true,
              repoFullName: true,
              openColumnId: true,
              doneColumnId: true,
              prColumnId: true,
              syncPullRequests: true,
              autoSync: true,
              includeClosed: true,
              twoWaySync: true,
              lastSyncedAt: true,
              lastSyncCount: true,
            },
          },
          columns: {
            orderBy: { position: "asc" },
            omit: { topicId: true },
            include: {
              tasks: {
                orderBy: { position: "asc" },
                omit: TASK_OMIT,
                include: TASK_INCLUDE,
              },
            },
          },
        },
      }),
    ]);

    if (!access) {
      return NextResponse.json({ message: "Board not found" }, { status: 404 });
    }

    if (!access.canView) {
      if (!session?.user) {
        return NextResponse.json(
          { message: "Sign in required to view this private board." },
          { status: 401 }
        );
      }
      return NextResponse.json(
        { message: "You are not invited to this private board." },
        { status: 403 }
      );
    }

    if (!topic) {
      return NextResponse.json({ message: "Topic not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...topic,
      access: {
        boardId: access.boardId,
        boardType: access.boardType,
        boardTitle: access.boardTitle,
        boardDescription: access.boardDescription,
        visibility: access.visibility,
        ownerName: access.ownerName,
        ownerUsername: access.ownerUsername,
        isOwner: access.isOwner,
        isInvited: access.isInvited,
        canView: access.canView,
        canEdit: access.canEdit,
        canManage: access.canManage,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; topicId: string }> }
) {
  const { id: boardId, topicId } = await params;
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const access = await resolveBoardAccess(boardId, session.user);
  if (!access) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }
  if (!access.canEdit) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const updates: {
    name?: string;
    description?: string | null;
    status?: "open" | "closed";
  } = {};

  if (typeof body?.name === "string" && body.name.trim().length >= 2) {
    updates.name = body.name.trim();
  }
  if (typeof body?.description === "string") {
    updates.description = body.description.trim() || null;
  }
  if (body?.status === "open" || body?.status === "closed") {
    updates.status = body.status;
  }

  const existing = await db.topic.findFirst({
    where: { id: topicId, boardId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ message: "Topic not found" }, { status: 404 });
  }

  const topic = await db.topic.update({
    where: { id: topicId },
    data: updates,
  });

  return NextResponse.json({ ok: true, topic });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; topicId: string }> }
) {
  const { id: boardId, topicId } = await params;
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const access = await resolveBoardAccess(boardId, session.user);
  if (!access) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }
  if (!access.canManage) {
    return NextResponse.json(
      { message: "Only the board owner can delete topics." },
      { status: 403 }
    );
  }

  const existing = await db.topic.findFirst({
    where: { id: topicId, boardId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ message: "Topic not found" }, { status: 404 });
  }

  const cols = await db.column.findMany({
    where: { topicId },
    select: { id: true },
  });
  const colIds = cols.map((c) => c.id);
  const tasks =
    colIds.length > 0
      ? await db.task.findMany({
          where: { columnId: { in: colIds } },
          select: { id: true },
        })
      : [];
  const taskIds = tasks.map((t) => t.id);

  if (taskIds.length > 0) {
    await Promise.all([
      db.taskLike.deleteMany({ where: { taskId: { in: taskIds } } }),
      db.taskAssignee.deleteMany({ where: { taskId: { in: taskIds } } }),
      db.comment.deleteMany({ where: { taskId: { in: taskIds } } }),
      db.subtask.deleteMany({ where: { taskId: { in: taskIds } } }),
    ]);
    await db.task.deleteMany({ where: { id: { in: taskIds } } });
  }
  if (colIds.length > 0) {
    await db.column.deleteMany({ where: { id: { in: colIds } } });
  }
  await db.githubRepoLink.deleteMany({ where: { topicId } });
  await db.topic.delete({ where: { id: topicId } });

  return NextResponse.json({ ok: true, id: topicId });
}
