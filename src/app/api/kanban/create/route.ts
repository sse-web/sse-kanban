import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";
  const type = body?.type === "topic" ? "topic" : "board";
  const visibility =
    body?.visibility === "private" || body?.visibility === "unlisted"
      ? body.visibility
      : "public";

  if (!name || name.length < 2) {
    return NextResponse.json(
      { message: "Board name must be at least 2 characters." },
      { status: 400 }
    );
  }

  const board = await db.board.create({
    data: {
      title: name,
      description,
      type,
      visibility,
      userId: session.user.id,
    },
  });

  let url = `/kanban/${board.id}`;
  let defaultTopicId: string | null = null;

  if (type === "board") {
    const topic = await db.topic.create({
      data: {
        name: "Main Board",
        description: description || null,
        status: "open",
        userId: session.user.id,
        boardId: board.id,
        columns: {
          create: [
            { title: "To Do", position: 0 },
            { title: "In Progress", position: 1 },
            { title: "Done", position: 2 },
          ],
        },
      },
    });
    defaultTopicId = topic.id;
    url = `/kanban/${board.id}/${topic.id}`;
  }

  return NextResponse.json(
    {
      board,
      defaultTopicId,
      url,
      message: "Board created successfully",
    },
    { status: 201 }
  );
}
