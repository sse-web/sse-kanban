import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "@/lib/auth";
import { resolveBoardAccess } from "@/lib/board-access";
import {
  getGitHubAppConfig,
  syncGitHubIssuesForTopic,
} from "@/lib/github-app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
  const topicId = (req.nextUrl.searchParams.get("topicId") || "").trim();
  const session = await getServerSession(req);
  const access = await resolveBoardAccess(boardId, session?.user ?? null);

  if (!access) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }
  if (!access.canView) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const cfg = getGitHubAppConfig();
  const link = topicId
    ? await db.githubRepoLink.findUnique({ where: { topicId } })
    : await db.githubRepoLink.findFirst({ where: { boardId } });

  return NextResponse.json(
    {
      configured: cfg.isConfigured,
      canManage: access.canManage,
      canEdit: access.canEdit,
      link: link
        ? {
            id: link.id,
            boardId: link.boardId,
            topicId: link.topicId,
            installationId: link.installationId,
            repoId: link.repoId,
            repoOwner: link.repoOwner,
            repoName: link.repoName,
            repoFullName: link.repoFullName,
            openColumnId: link.openColumnId,
            doneColumnId: link.doneColumnId,
            prColumnId: link.prColumnId,
            syncPullRequests: link.syncPullRequests,
            autoSync: link.autoSync,
            includeClosed: link.includeClosed,
            twoWaySync: link.twoWaySync,
            lastSyncedAt: link.lastSyncedAt,
            lastSyncCount: link.lastSyncCount,
          }
        : null,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const access = await resolveBoardAccess(boardId, session.user);
  if (!access) {
    return NextResponse.json({ message: "Board not found" }, { status: 404 });
  }
  if (!access.canManage) {
    return NextResponse.json(
      { message: "Only the board owner can connect a GitHub repository." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const topicId = typeof body?.topicId === "string" ? body.topicId.trim() : "";
  const installationId =
    typeof body?.installationId === "string" ? body.installationId.trim() : "";
  const repoId = typeof body?.repoId === "string" ? body.repoId.trim() : "";
  const repoOwner =
    typeof body?.repoOwner === "string" ? body.repoOwner.trim() : "";
  const repoName =
    typeof body?.repoName === "string" ? body.repoName.trim() : "";
  const openColumnId =
    typeof body?.openColumnId === "string" && body.openColumnId.trim()
      ? body.openColumnId.trim()
      : null;
  const doneColumnId =
    typeof body?.doneColumnId === "string" && body.doneColumnId.trim()
      ? body.doneColumnId.trim()
      : null;
  const prColumnId =
    typeof body?.prColumnId === "string" && body.prColumnId.trim()
      ? body.prColumnId.trim()
      : openColumnId;
  const syncPullRequests = Boolean(body?.syncPullRequests);
  const autoSync = body?.autoSync !== false;
  const includeClosed = Boolean(body?.includeClosed);
  const twoWaySync = body?.twoWaySync !== false;

  if (!topicId || !installationId || !repoOwner || !repoName) {
    return NextResponse.json(
      { message: "topicId, installationId, repoOwner, and repoName are required." },
      { status: 400 }
    );
  }

  // Verify the current user owns this GitHub installation
  const installation = await db.githubInstallation.findFirst({
    where: { installationId, userId: session.user.id },
  });
  if (!installation) {
    return NextResponse.json(
      { message: "GitHub installation not found for your account." },
      { status: 403 }
    );
  }

  const topic = await db.topic.findFirst({
    where: { id: topicId, boardId },
    select: { id: true },
  });
  if (!topic) {
    return NextResponse.json({ message: "Topic not found." }, { status: 404 });
  }

  const repoFullName = `${repoOwner}/${repoName}`;

  const link = await db.githubRepoLink.upsert({
    where: { topicId },
    create: {
      boardId,
      topicId,
      installationId,
      repoId: repoId || repoFullName,
      repoOwner,
      repoName,
      repoFullName,
      openColumnId,
      doneColumnId,
      prColumnId,
      syncPullRequests,
      autoSync,
      includeClosed,
      twoWaySync,
      connectedById: session.user.id,
    },
    update: {
      installationId,
      repoId: repoId || repoFullName,
      repoOwner,
      repoName,
      repoFullName,
      openColumnId,
      doneColumnId,
      prColumnId,
      syncPullRequests,
      autoSync,
      includeClosed,
      twoWaySync,
      connectedById: session.user.id,
    },
  });

  // Immediately run an initial issue sync
  let syncResult = null;
  try {
    syncResult = await syncGitHubIssuesForTopic({ topicId, force: true });
  } catch (err) {
    console.error("Initial GitHub issue sync error:", err);
  }

  return NextResponse.json(
    { ok: true, link, sync: syncResult },
    { status: 200 }
  );
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: boardId } = await params;
  const topicId = (req.nextUrl.searchParams.get("topicId") || "").trim();
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const access = await resolveBoardAccess(boardId, session.user);
  if (!access?.canManage) {
    return NextResponse.json(
      { message: "Only the board owner can disconnect GitHub." },
      { status: 403 }
    );
  }

  if (topicId) {
    await db.githubRepoLink.deleteMany({ where: { boardId, topicId } });
  } else {
    await db.githubRepoLink.deleteMany({ where: { boardId } });
  }

  return NextResponse.json({ ok: true });
}
