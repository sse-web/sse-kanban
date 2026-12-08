import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { columnId, name } = await req.json();
  if (!columnId || !name) {
    return NextResponse.json({ message: "Missing fields" }, { status: 400 });
  }

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);

  const due = [now.toISOString(), tomorrow.toISOString()];

  try {
    const task = await db.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { columnId },
        data: {
          position: {
            increment: 1,
          },
        },
      });

      return tx.task.create({
        data: {
          name,
          columnId,
          reporterId: session.user.id,
          completed: false,
          labels: [],
          priority: "medium",
          attachments: [],
          due,
          position: 0,
        },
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
      });
    });

    return NextResponse.json({ task });
  } catch (error) {
    return NextResponse.json(
      { message: "Failed to create task" },
      { status: 500 }
    );
  }
}
