import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess } from "@/lib/board-access";
import { summarizeColumnsTasks } from "@/lib/task-stats";
import {
  parseGitHubRepoUrl,
  resolveGitHubRepoForUser,
  syncGitHubIssuesForTopic,
} from "@/lib/github-app";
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
            _count: { select: { columns: true } },
            columns: {
              orderBy: { position: "asc" },
              select: {
                id: true,
                title: true,
                position: true,
                _count: { select: { tasks: true } },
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
    });

    if (!board) {
      return NextResponse.json({ message: "Board not found" }, { status: 404 });
    }

    let boardTotalTasks = 0;
    let boardCompletedTasks = 0;
    let boardIncompleteTasks = 0;
    let boardTotalColumns = 0;

    const enrichedTopics = board.topic.map((t) => {
      const stats = summarizeColumnsTasks(t.columns, t.githubLink?.doneColumnId);
      boardTotalTasks += stats.totalTasks;
      boardCompletedTasks += stats.completedTasks;
      boardIncompleteTasks += stats.incompleteTasks;
      boardTotalColumns += t._count.columns;

      return {
        ...t,
        columns: t.columns.map((c) => ({
          id: c.id,
          title: c.title,
          position: c.position,
          _count: c._count,
        })),
        taskCount: stats.totalTasks,
        completedTaskCount: stats.completedTasks,
        incompleteTaskCount: stats.incompleteTasks,
        completionPercent: stats.completionPercent,
      };
    });

    return NextResponse.json({
      ...board,
      topic: enrichedTopics,
      stats: {
        totalTopics: enrichedTopics.length,
        totalColumns: boardTotalColumns,
        totalTasks: boardTotalTasks,
        completedTasks: boardCompletedTasks,
        incompleteTasks: boardIncompleteTasks,
        completionPercent:
          boardTotalTasks > 0
            ? Math.round((boardCompletedTasks / boardTotalTasks) * 100)
            : 0,
      },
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
  let name = typeof body?.name === "string" ? body.name.trim() : "";
  let description =
    typeof body?.description === "string" ? body.description.trim() : null;
  const rawGithubUrl =
    typeof body?.githubRepoUrl === "string" ? body.githubRepoUrl.trim() : "";
  const preferredInstallationId =
    typeof body?.githubInstallationId === "string" &&
    body.githubInstallationId.trim()
      ? body.githubInstallationId.trim()
      : null;
  const includeClosed = Boolean(body?.githubIncludeClosed);
  const twoWaySync = body?.githubTwoWaySync !== false;
  const syncPullRequests = Boolean(body?.githubSyncPullRequests);

  const rawColumns = Array.isArray(body?.columns)
    ? (body.columns as unknown[])
        .map((c) => (typeof c === "string" ? c.trim() : ""))
        .filter(Boolean)
    : [];
  const columnTitles =
    rawColumns.length > 0 ? rawColumns.slice(0, 12) : ["To Do", "In Progress", "Done"];
  const openColumnIndex =
    typeof body?.openColumnIndex === "number" &&
    body.openColumnIndex >= 0 &&
    body.openColumnIndex < columnTitles.length
      ? body.openColumnIndex
      : 0;
  const doneColumnIndex =
    typeof body?.doneColumnIndex === "number" &&
    body.doneColumnIndex >= 0 &&
    body.doneColumnIndex < columnTitles.length
      ? body.doneColumnIndex
      : columnTitles.length - 1;
  const prColumnIndex =
    typeof body?.prColumnIndex === "number" &&
    body.prColumnIndex >= 0 &&
    body.prColumnIndex < columnTitles.length
      ? body.prColumnIndex
      : openColumnIndex;

  let resolvedGh: {
    mode: "app" | "public";
    installationId: string;
    repoId: string;
    repoOwner: string;
    repoName: string;
    repoFullName: string;
  } | null = null;

  if (rawGithubUrl) {
    const parsed = parseGitHubRepoUrl(rawGithubUrl);
    if (!parsed) {
      return NextResponse.json(
        { message: "Invalid GitHub repository URL." },
        { status: 400 }
      );
    }
    const lookup = await resolveGitHubRepoForUser({
      userId: session.user.id,
      owner: parsed.owner,
      repo: parsed.repo,
      preferredInstallationId,
    });
    if (!lookup.found) {
      return NextResponse.json(
        { message: lookup.reason, needsGitHubInstall: true },
        { status: 400 }
      );
    }
    resolvedGh = {
      mode: lookup.mode,
      installationId: lookup.installationId,
      repoId: String(lookup.repo.id),
      repoOwner: lookup.repo.owner.login,
      repoName: lookup.repo.name,
      repoFullName: lookup.repo.full_name,
    };
    if (!name) name = lookup.repo.name;
    if (!description && lookup.repo.description) {
      description = lookup.repo.description;
    }
  }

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
        create: columnTitles.map((title, idx) => ({ title, position: idx })),
      },
    },
    include: {
      columns: { orderBy: { position: "asc" }, select: { id: true } },
    },
  });

  if (resolvedGh) {
    await db.githubRepoLink.create({
      data: {
        boardId,
        topicId: topic.id,
        installationId: resolvedGh.installationId,
        repoId: resolvedGh.repoId,
        repoOwner: resolvedGh.repoOwner,
        repoName: resolvedGh.repoName,
        repoFullName: resolvedGh.repoFullName,
        openColumnId: topic.columns[openColumnIndex]?.id ?? topic.columns[0]?.id ?? null,
        doneColumnId:
          topic.columns[doneColumnIndex]?.id ??
          topic.columns[topic.columns.length - 1]?.id ??
          null,
        prColumnId:
          topic.columns[prColumnIndex]?.id ??
          topic.columns[openColumnIndex]?.id ??
          topic.columns[0]?.id ??
          null,
        syncPullRequests,
        autoSync: true,
        includeClosed,
        twoWaySync: resolvedGh.mode === "app" ? twoWaySync : false,
        connectedById: session.user.id,
      },
    });
    await syncGitHubIssuesForTopic({ topicId: topic.id, force: true }).catch(
      () => {}
    );
  }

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
