import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess, resolveBoardIdFromTask } from "@/lib/board-access";
import { SAFE_USER_OMIT } from "@/lib/kanban-queries";
import { isImage } from "@/utils/is";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { taskId, message } = body;

  if (!message || !taskId) {
    return NextResponse.json({ message: "Fields are missing" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromTask(taskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const comments = await db.comment.create({
    data: {
      taskId,
      messageType: isImage(message) ? "image" : "text",
      message,
      userId: session.user.id,
    },
    include: {
      user: { omit: SAFE_USER_OMIT },
    },
  });

  return NextResponse.json({ comments });
}
