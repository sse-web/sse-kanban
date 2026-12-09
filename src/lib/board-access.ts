import { db } from "./db";
import { getSseAccountsOrigin, type SseUser } from "./auth";
import type { BoardMemberRole, Visibility } from "@prisma/client";

export interface BoardAccessResult {
  exists: boolean;
  boardId: string;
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
}

interface BoardPermissionProjection {
  userId: string;
  members: Array<{
    userId: string | null;
    invitedUsername: string | null;
    invitedEmail: string | null;
    role: BoardMemberRole;
  }>;
}

const BOARD_PERMISSION_SELECT = {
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

function evaluateCanEdit(
  board: BoardPermissionProjection | null | undefined,
  user: SseUser | null
): boolean {
  if (!board || !user?.id) return false;
  if (board.userId === user.id) return true;

  const userUsername = normalizeUsername(user.username);
  const userEmail = (user.email || "").trim().toLowerCase();

  return board.members.some((m) => {
    if (m.role === "viewer") return false;
    if (m.userId && m.userId === user.id) return true;
    if (
      userUsername &&
      m.invitedUsername &&
      normalizeUsername(m.invitedUsername) === userUsername
    ) {
      return true;
    }
    if (
      userEmail &&
      m.invitedEmail &&
      m.invitedEmail.trim().toLowerCase() === userEmail
    ) {
      return true;
    }
    return false;
  });
}

export async function fetchSsePublicProfile(
  rawUsername: string
): Promise<SsePublicProfile | null> {
  const username = normalizeUsername(rawUsername);
  if (!username) return null;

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
    if (!res.ok) return null;
    const data = (await res.json()) as {
      profile?: {
        name?: string;
        username?: string;
        bio?: string | null;
        image?: string | null;
        role?: string;
        verification?: { isVerified?: boolean };
      };
    };
    const p = data?.profile;
    if (!p?.username) return null;
    return {
      name: String(p.name || p.username),
      username: String(p.username),
      bio: p.bio ? String(p.bio) : null,
      image: p.image ? String(p.image) : null,
      role: String(p.role || "member"),
      verified: Boolean(p.verification?.isVerified),
    };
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

  const userUsername = normalizeUsername(user?.username);
  const userEmail = (user?.email || "").trim().toLowerCase();

  const isOwner = Boolean(user && board.userId === user.id);
  const matchedMember = user
    ? board.members.find((m) => {
        if (m.userId && m.userId === user.id) return true;
        if (
          userUsername &&
          m.invitedUsername &&
          normalizeUsername(m.invitedUsername) === userUsername
        ) {
          return true;
        }
        if (
          userEmail &&
          m.invitedEmail &&
          m.invitedEmail.trim().toLowerCase() === userEmail
        ) {
          return true;
        }
        return false;
      })
    : undefined;

  const isInvited = Boolean(matchedMember);
  const canManage = isOwner;
  const canEdit = isOwner || (isInvited && matchedMember?.role !== "viewer");
  const canView =
    board.visibility === "public" ||
    board.visibility === "unlisted" ||
    isOwner ||
    isInvited;

  return {
    exists: true,
    boardId: board.id,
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
  return evaluateCanEdit(board, user) ? "allowed" : "forbidden";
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
