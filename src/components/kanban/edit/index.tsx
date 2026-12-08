import { useEffect, useRef, useState } from "react";
import KanbanEditHeader, { Tabs } from "./header";
import Overview from "./overview";
import Subtasks from "./subtasks";
import Comments from "./comments";
import { useDispatch, useSelector } from "@/store";
import { setCurrentTask } from "@/store/slice/kanban";
import { useClickAnyWhere } from "@/hooks/useClickAnyWhere";

export default function KanbanEdit() {
  const [tab, setTab] = useState<Tabs>("overview");
  const dispatch = useDispatch();
  const { currentTask } = useSelector((state) => state.kanban);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleClose = () => {
    dispatch(setCurrentTask(null));
  };

  useClickAnyWhere((event) => {
    if (!currentTask) return;

    const target = event.target as HTMLElement;
    if (target.closest(".yarl__root")) {
      return;
    }

    if (target.closest(".css-1po7wmv")) {
      return;
    }

    if (target.closest(".MuiDialog-root")) {
      return;
    }

    if (
      containerRef.current &&
      containerRef.current.contains(event.target as Node)
    ) {
      return;
    }
    handleClose();
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!currentTask) return;

  return (
    <div role="presentation" className="css-1vsf5ll">
      <div
        className="css-1k1j86a"
        style={{
          opacity: 1,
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
          <Overview data={currentTask} />
        ) : tab === "subtasks" ? (
          <Subtasks />
        ) : currentTask.comments && currentTask.comments.length > 0 ? (
          <Comments />
        ) : null}
      </KanbanEditHeader>
      <div tabIndex={0}></div>
    </div>
  );
}
