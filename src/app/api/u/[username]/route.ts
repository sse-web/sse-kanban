import { db } from "@/lib/db";
import {
  fetchSsePublicProfile,
  normalizeUsername,
} from "@/lib/board-access";
import { summarizeColumnsTasks } from "@/lib/task-stats";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username: rawUsername } = await context.params;
  const normalized = normalizeUsername(rawUsername);

  if (!normalized || normalized.length < 2) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Fetch live profile from SSE Accounts AND local user record concurrently
  const [sseProfile, localUser] = await Promise.all([
    fetchSsePublicProfile(normalized),
    db.user.findFirst({
      where: {
        OR: [
          { username: { equals: normalized, mode: "insensitive" } },
          { displayUsername: { equals: normalized, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        username: true,
        image: true,
        sseRole: true,
        sseVerified: true,
      },
    }),
  ]);

  if (!sseProfile && !localUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Only list PUBLIC boards (never private or unlisted!)
  const publicBoards = localUser
    ? await db.board.findMany({
        where: {
          userId: localUser.id,
          visibility: "public",
        },
        include: {
          topic: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              name: true,
              githubLink: { select: { doneColumnId: true } },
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
      })
    : [];

  const boards = publicBoards.map((board) => {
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
      topicCount: board.topic.length,
      columnCount,
      taskCount,
      completedTaskCount,
      incompleteTaskCount,
      updatedAt: board.updatedAt,
      url,
    };
  });

  return NextResponse.json(
    {
      profile: {
        name: sseProfile?.name || localUser?.name || normalized,
        username: sseProfile?.username || localUser?.username || normalized,
        bio: sseProfile?.bio || null,
        image: sseProfile?.image || localUser?.image || null,
        role: sseProfile?.role || localUser?.sseRole || "member",
        verified: Boolean(sseProfile?.verified || localUser?.sseVerified),
      },
      boards,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
