import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "@/lib/auth";
import { resolveBoardAccess, resolveBoardIdFromColumn } from "@/lib/board-access";
import { pushTaskChangeToGitHub } from "@/lib/github-app";
import type { IKanbanColumn } from "@/types";
import { Prisma } from "@prisma/client";

const MAX_RETRIES = 3;

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const columns = (await req.json()) as IKanbanColumn[];
  if (!Array.isArray(columns) || columns.length === 0) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const boardId = await resolveBoardIdFromColumn(columns[0].id);
  const access = boardId ? await resolveBoardAccess(boardId, session.user) : null;
  if (!access?.canEdit) {
    return NextResponse.json({ error: "Forbidden: read-only access" }, { status: 403 });
  }

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await db.$transaction(async (tx) => {
        for (let columnIndex = 0; columnIndex < columns.length; columnIndex++) {
          const column = columns[columnIndex];
          await tx.column.update({
            where: { id: column.id },
            data: { position: columnIndex },
          });

          if (Array.isArray(column.tasks)) {
            for (let taskIndex = 0; taskIndex < column.tasks.length; taskIndex++) {
              const task = column.tasks[taskIndex];
              await tx.task.update({
                where: { id: task.id },
                data: { columnId: column.id, position: taskIndex },
              });
            }
          }
        }
      });

      // Two-way sync: if any GitHub-linked task moved to/from doneColumnId, sync state to GitHub
      const ghTasksToCheck = columns.flatMap((col) =>
        (col.tasks || [])
          .filter((t) => Boolean(t.githubIssueNumber))
          .map((t) => ({ taskId: t.id, targetColumnId: col.id }))
      );
      if (ghTasksToCheck.length > 0) {
        await Promise.all(
          ghTasksToCheck.map((item) => pushTaskChangeToGitHub(item))
        );
      }

      return NextResponse.json({ success: true });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < MAX_RETRIES
      ) {
        continue;
      }
      throw error;
    }
  }

  return NextResponse.json({ error: "Failed to reorder after retries" }, { status: 500 });
}
