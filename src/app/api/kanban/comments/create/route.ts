import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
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
    return NextResponse.json(
      { message: "Fields Are missing" },
      { status: 400 }
    );
  }

  const comments = await db.comment.create({
    data: {
      taskId,
      messageType: isImage(message) ? "image" : "text",
      message,
      userId: session.user.id,
    },
    include: {
      user: {
        omit: {
          emailVerified: true,
          twoFactorEnabled: true,
          displayUsername: true,
          username: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  return NextResponse.json({ comments });
}
