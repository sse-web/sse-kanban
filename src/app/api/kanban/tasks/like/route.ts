import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask } from "@/lib/board-access";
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

  const [allowed, existingLike] = await Promise.all([
    canEditTask(taskId, session.user),
    db.taskLike.findFirst({
      where: { taskId, userId: session.user.id },
    }),
  ]);
  if (!allowed) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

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
