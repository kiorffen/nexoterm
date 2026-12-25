import { useRef, useState } from "react";
import { getThemeById } from "../themes/presets";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type { PaneNode } from "../types/terminal";
import { TerminalPane } from "./TerminalPane";

interface SplitPaneContainerProps {
  tabId: string;
  node: PaneNode;
  activePaneId: string;
  isTabVisible: boolean;
  totalPaneCount: number;
}

export function SplitPaneContainer({
  tabId,
  node,
  activePaneId,
  isTabVisible,
  totalPaneCount,
}: SplitPaneContainerProps) {
  const settings = useWorkspaceStore((s) => s.settings);
  const updateSplitRatio = useWorkspaceStore((s) => s.updateSplitRatio);
  const theme = getThemeById(settings.themeId);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  if (node.type === "leaf") {
    return (
      <TerminalPane
        tabId={tabId}
        pane={node}
        isActive={node.id === activePaneId}
        isTabVisible={isTabVisible}
        canClose={totalPaneCount > 1}
      />
    );
  }

  const isVerticalSplit = node.direction === "vertical";

  const handleDragStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = wrapperRef.current;
    if (!el) return;

    setDragging(true);
    const rect = el.getBoundingClientRect();

    const onMouseMove = (moveEvent: MouseEvent) => {
      const ratio = isVerticalSplit
        ? (moveEvent.clientX - rect.left) / rect.width
        : (moveEvent.clientY - rect.top) / rect.height;
      updateSplitRatio(tabId, node.id, ratio);
    };

    const onMouseUp = () => {
      setDragging(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative flex h-full w-full overflow-hidden ${
        isVerticalSplit ? "flex-row" : "flex-col"
      }`}
    >
      {/* 拖拽时放置透明遮罩防止误选终端内容 */}
      {dragging && (
        <div
          className={`fixed inset-0 z-50 ${
            isVerticalSplit ? "cursor-col-resize" : "cursor-row-resize"
          }`}
        />
      )}

      <div
        className="min-h-0 min-w-0 overflow-hidden"
        style={{
          flexBasis: `${node.ratio * 100}%`,
          flexGrow: 0,
          flexShrink: 0,
        }}
      >
        <SplitPaneContainer
          tabId={tabId}
          node={node.first}
          activePaneId={activePaneId}
          isTabVisible={isTabVisible}
          totalPaneCount={totalPaneCount}
        />
      </div>

      {/* 可拖拽分屏分隔线 */}
      <div
        onMouseDown={handleDragStart}
        className={`group relative z-10 shrink-0 transition-colors ${
          isVerticalSplit ? "w-[4px] cursor-col-resize" : "h-[4px] cursor-row-resize"
        }`}
        style={{
          backgroundColor: dragging ? theme.ui.accent : theme.ui.titlebarBg,
        }}
      >
        <div
          className={`absolute transition-opacity ${
            isVerticalSplit
              ? "inset-y-0 left-1/2 w-[2px] -translate-x-1/2"
              : "inset-x-0 top-1/2 h-[2px] -translate-y-1/2"
          } ${dragging ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
          style={{ backgroundColor: theme.ui.accent }}
        />
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
        <SplitPaneContainer
          tabId={tabId}
          node={node.second}
          activePaneId={activePaneId}
          isTabVisible={isTabVisible}
          totalPaneCount={totalPaneCount}
        />
      </div>
    </div>
  );
}
