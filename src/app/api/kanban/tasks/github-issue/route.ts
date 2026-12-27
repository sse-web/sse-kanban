import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask } from "@/lib/board-access";
import {
  buildKanbanTaskUrl,
  composeGitHubIssueBody,
  createGitHubIssue,
} from "@/lib/github-app";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const taskId = typeof body?.taskId === "string" ? body.taskId.trim() : "";
  if (!taskId) {
    return NextResponse.json({ message: "taskId is required" }, { status: 400 });
  }

  const allowed = await canEditTask(taskId, session.user);
  if (!allowed) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const task = await db.task.findUnique({
    where: { id: taskId },
    include: {
      subtasks: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      column: {
        select: {
          id: true,
          topicId: true,
          topic: { select: { boardId: true, githubLink: true } },
        },
      },
    },
  });

  if (!task) {
    return NextResponse.json({ message: "Task not found" }, { status: 404 });
  }
  if (task.githubIssueNumber) {
    return NextResponse.json(
      { message: "This task is already linked to a GitHub issue." },
      { status: 409 }
    );
  }

  const link = task.column?.topic?.githubLink;
  if (!link) {
    return NextResponse.json(
      { message: "This board/topic is not connected to a GitHub repository." },
      { status: 400 }
    );
  }
  if (!link.installationId || link.installationId === "public") {
    return NextResponse.json(
      {
        message:
          "Install the SSE Kanban GitHub App on this repository to create issues.",
      },
      { status: 403 }
    );
  }

  const kanbanUrl = buildKanbanTaskUrl({
    boardId: link.boardId,
    topicId: link.topicId,
    columnId: task.columnId,
    taskId: task.id,
  });

  const issueBody = composeGitHubIssueBody({
    description: task.description,
    subtasks: task.subtasks.map((s) => ({
      title: s.title,
      completed: s.completed,
    })),
    due: task.due,
    priority: task.priority,
    kanbanUrl,
  });

  const createdIssue = await createGitHubIssue({
    installationId: link.installationId,
    owner: link.repoOwner,
    repo: link.repoName,
    title: task.name,
    body: issueBody,
    labels: task.labels,
    milestone: task.githubMilestoneNumber,
    assignees: task.githubAssignees,
  });

  if (!createdIssue) {
    return NextResponse.json(
      {
        message:
          "GitHub rejected issue creation. Check that the GitHub App has Issues (Read & write) permission.",
      },
      { status: 502 }
    );
  }

  const updated = await db.task.update({
    where: { id: task.id },
    data: {
      githubIssueId: String(createdIssue.id),
      githubIssueNumber: createdIssue.number,
      githubIssueUrl: createdIssue.html_url,
      githubState: createdIssue.state,
      githubItemType: "issue",
      githubRepoFullName: link.repoFullName,
    },
    omit: TASK_OMIT,
    include: TASK_INCLUDE,
  });

  return NextResponse.json({ ok: true, task: updated }, { status: 201 });
}
