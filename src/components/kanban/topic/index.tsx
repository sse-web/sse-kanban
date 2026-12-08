"use client";

import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { useState } from "react";
import Link from "next/link";
import { Lock, LogIn, ShieldAlert } from "lucide-react";
import NoData from "./no-data";
import KanbanSkeleton from "./skeleton";
import Columns from "../column";
import KanbanColumnAdd from "../column/add";
import BoardHeader from "./header";
import { useKanbanData } from "./hooks/use-kanban-data";
import { useKanbanDnD } from "./hooks/use-kanban-dnd";
import { useSelector } from "@/store";
import { getUserSession } from "@/context/session";

export default function BoardTopic({
  boardId,
  topicId,
}: {
  boardId: string;
  topicId: string;
}) {
  const [fixedColumn, setFixedColumn] = useState(false);
  const [activeAddTaskColumnId, setActiveAddTaskColumnId] = useState<
    string | null
  >(null);

  const { signIn } = getUserSession();
  const { access, accessError } = useSelector((state) => state.kanban);
  const canEdit = Boolean(access?.canEdit);

  const { board, currentTopic, isLoading, remoteLocked, socket, dispatch } =
    useKanbanData(boardId, topicId);

  const { onDragStart, onDragUpdate, onDragEnd } = useKanbanDnD({
    topicId,
    currentTopic,
    socket,
    dispatch,
  });

  if (accessError === "unauthorized") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-5 text-center text-[#1c252e]">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00a76f]/12 text-[#00a76f]">
          <Lock className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#1c252e]">
          Private Kanban Board
        </h1>
        <p className="mt-2 max-w-sm text-sm text-[#637381]">
          This board is private. Sign in with your SSE Account if you are the
          owner or an invited collaborator.
        </p>
        <button
          type="button"
          onClick={() => signIn(`/kanban/${boardId}/${topicId}`)}
          className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1c252e] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#00a76f]"
        >
          <LogIn className="h-4 w-4" />
          Sign in with SSE Accounts
        </button>
      </div>
    );
  }

  if (accessError === "forbidden") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-5 text-center text-[#1c252e]">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffab00]/15 text-[#b76e00]">
          <ShieldAlert className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#1c252e]">
          Invite Required
        </h1>
        <p className="mt-2 max-w-sm text-sm text-[#637381]">
          You don&apos;t have access to this private board. Ask the board owner
          to invite your SSE username or email.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1c252e] px-5 py-2.5 text-sm font-bold text-white no-underline hover:bg-[#00a76f]"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  if (!currentTopic) {
    return (
      <main className="minimal__layout__main css-3nvmy0">
        <div className="MuiContainer-root minimal__layout__main__content css-1qm6jx9">
          <BoardHeader
            boardId={boardId}
            topicId={topicId}
            title={access?.boardTitle || board?.title || "Kanban Board"}
            setFixedColumn={setFixedColumn}
            fixedColumn={fixedColumn}
          />
          <div className="css-1k6fboo">
            {isLoading ? <KanbanSkeleton /> : <NoData />}
          </div>
        </div>
      </main>
    );
  }

  const resolvedTitle = `${access?.boardTitle || board?.title || "Kanban"} (${currentTopic.name})`;

  return (
    <main
      className="minimal__layout__main css-3nvmy0"
      style={remoteLocked ? { pointerEvents: "none", opacity: "70%" } : {}}
    >
      {remoteLocked && (
        <div
          style={{
            position: "absolute",
            inset: "calc(var(--mui-spacing) * 0)",
            zIndex: "50",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "color-mix(in oklab, #ffffff 30%, transparent)",
            backdropFilter: "blur(1px)",
            WebkitBackdropFilter: "blur(1px)",
          }}
        >
          <span className="rounded-lg bg-black px-4 py-2 text-white shadow-lg">
            Another user is editing...
          </span>
        </div>
      )}

      <div className="MuiContainer-root minimal__layout__main__content css-1qm6jx9">
        <BoardHeader
          boardId={boardId}
          topicId={topicId}
          title={resolvedTitle}
          setFixedColumn={setFixedColumn}
          fixedColumn={fixedColumn}
        />

        <DragDropContext
          onDragStart={canEdit ? onDragStart : () => {}}
          onDragEnd={canEdit ? onDragEnd : () => {}}
          onDragUpdate={canEdit ? onDragUpdate : () => {}}
        >
          <Droppable
            droppableId="board"
            direction="horizontal"
            type="column"
            isDropDisabled={!canEdit}
          >
            {(provided) => (
              <div
                className="css-1k6fboo"
                ref={provided.innerRef}
                {...provided.droppableProps}
              >
                <ul className={fixedColumn ? "css-1d7px6o" : "css-1aeo0ar"}>
                  {currentTopic.columns.map((column, index) => (
                    <Columns
                      key={column.id}
                      column={column}
                      index={index}
                      fixed={fixedColumn}
                      canEdit={canEdit}
                      isAddingTask={canEdit && activeAddTaskColumnId === column.id}
                      onOpenAdd={() => canEdit && setActiveAddTaskColumnId(column.id)}
                      onCloseAdd={() => setActiveAddTaskColumnId(null)}
                    />
                  ))}
                  {provided.placeholder}

                  {canEdit && <KanbanColumnAdd columns={currentTopic.columns} />}
                  <li className="MuiBox-root css-ba0ink"></li>
                </ul>
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </div>
    </main>
  );
}
