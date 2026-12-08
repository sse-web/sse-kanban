import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "@/store";

export type TabsType = "comments" | "overview" | "subtasks";

type Props = {
  tab: TabsType;
  setTab: React.Dispatch<React.SetStateAction<TabsType>>;
};

export default function KanbanHeaderTabs({ tab, setTab }: Props) {
  const { currentTask } = useSelector((state) => state.kanban);
  const overviewRef = useRef<HTMLButtonElement | null>(null);
  const subtasksRef = useRef<HTMLButtonElement | null>(null);
  const commentsRef = useRef<HTMLButtonElement | null>(null);

  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  const subtasksCount = currentTask?.subtasks?.length || 0;
  const commentsCount = currentTask?.comments?.length || 0;

  const updateIndicator = () => {
    let activeTab: HTMLButtonElement | null = null;
    if (tab === "overview") activeTab = overviewRef.current;
    if (tab === "subtasks") activeTab = subtasksRef.current;
    if (tab === "comments") activeTab = commentsRef.current;

    if (activeTab) {
      setIndicator({
        left: activeTab.offsetLeft,
        width: activeTab.offsetWidth,
      });
    }
  };

  useEffect(() => {
    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [tab, subtasksCount, commentsCount]);

  if (!currentTask) return null;

  const getTabClass = (name: TabsType) => {
    return `MuiButtonBase-root MuiTab-root MuiTab-textColorInherit MuiTab-fullWidth css-1a8z06f${
      tab === name ? " Mui-selected" : ""
    }`;
  };

  return (
    <div className="css-1q8lxpd">
      <div
        className="MuiTabs-scroller MuiTabs-fixed css-2xu61f"
        style={{ overflow: "hidden", marginBottom: "0px" }}
      >
        <div
          role="tablist"
          className="MuiTabs-list MuiTabs-flexContainer css-1js2i1q"
        >
          <button
            type="button"
            ref={overviewRef}
            className={getTabClass("overview")}
            onClick={() => setTab("overview")}
          >
            Overview
          </button>
          <button
            type="button"
            ref={subtasksRef}
            className={getTabClass("subtasks")}
            onClick={() => setTab("subtasks")}
          >
            Subtasks{subtasksCount > 0 ? ` (${subtasksCount})` : ""}
          </button>
          <button
            type="button"
            ref={commentsRef}
            className={getTabClass("comments")}
            onClick={() => setTab("comments")}
          >
            Comments ({commentsCount})
          </button>
        </div>
        <span
          className="MuiTabs-indicator css-nq5tbm"
          style={{
            left: `${indicator.left}px`,
            width: `${indicator.width}px`,
            transition: "left 200ms ease, width 200ms ease",
          }}
        />
      </div>
    </div>
  );
}
