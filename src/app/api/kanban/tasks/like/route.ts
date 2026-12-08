import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const taskId = req.nextUrl.searchParams.get("taskId");
  if (!taskId) {
    return NextResponse.json({ liked: false });
  }

  const isLiked = await db.taskLike.findFirst({
    where: { taskId, userId: session.user.id },
  });

  return NextResponse.json({ liked: Boolean(isLiked) });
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

  const existingLike = await db.taskLike.findFirst({
    where: { taskId, userId: session.user.id },
  });

  if (existingLike) {
    await db.taskLike.delete({ where: { id: existingLike.id } });
    return NextResponse.json({ liked: false });
  }

  await db.taskLike.create({
    data: { taskId, userId: session.user.id },
  });

  return NextResponse.json({ liked: true });
}
