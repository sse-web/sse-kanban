import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask } from "@/lib/board-access";
import {
  fetchLinkedPullRequestsForIssue,
  mergeGitHubPullRequest,
  setGitHubIssueLock,
  updateGitHubPullRequestState,
} from "@/lib/github-app";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ControlAction =
  | "lock"
  | "unlock"
  | "mute"
  | "unmute"
  | "pr_merge"
  | "pr_close"
  | "pr_reopen"
  | "refresh_prs";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const taskId = typeof body?.taskId === "string" ? body.taskId.trim() : "";
  const action = (typeof body?.action === "string" ? body.action : "") as ControlAction;

  if (!taskId || !action) {
    return NextResponse.json(
      { message: "taskId and action are required" },
      { status: 400 }
    );
  }

  const task = await db.task.findUnique({
    where: { id: taskId },
    include: {
      column: {
        select: {
          id: true,
          topicId: true,
          topic: { select: { githubLink: true } },
        },
      },
    },
  });

  if (!task) {
    return NextResponse.json({ message: "Task not found" }, { status: 404 });
  }

  const link = task.column?.topic?.githubLink;

  // `refresh_prs` can be called by viewers too; all write controls require canEdit
  if (action !== "refresh_prs") {
    const allowed = await canEditTask(taskId, session.user);
    if (!allowed) {
      return NextResponse.json(
        { message: "Forbidden: read-only access" },
        { status: 403 }
      );
    }
  }

  // 1. Mute / Unmute Notifications for this task/issue
  if (action === "mute" || action === "unmute") {
    const muted = action === "mute";
    const updated = await db.task.update({
      where: { id: task.id },
      data: { notificationsMuted: muted },
      omit: TASK_OMIT,
      include: TASK_INCLUDE,
    });
    return NextResponse.json({ ok: true, task: updated });
  }

  if (!link || !task.githubIssueNumber) {
    return NextResponse.json(
      { message: "This task is not linked to a GitHub issue or pull request." },
      { status: 400 }
    );
  }

  // 2. Refresh attached Pull Requests for a GitHub Issue
  if (action === "refresh_prs") {
    const linkedPrs = await fetchLinkedPullRequestsForIssue({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      issueNumber: task.githubIssueNumber,
    });
    const updated = await db.task.update({
      where: { id: task.id },
      data: {
        githubLinkedPrs: linkedPrs as unknown as Prisma.InputJsonValue,
      },
      omit: TASK_OMIT,
      include: TASK_INCLUDE,
    });
    return NextResponse.json({ ok: true, task: updated, linkedPrs });
  }

  // 3. Lock / Unlock GitHub Issue or PR conversation
  if (action === "lock" || action === "unlock") {
    const validReasons = ["off-topic", "too heated", "resolved", "spam"] as const;
    const rawReason =
      typeof body?.lockReason === "string" ? body.lockReason.trim() : "";
    const lockReason = validReasons.includes(rawReason as any)
      ? (rawReason as (typeof validReasons)[number])
      : null;

    const res = await setGitHubIssueLock({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      issueNumber: task.githubIssueNumber,
      locked: action === "lock",
      lockReason,
    });
    if (!res.ok) {
      return NextResponse.json(
        { message: res.error || "Could not update GitHub lock state." },
        { status: 502 }
      );
    }

    const updated = await db.task.update({
      where: { id: task.id },
      data: {
        githubLocked: action === "lock",
        githubLockReason: action === "lock" ? lockReason : null,
      },
      omit: TASK_OMIT,
      include: TASK_INCLUDE,
    });
    return NextResponse.json({ ok: true, task: updated });
  }

  // 4. Merge Pull Request
  if (action === "pr_merge") {
    const method =
      body?.mergeMethod === "merge" || body?.mergeMethod === "rebase"
        ? body.mergeMethod
        : "squash";
    const mergeRes = await mergeGitHubPullRequest({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      pullNumber: task.githubIssueNumber,
      mergeMethod: method,
    });
    if (!mergeRes.ok) {
      return NextResponse.json(
        { message: mergeRes.message || "Could not merge Pull Request." },
        { status: 422 }
      );
    }

    const moveData: Prisma.TaskUncheckedUpdateInput = {
      githubState: "closed",
      githubPrMerged: true,
      githubPrDraft: false,
      completed: true,
    };
    if (link.doneColumnId && link.doneColumnId !== task.columnId) {
      await db.task.updateMany({
        where: { columnId: link.doneColumnId },
        data: { position: { increment: 1 } },
      });
      moveData.columnId = link.doneColumnId;
      moveData.position = 0;
    }

    const updated = await db.task.update({
      where: { id: task.id },
      data: moveData,
      omit: TASK_OMIT,
      include: TASK_INCLUDE,
    });
    return NextResponse.json({ ok: true, task: updated, sha: mergeRes.sha });
  }

  // 5. Close / Reopen Pull Request
  if (action === "pr_close" || action === "pr_reopen") {
    const nextState = action === "pr_close" ? "closed" : "open";
    const prRes = await updateGitHubPullRequestState({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      pullNumber: task.githubIssueNumber,
      state: nextState,
    });
    if (!prRes.ok) {
      return NextResponse.json(
        { message: prRes.message || "Could not update Pull Request state." },
        { status: 422 }
      );
    }

    const targetColId =
      nextState === "closed"
        ? link.doneColumnId
        : link.prColumnId || link.openColumnId;

    const updateData: Prisma.TaskUncheckedUpdateInput = {
      githubState: nextState,
      completed: nextState === "closed",
    };
    if (targetColId && targetColId !== task.columnId) {
      await db.task.updateMany({
        where: { columnId: targetColId },
        data: { position: { increment: 1 } },
      });
      updateData.columnId = targetColId;
      updateData.position = 0;
    }

    const updated = await db.task.update({
      where: { id: task.id },
      data: updateData,
      omit: TASK_OMIT,
      include: TASK_INCLUDE,
    });
    return NextResponse.json({ ok: true, task: updated });
  }

  return NextResponse.json({ message: "Unsupported action" }, { status: 400 });
}
