import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "@/lib/auth";
import { canEditColumn } from "@/lib/board-access";
import { pushTaskChangeToGitHub } from "@/lib/github-app";
import type { IKanbanColumn } from "@/types";
import { Prisma } from "@prisma/client";

const MAX_RETRIES = 3;

interface SlimColumnPayload {
  id: string;
  position: number;
  taskIds: string[];
}

interface SlimReorderBody {
  columns: SlimColumnPayload[];
  movedTaskId?: string | null;
  destColumnId?: string | null;
}

function normalizeBody(raw: unknown): {
  columns: SlimColumnPayload[];
  movedTaskId: string | null;
  destColumnId: string | null;
} | null {
  if (Array.isArray(raw)) {
    const legacy = raw as IKanbanColumn[];
    if (legacy.length === 0) return null;
    return {
      columns: legacy.map((col, idx) => ({
        id: col.id,
        position: idx,
        taskIds: Array.isArray(col.tasks) ? col.tasks.map((t) => t.id) : [],
      })),
      movedTaskId: null,
      destColumnId: null,
    };
  }

  if (raw && typeof raw === "object" && Array.isArray((raw as SlimReorderBody).columns)) {
    const body = raw as SlimReorderBody;
    if (body.columns.length === 0) return null;
    return {
      columns: body.columns.map((col, idx) => ({
        id: col.id,
        position: typeof col.position === "number" ? col.position : idx,
        taskIds: Array.isArray(col.taskIds) ? col.taskIds : [],
      })),
      movedTaskId: body.movedTaskId || null,
      destColumnId: body.destColumnId || null,
    };
  }

  return null;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = normalizeBody(await req.json().catch(() => null));
  if (!parsed) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { columns, movedTaskId, destColumnId } = parsed;
  const allowed = await canEditColumn(columns[0].id, session.user);
  if (!allowed) {
    return NextResponse.json(
      { error: "Forbidden: read-only access" },
      { status: 403 }
    );
  }

  const columnIds = columns.map((c) => c.id);
  const allTaskIds = columns.flatMap((c) => c.taskIds);

  // Fetch current positions once in parallel so we only update changed rows
  const [existingCols, existingTasks] = await Promise.all([
    db.column.findMany({
      where: { id: { in: columnIds } },
      select: { id: true, position: true },
    }),
    allTaskIds.length > 0
      ? db.task.findMany({
          where: { id: { in: allTaskIds } },
          select: {
            id: true,
            columnId: true,
            position: true,
            githubIssueNumber: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const colPosMap = new Map(existingCols.map((c) => [c.id, c.position]));
  const taskMap = new Map(existingTasks.map((t) => [t.id, t]));

  const colChanges: Array<{ id: string; position: number }> = [];
  const taskChanges: Array<{ id: string; columnId: string; position: number }> = [];
  const movedGitHubTasks: Array<{ taskId: string; targetColumnId: string }> = [];

  for (let colIdx = 0; colIdx < columns.length; colIdx++) {
    const col = columns[colIdx];
    if (colPosMap.get(col.id) !== colIdx) {
      colChanges.push({ id: col.id, position: colIdx });
    }

    for (let taskIdx = 0; taskIdx < col.taskIds.length; taskIdx++) {
      const taskId = col.taskIds[taskIdx];
      const prev = taskMap.get(taskId);
      if (!prev || prev.columnId !== col.id || prev.position !== taskIdx) {
        taskChanges.push({ id: taskId, columnId: col.id, position: taskIdx });
      }
      if (prev?.githubIssueNumber && prev.columnId !== col.id) {
        movedGitHubTasks.push({ taskId, targetColumnId: col.id });
      }
    }
  }

  if (
    movedTaskId &&
    destColumnId &&
    movedGitHubTasks.length === 0 &&
    taskMap.get(movedTaskId)?.githubIssueNumber
  ) {
    movedGitHubTasks.push({ taskId: movedTaskId, targetColumnId: destColumnId });
  }

  if (colChanges.length > 0 || taskChanges.length > 0) {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        // Batched Prisma transaction executes all changed updates concurrently
        await db.$transaction([
          ...colChanges.map((c) =>
            db.column.update({
              where: { id: c.id },
              data: { position: c.position },
            })
          ),
          ...taskChanges.map((t) =>
            db.task.update({
              where: { id: t.id },
              data: { columnId: t.columnId, position: t.position },
            })
          ),
        ]);
        break;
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
  }

  // Push GitHub two-way state changes in the background without blocking the HTTP response
  if (movedGitHubTasks.length > 0) {
    after(async () => {
      await Promise.all(
        movedGitHubTasks.map((item) => pushTaskChangeToGitHub(item))
      );
    });
  }

  return NextResponse.json({
    success: true,
    updatedColumns: colChanges.length,
    updatedTasks: taskChanges.length,
  });
}
