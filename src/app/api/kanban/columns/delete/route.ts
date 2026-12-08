import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess, resolveBoardIdFromColumn } from "@/lib/board-access";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { columnId } = await req.json();
  if (!columnId) {
    return NextResponse.json({ message: "Missing columnId" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromColumn(columnId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
  }

  await db.column.delete({ where: { id: columnId } });
  return NextResponse.json({ message: "Column deleted" });
}
