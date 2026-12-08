import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess } from "@/lib/board-access";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
  const session = await getServerSession(req);
  const access = await resolveBoardAccess(boardId, session?.user ?? null);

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

  try {
    const board = await db.board.findUnique({
      where: { id: boardId },
      include: {
        user: {
          select: { id: true, name: true, username: true, image: true },
        },
        topic: {
          orderBy: { createdAt: "desc" },
          include: {
            _count: { select: { columns: true } },
            columns: {
              select: { _count: { select: { tasks: true } } },
            },
          },
        },
      },
    });

    if (!board) {
      return NextResponse.json({ message: "Board not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...board,
      access: {
        isOwner: access.isOwner,
        isInvited: access.isInvited,
        canView: access.canView,
        canEdit: access.canEdit,
        canManage: access.canManage,
        visibility: access.visibility,
        ownerUsername: access.ownerUsername,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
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
      { message: "Only the board owner can edit board details." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const updates: {
    title?: string;
    description?: string;
    visibility?: "public" | "private" | "unlisted";
  } = {};

  if (typeof body?.title === "string" && body.title.trim().length >= 2) {
    updates.title = body.title.trim();
  }
  if (typeof body?.description === "string") {
    updates.description = body.description.trim();
  }
  if (
    body?.visibility === "public" ||
    body?.visibility === "private" ||
    body?.visibility === "unlisted"
  ) {
    updates.visibility = body.visibility;
  }

  const updated = await db.board.update({
    where: { id: boardId },
    data: updates,
  });

  return NextResponse.json({ ok: true, board: updated });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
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
      { message: "Only invited collaborators can create topics on this board." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : null;

  if (!name || name.length < 2) {
    return NextResponse.json(
      { message: "Topic name must be at least 2 characters." },
      { status: 400 }
    );
  }

  const topic = await db.topic.create({
    data: {
      name,
      description,
      status: "open",
      userId: session.user.id,
      boardId,
      columns: {
        create: [
          { title: "To Do", position: 0 },
          { title: "In Progress", position: 1 },
          { title: "Done", position: 2 },
        ],
      },
    },
  });

  return NextResponse.json(
    { topic, url: `/kanban/${boardId}/${topic.id}` },
    { status: 201 }
  );
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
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
      { message: "Only the board owner can delete this board." },
      { status: 403 }
    );
  }

  const topics = await db.topic.findMany({
    where: { boardId },
    select: { id: true },
  });
  const topicIds = topics.map((t) => t.id);
  const columns =
    topicIds.length > 0
      ? await db.column.findMany({
          where: { topicId: { in: topicIds } },
          select: { id: true },
        })
      : [];
  const columnIds = columns.map((c) => c.id);
  const tasks =
    columnIds.length > 0
      ? await db.task.findMany({
          where: { columnId: { in: columnIds } },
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
  if (columnIds.length > 0) {
    await db.column.deleteMany({ where: { id: { in: columnIds } } });
  }
  if (topicIds.length > 0) {
    await db.topic.deleteMany({ where: { id: { in: topicIds } } });
  }
  await db.githubRepoLink.deleteMany({ where: { boardId } });
  await db.boardMember.deleteMany({ where: { boardId } });
  await db.board.delete({ where: { id: boardId } });

  return NextResponse.json({ ok: true, id: boardId });
}
