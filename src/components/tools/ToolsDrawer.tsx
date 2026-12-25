import { useEffect, useState } from "react";
import {
  Braces,
  CreditCard,
  Globe,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import { resolveTheme } from "../../themes/presets";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";
import type { ToolTabId } from "../../types/terminal";
import { BinTool } from "./BinTool";
import { IpPurityTool } from "./IpPurityTool";
import { JsonTool } from "./JsonTool";

const TOOL_TABS: {
  id: ToolTabId;
  label: string;
  icon: typeof CreditCard;
}[] = [
  { id: "bin", label: "BIN 查询", icon: CreditCard },
  { id: "ip", label: "IP 纯净度", icon: Globe },
  { id: "json", label: "JSON 分析", icon: Braces },
];

export function ToolsDrawer() {
  const open = useWorkspaceStore((s) => s.toolsOpen);
  const activeTab = useWorkspaceStore((s) => s.activeToolTab);
  const setOpen = useWorkspaceStore((s) => s.setToolsOpen);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveToolTab);
  const settings = useWorkspaceStore((s) => s.settings);

  const [width, setWidth] = useState(470);
  const [isWide, setIsWide] = useState(false);
  const [dragging, setDragging] = useState(false);

  const theme = resolveTheme(settings.themeId, settings.customThemes);

  // ESC 在工具抽屉获得焦点时可快速关闭
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const active = document.activeElement;
        if (active && active.closest("[data-tools-drawer='true']")) {
          setOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(true);
    setIsWide(false);
    const startX = e.clientX;
    const startWidth = width;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = startX - moveEvent.clientX;
      const maxWidth = Math.max(420, window.innerWidth * 0.82);
      const next = Math.min(maxWidth, Math.max(360, startWidth + delta));
      setWidth(next);
    };

    const onMouseUp = () => {
      setDragging(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const effectiveWidth = isWide ? "78%" : `${width}px`;

  return (
    <aside
      data-tools-drawer="true"
      className="relative flex h-full shrink-0 flex-col overflow-hidden"
      style={{
        width: effectiveWidth,
        maxWidth: "85vw",
        backgroundColor: theme.ui.surfaceBg,
        borderLeft: `1px solid ${theme.ui.border}`,
        color: theme.ui.textPrimary,
      }}
    >
      {/* 拖拽时防止误选终端文本 */}
      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}

      {/* 左侧边缘可拖拽宽度手柄 */}
      <div
        onMouseDown={handleResizeStart}
        title="拖拽调整工具箱宽度"
        className="group absolute inset-y-0 left-0 z-30 w-1.5 cursor-col-resize"
      >
        <div
          className={`h-full w-[2px] transition-opacity ${
            dragging ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
          style={{ backgroundColor: theme.ui.accent }}
        />
      </div>

      {/* 抽屉顶部子工具切换栏 */}
      <div
        className="flex h-10 shrink-0 items-center justify-between gap-2 px-3 select-none"
        style={{
          backgroundColor: theme.ui.titlebarBg,
          borderBottom: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
          {TOOL_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition"
                style={{
                  backgroundColor: active ? theme.ui.accentSoft : "transparent",
                  color: active ? theme.ui.accent : theme.ui.textMuted,
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            title={isWide ? "还原标准宽度" : "展开宽屏模式"}
            onClick={() => setIsWide((v) => !v)}
            className="rounded-md p-1.5 transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            {isWide ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            title="关闭工具箱 (⌘J)"
            onClick={() => setOpen(false)}
            className="rounded-md p-1.5 transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 工具主区域 */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {activeTab === "bin" && <BinTool theme={theme} />}
        {activeTab === "ip" && <IpPurityTool theme={theme} />}
        {activeTab === "json" && (
          <JsonTool theme={theme} isWide={isWide || width >= 660} />
        )}
      </div>
    </aside>
  );
}
