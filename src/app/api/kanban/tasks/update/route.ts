import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Priority } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

interface DataPayload {
  taskId: string;
  columnId: string;
  data: {
    name: string;
    dueDate: Date[];
    description: string | null;
    priority: Priority;
    labels: string[];
    attachments: string[];
  };
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { taskId, columnId, data } = (await req.json()) as DataPayload;

  if (!taskId || !data || !columnId) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const task = await db.task.update({
    where: { id: taskId, columnId: columnId },
    data: {
      name: data.name,
      description: data.description,
      priority: data.priority,
      due: data.dueDate,
      labels: data.labels,
      attachments: data.attachments,
    },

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
  });

  return NextResponse.json({ task });
}
