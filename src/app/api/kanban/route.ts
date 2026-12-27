import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeUsername } from "@/lib/board-access";
import { summarizeColumnsTasks } from "@/lib/task-stats";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const userEmail = (session.user.email || "").trim().toLowerCase();
  const handles = Array.from(
    new Set(
      [
        normalizeUsername(session.user.username),
        normalizeUsername(session.user.githubUsername),
      ].filter(Boolean)
    )
  );

  const memberMatchOr: Array<{
    userId?: string;
    invitedEmail?: string;
    invitedUsername?: string;
  }> = [{ userId }];
  if (userEmail) memberMatchOr.push({ invitedEmail: userEmail });
  for (const h of handles) {
    memberMatchOr.push({ invitedUsername: h });
  }

  // Also include boards where the user is directly assigned to a task or GitHub issue
  const extraBoardIds = new Set<string>();
  const assignedTasks = await db.task.findMany({
    where: {
      OR: [
        { assignee: { some: { userId } } },
        ...(handles.length > 0 ? [{ githubAssignees: { hasSome: handles } }] : []),
      ],
    },
    select: {
      column: { select: { topic: { select: { boardId: true } } } },
    },
  });
  for (const t of assignedTasks) {
    if (t.column?.topic?.boardId) extraBoardIds.add(t.column.topic.boardId);
  }

  const boards = await db.board.findMany({
    where: {
      OR: [
        { userId },
        {
          members: {
            some: {
              OR: memberMatchOr,
            },
          },
        },
        ...(extraBoardIds.size > 0
          ? [{ id: { in: Array.from(extraBoardIds) } }]
          : []),
      ],
    },
    include: {
      user: {
        select: { id: true, name: true, username: true, email: true, image: true },
      },
      members: {
        select: {
          id: true,
          userId: true,
          invitedUsername: true,
          invitedEmail: true,
          role: true,
        },
      },
      topic: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          status: true,
          githubLink: {
            select: { doneColumnId: true },
          },
          _count: { select: { columns: true } },
          columns: {
            select: {
              id: true,
              title: true,
              tasks: {
                select: {
                  completed: true,
                  githubState: true,
                  githubPrMerged: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const response = boards.map((board) => {
    const firstTopic = board.topic[0] || null;
    const columnCount = board.topic.reduce((acc, t) => acc + t._count.columns, 0);
    let taskCount = 0;
    let completedTaskCount = 0;
    let incompleteTaskCount = 0;
    for (const t of board.topic) {
      const stats = summarizeColumnsTasks(t.columns, t.githubLink?.doneColumnId);
      taskCount += stats.totalTasks;
      completedTaskCount += stats.completedTasks;
      incompleteTaskCount += stats.incompleteTasks;
    }

    const isOwner = board.userId === userId;
    const isInvited = !isOwner;
    const url =
      board.type === "board" && firstTopic
        ? `/kanban/${board.id}/${firstTopic.id}`
        : `/kanban/${board.id}`;

    return {
      id: board.id,
      title: board.title,
      description: board.description,
      type: board.type,
      visibility: board.visibility,
      userId: board.userId,
      owner: board.user,
      isOwner,
      isInvited,
      canEdit: true,
      canManage: isOwner,
      memberCount: board.members.length + 1,
      topicCount: board.topic.length,
      columnCount,
      taskCount,
      completedTaskCount,
      incompleteTaskCount,
      defaultTopicId: firstTopic?.id ?? null,
      createdAt: board.createdAt,
      updatedAt: board.updatedAt,
      url,
    };
  });

  return NextResponse.json(response);
}

export async function DELETE(req: NextRequest) {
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

  const wipeAll = isAdmin && req.nextUrl.searchParams.get("all") === "1";

  const targetBoards = await db.board.findMany({
    where: wipeAll ? {} : { userId: session.user.id },
    select: { id: true },
  });

  if (targetBoards.length === 0) {
    return NextResponse.json({ ok: true, deletedCount: 0 });
  }

  const boardIds = targetBoards.map((b) => b.id);
  const topics = await db.topic.findMany({
    where: { boardId: { in: boardIds } },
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

  await db.githubRepoLink.deleteMany({ where: { boardId: { in: boardIds } } });
  await db.boardMember.deleteMany({ where: { boardId: { in: boardIds } } });
  const deleted = await db.board.deleteMany({
    where: { id: { in: boardIds } },
  });

  return NextResponse.json({
    ok: true,
    deletedCount: deleted.count,
  });
}
