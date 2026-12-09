import { useCallback, useEffect, useRef, useState } from "react";
import KanbanEditHeader, { Tabs } from "./header";
import Overview from "./overview";
import Subtasks from "./subtasks";
import Comments from "./comments";
import { useDispatch, useSelector } from "@/store";
import { setCurrentTask } from "@/store/slice/kanban";

export default function KanbanEdit() {
  const [tab, setTab] = useState<Tabs>("overview");
  const dispatch = useDispatch();
  const { currentTask } = useSelector((state) => state.kanban);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => {
    dispatch(setCurrentTask(null));
  }, [dispatch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Don't close drawer if user is editing an input/textarea or if a child modal/popover is open
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.isContentEditable)
      ) {
        return;
      }
      if (
        document.querySelector(
          ".MuiDialog-root, .sse-global-popover, .yarl__root"
        )
      ) {
        return;
      }
      handleClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose]);

  if (!currentTask) return null;

  return (
    <div role="presentation" className="css-1vsf5ll">
      {/* Close ONLY when directly clicking the dimmed backdrop behind the drawer.
          This completely eliminates accidental closes when buttons inside the drawer
          (like GitHub label chips, remove label ×, or delete subtask) unmount on click! */}
      <div
        className="css-1k1j86a"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            handleClose();
          }
        }}
        style={{
          opacity: 1,
          backgroundColor: "rgba(20, 26, 33, 0.24)",
          transition: "opacity 225ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      ></div>
      <div tabIndex={0}></div>

      <KanbanEditHeader
        handleClose={handleClose}
        tab={tab}
        setTab={setTab}
        ref={containerRef}
      >
        {tab === "overview" ? (
          <Overview key={currentTask.id} data={currentTask} />
        ) : tab === "subtasks" ? (
          <Subtasks key={currentTask.id} />
        ) : currentTask.comments && currentTask.comments.length > 0 ? (
          <Comments />
        ) : (
          <div className="px-6 py-12 text-center text-sm text-[#637381]">
            No comments yet. Write a message below to start the conversation.
          </div>
        )}
      </KanbanEditHeader>
      <div tabIndex={0}></div>
    </div>
  );
}
