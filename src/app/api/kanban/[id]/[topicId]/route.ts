import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; topicId: string }> }
) {
  const { id: boardId, topicId } = await params;
  const session = await getServerSession(req);

  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const topic = await db.topic.findFirst({
      where: { boardId, id: topicId },
      omit: {
        userId: true,
        boardId: true,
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
        columns: {
          omit: { topicId: true },
          include: {
            tasks: {
              omit: {
                reporterId: true,
                columnId: false,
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
        },
      },
    });

    if (!topic) {
      return NextResponse.json("Topic not found", { status: 404 });
    } else {
      return NextResponse.json(topic);
    }
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Something went wrong" });
  }
}
