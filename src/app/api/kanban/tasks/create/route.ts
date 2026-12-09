import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditColumn } from "@/lib/board-access";
import {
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
        topic: {
          select: {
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

  // If linked to a GitHub repo with two-way sync, create the GitHub Issue right away
  let ghIssueData: {
    githubIssueId: string;
    githubIssueNumber: number;
    githubIssueUrl: string;
    githubState: string;
    githubRepoFullName: string;
  } | null = null;

  const link = colWithLink?.topic?.githubLink;
  if (
    link &&
    link.twoWaySync &&
    link.installationId &&
    link.installationId !== "public"
  ) {
    const issueBody = composeGitHubIssueBody({
      description: "",
      subtasks: [],
      due,
      priority: "medium",
    });
    const createdIssue = await createGitHubIssue({
      installationId: link.installationId,
      owner: link.repoOwner,
      repo: link.repoName,
      title: name.trim(),
      body: issueBody,
    });
    if (createdIssue) {
      ghIssueData = {
        githubIssueId: String(createdIssue.id),
        githubIssueNumber: createdIssue.number,
        githubIssueUrl: createdIssue.html_url,
        githubState: createdIssue.state,
        githubRepoFullName: link.repoFullName,
      };
    }
  }

  try {
    const task = await db.$transaction(async (tx) => {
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
          ...(ghIssueData || {}),
        },
        omit: TASK_OMIT,
        include: TASK_INCLUDE,
      });
    });

    return NextResponse.json({ task });
  } catch (error) {
    console.error("Failed to create task:", error);
    return NextResponse.json(
      { message: "Failed to create task" },
      { status: 500 }
    );
  }
}
