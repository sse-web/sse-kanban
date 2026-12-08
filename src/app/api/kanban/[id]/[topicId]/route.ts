import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { SAFE_USER_OMIT, TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
      omit: { userId: true, boardId: true },
      include: {
        user: { omit: SAFE_USER_OMIT },
        columns: {
          orderBy: { position: "asc" },
          omit: { topicId: true },
          include: {
            tasks: {
              orderBy: { position: "asc" },
              omit: TASK_OMIT,
              include: TASK_INCLUDE,
            },
          },
        },
      },
    });

    if (!topic) {
      return NextResponse.json({ message: "Topic not found" }, { status: 404 });
    }
    return NextResponse.json(topic);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
