import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  fetchSsePublicProfile,
  normalizeUsername,
  resolveBoardAccess,
} from "@/lib/board-access";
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
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const board = await db.board.findUnique({
    where: { id: boardId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          image: true,
          sseRole: true,
        },
      },
      members: {
        orderBy: { createdAt: "asc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              email: true,
              image: true,
              sseRole: true,
            },
          },
        },
      },
    },
  });

  if (!board) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }

  const people = [
    {
      memberId: `owner:${board.user.id}`,
      userId: board.user.id,
      name: board.user.name,
      username: board.user.username,
      email: access.canEdit ? board.user.email : null,
      image: board.user.image,
      role: "owner" as const,
      isPending: false,
    },
    ...board.members.map((m) => ({
      memberId: m.id,
      userId: m.user?.id || m.userId || null,
      name:
        m.user?.name ||
        m.displayName ||
        (m.invitedUsername ? `@${m.invitedUsername}` : m.invitedEmail || "Invited User"),
      username: m.user?.username || m.invitedUsername || null,
      email: access.canEdit ? m.user?.email || m.invitedEmail || null : null,
      image: m.user?.image || m.avatarUrl || null,
      role: m.role,
      isPending: !m.user?.id && !m.userId,
    })),
  ];

  return NextResponse.json({
    boardId: board.id,
    canManage: access.canManage,
    canEdit: access.canEdit,
    members: people,
  });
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
  if (!access.canManage) {
    return NextResponse.json(
      { message: "Only the board owner can invite people." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const identifier = typeof body?.identifier === "string" ? body.identifier.trim() : "";
  if (!identifier || identifier.length < 2) {
    return NextResponse.json(
      { message: "Enter an SSE username (e.g. sseworld) or email address." },
      { status: 400 }
    );
  }

  const isEmail = identifier.includes("@") && !identifier.startsWith("@");
  const normalizedEmail = isEmail ? identifier.toLowerCase() : null;
  const normalizedUser = isEmail ? null : normalizeUsername(identifier);

  // 1. Check if this user already exists in Kanban's MongoDB
  let localUser = normalizedEmail
    ? await db.user.findUnique({ where: { email: normalizedEmail } })
    : normalizedUser
      ? await db.user.findFirst({
          where: {
            OR: [
              { username: { equals: normalizedUser, mode: "insensitive" } },
              { displayUsername: { equals: normalizedUser, mode: "insensitive" } },
              { githubUsername: { equals: normalizedUser, mode: "insensitive" } },
            ],
          },
        })
      : null;

  // 2. If inviting by username & not in local DB yet, look up live profile from SSE Accounts
  let sseProfile = null;
  if (!localUser && normalizedUser) {
    sseProfile = await fetchSsePublicProfile(normalizedUser);
  }

  // Prevent inviting board owner
  if (localUser && localUser.id === access.ownerId) {
    return NextResponse.json(
      { message: "You are already the owner of this board." },
      { status: 400 }
    );
  }
  if (
    normalizedUser &&
    access.ownerUsername &&
    normalizeUsername(access.ownerUsername) === normalizedUser
  ) {
    return NextResponse.json(
      { message: "You are already the owner of this board." },
      { status: 400 }
    );
  }

  // Check duplicate invite
  const dupOr: Array<{
    userId?: string;
    invitedUsername?: string;
    invitedEmail?: string;
  }> = [];
  if (localUser?.id) dupOr.push({ userId: localUser.id });
  if (normalizedUser || localUser?.username) {
    dupOr.push({
      invitedUsername: normalizeUsername(localUser?.username || normalizedUser),
    });
  }
  if (normalizedEmail || localUser?.email) {
    dupOr.push({
      invitedEmail: (localUser?.email || normalizedEmail || "").toLowerCase(),
    });
  }

  if (dupOr.length > 0) {
    const existing = await db.boardMember.findFirst({
      where: { boardId, OR: dupOr },
    });
    if (existing) {
      return NextResponse.json(
        { message: "This person is already invited to this board." },
        { status: 409 }
      );
    }
  }

  const created = await db.boardMember.create({
    data: {
      boardId,
      userId: localUser?.id ?? null,
      invitedUsername:
        normalizeUsername(
          localUser?.username || sseProfile?.username || normalizedUser
        ) || null,
      invitedEmail: (localUser?.email || normalizedEmail || "").toLowerCase() || null,
      displayName:
        localUser?.name ||
        sseProfile?.name ||
        (normalizedUser ? `@${normalizedUser}` : normalizedEmail),
      avatarUrl: localUser?.image || sseProfile?.image || null,
      role: "editor",
      invitedById: session.user.id,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      member: {
        memberId: created.id,
        userId: created.userId,
        name: created.displayName || identifier,
        username: created.invitedUsername,
        email: created.invitedEmail,
        image: created.avatarUrl,
        role: created.role,
        isPending: !created.userId,
      },
    },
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
      { message: "Only the board owner can remove members." },
      { status: 403 }
    );
  }

  const memberId = req.nextUrl.searchParams.get("memberId");
  if (!memberId) {
    return NextResponse.json(
      { message: "memberId is required." },
      { status: 400 }
    );
  }

  const member = await db.boardMember.findFirst({
    where: { id: memberId, boardId },
  });
  if (!member) {
    return NextResponse.json({ message: "Member not found." }, { status: 404 });
  }

  // Also unassign them from tasks in this board if they had a linked userId
  if (member.userId) {
    const topics = await db.topic.findMany({
      where: { boardId },
      select: { id: true },
    });
    const topicIds = topics.map((t) => t.id);
    if (topicIds.length > 0) {
      const cols = await db.column.findMany({
        where: { topicId: { in: topicIds } },
        select: { id: true },
      });
      const colIds = cols.map((c) => c.id);
      if (colIds.length > 0) {
        const tasks = await db.task.findMany({
          where: { columnId: { in: colIds } },
          select: { id: true },
        });
        const taskIds = tasks.map((t) => t.id);
        if (taskIds.length > 0) {
          await db.taskAssignee.deleteMany({
            where: { taskId: { in: taskIds }, userId: member.userId },
          });
        }
      }
    }
  }

  await db.boardMember.delete({ where: { id: memberId } });
  return NextResponse.json({ ok: true, memberId });
}
