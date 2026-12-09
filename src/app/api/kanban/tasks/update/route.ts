import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditTask, ensureBoardMemberByGitHubLogins, resolveBoardIdFromTask } from "@/lib/board-access";
import { pushTaskChangeToGitHub } from "@/lib/github-app";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import type { Priority, Prisma } from "@prisma/client";
import { after, NextRequest, NextResponse } from "next/server";

interface DataPayload {
  taskId: string;
  columnId: string;
  targetColumnId?: string;
  data: {
    name?: string;
    dueDate?: Array<Date | string>;
    description?: string | null;
    priority?: Priority;
    labels?: string[];
    attachments?: string[];
    completed?: boolean;
    githubMilestoneNumber?: number | null;
    githubMilestoneTitle?: string | null;
    githubAssignees?: string[];
  };
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { taskId, columnId, targetColumnId, data } =
    (await req.json()) as DataPayload;

  if (!taskId || !data || !columnId) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const allowed = await canEditTask(taskId, session.user);
  if (!allowed) {
    return NextResponse.json(
      { message: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const updateFields: Prisma.TaskUncheckedUpdateInput = {};
  if (typeof data.name === "string" && data.name.trim()) {
    updateFields.name = data.name.trim();
  }
  if (data.description !== undefined) updateFields.description = data.description;
  if (data.priority !== undefined) updateFields.priority = data.priority;
  if (Array.isArray(data.dueDate)) {
    const validDates = data.dueDate
      .map((d) => new Date(d))
      .filter((d) => !Number.isNaN(d.getTime()));
    if (validDates.length > 0) updateFields.due = validDates;
  }
  if (Array.isArray(data.labels)) {
    updateFields.labels = Array.from(
      new Set(data.labels.map((l) => String(l).trim()).filter(Boolean))
    );
  }
  if (Array.isArray(data.attachments)) updateFields.attachments = data.attachments;
  if (typeof data.completed === "boolean") updateFields.completed = data.completed;
  if (data.githubMilestoneNumber !== undefined) {
    updateFields.githubMilestoneNumber = data.githubMilestoneNumber;
    updateFields.githubMilestoneTitle = data.githubMilestoneTitle ?? null;
  }
  if (Array.isArray(data.githubAssignees)) {
    updateFields.githubAssignees = Array.from(
      new Set(data.githubAssignees.map((u) => String(u).trim()).filter(Boolean))
    );
  }

  if (targetColumnId && targetColumnId !== columnId) {
    await db.task.updateMany({
      where: { columnId: targetColumnId },
      data: { position: { increment: 1 } },
    });
    updateFields.columnId = targetColumnId;
    updateFields.position = 0;
  }

  const task = await db.task.update({
    where: { id: taskId },
    data: updateFields,
    omit: TASK_OMIT,
    include: TASK_INCLUDE,
  });

  if (Array.isArray(data.githubAssignees) && data.githubAssignees.length > 0) {
    const assigneesToEnsure = [...task.githubAssignees];
    const inviterId = session.user.id;
    after(async () => {
      const bId = await resolveBoardIdFromTask(task.id);
      if (bId) {
        await ensureBoardMemberByGitHubLogins(bId, assigneesToEnsure, inviterId);
      }
    });
  }

  if (task.githubIssueNumber) {
    const ghPayload = {
      taskId: task.id,
      targetColumnId: targetColumnId || task.columnId,
      title: task.name,
      description: task.description,
      labels: task.labels,
      completed: data.completed,
      milestoneNumber:
        data.githubMilestoneNumber !== undefined
          ? data.githubMilestoneNumber
          : undefined,
      assignees:
        data.githubAssignees !== undefined ? task.githubAssignees : undefined,
      syncBody: true,
    };
    after(async () => {
      await pushTaskChangeToGitHub(ghPayload);
    });
  }

  return NextResponse.json({ task });
}
