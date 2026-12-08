import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const board = await db.board.findFirst({
      where: {
        id: boardId,
        OR: [
          { userId: session.user.id },
          { visibility: "public" },
          { visibility: "unlisted" },
        ],
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, image: true },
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
    return NextResponse.json(board);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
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

  const board = await db.board.findFirst({
    where: {
      id: boardId,
      OR: [{ userId: session.user.id }, { visibility: "public" }],
    },
  });

  if (!board) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }

  const topic = await db.topic.create({
    data: {
      name,
      description,
      status: "open",
      userId: session.user.id,
      boardId: board.id,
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
    { topic, url: `/kanban/${board.id}/${topic.id}` },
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

  const isAdmin =
    session.user.role === "admin" ||
    session.user.role === "head" ||
    session.user.roles.includes("admin") ||
    session.user.roles.includes("head") ||
    session.user.permissions.includes("*");

  const board = await db.board.findFirst({
    where: isAdmin ? { id: boardId } : { id: boardId, userId: session.user.id },
    select: { id: true },
  });

  if (!board) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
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
  await db.board.delete({ where: { id: boardId } });

  return NextResponse.json({ ok: true, id: boardId });
}
