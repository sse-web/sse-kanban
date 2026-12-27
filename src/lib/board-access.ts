import { db } from "./db";
import { getSseAccountsOrigin, type SseUser } from "./auth";
import type { BoardMemberRole, Visibility } from "@prisma/client";

export interface BoardAccessResult {
  exists: boolean;
  boardId: string;
  boardType: "board" | "topic";
  boardTitle: string;
  boardDescription: string;
  visibility: Visibility;
  ownerId: string;
  ownerName: string;
  ownerUsername: string | null;
  isOwner: boolean;
  isInvited: boolean;
  canView: boolean;
  canEdit: boolean;
  canManage: boolean;
}

export interface SsePublicProfile {
  name: string;
  username: string;
  bio: string | null;
  image: string | null;
  role: string;
  verified: boolean;
  githubUsername: string | null;
}

interface BoardPermissionProjection {
  id: string;
  userId: string;
  members: Array<{
    userId: string | null;
    invitedUsername: string | null;
    invitedEmail: string | null;
    role: BoardMemberRole;
  }>;
}

const BOARD_PERMISSION_SELECT = {
  id: true,
  userId: true,
  members: {
    select: {
      userId: true,
      invitedUsername: true,
      invitedEmail: true,
      role: true,
    },
  },
} as const;

export function normalizeUsername(raw?: string | null): string {
  if (!raw) return "";
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export function getUserIdentifiers(user: SseUser | null): {
  userId: string | null;
  email: string;
  handles: string[];
} {
  if (!user?.id) return { userId: null, email: "", handles: [] };
  const handleSet = new Set<string>();
  const u1 = normalizeUsername(user.username);
  const u2 = normalizeUsername(user.githubUsername);
  if (u1) handleSet.add(u1);
  if (u2) handleSet.add(u2);
  return {
    userId: user.id,
    email: (user.email || "").trim().toLowerCase(),
    handles: Array.from(handleSet),
  };
}

function matchBoardMember(
  members: BoardPermissionProjection["members"],
  user: SseUser | null
) {
  if (!user?.id) return undefined;
  const { userId, email, handles } = getUserIdentifiers(user);
  return members.find((m) => {
    if (m.userId && m.userId === userId) return true;
    if (
      m.invitedUsername &&
      handles.includes(normalizeUsername(m.invitedUsername))
    ) {
      return true;
    }
    if (m.invitedEmail && email && m.invitedEmail.trim().toLowerCase() === email) {
      return true;
    }
    return false;
  });
}

async function isAssignedOnBoardTasks(
  boardId: string,
  user: SseUser | null
): Promise<boolean> {
  if (!boardId || !user?.id) return false;
  const { userId, handles } = getUserIdentifiers(user);

  const topics = await db.topic.findMany({
    where: { boardId },
    select: { columns: { select: { id: true } } },
  });
  const columnIds = topics.flatMap((t) => t.columns.map((c) => c.id));
  if (columnIds.length === 0) return false;

  // Check if user is a TaskAssignee on any task in this board
  const assignedTask = await db.task.findFirst({
    where: {
      columnId: { in: columnIds },
      assignee: { some: { userId: userId! } },
    },
    select: { id: true },
  });
  if (assignedTask) return true;

  // Check if user's SSE username or GitHub username is in task.githubAssignees (case-insensitive)
  if (handles.length > 0) {
    const tasksWithGh = await db.task.findMany({
      where: {
        columnId: { in: columnIds },
        githubAssignees: { isEmpty: false },
      },
      select: { githubAssignees: true },
    });
    for (const t of tasksWithGh) {
      if (
        (t.githubAssignees || []).some((login) =>
          handles.includes(normalizeUsername(login))
        )
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Automatically ensures a user (assigned as a TaskAssignee) is also a BoardMember (editor).
 */
export async function ensureBoardMemberByUserId(
  boardId: string,
  userId: string,
  invitedById: string
): Promise<void> {
  if (!boardId || !userId) return;
  try {
    const board = await db.board.findUnique({
      where: { id: boardId },
      select: { userId: true },
    });
    if (!board || board.userId === userId) return;

    const existing = await db.boardMember.findFirst({
      where: { boardId, userId },
      select: { id: true },
    });
    if (existing) return;

    const u = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, username: true, image: true },
    });
    if (!u) return;

    await db.boardMember.create({
      data: {
        boardId,
        userId: u.id,
        invitedUsername: normalizeUsername(u.username) || null,
        invitedEmail: u.email.toLowerCase(),
        displayName: u.name,
        avatarUrl: u.image,
        role: "editor",
        invitedById,
      },
    });
  } catch (err) {
    console.error("ensureBoardMemberByUserId error:", err);
  }
}

/**
 * Automatically ensures GitHub issue assignees are added as BoardMembers (editors)
 * so they immediately get view/edit access and see the board on their dashboard.
 */
export async function ensureBoardMemberByGitHubLogins(
  boardId: string,
  logins: string[],
  invitedById: string
): Promise<void> {
  if (!boardId || !Array.isArray(logins) || logins.length === 0) return;
  const normalizedLogins = Array.from(
    new Set(logins.map((l) => normalizeUsername(l)).filter(Boolean))
  );
  if (normalizedLogins.length === 0) return;

  try {
    const [board, existingMembers] = await Promise.all([
      db.board.findUnique({
        where: { id: boardId },
        select: {
          userId: true,
          user: { select: { username: true, githubUsername: true } },
        },
      }),
      db.boardMember.findMany({
        where: { boardId },
        select: { userId: true, invitedUsername: true },
      }),
    ]);
    if (!board) return;

    const ownerHandles = new Set(
      [
        normalizeUsername(board.user.username),
        normalizeUsername(board.user.githubUsername),
      ].filter(Boolean)
    );
    const existingMemberUserIds = new Set(
      existingMembers.map((m) => m.userId).filter((id): id is string => Boolean(id))
    );
    const existingMemberHandles = new Set(
      existingMembers
        .map((m) => normalizeUsername(m.invitedUsername))
        .filter(Boolean)
    );

    for (const login of normalizedLogins) {
      if (ownerHandles.has(login) || existingMemberHandles.has(login)) continue;

      const localUser = await db.user.findFirst({
        where: {
          OR: [
            { githubUsername: { equals: login, mode: "insensitive" } },
            { username: { equals: login, mode: "insensitive" } },
            { displayUsername: { equals: login, mode: "insensitive" } },
          ],
        },
        select: { id: true, name: true, email: true, image: true, username: true },
      });

      if (localUser) {
        if (localUser.id === board.userId || existingMemberUserIds.has(localUser.id)) {
          continue;
        }
        existingMemberUserIds.add(localUser.id);
        existingMemberHandles.add(login);
        await db.boardMember.create({
          data: {
            boardId,
            userId: localUser.id,
            invitedUsername: login,
            invitedEmail: localUser.email.toLowerCase(),
            displayName: localUser.name,
            avatarUrl: localUser.image,
            role: "editor",
            invitedById,
          },
        });
      } else {
        existingMemberHandles.add(login);
        await db.boardMember.create({
          data: {
            boardId,
            userId: null,
            invitedUsername: login,
            invitedEmail: null,
            displayName: `@${login}`,
            avatarUrl: `https://github.com/${encodeURIComponent(login)}.png?size=96`,
            role: "editor",
            invitedById,
          },
        });
      }
    }
  } catch (err) {
    console.error("ensureBoardMemberByGitHubLogins error:", err);
  }
}

const PUBLIC_PROFILE_CACHE_TTL_MS = 60_000;
const publicProfileCache = new Map<
  string,
  { profile: SsePublicProfile | null; expiresAt: number }
>();

export async function fetchSsePublicProfile(
  rawUsername: string
): Promise<SsePublicProfile | null> {
  const username = normalizeUsername(rawUsername);
  if (!username) return null;

  const cached = publicProfileCache.get(username);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.profile;
  }

  try {
    const origin = getSseAccountsOrigin();
    const res = await fetch(
      `${origin}/api/u/${encodeURIComponent(username)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) {
      if (res.status === 404 || res.status === 403 || res.status === 401) {
        if (publicProfileCache.size > 300) publicProfileCache.clear();
        publicProfileCache.set(username, {
          profile: null,
          expiresAt: Date.now() + 30_000,
        });
      }
      return null;
    }
    const data = (await res.json()) as {
      profile?: {
        name?: string;
        username?: string;
        GitHubUsername?: string | null;
        githubUsername?: string | null;
        github_username?: string | null;
        bio?: string | null;
        image?: string | null;
        role?: string;
        verification?: { isVerified?: boolean };
        socials?: {
          github?: { username?: string | null } | null;
        };
      };
    };
    const p = data?.profile;
    if (!p?.username) return null;
    const profile: SsePublicProfile = {
      name: String(p.name || p.username),
      username: String(p.username),
      bio: p.bio ? String(p.bio) : null,
      image: p.image ? String(p.image) : null,
      role: String(p.role || "member"),
      verified: Boolean(p.verification?.isVerified),
      githubUsername:
        normalizeUsername(
          p.GitHubUsername ||
            p.githubUsername ||
            p.github_username ||
            p.socials?.github?.username ||
            ""
        ) || null,
    };
    if (publicProfileCache.size > 300) publicProfileCache.clear();
    publicProfileCache.set(username, {
      profile,
      expiresAt: Date.now() + PUBLIC_PROFILE_CACHE_TTL_MS,
    });
    return profile;
  } catch {
    return null;
  }
}

export async function resolveBoardAccess(
  boardId: string,
  user: SseUser | null
): Promise<BoardAccessResult | null> {
  if (!boardId) return null;

  const board = await db.board.findUnique({
    where: { id: boardId },
    select: {
      id: true,
      type: true,
      title: true,
      description: true,
      visibility: true,
      userId: true,
      user: {
        select: { name: true, username: true },
      },
      members: {
        select: {
          userId: true,
          invitedUsername: true,
          invitedEmail: true,
          role: true,
        },
      },
    },
  });

  if (!board) return null;

  const isOwner = Boolean(user && board.userId === user.id);
  const matchedMember = matchBoardMember(board.members, user);
  const assignedViaTask =
    !isOwner && !matchedMember && user
      ? await isAssignedOnBoardTasks(board.id, user)
      : false;

  const isInvited = Boolean(matchedMember) || assignedViaTask;
  const canManage = isOwner;
  const canEdit =
    isOwner ||
    assignedViaTask ||
    (Boolean(matchedMember) && matchedMember?.role !== "viewer");
  const canView =
    board.visibility === "public" ||
    board.visibility === "unlisted" ||
    isOwner ||
    isInvited;

  return {
    exists: true,
    boardId: board.id,
    boardType: board.type,
    boardTitle: board.title,
    boardDescription: board.description,
    visibility: board.visibility,
    ownerId: board.userId,
    ownerName: board.user.name,
    ownerUsername: board.user.username || null,
    isOwner,
    isInvited,
    canView,
    canEdit,
    canManage,
  };
}

export type EditCheckStatus = "allowed" | "forbidden" | "not_found";

async function canEditBoardById(
  boardId: string | null | undefined,
  user: SseUser | null
): Promise<EditCheckStatus> {
  if (!boardId) return "not_found";
  if (!user?.id) return "forbidden";
  const board = await db.board.findUnique({
    where: { id: boardId },
    select: BOARD_PERMISSION_SELECT,
  });
  if (!board) return "not_found";
  if (board.userId === user.id) return "allowed";

  const matched = matchBoardMember(board.members, user);
  if (matched) {
    return matched.role === "viewer" ? "forbidden" : "allowed";
  }

  const assignedViaTask = await isAssignedOnBoardTasks(board.id, user);
  return assignedViaTask ? "allowed" : "forbidden";
}

export async function canEditTopic(
  topicId: string,
  user: SseUser | null
): Promise<boolean> {
  if (!topicId || !user?.id) return false;
  const topic = await db.topic.findUnique({
    where: { id: topicId },
    select: { boardId: true },
  });
  return (await canEditBoardById(topic?.boardId, user)) === "allowed";
}

export async function canEditColumn(
  columnId: string,
  user: SseUser | null
): Promise<boolean> {
  if (!columnId || !user?.id) return false;
  const col = await db.column.findUnique({
    where: { id: columnId },
    select: { topic: { select: { boardId: true } } },
  });
  return (await canEditBoardById(col?.topic?.boardId, user)) === "allowed";
}

export async function canEditTask(
  taskId: string,
  user: SseUser | null
): Promise<boolean> {
  if (!taskId || !user?.id) return false;
  const task = await db.task.findUnique({
    where: { id: taskId },
    select: { column: { select: { topic: { select: { boardId: true } } } } },
  });
  return (await canEditBoardById(task?.column?.topic?.boardId, user)) === "allowed";
}

export async function checkSubtaskEditAccess(
  subtaskId: string,
  user: SseUser | null
): Promise<{ status: EditCheckStatus; taskId: string | null }> {
  if (!subtaskId) return { status: "not_found", taskId: null };
  if (!user?.id) return { status: "forbidden", taskId: null };
  const st = await db.subtask.findUnique({
    where: { id: subtaskId },
    select: { id: true, taskId: true },
  });
  if (!st) return { status: "not_found", taskId: null };
  const allowed = await canEditTask(st.taskId, user);
  return { status: allowed ? "allowed" : "forbidden", taskId: st.taskId };
}

export async function canEditSubtask(
  subtaskId: string,
  user: SseUser | null
): Promise<boolean> {
  const res = await checkSubtaskEditAccess(subtaskId, user);
  return res.status === "allowed";
}

export async function resolveBoardIdFromTopic(topicId: string): Promise<string | null> {
  const topic = await db.topic.findUnique({
    where: { id: topicId },
    select: { boardId: true },
  });
  return topic?.boardId ?? null;
}

export async function resolveBoardIdFromColumn(columnId: string): Promise<string | null> {
  const col = await db.column.findUnique({
    where: { id: columnId },
    select: { topic: { select: { boardId: true } } },
  });
  return col?.topic?.boardId ?? null;
}

export async function resolveBoardIdFromTask(taskId: string): Promise<string | null> {
  const task = await db.task.findUnique({
    where: { id: taskId },
    select: { column: { select: { topic: { select: { boardId: true } } } } },
  });
  return task?.column?.topic?.boardId ?? null;
}

export async function resolveBoardIdFromSubtask(subtaskId: string): Promise<string | null> {
  const st = await db.subtask.findUnique({
    where: { id: subtaskId },
    select: {
      task: { select: { column: { select: { topic: { select: { boardId: true } } } } } },
    },
  });
  return st?.task?.column?.topic?.boardId ?? null;
}
