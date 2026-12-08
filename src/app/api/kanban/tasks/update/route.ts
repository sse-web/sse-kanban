import { getServerSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveBoardAccess, resolveBoardIdFromTask } from "@/lib/board-access";
import { pushTaskChangeToGitHub } from "@/lib/github-app";
import { TASK_INCLUDE, TASK_OMIT } from "@/lib/kanban-queries";
import type { Priority, Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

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

  const boardId = await resolveBoardIdFromTask(taskId);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ message: "Forbidden: read-only access" }, { status: 403 });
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

  if (task.githubIssueNumber) {
    await pushTaskChangeToGitHub({
      taskId: task.id,
      targetColumnId: targetColumnId || task.columnId,
      title: data.name,
      description: data.description,
      labels: data.labels,
      completed: data.completed,
    });
  }

  return NextResponse.json({ task });
}
