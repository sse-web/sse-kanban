import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  getGitHubAppConfig,
  syncGitHubIssuesForTopic,
  verifyGitHubWebhookSignature,
} from "@/lib/github-app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  const event = req.headers.get("x-github-event") || "";

  if (!verifyGitHubWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let payload: Record<string, any> = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (event === "ping") {
    return NextResponse.json({ ok: true, pong: true });
  }

  // Handle GitHub App uninstalled
  if (event === "installation" && payload.action === "deleted") {
    const instId = String(payload.installation?.id || "");
    if (instId) {
      await Promise.all([
        db.githubRepoLink.deleteMany({ where: { installationId: instId } }),
        db.githubInstallation.deleteMany({ where: { installationId: instId } }),
      ]);
    }
    return NextResponse.json({ ok: true, cleanedInstallation: instId });
  }

  // Handle GitHub issue updates -> sync every linked topic for that repository
  if (event === "issues" || event === "issue_comment" || event === "pull_request") {
    // Skip echo webhooks triggered by our own GitHub App bot to prevent sync loops
    const { slug } = getGitHubAppConfig();
    const senderLogin = String(payload.sender?.login || "").toLowerCase();
    const senderType = String(payload.sender?.type || "");
    if (
      slug &&
      senderType === "Bot" &&
      (senderLogin === `${slug.toLowerCase()}[bot]` ||
        senderLogin === slug.toLowerCase())
    ) {
      return NextResponse.json({ ok: true, skippedSelfEcho: true });
    }
    const repoFullName = String(payload.repository?.full_name || "");
    if (!repoFullName) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const links = await db.githubRepoLink.findMany({
      where: { repoFullName },
      select: { topicId: true },
    });

    if (payload.action === "deleted" && payload.issue?.id) {
      await db.task.deleteMany({
        where: { githubIssueId: String(payload.issue.id) },
      });
      return NextResponse.json({ ok: true, deletedIssue: payload.issue.id });
    }

    let syncedTopics = 0;
    for (const link of links) {
      try {
        await syncGitHubIssuesForTopic({ topicId: link.topicId, force: true });
        syncedTopics += 1;
      } catch (err) {
        console.error(`Webhook sync failed for topic ${link.topicId}:`, err);
      }
    }

    return NextResponse.json({ ok: true, repoFullName, syncedTopics });
  }

  return NextResponse.json({ ok: true, ignoredEvent: event });
}
