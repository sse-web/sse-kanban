import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditColumn } from "@/lib/board-access";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const columnId = typeof body?.columnId === "string" ? body.columnId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";

  if (!columnId || !title) {
    return NextResponse.json({ message: "columnId and title are required" }, { status: 400 });
  }

  if (!(await canEditColumn(columnId, session.user))) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  const column = await db.column.update({
    where: { id: columnId },
    data: { title },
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
