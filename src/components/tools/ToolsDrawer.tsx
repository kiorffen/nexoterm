import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutGrid,
  Maximize2,
  Minimize2,
  Search,
  Star,
  X,
} from "lucide-react";
import { resolveTheme } from "../../themes/presets";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";
import type { ToolCategory, ToolTabId } from "../../types/terminal";
import { Base64Tool } from "./Base64Tool";
import { BinTool } from "./BinTool";
import { CidrTool } from "./CidrTool";
import { CronTool } from "./CronTool";
import { CryptoTool } from "./CryptoTool";
import { DiffTool } from "./DiffTool";
import { DnsTlsTool } from "./DnsTlsTool";
import { FxTool } from "./FxTool";
import { IpPurityTool } from "./IpPurityTool";
import { JsonTool } from "./JsonTool";
import { JwtTool } from "./JwtTool";
import { LoanTool } from "./LoanTool";
import { PortsTool } from "./PortsTool";
import { RegexTool } from "./RegexTool";
import { TaxTool } from "./TaxTool";
import { TimestampTool } from "./TimestampTool";
import { UrlTool } from "./UrlTool";
import { VisaTool } from "./VisaTool";
import { WhoisTool } from "./WhoisTool";
import { WorldClockTool } from "./WorldClockTool";
import {
  getToolDef,
  TOOL_CATEGORIES,
  TOOL_REGISTRY,
} from "./toolRegistry";

export function ToolsDrawer() {
  const open = useWorkspaceStore((s) => s.toolsOpen);
  const launcherOpen = useWorkspaceStore((s) => s.toolsLauncherOpen);
  const activeTab = useWorkspaceStore((s) => s.activeToolTab);
  const setOpen = useWorkspaceStore((s) => s.setToolsOpen);
  const setLauncherOpen = useWorkspaceStore((s) => s.setToolsLauncherOpen);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveToolTab);
  const togglePinnedTool = useWorkspaceStore((s) => s.togglePinnedTool);
  const settings = useWorkspaceStore((s) => s.settings);

  const [width, setWidth] = useState(490);
  const [isWide, setIsWide] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"全部" | ToolCategory>("全部");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const theme = resolveTheme(settings.themeId, settings.customThemes);

  const pinnedIds = useMemo<ToolTabId[]>(() => {
    const raw = settings.pinnedTools?.length
      ? settings.pinnedTools
      : (["json", "ip", "whois", "bin"] as ToolTabId[]);
    const validIds = new Set(TOOL_REGISTRY.map((t) => t.id));
    return raw.filter((id) => validIds.has(id));
  }, [settings.pinnedTools]);

  const pinnedDefs = useMemo(
    () => pinnedIds.map((id) => getToolDef(id)),
    [pinnedIds],
  );

  const activeDef = getToolDef(activeTab);
  const isCurrentPinned = pinnedIds.includes(activeTab);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOL_REGISTRY.filter((tool) => {
      if (selectedCategory !== "全部" && tool.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.shortName.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.includes(q) ||
        tool.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [searchQuery, selectedCategory]);

  // 打开全部工具启动器时自动聚焦搜索框
  useEffect(() => {
    if (open && launcherOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [open, launcherOpen]);

  // ESC 在工具抽屉内可先退出启动器或关闭抽屉
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const active = document.activeElement;
        if (active && active.closest("[data-tools-drawer='true']")) {
          if (launcherOpen) {
            setLauncherOpen(false);
          } else {
            setOpen(false);
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, launcherOpen, setLauncherOpen, setOpen]);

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
      const next = Math.min(maxWidth, Math.max(380, startWidth + delta));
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
      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}

      {/* 左侧边缘拖拽调宽手柄 */}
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

      {/* 方案 A 顶栏：⊞ 全部启动器 + 自定义置顶高频工具（最多 5 个） */}
      <div
        className="flex h-10 shrink-0 items-center justify-between gap-2 px-2.5 select-none"
        style={{
          backgroundColor: theme.ui.titlebarBg,
          borderBottom: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          <button
            type="button"
            title="展开全部工具启动器（支持搜索与 ★ 自由置顶）"
            onClick={() => setLauncherOpen(!launcherOpen)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold transition"
            style={{
              backgroundColor: launcherOpen
                ? theme.ui.accentSoft
                : theme.ui.elevatedBg,
              color: launcherOpen ? theme.ui.accent : theme.ui.textPrimary,
              border: `1px solid ${launcherOpen ? theme.ui.accent : theme.ui.border}`,
            }}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>全部 ({TOOL_REGISTRY.length})</span>
          </button>

          <div
            className="mx-0.5 h-3.5 w-[1px] shrink-0"
            style={{ backgroundColor: theme.ui.border }}
          />

          {pinnedDefs.map((item) => {
            const Icon = item.icon;
            const active = !launcherOpen && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.name}
                onClick={() => setActiveTab(item.id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition hover:bg-white/5"
                style={{
                  backgroundColor: active ? theme.ui.accentSoft : "transparent",
                  color: active ? theme.ui.accent : theme.ui.textMuted,
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.shortName}</span>
              </button>
            );
          })}

          {/* 若当前打开的是未置顶工具，在末尾展示临时芯片，支持随手点 ★ 置顶 */}
          {!launcherOpen && !isCurrentPinned && (
            <div
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
              style={{
                backgroundColor: theme.ui.accentSoft,
                color: theme.ui.accent,
              }}
            >
              <activeDef.icon className="h-3.5 w-3.5" />
              <span>{activeDef.shortName}</span>
              <button
                type="button"
                title="置顶到常用工具栏"
                onClick={() => togglePinnedTool(activeDef.id)}
                className="ml-0.5 rounded p-0.5 opacity-75 transition hover:bg-white/15 hover:opacity-100"
              >
                <Star className="h-3 w-3" />
              </button>
            </div>
          )}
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

      {/* 主区域：全部工具启动器 或 当前激活工具工作区 */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {launcherOpen ? (
          <div className="space-y-3.5 text-xs">
            {/* 模糊搜索框 */}
            <div
              className="flex items-center gap-2 rounded-xl px-3 py-2"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <Search className="h-3.5 w-3.5 shrink-0 opacity-55" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filteredTools.length > 0) {
                    setActiveTab(filteredTools[0].id);
                  }
                }}
                placeholder={`搜索全部 ${TOOL_REGISTRY.length} 个工具（如 端口 / dns / jwt / diff / cron / 汇率 / 个税 / 免签）...`}
                className="w-full bg-transparent text-xs outline-none placeholder:opacity-45"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="opacity-60 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* 分类筛选胶囊 */}
            <div className="flex items-center justify-between gap-2">
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                {TOOL_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition"
                      style={{
                        backgroundColor: active
                          ? theme.ui.accentSoft
                          : theme.ui.elevatedBg,
                        color: active ? theme.ui.accent : theme.ui.textMuted,
                        border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
              <span className="shrink-0 text-[10px] opacity-55">
                点 ★ 置顶到顶栏（已置顶 {pinnedIds.length}/5）
              </span>
            </div>

            {/* 2 列工具卡片宫格 */}
            {filteredTools.length === 0 ? (
              <div className="py-12 text-center opacity-55">
                没有匹配的工具，试试输入英文缩写或中文关键词
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {filteredTools.map((tool) => {
                  const Icon = tool.icon;
                  const pinned = pinnedIds.includes(tool.id);
                  const isActive = activeTab === tool.id;
                  return (
                    <div
                      key={tool.id}
                      onClick={() => setActiveTab(tool.id)}
                      className="group flex cursor-pointer flex-col justify-between gap-2 rounded-xl p-3 transition hover:brightness-110"
                      style={{
                        backgroundColor: theme.ui.elevatedBg,
                        border: `1px solid ${isActive ? theme.ui.accent : theme.ui.border}`,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                            style={{
                              backgroundColor: theme.ui.accentSoft,
                              color: theme.ui.accent,
                            }}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-semibold">
                              {tool.name}
                            </div>
                            <div className="text-[10px] opacity-55">
                              {tool.category}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          title={pinned ? "取消顶栏置顶" : "置顶到顶栏（最多 5 个）"}
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePinnedTool(tool.id);
                          }}
                          className="shrink-0 rounded p-1 transition hover:bg-white/10"
                          style={{
                            color: pinned ? "#fbbf24" : theme.ui.textMuted,
                          }}
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            fill={pinned ? "#fbbf24" : "none"}
                          />
                        </button>
                      </div>

                      <div className="line-clamp-2 text-[11px] leading-relaxed opacity-70">
                        {tool.description}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {activeTab === "bin" && <BinTool theme={theme} />}
            {activeTab === "ip" && <IpPurityTool theme={theme} />}
            {activeTab === "json" && (
              <JsonTool theme={theme} isWide={isWide || width >= 660} />
            )}
            {activeTab === "whois" && <WhoisTool theme={theme} />}
            {activeTab === "timestamp" && <TimestampTool theme={theme} />}
            {activeTab === "url" && <UrlTool theme={theme} />}
            {activeTab === "base64" && <Base64Tool theme={theme} />}
            {activeTab === "tax" && <TaxTool theme={theme} />}
            {activeTab === "fx" && <FxTool theme={theme} />}
            {activeTab === "clock" && <WorldClockTool theme={theme} />}
            {activeTab === "visa" && <VisaTool theme={theme} />}
            {activeTab === "ports" && <PortsTool theme={theme} />}
            {activeTab === "dns" && <DnsTlsTool theme={theme} />}
            {activeTab === "jwt" && <JwtTool theme={theme} />}
            {activeTab === "diff" && <DiffTool theme={theme} />}
            {activeTab === "cron" && <CronTool theme={theme} />}
            {activeTab === "crypto" && <CryptoTool theme={theme} />}
            {activeTab === "regex" && <RegexTool theme={theme} />}
            {activeTab === "loan" && <LoanTool theme={theme} />}
            {activeTab === "cidr" && <CidrTool theme={theme} />}
          </>
        )}
      </div>
    </aside>
  );
}
