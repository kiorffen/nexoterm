import { Cpu, Palette, Terminal } from "lucide-react";
import { resolveTheme } from "../themes/presets";
import { findLeafPane, useWorkspaceStore } from "../store/useWorkspaceStore";

export function StatusBar() {
  const settings = useWorkspaceStore((s) => s.settings);
  const systemInfo = useWorkspaceStore((s) => s.systemInfo);
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeTabId = useWorkspaceStore((s) => s.activeTabId);
  const setSettingsOpen = useWorkspaceStore((s) => s.setSettingsOpen);

  const theme = resolveTheme(settings.themeId, settings.customThemes);
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const activePane = activeTab
    ? findLeafPane(activeTab.root, activeTab.activePaneId)
    : null;

  const statusColor =
    activePane?.status === "running"
      ? "#34d399"
      : activePane?.status === "connecting"
        ? "#fbbf24"
        : "#f87171";

  const statusText =
    activePane?.status === "running"
      ? "运行中"
      : activePane?.status === "connecting"
        ? "连接中"
        : activePane?.status === "exited"
          ? "已退出"
          : "异常";

  return (
    <footer
      className="flex h-6 shrink-0 items-center justify-between px-3 text-[11px] select-none"
      style={{
        backgroundColor: theme.ui.titlebarBg,
        borderTop: `1px solid ${theme.ui.border}`,
        color: theme.ui.textMuted,
      }}
    >
      <div className="flex items-center gap-3 overflow-hidden">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: statusColor }}
          />
          <span>{statusText}</span>
        </span>
        <span className="inline-flex items-center gap-1 truncate">
          <Terminal className="h-3 w-3 opacity-70" />
          <span className="truncate">
            {activePane?.shell || systemInfo.defaultShell}
          </span>
        </span>
        {activePane?.cols && activePane?.rows && (
          <span className="hidden opacity-75 sm:inline">
            {activePane.cols} × {activePane.rows}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-1 opacity-75 md:inline-flex">
          <Cpu className="h-3 w-3" />
          {settings.useWebgl ? "WebGL" : "Canvas"} · {settings.fontSize}px
        </span>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="inline-flex items-center gap-1 transition hover:opacity-100"
          style={{ color: theme.ui.accent }}
        >
          <Palette className="h-3 w-3" />
          <span>{theme.name}</span>
        </button>
      </div>
    </footer>
  );
}
