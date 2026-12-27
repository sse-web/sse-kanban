"use client";

import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Columns3,
  LayoutList,
  Lock,
  LogIn,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";
import NoData from "./no-data";
import KanbanSkeleton from "./skeleton";
import Columns from "../column";
import KanbanColumnAdd from "../column/add";
import BoardHeader from "./header";
import { useKanbanData } from "./hooks/use-kanban-data";
import { useKanbanDnD } from "./hooks/use-kanban-dnd";
import { useSelector } from "@/store";
import { createColumn, persistColumns } from "@/store/slice/kanban";
import { getUserSession } from "@/context/session";
import { isDoneColumnTitle } from "@/lib/task-stats";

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

  // Mobile-only state (does NOT alter desktop/tablet >= 768px layout)
  const [mobileViewMode, setMobileViewMode] = useState<"focus" | "all">("focus");
  const [mobileColumnId, setMobileColumnId] = useState<string | null>(null);
  const [mobileAddingCol, setMobileAddingCol] = useState(false);
  const [mobileColName, setMobileColName] = useState("");

  const { signIn } = getUserSession();
  const { access, accessError, githubLink } = useSelector(
    (state) => state.kanban
  );
  const canEdit = Boolean(access?.canEdit);

  const { board, currentTopic, isLoading, remoteLocked, socket, dispatch } =
    useKanbanData(boardId, topicId);

  const { onDragStart, onDragUpdate, onDragEnd } = useKanbanDnD({
    topicId,
    currentTopic,
    socket,
    dispatch,
  });

  // Ensure mobileColumnId always points to a valid column
  useEffect(() => {
    const cols = currentTopic?.columns || [];
    if (cols.length === 0) {
      setMobileColumnId(null);
      return;
    }
    if (!mobileColumnId || !cols.some((c) => c.id === mobileColumnId)) {
      setMobileColumnId(cols[0].id);
    }
  }, [currentTopic?.columns, mobileColumnId]);

  const handleMoveTaskToColumn = useCallback(
    (taskId: string, sourceColumnId: string, targetColumnId: string) => {
      if (!canEdit || !currentTopic || sourceColumnId === targetColumnId) {
        return;
      }
      const columns = currentTopic.columns || [];
      const srcIdx = columns.findIndex((c) => c.id === sourceColumnId);
      const dstIdx = columns.findIndex((c) => c.id === targetColumnId);
      if (srcIdx === -1 || dstIdx === -1) return;

      const srcCol = columns[srcIdx];
      const dstCol = columns[dstIdx];
      const srcTasks = Array.from(srcCol.tasks);
      const taskIdx = srcTasks.findIndex((t) => t.id === taskId);
      if (taskIdx === -1) return;

      const [movedTask] = srcTasks.splice(taskIdx, 1);
      const dstTasks = Array.from(dstCol.tasks);

      const doneColId = githubLink?.doneColumnId || null;
      const dstIsDone =
        (doneColId && dstCol.id === doneColId) || isDoneColumnTitle(dstCol.title);
      const srcWasDone =
        (doneColId && srcCol.id === doneColId) || isDoneColumnTitle(srcCol.title);

      const nextCompleted = dstIsDone
        ? true
        : srcWasDone && !dstIsDone
          ? false
          : movedTask.completed;

      dstTasks.push({
        ...movedTask,
        columnId: dstCol.id,
        completed: nextCompleted,
      });

      const updatedColumns = columns.map((col) => {
        if (col.id === srcCol.id) {
          return {
            ...col,
            tasks: srcTasks.map((t, i) => ({ ...t, position: i })),
          };
        }
        if (col.id === dstCol.id) {
          return {
            ...col,
            tasks: dstTasks.map((t, i) => ({ ...t, position: i })),
          };
        }
        return col;
      });

      dispatch(
        persistColumns(updatedColumns, {
          movedTaskId: taskId,
          destColumnId: targetColumnId,
        })
      );

      socket.emit("kanban:commit", {
        topicId,
        delta: {
          type: "task",
          sourceDroppableId: sourceColumnId,
          destDroppableId: targetColumnId,
          sourceIndex: taskIdx,
          destIndex: dstTasks.length - 1,
        },
      });

      toast.success(`Moved to "${dstCol.title}"`);
    },
    [canEdit, currentTopic, dispatch, githubLink?.doneColumnId, socket, topicId]
  );

  const handleMobileAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = mobileColName.trim();
    if (!cleaned || !currentTopic) return;
    const exists = currentTopic.columns.some(
      (c) => c.title.trim().toLowerCase() === cleaned.toLowerCase()
    );
    if (exists) {
      toast.error(`Column "${cleaned}" already exists`);
      return;
    }
    dispatch(createColumn(currentTopic.id, cleaned));
    setMobileColName("");
    setMobileAddingCol(false);
    toast.success(`Added column "${cleaned}"`);
  };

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
  const activeMobileColId =
    mobileColumnId || currentTopic.columns[0]?.id || null;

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

        {/* Mobile-Only Column Switcher Bar (< 768px) — PC & Tablet layout remains untouched */}
        {currentTopic.columns.length > 0 && (
          <div className="mb-2.5 flex flex-col gap-2 md:hidden">
            <div className="flex items-center gap-1.5">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
                {currentTopic.columns.map((col) => {
                  const isSelected =
                    mobileViewMode === "focus" && col.id === activeMobileColId;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => {
                        setMobileColumnId(col.id);
                        setMobileViewMode("focus");
                      }}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        isSelected
                          ? "border-[#1c252e] bg-[#1c252e] text-white shadow-xs"
                          : "border-slate-400/25 bg-[#f4f6f8] text-[#454f5b] hover:bg-white"
                      }`}
                    >
                      <span className="max-w-[120px] truncate">{col.title}</span>
                      <span
                        className={`inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[0.65rem] font-extrabold ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-white text-[#1c252e]"
                        }`}
                      >
                        {col.tasks.length}
                      </span>
                    </button>
                  );
                })}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setMobileAddingCol((v) => !v)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-dashed border-slate-400/45 bg-white px-2.5 py-1.5 text-xs font-bold text-[#007867] transition hover:border-[#00a76f]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Col
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setMobileViewMode((m) => (m === "focus" ? "all" : "focus"))
                }
                title={
                  mobileViewMode === "focus"
                    ? "Switch to horizontal all-columns scroll"
                    : "Switch to single-column focus view"
                }
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-400/30 bg-white px-2.5 text-[0.72rem] font-bold text-[#1c252e]"
              >
                {mobileViewMode === "focus" ? (
                  <>
                    <Columns3 className="h-3.5 w-3.5 text-[#00a76f]" />
                    <span>All</span>
                  </>
                ) : (
                  <>
                    <LayoutList className="h-3.5 w-3.5 text-[#00a76f]" />
                    <span>Focus</span>
                  </>
                )}
              </button>
            </div>

            {mobileAddingCol && canEdit && (
              <form
                onSubmit={handleMobileAddColumn}
                className="flex items-center gap-1.5 rounded-xl border border-slate-400/30 bg-[#f9fafb] p-1.5"
              >
                <input
                  value={mobileColName}
                  onChange={(e) => setMobileColName(e.target.value)}
                  placeholder="New column name..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-400/30 bg-white px-3 py-1.5 text-xs text-[#1c252e] outline-none focus:border-[#00a76f]"
                />
                <button
                  type="submit"
                  disabled={!mobileColName.trim()}
                  className="shrink-0 cursor-pointer rounded-lg bg-[#1c252e] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileAddingCol(false);
                    setMobileColName("");
                  }}
                  aria-label="Cancel add column"
                  className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#637381] hover:bg-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </div>
        )}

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
                className={`css-1k6fboo ${
                  mobileViewMode === "focus" ? "kanban-mobile-focus-board" : ""
                }`}
                ref={provided.innerRef}
                {...provided.droppableProps}
              >
                <ul className={fixedColumn ? "css-1d7px6o" : "css-1aeo0ar"}>
                  {currentTopic.columns.map((column, index) => (
                    <Columns
                      key={column.id}
                      column={column}
                      allColumns={currentTopic.columns}
                      index={index}
                      fixed={fixedColumn}
                      canEdit={canEdit}
                      mobileHidden={
                        mobileViewMode === "focus" &&
                        Boolean(activeMobileColId) &&
                        column.id !== activeMobileColId
                      }
                      isAddingTask={
                        canEdit && activeAddTaskColumnId === column.id
                      }
                      onOpenAdd={() =>
                        canEdit && setActiveAddTaskColumnId(column.id)
                      }
                      onCloseAdd={() => setActiveAddTaskColumnId(null)}
                      onMoveTaskToColumn={handleMoveTaskToColumn}
                    />
                  ))}
                  {provided.placeholder}

                  {canEdit && (
                    <KanbanColumnAdd columns={currentTopic.columns} />
                  )}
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
