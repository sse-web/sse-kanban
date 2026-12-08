"use client";

import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { useState } from "react";
import NoData from "./no-data";
import KanbanSkeleton from "./skeleton";
import Columns from "../column";
import KanbanColumnAdd from "../column/add";
import BoardHeader from "./header";
import { useKanbanData } from "./hooks/use-kanban-data";
import { useKanbanDnD } from "./hooks/use-kanban-dnd";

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

  const { board, currentTopic, isLoading, remoteLocked, socket, dispatch } =
    useKanbanData(boardId, topicId);

  const { onDragStart, onDragUpdate, onDragEnd } = useKanbanDnD({
    topicId,
    currentTopic,
    socket,
    dispatch,
  });

  if (!currentTopic) {
    return (
      <main className="minimal__layout__main css-3nvmy0">
        <div className="MuiContainer-root minimal__layout__main__content css-1qm6jx9">
          {/* Board Header */}
          <BoardHeader
            title={"Kanban Board"}
            setFixedColumn={setFixedColumn}
            fixedColumn={fixedColumn}
          />

          <div className="css-1k6fboo">
            <NoData />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      className={`minimal__layout__main css-3nvmy0`}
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
          <span className="bg-black text-white px-4 py-2 rounded-lg shadow-lg">
            Another user is editing...
          </span>
        </div>
      )}

      <div className="MuiContainer-root minimal__layout__main__content css-1qm6jx9">
        {/* Board Header */}
        <BoardHeader
          title={`${board?.title} (${currentTopic.name})` || "Kanban Board"}
          setFixedColumn={setFixedColumn}
          fixedColumn={fixedColumn}
        />

        <DragDropContext
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragUpdate={onDragUpdate}
        >
          <Droppable droppableId="board" direction="horizontal" type="column">
            {(provided) => (
              <div
                className="css-1k6fboo"
                ref={provided.innerRef}
                {...provided.droppableProps}
              >
                <ul
                  className={`${fixedColumn ? "css-1d7px6o" : "css-1aeo0ar"}`}
                >
                  {isLoading && !currentTopic ? (
                    <KanbanSkeleton />
                  ) : (
                    currentTopic.columns.map((column, index) => (
                      <Columns
                        key={column.id}
                        column={column}
                        index={index}
                        fixed={fixedColumn}
                        isAddingTask={activeAddTaskColumnId === column.id}
                        onOpenAdd={() => setActiveAddTaskColumnId(column.id)}
                        onCloseAdd={() => setActiveAddTaskColumnId(null)}
                      />
                    ))
                  )}
                  {provided.placeholder}

                  <KanbanColumnAdd columns={currentTopic.columns} />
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
