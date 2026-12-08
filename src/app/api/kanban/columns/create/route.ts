import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { topicId, title } = await req.json();
  if (!topicId || !title) {
    return NextResponse.json({ message: "Missing fields" }, { status: 400 });
  }

  const position = await db.column.count({ where: { topicId } });
  const column = await db.column.create({
    data: {
      title,
      topicId,
      position,
    },
    omit: { topicId: true },
    include: {
      tasks: {
        omit: {
          reporterId: true,
          columnId: true,
        },
        include: {
          reporter: {
            omit: {
              emailVerified: true,
              twoFactorEnabled: true,
              displayUsername: true,
              email: true,
              username: true,
              createdAt: true,
              updatedAt: true,
            },
          },
          assignee: {
            omit: {
              id: false,
              taskId: true,
              userId: true,
            },
            include: {
              user: {
                omit: {
                  emailVerified: true,
                  twoFactorEnabled: true,
                  displayUsername: true,
                  email: true,
                  username: true,
                  createdAt: true,
                  updatedAt: true,
                },
              },
            },
          },
          comments: {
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
          },

          _count: {
            select: { taskLikes: true },
          },
        },
      },
    },
  });

  return NextResponse.json({ column });
}
