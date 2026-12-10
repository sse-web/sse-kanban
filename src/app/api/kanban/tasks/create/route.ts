import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditColumn } from "@/lib/board-access";
import {
  buildKanbanTaskUrl,
  composeGitHubIssueBody,
  createGitHubIssue,
} from "@/lib/github-app";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { columnId, name } = await req.json();
  if (!columnId || !name?.trim()) {
    return NextResponse.json({ message: "Missing fields" }, { status: 400 });
  }

  const [allowed, colWithLink] = await Promise.all([
    canEditColumn(columnId, session.user),
    db.column.findUnique({
      where: { id: columnId },
      select: {
        id: true,
        topicId: true,
        topic: {
          select: {
            boardId: true,
            githubLink: true,
          },
        },
      },
    }),
  ]);

  if (!allowed) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const due = [now, tomorrow];

  try {
    // 1. Create the Kanban task first so we have its exact `task.id` for the GitHub deep-link
    let task = await db.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { columnId },
        data: { position: { increment: 1 } },
      });

      return tx.task.create({
        data: {
          name: name.trim(),
          columnId,
          reporterId: session.user.id,
          completed: false,
          labels: [],
          priority: "medium",
          attachments: [],
          githubAssignees: [],
          due,
          position: 0,
        },
        omit: TASK_OMIT,
        include: TASK_INCLUDE,
      });
    });

    // 2. STRICT RULE: ONLY auto-create a GitHub Issue if the task was created
    //    inside the configured Issue Opener column (`link.openColumnId`).
    //    Tasks created in any other column stay normal local Kanban cards.
    const link = colWithLink?.topic?.githubLink;
    const isIssueOpenerColumn = Boolean(
      link?.openColumnId && link.openColumnId === columnId
    );

    if (
      isIssueOpenerColumn &&
      link &&
      link.twoWaySync &&
      link.installationId &&
      link.installationId !== "public"
    ) {
      const kanbanUrl = buildKanbanTaskUrl({
        boardId: link.boardId,
        topicId: link.topicId,
        columnId,
        taskId: task.id,
      });
      const issueBody = composeGitHubIssueBody({
        description: "",
        subtasks: [],
        due,
        priority: "medium",
        kanbanUrl,
      });
      const createdIssue = await createGitHubIssue({
        installationId: link.installationId,
        owner: link.repoOwner,
        repo: link.repoName,
        title: name.trim(),
        body: issueBody,
      });
      if (createdIssue) {
        task = await db.task.update({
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
      }
    }

    return NextResponse.json({ task });
  } catch (error) {
    console.error("Failed to create task:", error);
    return NextResponse.json(
      { message: "Failed to create task" },
      { status: 500 }
    );
  }
}
