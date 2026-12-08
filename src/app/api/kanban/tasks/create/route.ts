import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess, resolveBoardIdFromColumn } from "@/lib/board-access";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { columnId, name } = await req.json();
  if (!columnId || !name?.trim()) {
    return NextResponse.json({ message: "Missing fields" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromColumn(columnId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const due = [now.toISOString(), tomorrow.toISOString()];

  try {
    const task = await db.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { columnId },
        data: { position: { increment: 1 } },
      });

      return tx.task.create({
        data: {
          name: name.trim(),
          columnId,
          reporterId: session.user.id,
          completed: false,
          labels: [],
          priority: "medium",
          attachments: [],
          due,
          position: 0,
        },
        omit: TASK_OMIT,
        include: TASK_INCLUDE,
      });
    });

    return NextResponse.json({ task });
  } catch (error) {
    console.error("Failed to create task:", error);
    return NextResponse.json({ message: "Failed to create task" }, { status: 500 });
  }
}
