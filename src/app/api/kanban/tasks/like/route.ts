import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess, resolveBoardIdFromTask } from "@/lib/board-access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  const taskId = req.nextUrl.searchParams.get("taskId");
  if (!taskId) {
    return NextResponse.json({ liked: false, likeCount: 0 });
  }

  const [existing, likeCount] = await Promise.all([
    session?.user.id
      ? db.taskLike.findFirst({ where: { taskId, userId: session.user.id } })
      : Promise.resolve(null),
    db.taskLike.count({ where: { taskId } }),
  ]);

  return NextResponse.json({ liked: Boolean(existing), likeCount });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await req.json();
  if (!taskId) {
    return NextResponse.json({ message: "taskId is required" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromTask(taskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const existingLike = await db.taskLike.findFirst({
    where: { taskId, userId: session.user.id },
  });

  let liked = false;
  if (existingLike) {
    await db.taskLike.delete({ where: { id: existingLike.id } });
    liked = false;
  } else {
    await db.taskLike.create({ data: { taskId, userId: session.user.id } });
    liked = true;
  }

  const likeCount = await db.taskLike.count({ where: { taskId } });
  return NextResponse.json({ liked, likeCount });
}
