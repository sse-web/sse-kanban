import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "@/lib/auth";
import { resolveBoardAccess } from "@/lib/board-access";
import { fetchRepositoryMetadata } from "@/lib/github-app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
  const topicId = (req.nextUrl.searchParams.get("topicId") || "").trim();
  if (!topicId) {
    return NextResponse.json({ message: "topicId is required" }, { status: 400 });
  }

  const session = await getServerSession(req);
  const [access, link] = await Promise.all([
    resolveBoardAccess(boardId, session?.user ?? null),
    db.githubRepoLink.findUnique({ where: { topicId } }),
  ]);

  if (!access || !access.canView) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  if (!link) {
    return NextResponse.json({
      linked: false,
      labels: [],
      milestones: [],
      assignees: [],
    });
  }

  try {
    const meta = await fetchRepositoryMetadata({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
    });

    return NextResponse.json(
      {
        linked: true,
        repoFullName: link.repoFullName,
        twoWaySync: link.twoWaySync && link.installationId !== "public",
        isPublicOnly: link.installationId === "public",
        ...meta,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Failed to fetch GitHub metadata:", err);
    return NextResponse.json(
      {
        linked: true,
        repoFullName: link.repoFullName,
        twoWaySync: link.twoWaySync && link.installationId !== "public",
        isPublicOnly: link.installationId === "public",
        labels: [],
        milestones: [],
        assignees: [],
      },
      { status: 200 }
    );
  }
}
