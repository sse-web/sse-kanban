import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { resolveBoardAccess } from "@/lib/board-access";
import { syncGitHubIssuesForTopic } from "@/lib/github-app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
  const session = await getServerSession(req);
  const access = await resolveBoardAccess(boardId, session?.user ?? null);

  if (!access) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }
  if (!access.canView) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const topicId =
    (typeof body?.topicId === "string" && body.topicId.trim()) ||
    (req.nextUrl.searchParams.get("topicId") || "").trim();
  // Only editors/owners can force bypass the 60s throttle
  const force = Boolean(body?.force) && access.canEdit;

  if (!topicId) {
    return NextResponse.json(
      { message: "topicId is required." },
      { status: 400 }
    );
  }

  try {
    const result = await syncGitHubIssuesForTopic({ topicId, force });
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("GitHub sync error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to sync GitHub issues.",
      },
      { status: 500 }
    );
  }
}
