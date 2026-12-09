import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  parseGitHubRepoUrl,
  resolveGitHubRepoForUser,
  syncGitHubIssuesForTopic,
} from "@/lib/github-app";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  let name = typeof body?.name === "string" ? body.name.trim() : "";
  let description =
    typeof body?.description === "string" ? body.description.trim() : "";
  const type = body?.type === "topic" ? "topic" : "board";
  const visibility =
    body?.visibility === "private" || body?.visibility === "unlisted"
      ? body.visibility
      : "public";

  // Only link a GitHub repository at creation time when creating a Direct Kanban Board
  const rawGithubUrl =
    type === "board" && typeof body?.githubRepoUrl === "string"
      ? body.githubRepoUrl.trim()
      : "";
  const preferredInstallationId =
    typeof body?.githubInstallationId === "string" &&
    body.githubInstallationId.trim()
      ? body.githubInstallationId.trim()
      : null;
  const includeClosed = Boolean(body?.githubIncludeClosed);
  const twoWaySync = body?.githubTwoWaySync !== false;

  let resolvedGh: {
    mode: "app" | "public";
    installationId: string;
    repoId: string;
    repoOwner: string;
    repoName: string;
    repoFullName: string;
    repoDescription: string | null;
  } | null = null;

  if (rawGithubUrl) {
    const parsed = parseGitHubRepoUrl(rawGithubUrl);
    if (!parsed) {
      return NextResponse.json(
        {
          message:
            "Invalid GitHub repository URL. Use https://github.com/owner/repo or owner/repo.",
        },
        { status: 400 }
      );
    }

    const lookup = await resolveGitHubRepoForUser({
      userId: session.user.id,
      owner: parsed.owner,
      repo: parsed.repo,
      preferredInstallationId,
    });

    if (!lookup.found) {
      return NextResponse.json(
        {
          message: lookup.reason,
          needsGitHubInstall: true,
        },
        { status: 400 }
      );
    }

    resolvedGh = {
      mode: lookup.mode,
      installationId: lookup.installationId,
      repoId: String(lookup.repo.id),
      repoOwner: lookup.repo.owner.login,
      repoName: lookup.repo.name,
      repoFullName: lookup.repo.full_name,
      repoDescription: lookup.repo.description || null,
    };

    if (!name) {
      name = lookup.repo.name;
    }
    if (!description && lookup.repo.description) {
      description = lookup.repo.description;
    }
  }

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
  let githubSyncResult: {
    synced: boolean;
    created: number;
    updated: number;
    totalIssues: number;
    mode: "app" | "public";
    repoFullName: string;
  } | null = null;

  // Create default topic for direct boards OR whenever a GitHub link is supplied at creation
  if (type === "board") {
    const topic = await db.topic.create({
      data: {
        name: resolvedGh ? resolvedGh.repoName : "Main Board",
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
      include: {
        columns: { orderBy: { position: "asc" }, select: { id: true, title: true } },
      },
    });
    defaultTopicId = topic.id;
    url = `/kanban/${board.id}/${topic.id}`;

    if (resolvedGh) {
      const openColId = topic.columns[0]?.id ?? null;
      const doneColId = topic.columns[topic.columns.length - 1]?.id ?? null;

      await db.githubRepoLink.create({
        data: {
          boardId: board.id,
          topicId: topic.id,
          installationId: resolvedGh.installationId,
          repoId: resolvedGh.repoId,
          repoOwner: resolvedGh.repoOwner,
          repoName: resolvedGh.repoName,
          repoFullName: resolvedGh.repoFullName,
          openColumnId: openColId,
          doneColumnId: doneColId,
          autoSync: true,
          includeClosed,
          twoWaySync: resolvedGh.mode === "app" ? twoWaySync : false,
          connectedById: session.user.id,
        },
      });

      try {
        const synced = await syncGitHubIssuesForTopic({
          topicId: topic.id,
          force: true,
        });
        githubSyncResult = {
          synced: synced.synced,
          created: synced.created,
          updated: synced.updated,
          totalIssues: synced.totalIssues,
          mode: resolvedGh.mode,
          repoFullName: resolvedGh.repoFullName,
        };
      } catch (err) {
        console.error("Initial GitHub board sync error:", err);
      }
    }
  }

  return NextResponse.json(
    {
      board,
      defaultTopicId,
      url,
      githubSync: githubSyncResult,
      message: resolvedGh
        ? `Board created & linked to ${resolvedGh.repoFullName}`
        : "Board created successfully",
    },
    { status: 201 }
  );
}
