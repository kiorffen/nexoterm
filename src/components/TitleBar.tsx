import type React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Columns2,
  Command,
  FileCode2,
  FolderOpen,
  Plus,
  Rows2,
  Search,
  Settings,
  Terminal as TerminalIcon,
  Wrench,
  X,
} from "lucide-react";
import { isTauriRuntime } from "../core/sessionBridge";
import { resolveTheme } from "../themes/presets";
import { collectLeafPanes, useWorkspaceStore } from "../store/useWorkspaceStore";

export function TitleBar() {
  const systemInfo = useWorkspaceStore((s) => s.systemInfo);
  const settings = useWorkspaceStore((s) => s.settings);
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeTabId = useWorkspaceStore((s) => s.activeTabId);
  const toolsOpen = useWorkspaceStore((s) => s.toolsOpen);
  const fileExplorerOpen = useWorkspaceStore((s) => s.fileExplorerOpen);
  const editorOpen = useWorkspaceStore((s) => s.editorSession.isOpen);

  const createTab = useWorkspaceStore((s) => s.createTab);
  const closeTab = useWorkspaceStore((s) => s.closeTab);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const splitActivePane = useWorkspaceStore((s) => s.splitActivePane);
  const toggleTools = useWorkspaceStore((s) => s.toggleTools);
  const toggleFileExplorer = useWorkspaceStore((s) => s.toggleFileExplorer);
  const toggleEditor = useWorkspaceStore((s) => s.toggleEditor);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const setSettingsOpen = useWorkspaceStore((s) => s.setSettingsOpen);
  const triggerSearchInActivePane = useWorkspaceStore(
    (s) => s.triggerSearchInActivePane,
  );

  const theme = resolveTheme(settings.themeId, settings.customThemes);
  const isMac = systemInfo.platform === "macos";
  const modKey = isMac ? "⌘" : "Ctrl+Shift+";

  // 标题栏任意空白区域均支持原生窗口拖拽与双击最大化/还原
  const handleTitleBarMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (e.button !== 0 || !isTauriRuntime()) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, a, [data-no-drag="true"]')) {
      return;
    }
    e.preventDefault();
    const appWindow = getCurrentWindow();
    if (e.detail === 2) {
      void appWindow.toggleMaximize();
    } else {
      void appWindow.startDragging();
    }
  };

  return (
    <header
      data-tauri-drag-region
      onMouseDown={handleTitleBarMouseDown}
      className={`flex h-10 shrink-0 items-center justify-between gap-2 pr-2.5 select-none ${
        isMac ? "pl-[78px]" : "pl-3"
      }`}
      style={{
        backgroundColor: theme.ui.titlebarBg,
        borderBottom: `1px solid ${theme.ui.border}`,
        color: theme.ui.textPrimary,
      }}
    >
      {/* 左侧标签栏与弹性可拖拽空白区 */}
      <div
        data-tauri-drag-region
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 overflow-hidden"
      >
        {isMac ? (
          /* macOS 交通灯右侧仅保留极克制的细分割线，避免与 Logo/文字视觉拥挤 */
          <div
            data-tauri-drag-region
            className="mr-1 h-4 w-[1px] shrink-0"
            style={{ backgroundColor: theme.ui.border }}
          />
        ) : (
          <div
            data-tauri-drag-region
            className="mr-1 flex shrink-0 items-center gap-1.5 opacity-90"
          >
            <img
              src="/logo.png"
              alt="NexoTerm"
              className="h-5 w-5 rounded-[5px] object-cover shadow-sm"
              draggable={false}
            />
            <span className="hidden text-xs font-semibold tracking-tight sm:inline">
              NexoTerm
            </span>
          </div>
        )}

        {/* 可滚动标签条 */}
        <div
          data-tauri-drag-region
          className="no-scrollbar flex h-full min-w-0 items-center gap-1 overflow-x-auto"
        >
          {tabs.map((tab, index) => {
            const active = tab.id === activeTabId;
            const paneCount = collectLeafPanes(tab.root).length;

            return (
              <div
                key={tab.id}
                data-no-drag="true"
                onClick={() => setActiveTab(tab.id)}
                className="group relative flex h-7 max-w-[190px] min-w-[104px] cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs transition-all"
                style={{
                  backgroundColor: active ? theme.ui.elevatedBg : "transparent",
                  color: active ? theme.ui.textPrimary : theme.ui.textMuted,
                  border: active
                    ? `1px solid ${theme.ui.border}`
                    : "1px solid transparent",
                }}
              >
                {active && (
                  <span
                    className="absolute inset-x-2 bottom-0 h-[1.5px] rounded-full"
                    style={{ backgroundColor: theme.ui.accent }}
                  />
                )}
                <TerminalIcon
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: active ? theme.ui.accent : theme.ui.textMuted }}
                />
                <span className="truncate font-medium">
                  {tab.customTitle || tab.title}
                </span>
                {paneCount > 1 && (
                  <span
                    className="shrink-0 rounded px-1 text-[10px] font-medium"
                    style={{
                      backgroundColor: theme.ui.accentSoft,
                      color: theme.ui.accent,
                    }}
                  >
                    {paneCount}
                  </span>
                )}
                <span className="ml-auto hidden text-[10px] opacity-40 group-hover:hidden md:inline">
                  {index < 9 ? `${isMac ? "⌘" : ""}${index + 1}` : ""}
                </span>
                <button
                  type="button"
                  title="关闭标签页"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  className={`ml-auto rounded p-0.5 transition hover:bg-white/10 ${
                    active ? "opacity-65 hover:opacity-100" : "opacity-0 group-hover:opacity-75"
                  }`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            data-no-drag="true"
            title={`新建终端标签 (${modKey}T)`}
            onClick={() => createTab()}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* 右侧大块弹性拖拽区 */}
        <div
          data-tauri-drag-region
          className="h-full min-w-[32px] flex-1 cursor-default"
        />
      </div>

      {/* 右侧快捷工具栏 */}
      <div className="flex shrink-0 items-center gap-1" data-no-drag="true">
        <button
          type="button"
          title={`向右分屏 (${modKey}D)`}
          onClick={() => splitActivePane("vertical")}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Columns2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title={`向下分屏 (${isMac ? "⌘⇧D" : "Ctrl+Alt+D"})`}
          onClick={() => splitActivePane("horizontal")}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Rows2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title={`终端内搜索 (${modKey}F)`}
          onClick={triggerSearchInActivePane}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Search className="h-3.5 w-3.5" />
        </button>

        <div
          className="mx-1 h-3.5 w-[1px]"
          style={{ backgroundColor: theme.ui.border }}
        />

        <button
          type="button"
          title={`文件管理器 (${isMac ? "⌘E" : "Ctrl+E"})`}
          onClick={toggleFileExplorer}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{
            backgroundColor: fileExplorerOpen ? theme.ui.accentSoft : "transparent",
            color: fileExplorerOpen ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <FolderOpen className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={`底部文本编辑器 (${isMac ? "⌘⇧E" : "Ctrl+Shift+E"})`}
          onClick={toggleEditor}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{
            backgroundColor: editorOpen ? theme.ui.accentSoft : "transparent",
            color: editorOpen ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <FileCode2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={`开发者工具箱 (${isMac ? "⌘J" : "Ctrl+J"})`}
          onClick={toggleTools}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{
            backgroundColor: toolsOpen ? theme.ui.accentSoft : "transparent",
            color: toolsOpen ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <Wrench className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={`命令面板 (${isMac ? "⌘K" : "Ctrl+K"})`}
          onClick={() => setCommandPaletteOpen(true)}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Command className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={`偏好设置 (${modKey},)`}
          onClick={() => setSettingsOpen(true)}
          className="rounded-md p-1.5 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
