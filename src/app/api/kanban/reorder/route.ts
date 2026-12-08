import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/api-auth";
import { IKanbanColumn } from "@/types";
import { Prisma } from "@prisma/client";

const MAX_RETRIES = 3;

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const columns = (await req.json()) as IKanbanColumn[];
  if (!Array.isArray(columns)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await db.$transaction(async (tx) => {
        for (
          let columnIndex: number = 0;
          columnIndex < columns.length;
          columnIndex++
        ) {
          const column = columns[columnIndex];

          await tx.column.update({
            where: { id: column.id },
            data: { position: columnIndex },
          });

          if (Array.isArray(column.tasks)) {
            for (
              let taskIndex = 0;
              taskIndex < column.tasks.length;
              taskIndex++
            ) {
              const task = column.tasks[taskIndex];

              await tx.task.update({
                where: { id: task.id },
                data: {
                  columnId: column.id,
                  position: taskIndex,
                },
              });
            }
          }
        }
      });

      return NextResponse.json({ success: true });
    } catch (error) {
      // Retry only on write conflict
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

  return NextResponse.json(
    { error: "Failed to reorder after retries" },
    { status: 500 }
  );
}
