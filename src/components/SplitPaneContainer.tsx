import { useMemo, useRef, useState } from "react";
import { resolveTheme } from "../themes/presets";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type { PaneNode, SplitDirection } from "../types/terminal";
import { TerminalPane } from "./TerminalPane";

interface SplitPaneContainerProps {
  tabId: string;
  node: PaneNode;
  activePaneId: string;
  isTabVisible: boolean;
  totalPaneCount: number;
}

/** 百分比坐标系（0 ~ 100）表示的矩形区域 */
interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface LeafPlacement {
  pane: Extract<PaneNode, { type: "leaf" }>;
  rect: Rect;
}

interface DividerPlacement {
  splitId: string;
  direction: SplitDirection;
  /** 该分屏节点整体占据的百分比矩形，用于拖拽时精确反算 ratio */
  containerRect: Rect;
  /** 分隔条自身百分比位置 */
  pos: number;
}

/**
 * 将递归分屏树拍平为：
 * 1) 扁平的叶子终端列表 + 百分比矩形坐标
 * 2) 扁平的分隔条列表 + 拖拽定位信息
 *
 * 这样无论如何新增或关闭分屏，所有已存在的 TerminalPane 始终位于同一个扁平父级中
 * 并保持稳定 key={pane.id}，React 绝不会卸载/重建已有终端，历史输出与正在运行的进程 100% 保留。
 */
function computeLayout(
  node: PaneNode,
  rect: Rect,
  leaves: LeafPlacement[],
  dividers: DividerPlacement[],
) {
  if (node.type === "leaf") {
    leaves.push({ pane: node, rect });
    return;
  }

  if (node.direction === "vertical") {
    const firstWidth = rect.width * node.ratio;
    const secondWidth = rect.width - firstWidth;
    dividers.push({
      splitId: node.id,
      direction: "vertical",
      containerRect: rect,
      pos: rect.left + firstWidth,
    });
    computeLayout(
      node.first,
      { left: rect.left, top: rect.top, width: firstWidth, height: rect.height },
      leaves,
      dividers,
    );
    computeLayout(
      node.second,
      {
        left: rect.left + firstWidth,
        top: rect.top,
        width: secondWidth,
        height: rect.height,
      },
      leaves,
      dividers,
    );
  } else {
    const firstHeight = rect.height * node.ratio;
    const secondHeight = rect.height - firstHeight;
    dividers.push({
      splitId: node.id,
      direction: "horizontal",
      containerRect: rect,
      pos: rect.top + firstHeight,
    });
    computeLayout(
      node.first,
      { left: rect.left, top: rect.top, width: rect.width, height: firstHeight },
      leaves,
      dividers,
    );
    computeLayout(
      node.second,
      {
        left: rect.left,
        top: rect.top + firstHeight,
        width: rect.width,
        height: secondHeight,
      },
      leaves,
      dividers,
    );
  }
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
  const theme = resolveTheme(settings.themeId, settings.customThemes);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const [draggingSplitId, setDraggingSplitId] = useState<string | null>(null);
  const [draggingDir, setDraggingDir] = useState<SplitDirection | null>(null);

  const { leaves, dividers } = useMemo(() => {
    const leafList: LeafPlacement[] = [];
    const dividerList: DividerPlacement[] = [];
    computeLayout(
      node,
      { left: 0, top: 0, width: 100, height: 100 },
      leafList,
      dividerList,
    );
    // 按 id 排序保证 DOM 顺序稳定，避免节点移动带来的潜在 DOM 重排
    leafList.sort((a, b) => a.pane.id.localeCompare(b.pane.id));
    return { leaves: leafList, dividers: dividerList };
  }, [node]);

  const handleDragStart = (divider: DividerPlacement, e: React.MouseEvent) => {
    e.preventDefault();
    const rootEl = rootRef.current;
    if (!rootEl) return;

    setDraggingSplitId(divider.splitId);
    setDraggingDir(divider.direction);

    const rootRect = rootEl.getBoundingClientRect();
    const { containerRect } = divider;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (divider.direction === "vertical") {
        const splitLeftPx = rootRect.left + (containerRect.left / 100) * rootRect.width;
        const splitWidthPx = (containerRect.width / 100) * rootRect.width;
        if (splitWidthPx > 0) {
          const ratio = (moveEvent.clientX - splitLeftPx) / splitWidthPx;
          updateSplitRatio(tabId, divider.splitId, ratio);
        }
      } else {
        const splitTopPx = rootRect.top + (containerRect.top / 100) * rootRect.height;
        const splitHeightPx = (containerRect.height / 100) * rootRect.height;
        if (splitHeightPx > 0) {
          const ratio = (moveEvent.clientY - splitTopPx) / splitHeightPx;
          updateSplitRatio(tabId, divider.splitId, ratio);
        }
      }
    };

    const onMouseUp = () => {
      setDraggingSplitId(null);
      setDraggingDir(null);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  return (
    <div
      ref={rootRef}
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundColor: theme.ui.titlebarBg }}
    >
      {/* 拖拽时放置全局透明遮罩防止误选终端内容 */}
      {draggingSplitId && (
        <div
          className={`fixed inset-0 z-50 ${
            draggingDir === "vertical" ? "cursor-col-resize" : "cursor-row-resize"
          }`}
        />
      )}

      {/* 扁平渲染全部终端叶子节点：分屏与合屏时永不卸载已有终端实例 */}
      {leaves.map(({ pane, rect }) => (
        <div
          key={pane.id}
          className="absolute overflow-hidden"
          style={{
            left: `${rect.left}%`,
            top: `${rect.top}%`,
            width: `${rect.width}%`,
            height: `${rect.height}%`,
            padding: totalPaneCount > 1 ? "1.5px" : "0px",
          }}
        >
          <TerminalPane
            tabId={tabId}
            pane={pane}
            isActive={pane.id === activePaneId}
            isTabVisible={isTabVisible}
            canClose={totalPaneCount > 1}
          />
        </div>
      ))}

      {/* 扁平渲染全部可拖拽分隔条 */}
      {dividers.map((divider) => {
        const isVertical = divider.direction === "vertical";
        const isDragging = draggingSplitId === divider.splitId;

        return (
          <div
            key={divider.splitId}
            onMouseDown={(e) => handleDragStart(divider, e)}
            className={`group absolute z-20 ${
              isVertical ? "cursor-col-resize" : "cursor-row-resize"
            }`}
            style={
              isVertical
                ? {
                    left: `calc(${divider.pos}% - 3px)`,
                    top: `${divider.containerRect.top}%`,
                    width: "6px",
                    height: `${divider.containerRect.height}%`,
                  }
                : {
                    left: `${divider.containerRect.left}%`,
                    top: `calc(${divider.pos}% - 3px)`,
                    width: `${divider.containerRect.width}%`,
                    height: "6px",
                  }
            }
          >
            <div
              className={`absolute transition-opacity ${
                isVertical
                  ? "inset-y-0 left-1/2 w-[2px] -translate-x-1/2"
                  : "inset-x-0 top-1/2 h-[2px] -translate-y-1/2"
              } ${isDragging ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
              style={{ backgroundColor: theme.ui.accent }}
            />
          </div>
        );
      })}
    </div>
  );
}
