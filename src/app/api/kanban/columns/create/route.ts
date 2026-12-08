import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess, resolveBoardIdFromTopic } from "@/lib/board-access";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { topicId, title } = await req.json();
  if (!topicId || !title?.trim()) {
    return NextResponse.json({ message: "Missing fields" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromTopic(topicId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const position = await db.column.count({ where: { topicId } });
  const column = await db.column.create({
    data: { title: title.trim(), topicId, position },
    omit: { topicId: true },
    include: {
      tasks: {
        orderBy: { position: "asc" },
        omit: TASK_OMIT,
        include: TASK_INCLUDE,
      },
    },
  });

  return NextResponse.json({ column });
}
