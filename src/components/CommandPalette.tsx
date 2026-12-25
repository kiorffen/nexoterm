import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { getAllThemes, resolveTheme } from "../themes/presets";
import { TOOL_REGISTRY } from "./tools/toolRegistry";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type { CommandItem } from "../types/terminal";

export function CommandPalette() {
  const open = useWorkspaceStore((s) => s.commandPaletteOpen);
  const setOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const settings = useWorkspaceStore((s) => s.settings);
  const systemInfo = useWorkspaceStore((s) => s.systemInfo);
  const activeTabId = useWorkspaceStore((s) => s.activeTabId);
  const tabs = useWorkspaceStore((s) => s.tabs);

  const createTab = useWorkspaceStore((s) => s.createTab);
  const closeTab = useWorkspaceStore((s) => s.closeTab);
  const splitActivePane = useWorkspaceStore((s) => s.splitActivePane);
  const closePane = useWorkspaceStore((s) => s.closePane);
  const focusNextPane = useWorkspaceStore((s) => s.focusNextPane);
  const updateSettings = useWorkspaceStore((s) => s.updateSettings);
  const setSettingsOpen = useWorkspaceStore((s) => s.setSettingsOpen);
  const openTool = useWorkspaceStore((s) => s.openTool);
  const toggleFileExplorer = useWorkspaceStore((s) => s.toggleFileExplorer);
  const toggleEditor = useWorkspaceStore((s) => s.toggleEditor);
  const createEditorTab = useWorkspaceStore((s) => s.createEditorTab);
  const restoreClosedEditorTab = useWorkspaceStore(
    (s) => s.restoreClosedEditorTab,
  );
  const writeToActiveTerminal = useWorkspaceStore((s) => s.writeToActiveTerminal);
  const triggerSearchInActivePane = useWorkspaceStore(
    (s) => s.triggerSearchInActivePane,
  );

  const theme = resolveTheme(settings.themeId, settings.customThemes);
  const isMac = systemInfo.platform === "macos";

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId);

  // 可扩展命令列表（后续插件系统可直接往此处注册自定义命令）
  const commands = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: "tab.new",
        title: "新建终端标签页",
        category: "标签页",
        shortcut: isMac ? "⌘T" : "Ctrl+Shift+T",
        keywords: ["new", "tab", "shell"],
        run: () => createTab(),
      },
      {
        id: "editor.toggle",
        title: "展开 / 收起底部多标签文本编辑器",
        category: "编辑器",
        shortcut: isMac ? "⌘⇧E" : "Ctrl+Shift+E",
        keywords: ["editor", "sublime", "text", "note", "draft", "文本", "草稿", "编辑器"],
        run: () => toggleEditor(),
      },
      {
        id: "editor.new.draft",
        title: "编辑器：新建草稿标签页（自动保存 / 崩溃恢复）",
        category: "编辑器",
        keywords: ["new", "draft", "sublime", "scratchpad", "新建草稿"],
        run: () => createEditorTab(),
      },
      {
        id: "editor.restore.closed",
        title: "编辑器：恢复最近关闭的有内容草稿",
        category: "编辑器",
        shortcut: isMac ? "⌘⇧T" : "Ctrl+Shift+T",
        keywords: ["restore", "reopen", "closed", "undo", "history", "恢复", "最近关闭", "回收站"],
        run: () => {
          restoreClosedEditorTab();
        },
      },
      {
        id: "pane.split.vertical",
        title: "向右垂直分屏",
        category: "分屏",
        shortcut: isMac ? "⌘D" : "Ctrl+Shift+D",
        keywords: ["split", "right", "vertical"],
        run: () => splitActivePane("vertical"),
      },
      {
        id: "pane.split.horizontal",
        title: "向下水平分屏",
        category: "分屏",
        shortcut: isMac ? "⌘⇧D" : "Ctrl+Alt+D",
        keywords: ["split", "down", "horizontal"],
        run: () => splitActivePane("horizontal"),
      },
      {
        id: "pane.focus.next",
        title: "切换至下一个分屏面板",
        category: "分屏",
        shortcut: isMac ? "⌘]" : "Ctrl+Shift+]",
        keywords: ["focus", "next", "pane"],
        run: () => focusNextPane(1),
      },
      {
        id: "pane.close",
        title: "关闭当前分屏面板",
        category: "分屏",
        shortcut: isMac ? "⌘W" : "Ctrl+Shift+W",
        keywords: ["close", "pane"],
        run: () => {
          if (activeTab) closePane(activeTab.id, activeTab.activePaneId);
        },
      },
      {
        id: "tab.close",
        title: "关闭当前标签页",
        category: "标签页",
        keywords: ["close", "tab"],
        run: () => closeTab(activeTabId),
      },
      {
        id: "terminal.search",
        title: "在当前终端输出中搜索",
        category: "终端",
        shortcut: isMac ? "⌘F" : "Ctrl+Shift+F",
        keywords: ["find", "search"],
        run: () => triggerSearchInActivePane(),
      },
      {
        id: "font.increase",
        title: "放大终端字号",
        category: "视图",
        shortcut: isMac ? "⌘+" : "Ctrl+Shift++",
        keywords: ["zoom", "font", "bigger"],
        run: () =>
          updateSettings({ fontSize: Math.min(26, settings.fontSize + 1) }),
      },
      {
        id: "font.decrease",
        title: "缩小终端字号",
        category: "视图",
        shortcut: isMac ? "⌘-" : "Ctrl+Shift+-",
        keywords: ["zoom", "font", "smaller"],
        run: () =>
          updateSettings({ fontSize: Math.max(10, settings.fontSize - 1) }),
      },
      {
        id: "font.reset",
        title: "重置终端字号 (13px)",
        category: "视图",
        shortcut: isMac ? "⌘0" : "Ctrl+Shift+0",
        keywords: ["zoom", "font", "reset"],
        run: () => updateSettings({ fontSize: 13 }),
      },
      {
        id: "cursor.block",
        title: "切换光标样式：方块 (Block)",
        category: "外观",
        keywords: ["cursor", "block", "方块", "光标"],
        run: () => updateSettings({ cursorStyle: "block" }),
      },
      {
        id: "cursor.bar",
        title: "切换光标样式：竖线 (Bar)",
        category: "外观",
        keywords: ["cursor", "bar", "竖线", "光标"],
        run: () => updateSettings({ cursorStyle: "bar" }),
      },
      {
        id: "cursor.underline",
        title: "切换光标样式：下划线 (Underline)",
        category: "外观",
        keywords: ["cursor", "underline", "下划线", "光标"],
        run: () => updateSettings({ cursorStyle: "underline" }),
      },
      {
        id: "files.toggle",
        title: "打开 / 关闭文件管理器",
        category: "文件",
        shortcut: isMac ? "⌘E" : "Ctrl+E",
        keywords: ["file", "explorer", "finder", "dir", "folder", "文件", "目录"],
        run: () => toggleFileExplorer(),
      },
      ...TOOL_REGISTRY.map((tool, index) => ({
        id: `tools.${tool.id}`,
        title: `打开工具箱：${tool.name}`,
        category: `工具 · ${tool.category}`,
        shortcut: index === 0 ? (isMac ? "⌘J" : "Ctrl+J") : undefined,
        keywords: ["tools", tool.category, ...tool.keywords],
        run: () => openTool(tool.id),
      })),
      {
        id: "settings.open",
        title: "打开偏好设置",
        category: "系统",
        shortcut: isMac ? "⌘," : "Ctrl+,",
        keywords: ["settings", "preferences", "config"],
        run: () => setSettingsOpen(true),
      },
    ];

    const pinnedDirCommands: CommandItem[] = (settings.pinnedDirs || []).map(
      (dir) => {
        const name = dir.split(/[\\/]/).filter(Boolean).pop() || dir;
        return {
          id: `cd.${dir}`,
          title: `终端切换至收藏目录：${name} (${dir})`,
          category: "收藏目录",
          keywords: ["cd", "dir", "bookmark", name.toLowerCase(), dir.toLowerCase()],
          run: () => {
            const safe = dir.replace(/'/g, "'\\''");
            void writeToActiveTerminal(`cd '${safe}'\r`);
          },
        };
      },
    );

    const themeCommands: CommandItem[] = getAllThemes(
      settings.customThemes,
    ).map((preset) => ({
      id: `theme.${preset.id}`,
      title: `切换配色主题：${preset.name}`,
      category: "主题",
      keywords: ["theme", "color", preset.name.toLowerCase()],
      run: () => updateSettings({ themeId: preset.id }),
    }));

    return [...base, ...pinnedDirCommands, ...themeCommands];
  }, [
    isMac,
    createTab,
    splitActivePane,
    focusNextPane,
    activeTab,
    closePane,
    closeTab,
    activeTabId,
    triggerSearchInActivePane,
    updateSettings,
    settings.fontSize,
    settings.customThemes,
    settings.pinnedDirs,
    openTool,
    toggleFileExplorer,
    toggleEditor,
    createEditorTab,
    restoreClosedEditorTab,
    writeToActiveTerminal,
    setSettingsOpen,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) =>
        cmd.title.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q) ||
        cmd.keywords?.some((kw) => kw.includes(q)),
    );
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const execute = (item: CommandItem | undefined) => {
    if (!item) return;
    setOpen(false);
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 pt-[14vh] backdrop-blur-[2px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl shadow-2xl"
        style={{
          backgroundColor: theme.ui.surfaceBg,
          border: `1px solid ${theme.ui.border}`,
          color: theme.ui.textPrimary,
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2.5 px-3.5 py-3"
          style={{ borderBottom: `1px solid ${theme.ui.border}` }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: theme.ui.accent }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((i) =>
                  filtered.length ? (i + 1) % filtered.length : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((i) =>
                  filtered.length ? (i - 1 + filtered.length) % filtered.length : 0,
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                execute(filtered[selectedIndex]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
              }
            }}
            placeholder="输入命令名称、主题或快捷键关键词..."
            className="w-full bg-transparent text-sm outline-none placeholder:opacity-50"
          />
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] opacity-70">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs opacity-55">
              没有找到匹配的命令
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => execute(item)}
                  className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition"
                  style={{
                    backgroundColor: selected
                      ? theme.ui.accentSoft
                      : "transparent",
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: theme.ui.elevatedBg,
                        color: theme.ui.textMuted,
                      }}
                    >
                      {item.category}
                    </span>
                    <span className="font-medium">{item.title}</span>
                  </div>
                  {item.shortcut && (
                    <kbd
                      className="rounded px-1.5 py-0.5 text-[10px]"
                      style={{
                        backgroundColor: theme.ui.elevatedBg,
                        color: theme.ui.textMuted,
                      }}
                    >
                      {item.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
