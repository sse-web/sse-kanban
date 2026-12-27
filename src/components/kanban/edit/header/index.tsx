import React, { RefObject } from "react";
import CommentBox from "../comment-box";
import Scrollbar from "@/components/others/scrollbar";
import KanbanHeaderToolbar from "./toolbar";
import KanbanHeaderTabs, { TabsType } from "./tabs";
import { useSelector } from "@/store";

type KanbanEditHeaderProps = React.PropsWithChildren<{
  tab: TabsType;
  setTab: React.Dispatch<React.SetStateAction<TabsType>>;
  ref: RefObject<HTMLDivElement | null>;
  handleClose: () => void;
}>;

export default function KanbanEditHeader({
  children,
  tab,
  setTab,
  ref,
  handleClose,
}: KanbanEditHeaderProps) {
  const { currentTask, access } = useSelector((state) => state.kanban);
  if (!currentTask) return null;

  return (
    <div
      className="css-1ka3jbw"
      tabIndex={-1}
      aria-modal="true"
      role="dialog"
      ref={ref}
      style={
        {
          "--Paper-shadow": "var(--shadows-16)",
          "--Paper-overlay": "var(--overlays-16)",
          transform: "none",
          transition: "transform 225ms cubic-bezier(0, 0, 0.2, 1)",
        } as React.CSSProperties
      }
    >
      <KanbanHeaderToolbar handleClose={handleClose} />
      <KanbanHeaderTabs tab={tab} setTab={setTab} />
      <Scrollbar className="css-s7urjx">{children}</Scrollbar>
      {tab === "comments" && access?.canEdit && <CommentBox />}
    </div>
  );
}

export { type TabsType as Tabs };
