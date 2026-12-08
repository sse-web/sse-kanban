"use client";

import KanbanEdit from "@/components/kanban/edit";
import Board from "@/components/kanban/topic";
import { useSelector } from "@/store";
import { useParams } from "next/navigation";

export default function () {
  const params = useParams<{ boardId: string; topicId: string }>();
  const { currentTask } = useSelector((state) => state.kanban);

  return (
    <div
      style={{
        display: "flex",
        flex: "1 1 auto",
        minHeight: "100%",
        flexDirection: "column",
      }}
    >
      <Board boardId={params?.boardId!} topicId={params?.topicId!} />

      {currentTask && <KanbanEdit />}
    </div>
  );
}
