import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask } from "@/lib/board-access";
import { postCommentToGitHub } from "@/lib/github-app";
import { SAFE_USER_OMIT } from "@/lib/kanban-queries";
import { isImage } from "@/utils/is";
import { after, NextRequest, NextResponse } from "next/server";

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

  if (!(await canEditTask(taskId, session.user))) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const messageType = isImage(message) ? "image" : "text";
  const comments = await db.comment.create({
    data: {
      taskId,
      messageType,
      message,
      userId: session.user.id,
    },
    include: {
      user: { omit: SAFE_USER_OMIT },
    },
  });

  after(async () => {
    await postCommentToGitHub({
      taskId,
      commentId: comments.id,
      message,
      messageType,
      authorName: session.user.name,
      authorUsername: session.user.username,
    });
  });

  return NextResponse.json({ comments });
}
