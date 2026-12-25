import { useEffect } from "react";
import { BottomEditor } from "./components/BottomEditor";
import { CommandPalette } from "./components/CommandPalette";
import { FileExplorer } from "./components/FileExplorer";
import { SettingsModal } from "./components/SettingsModal";
import { SplitPaneContainer } from "./components/SplitPaneContainer";
import { StatusBar } from "./components/StatusBar";
import { TitleBar } from "./components/TitleBar";
import { ToolsDrawer } from "./components/tools/ToolsDrawer";
import { resolveTheme } from "./themes/presets";
import { collectLeafPanes, useWorkspaceStore } from "./store/useWorkspaceStore";

export default function App() {
  const bootstrap = useWorkspaceStore((s) => s.bootstrap);
  const systemInfo = useWorkspaceStore((s) => s.systemInfo);
  const settings = useWorkspaceStore((s) => s.settings);
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeTabId = useWorkspaceStore((s) => s.activeTabId);

  const createTab = useWorkspaceStore((s) => s.createTab);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const splitActivePane = useWorkspaceStore((s) => s.splitActivePane);
  const closePane = useWorkspaceStore((s) => s.closePane);
  const focusNextPane = useWorkspaceStore((s) => s.focusNextPane);
  const updateSettings = useWorkspaceStore((s) => s.updateSettings);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const setSettingsOpen = useWorkspaceStore((s) => s.setSettingsOpen);
  const toggleTools = useWorkspaceStore((s) => s.toggleTools);
  const toggleFileExplorer = useWorkspaceStore((s) => s.toggleFileExplorer);
  const toggleEditor = useWorkspaceStore((s) => s.toggleEditor);
  const closeEditorTab = useWorkspaceStore((s) => s.closeEditorTab);
  const restoreClosedEditorTab = useWorkspaceStore(
    (s) => s.restoreClosedEditorTab,
  );
  const triggerSearchInActivePane = useWorkspaceStore(
    (s) => s.triggerSearchInActivePane,
  );

  const theme = resolveTheme(settings.themeId, settings.customThemes);

  // 同步文档根背景色，避免窗口快速拉大瞬间露出深色底缝
  useEffect(() => {
    document.documentElement.style.backgroundColor = theme.ui.appBg;
    document.body.style.backgroundColor = theme.ui.appBg;
  }, [theme.ui.appBg]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // 全局应用级快捷键绑定（自动适配 macOS ⌘ 与 Windows/Linux Ctrl+Shift）
  useEffect(() => {
    const isMac = systemInfo.platform === "macos";

    const handleKeyDown = (e: KeyboardEvent) => {
      const primary = isMac ? e.metaKey : e.ctrlKey && e.shiftKey;
      const key = e.key.toLowerCase();

      if (isMac && e.metaKey && e.shiftKey && key === "t") {
        e.preventDefault();
        restoreClosedEditorTab();
        return;
      }

      if (primary && !e.shiftKey && key === "t") {
        e.preventDefault();
        createTab();
        return;
      }

      if (primary && !e.shiftKey && key === "w") {
        e.preventDefault();
        const inEditor = Boolean(
          document.activeElement?.closest("[data-bottom-editor='true']"),
        );
        const state = useWorkspaceStore.getState();
        if (inEditor && state.editorSession.isOpen) {
          closeEditorTab(state.editorSession.activeTabId);
          return;
        }
        const tab = state.tabs.find((t) => t.id === state.activeTabId);
        if (tab) closePane(tab.id, tab.activePaneId);
        return;
      }

      if (isMac && e.metaKey && key === "d") {
        e.preventDefault();
        splitActivePane(e.shiftKey ? "horizontal" : "vertical");
        return;
      }

      if (!isMac && e.ctrlKey && e.shiftKey && key === "d") {
        e.preventDefault();
        splitActivePane("vertical");
        return;
      }

      if (!isMac && e.ctrlKey && e.altKey && key === "d") {
        e.preventDefault();
        splitActivePane("horizontal");
        return;
      }

      if ((isMac ? e.metaKey : e.ctrlKey) && key === "k") {
        e.preventDefault();
        const isOpen = useWorkspaceStore.getState().commandPaletteOpen;
        setCommandPaletteOpen(!isOpen);
        return;
      }

      if ((isMac ? e.metaKey : e.ctrlKey) && key === "j") {
        e.preventDefault();
        toggleTools();
        return;
      }

      if ((isMac ? e.metaKey : e.ctrlKey) && key === "e") {
        e.preventDefault();
        if (e.shiftKey) {
          toggleEditor();
        } else {
          toggleFileExplorer();
        }
        return;
      }

      if (primary && key === "p") {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }

      if (primary && key === "f") {
        e.preventDefault();
        triggerSearchInActivePane();
        return;
      }

      if ((isMac ? e.metaKey : e.ctrlKey) && key === ",") {
        e.preventDefault();
        const isOpen = useWorkspaceStore.getState().settingsOpen;
        setSettingsOpen(!isOpen);
        return;
      }

      if (primary && (key === "=" || key === "+")) {
        e.preventDefault();
        const cur = useWorkspaceStore.getState().settings.fontSize;
        updateSettings({ fontSize: Math.min(26, cur + 1) });
        return;
      }

      if (primary && key === "-") {
        e.preventDefault();
        const cur = useWorkspaceStore.getState().settings.fontSize;
        updateSettings({ fontSize: Math.max(10, cur - 1) });
        return;
      }

      if (primary && key === "0") {
        e.preventDefault();
        updateSettings({ fontSize: 13 });
        return;
      }

      if (primary && key === "]") {
        e.preventDefault();
        focusNextPane(1);
        return;
      }

      if (primary && key === "[") {
        e.preventDefault();
        focusNextPane(-1);
        return;
      }

      // Cmd+1 ~ Cmd+9 快速切换标签页
      if (isMac && e.metaKey && !e.shiftKey && key >= "1" && key <= "9") {
        const idx = Number(key) - 1;
        const currentTabs = useWorkspaceStore.getState().tabs;
        if (idx < currentTabs.length) {
          e.preventDefault();
          setActiveTab(currentTabs[idx].id);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    systemInfo.platform,
    createTab,
    closePane,
    splitActivePane,
    setCommandPaletteOpen,
    toggleTools,
    toggleFileExplorer,
    toggleEditor,
    closeEditorTab,
    restoreClosedEditorTab,
    triggerSearchInActivePane,
    setSettingsOpen,
    updateSettings,
    focusNextPane,
    setActiveTab,
  ]);

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{
        backgroundColor: theme.ui.appBg,
        color: theme.ui.textPrimary,
      }}
    >
      <TitleBar />

      {/* 主工作区：左侧文件管理器 + 中间多标签终端 + 右侧可拉伸 Tools 抽屉 */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <FileExplorer />
        <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          {tabs.map((tab) => {
            const isVisible = tab.id === activeTabId;
            const totalPaneCount = collectLeafPanes(tab.root).length;

            return (
              <div
                key={tab.id}
                className="absolute inset-0"
                style={{
                  visibility: isVisible ? "visible" : "hidden",
                  zIndex: isVisible ? 1 : 0,
                  pointerEvents: isVisible ? "auto" : "none",
                }}
              >
                <SplitPaneContainer
                  tabId={tab.id}
                  node={tab.root}
                  activePaneId={tab.activePaneId}
                  isTabVisible={isVisible}
                  totalPaneCount={totalPaneCount}
                />
              </div>
            );
          })}
        </main>

        <ToolsDrawer />
      </div>

      {/* 方案 A：全宽底部多标签文本编辑器（Sublime Hot Exit 风格，与左右抽屉互不冲突） */}
      <BottomEditor />

      <StatusBar />
      <CommandPalette />
      <SettingsModal />
    </div>
  );
}
