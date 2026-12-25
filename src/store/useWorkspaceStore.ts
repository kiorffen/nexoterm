import { create } from "zustand";
import {
  DEFAULT_EDITOR_SESSION,
  DEFAULT_SETTINGS,
  sessionBridge,
} from "../core/sessionBridge";
import type {
  AppSettings,
  ClosedEditorTab,
  EditorLanguageId,
  EditorSessionState,
  EditorTabSnapshot,
  PaneNode,
  SplitDirection,
  SystemInfo,
  TabItem,
  TerminalTheme,
  ToolTabId,
} from "../types/terminal";

/** 复用当前未占用的最小未命名编号（未命名-1、未命名-2...），避免关闭后无限累加 */
function nextAvailableUntitledTitle(tabs: EditorTabSnapshot[]): string {
  const used = new Set(tabs.map((t) => t.title));
  let n = 1;
  while (used.has(`未命名-${n}`)) {
    n += 1;
  }
  return `未命名-${n}`;
}

let editorSaveTimer: number | null = null;

function scheduleEditorPersist(
  session: EditorSessionState,
  onSaved: (ts: number) => void,
  immediate = false,
) {
  if (editorSaveTimer !== null) {
    window.clearTimeout(editorSaveTimer);
    editorSaveTimer = null;
  }
  const run = () => {
    void sessionBridge.saveEditorSession(session).then(() => {
      onSaved(Date.now());
    });
  };
  if (immediate) {
    run();
  } else {
    editorSaveTimer = window.setTimeout(run, 350);
  }
}

let idSeq = 0;

function createId(prefix: string): string {
  idSeq += 1;
  const seq = String(idSeq).padStart(5, "0");
  return `${prefix}-${seq}-${crypto.randomUUID().slice(0, 6)}`;
}

function createLeafPane(
  title = "Shell",
  initialCwd?: string,
): Extract<PaneNode, { type: "leaf" }> {
  return {
    type: "leaf",
    id: createId("pane"),
    title,
    initialCwd,
    status: "connecting",
  };
}

function createInitialTab(title = "Shell", initialCwd?: string): TabItem {
  const leaf = createLeafPane(title, initialCwd);
  return {
    id: createId("tab"),
    title,
    root: leaf,
    activePaneId: leaf.id,
    createdAt: Date.now(),
  };
}

/** 在分屏树中查找某个叶子节点 */
export function findLeafPane(
  node: PaneNode,
  paneId: string,
): Extract<PaneNode, { type: "leaf" }> | null {
  if (node.type === "leaf") {
    return node.id === paneId ? node : null;
  }
  return findLeafPane(node.first, paneId) ?? findLeafPane(node.second, paneId);
}

/** 收集分屏树中所有叶子节点（按从左到右、从上到下顺序） */
export function collectLeafPanes(node: PaneNode): Extract<PaneNode, { type: "leaf" }>[] {
  if (node.type === "leaf") return [node];
  return [...collectLeafPanes(node.first), ...collectLeafPanes(node.second)];
}

/** 递归更新分屏树中指定叶子节点的字段 */
function updateLeafInTree(
  node: PaneNode,
  paneId: string,
  updater: (leaf: Extract<PaneNode, { type: "leaf" }>) => Extract<PaneNode, { type: "leaf" }>,
): PaneNode {
  if (node.type === "leaf") {
    return node.id === paneId ? updater(node) : node;
  }
  return {
    ...node,
    first: updateLeafInTree(node.first, paneId, updater),
    second: updateLeafInTree(node.second, paneId, updater),
  };
}

/** 在指定叶子节点位置执行分屏 */
function splitLeafInTree(
  node: PaneNode,
  targetPaneId: string,
  direction: SplitDirection,
  newLeaf: Extract<PaneNode, { type: "leaf" }>,
): PaneNode {
  if (node.type === "leaf") {
    if (node.id !== targetPaneId) return node;
    return {
      type: "split",
      id: createId("split"),
      direction,
      ratio: 0.5,
      first: node,
      second: newLeaf,
    };
  }
  return {
    ...node,
    first: splitLeafInTree(node.first, targetPaneId, direction, newLeaf),
    second: splitLeafInTree(node.second, targetPaneId, direction, newLeaf),
  };
}

/** 从分屏树中移除指定叶子节点，并自动坍缩其父分屏容器 */
function removeLeafFromTree(node: PaneNode, targetPaneId: string): PaneNode | null {
  if (node.type === "leaf") {
    return node.id === targetPaneId ? null : node;
  }
  const first = removeLeafFromTree(node.first, targetPaneId);
  const second = removeLeafFromTree(node.second, targetPaneId);
  if (!first && !second) return null;
  if (!first) return second;
  if (!second) return first;
  return { ...node, first, second };
}

/** 更新指定分屏容器的拖拽比例 */
function updateSplitRatioInTree(node: PaneNode, splitId: string, ratio: number): PaneNode {
  if (node.type === "leaf") return node;
  const clamped = Math.min(0.85, Math.max(0.15, ratio));
  if (node.id === splitId) {
    return { ...node, ratio: clamped };
  }
  return {
    ...node,
    first: updateSplitRatioInTree(node.first, splitId, ratio),
    second: updateSplitRatioInTree(node.second, splitId, ratio),
  };
}

interface WorkspaceState {
  systemInfo: SystemInfo;
  settings: AppSettings;
  tabs: TabItem[];
  activeTabId: string;
  commandPaletteOpen: boolean;
  settingsOpen: boolean;
  toolsOpen: boolean;
  toolsLauncherOpen: boolean;
  activeToolTab: ToolTabId;
  fileExplorerOpen: boolean;
  editorSession: EditorSessionState;
  editorSaving: boolean;
  editorLastSavedAt: number | null;
  editorUndoToast: { historyId: string; title: string } | null;
  pendingJsonPayload: string | null;
  searchTriggerCounter: number;

  bootstrap: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  saveCustomTheme: (theme: TerminalTheme, applyNow?: boolean) => void;
  deleteCustomTheme: (themeId: string) => void;
  togglePinnedDir: (dir: string) => void;
  togglePinnedTool: (toolId: ToolTabId) => void;
  setWorldClockCities: (cities: string[]) => void;
  updateWorldClockSlot: (index: number, tzId: string) => void;

  createTab: (initialCwd?: string) => void;
  getActiveSessionId: () => string | null;
  writeToActiveTerminal: (text: string) => Promise<boolean>;
  closeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  setActivePane: (tabId: string, paneId: string) => void;
  splitActivePane: (direction: SplitDirection, paneId?: string) => void;
  closePane: (tabId: string, paneId: string) => void;
  focusNextPane: (delta: 1 | -1) => void;
  updateSplitRatio: (tabId: string, splitId: string, ratio: number) => void;
  updatePaneMeta: (
    tabId: string,
    paneId: string,
    patch: Partial<Omit<Extract<PaneNode, { type: "leaf" }>, "type" | "id">>,
  ) => void;

  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setToolsOpen: (open: boolean) => void;
  setToolsLauncherOpen: (open: boolean) => void;
  toggleTools: () => void;
  openTool: (tab: ToolTabId) => void;
  setActiveToolTab: (tab: ToolTabId) => void;
  setFileExplorerOpen: (open: boolean) => void;
  toggleFileExplorer: () => void;

  setEditorOpen: (open: boolean) => void;
  toggleEditor: () => void;
  setEditorHeight: (height: number) => void;
  toggleEditorWordWrap: () => void;
  createEditorTab: (opts?: {
    title?: string;
    content?: string;
    language?: EditorLanguageId;
  }) => void;
  closeEditorTab: (tabId: string) => void;
  setActiveEditorTab: (tabId: string) => void;
  updateEditorTabContent: (
    tabId: string,
    content: string,
    cursorPos?: number,
  ) => void;
  renameEditorTab: (tabId: string, title: string) => void;
  setEditorTabLanguage: (tabId: string, language: EditorLanguageId) => void;
  openDiskFileInEditor: (path: string) => Promise<void>;
  saveEditorTabToDisk: (tabId: string, targetPath?: string) => Promise<string>;
  restoreClosedEditorTab: (historyId?: string) => boolean;
  deleteClosedEditorTab: (historyId: string) => void;
  clearClosedEditorHistory: () => void;
  dismissEditorUndoToast: () => void;
  flushEditorSessionNow: () => void;

  sendJsonToToolbox: (content: string) => void;
  consumePendingJsonPayload: () => void;
  triggerSearchInActivePane: () => void;
}

const initialTab = createInitialTab("zsh");

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  systemInfo: {
    platform: "macos",
    arch: "aarch64",
    defaultShell: "/bin/zsh",
    appVersion: "0.1.0",
  },
  settings: DEFAULT_SETTINGS,
  tabs: [initialTab],
  activeTabId: initialTab.id,
  commandPaletteOpen: false,
  settingsOpen: false,
  toolsOpen: false,
  toolsLauncherOpen: false,
  activeToolTab: "json",
  fileExplorerOpen: false,
  editorSession: DEFAULT_EDITOR_SESSION,
  editorSaving: false,
  editorLastSavedAt: null,
  editorUndoToast: null,
  pendingJsonPayload: null,
  searchTriggerCounter: 0,

  bootstrap: async () => {
    const [systemInfo, settings, editorSession] = await Promise.all([
      sessionBridge.getSystemInfo(),
      sessionBridge.loadSettings(),
      sessionBridge.loadEditorSession(),
    ]);
    set({
      systemInfo,
      settings,
      editorSession,
      editorLastSavedAt: Date.now(),
    });
  },

  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    void sessionBridge.saveSettings(next);
  },

  resetSettings: () => {
    set({ settings: DEFAULT_SETTINGS });
    void sessionBridge.saveSettings(DEFAULT_SETTINGS);
  },

  saveCustomTheme: (theme, applyNow = true) => {
    const cur = get().settings;
    const exists = cur.customThemes.some((t) => t.id === theme.id);
    const customThemes = exists
      ? cur.customThemes.map((t) => (t.id === theme.id ? theme : t))
      : [...cur.customThemes, theme];
    const next: AppSettings = {
      ...cur,
      customThemes,
      themeId: applyNow ? theme.id : cur.themeId,
    };
    set({ settings: next });
    void sessionBridge.saveSettings(next);
  },

  deleteCustomTheme: (themeId) => {
    const cur = get().settings;
    const customThemes = cur.customThemes.filter((t) => t.id !== themeId);
    const next: AppSettings = {
      ...cur,
      customThemes,
      themeId: cur.themeId === themeId ? DEFAULT_SETTINGS.themeId : cur.themeId,
    };
    set({ settings: next });
    void sessionBridge.saveSettings(next);
  },

  togglePinnedDir: (dir) => {
    const cur = get().settings;
    const exists = cur.pinnedDirs.includes(dir);
    const pinnedDirs = exists
      ? cur.pinnedDirs.filter((p) => p !== dir)
      : [...cur.pinnedDirs, dir];
    const next: AppSettings = { ...cur, pinnedDirs };
    set({ settings: next });
    void sessionBridge.saveSettings(next);
  },

  togglePinnedTool: (toolId) => {
    const cur = get().settings;
    const list = cur.pinnedTools ?? DEFAULT_SETTINGS.pinnedTools;
    const exists = list.includes(toolId);
    const pinnedTools = exists
      ? list.filter((id) => id !== toolId)
      : [...list, toolId].slice(0, 5);
    const next: AppSettings = { ...cur, pinnedTools };
    set({ settings: next });
    void sessionBridge.saveSettings(next);
  },

  setWorldClockCities: (cities) => {
    const cur = get().settings;
    const next: AppSettings = { ...cur, worldClockCities: cities.slice(0, 5) };
    set({ settings: next });
    void sessionBridge.saveSettings(next);
  },

  updateWorldClockSlot: (index, tzId) => {
    const cur = get().settings;
    const base =
      cur.worldClockCities?.length === 5
        ? [...cur.worldClockCities]
        : [...DEFAULT_SETTINGS.worldClockCities];
    if (index < 0 || index >= 5) return;
    base[index] = tzId;
    const next: AppSettings = { ...cur, worldClockCities: base };
    set({ settings: next });
    void sessionBridge.saveSettings(next);
  },

  createTab: (initialCwd) => {
    const dirTail = initialCwd?.split(/[\\/]/).filter(Boolean).pop();
    const shellName =
      dirTail || get().systemInfo.defaultShell.split(/[\\/]/).pop() || "Shell";
    const tab = createInitialTab(shellName, initialCwd);
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id,
    }));
  },

  getActiveSessionId: () => {
    const state = get();
    const tab = state.tabs.find((t) => t.id === state.activeTabId);
    if (!tab) return null;
    const leaf = findLeafPane(tab.root, tab.activePaneId);
    return leaf?.sessionId ?? null;
  },

  writeToActiveTerminal: async (text) => {
    const sessionId = get().getActiveSessionId();
    if (!sessionId) return false;
    await sessionBridge.writeSession(sessionId, text);
    return true;
  },

  closeTab: (tabId) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return state;

      // 关闭该标签下所有活跃后端会话
      const targetTab = state.tabs[idx];
      for (const leaf of collectLeafPanes(targetTab.root)) {
        if (leaf.sessionId) {
          void sessionBridge.closeSession(leaf.sessionId);
        }
      }

      const remaining = state.tabs.filter((t) => t.id !== tabId);
      if (remaining.length === 0) {
        const fresh = createInitialTab(
          state.systemInfo.defaultShell.split(/[\\/]/).pop() || "Shell",
        );
        return { tabs: [fresh], activeTabId: fresh.id };
      }

      const nextActive =
        state.activeTabId === tabId
          ? remaining[Math.min(idx, remaining.length - 1)].id
          : state.activeTabId;

      return { tabs: remaining, activeTabId: nextActive };
    });
  },

  setActiveTab: (tabId) => set({ activeTabId: tabId }),

  setActivePane: (tabId, paneId) => {
    set((state) => ({
      activeTabId: tabId,
      tabs: state.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, activePaneId: paneId } : tab,
      ),
    }));
  },

  splitActivePane: (direction, explicitPaneId) => {
    set((state) => {
      const tab = state.tabs.find((t) => t.id === state.activeTabId);
      if (!tab) return state;
      const targetId = explicitPaneId ?? tab.activePaneId;
      const shellName =
        state.systemInfo.defaultShell.split(/[\\/]/).pop() || "Shell";
      const newLeaf = createLeafPane(shellName);
      const nextRoot = splitLeafInTree(tab.root, targetId, direction, newLeaf);

      return {
        tabs: state.tabs.map((t) =>
          t.id === tab.id
            ? { ...t, root: nextRoot, activePaneId: newLeaf.id }
            : t,
        ),
      };
    });
  },

  closePane: (tabId, paneId) => {
    const state = get();
    const tab = state.tabs.find((t) => t.id === tabId);
    if (!tab) return;

    const targetLeaf = findLeafPane(tab.root, paneId);
    if (targetLeaf?.sessionId) {
      void sessionBridge.closeSession(targetLeaf.sessionId);
    }

    const nextRoot = removeLeafFromTree(tab.root, paneId);
    if (!nextRoot) {
      get().closeTab(tabId);
      return;
    }

    const remainingLeaves = collectLeafPanes(nextRoot);
    const nextActivePaneId =
      tab.activePaneId === paneId
        ? remainingLeaves[remainingLeaves.length - 1]?.id ?? ""
        : tab.activePaneId;

    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.id === tabId
          ? { ...t, root: nextRoot, activePaneId: nextActivePaneId }
          : t,
      ),
    }));
  },

  focusNextPane: (delta) => {
    set((state) => {
      const tab = state.tabs.find((t) => t.id === state.activeTabId);
      if (!tab) return state;
      const leaves = collectLeafPanes(tab.root);
      if (leaves.length <= 1) return state;
      const idx = leaves.findIndex((l) => l.id === tab.activePaneId);
      const nextIdx = (idx + delta + leaves.length) % leaves.length;
      return {
        tabs: state.tabs.map((t) =>
          t.id === tab.id ? { ...t, activePaneId: leaves[nextIdx].id } : t,
        ),
      };
    });
  },

  updateSplitRatio: (tabId, splitId, ratio) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === tabId
          ? { ...t, root: updateSplitRatioInTree(t.root, splitId, ratio) }
          : t,
      ),
    }));
  },

  updatePaneMeta: (tabId, paneId, patch) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => {
        if (tab.id !== tabId) return tab;
        const nextRoot = updateLeafInTree(tab.root, paneId, (leaf) => ({
          ...leaf,
          ...patch,
        }));
        const nextTabTitle =
          paneId === tab.activePaneId && patch.title && !tab.customTitle
            ? patch.title
            : tab.title;
        return {
          ...tab,
          title: nextTabTitle,
          root: nextRoot,
        };
      }),
    }));
  },

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setToolsOpen: (open) => set({ toolsOpen: open }),
  setToolsLauncherOpen: (open) => set({ toolsLauncherOpen: open }),
  toggleTools: () => set((state) => ({ toolsOpen: !state.toolsOpen })),
  openTool: (tab) =>
    set({ toolsOpen: true, toolsLauncherOpen: false, activeToolTab: tab }),
  setActiveToolTab: (tab) => set({ activeToolTab: tab, toolsLauncherOpen: false }),
  setFileExplorerOpen: (open) => set({ fileExplorerOpen: open }),
  toggleFileExplorer: () =>
    set((state) => ({ fileExplorerOpen: !state.fileExplorerOpen })),

  setEditorOpen: (open) => {
    const next: EditorSessionState = {
      ...get().editorSession,
      isOpen: open,
    };
    set({ editorSession: next });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  toggleEditor: () => {
    get().setEditorOpen(!get().editorSession.isOpen);
  },

  setEditorHeight: (height) => {
    const clamped = Math.round(Math.min(720, Math.max(160, height)));
    const next: EditorSessionState = {
      ...get().editorSession,
      height: clamped,
    };
    set({ editorSession: next });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      false,
    );
  },

  toggleEditorWordWrap: () => {
    const next: EditorSessionState = {
      ...get().editorSession,
      wordWrap: !get().editorSession.wordWrap,
    };
    set({ editorSession: next });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  createEditorTab: (opts) => {
    const cur = get().editorSession;
    const title = opts?.title?.trim() || nextAvailableUntitledTitle(cur.tabs);
    const newTab: EditorTabSnapshot = {
      id: createId("draft"),
      title,
      content: opts?.content ?? "",
      language: opts?.language ?? "plain",
      filePath: null,
      dirty: false,
      cursorPos: 0,
      updatedAt: Date.now(),
    };
    const next: EditorSessionState = {
      ...cur,
      isOpen: true,
      activeTabId: newTab.id,
      nextUntitledSeq: cur.tabs.length + 2,
      tabs: [...cur.tabs, newTab],
    };
    set({ editorSession: next, editorSaving: true });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  closeEditorTab: (tabId) => {
    const cur = get().editorSession;
    const idx = cur.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;

    const closingTab = cur.tabs[idx];
    const hasContent = closingTab.content.trim().length > 0;
    let closedHistory = cur.closedHistory ?? [];
    let undoToast: { historyId: string; title: string } | null = null;

    // 方案 A：只要关闭的标签包含实际内容，自动存入持久化「最近关闭」回收站（最多 20 条）
    if (hasContent) {
      const archived: ClosedEditorTab = {
        id: createId("closed"),
        title: closingTab.title,
        content: closingTab.content,
        language: closingTab.language,
        filePath: closingTab.filePath,
        dirty: closingTab.dirty,
        closedAt: Date.now(),
      };
      closedHistory = [archived, ...closedHistory].slice(0, 20);
      undoToast = { historyId: archived.id, title: archived.title };
    }

    const remaining = cur.tabs.filter((t) => t.id !== tabId);
    let next: EditorSessionState;
    if (remaining.length === 0) {
      // 方案 1：关闭最后一个标签时自动收起底部编辑器，并重置为干净的「未命名-1」待命
      const fresh: EditorTabSnapshot = {
        id: createId("draft"),
        title: "未命名-1",
        content: "",
        language: "plain",
        filePath: null,
        dirty: false,
        cursorPos: 0,
        updatedAt: Date.now(),
      };
      next = {
        ...cur,
        isOpen: false,
        activeTabId: fresh.id,
        nextUntitledSeq: 2,
        tabs: [fresh],
        closedHistory,
      };
    } else {
      const nextActive =
        cur.activeTabId === tabId
          ? remaining[Math.max(0, idx - 1)].id
          : cur.activeTabId;
      next = {
        ...cur,
        activeTabId: nextActive,
        tabs: remaining,
        closedHistory,
      };
    }

    set({
      editorSession: next,
      editorSaving: true,
      editorUndoToast: undoToast,
    });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  setActiveEditorTab: (tabId) => {
    const cur = get().editorSession;
    if (cur.activeTabId === tabId) return;
    const next: EditorSessionState = { ...cur, activeTabId: tabId };
    set({ editorSession: next });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      false,
    );
  },

  updateEditorTabContent: (tabId, content, cursorPos) => {
    const cur = get().editorSession;
    const now = Date.now();
    const next: EditorSessionState = {
      ...cur,
      tabs: cur.tabs.map((t) =>
        t.id === tabId
          ? {
              ...t,
              content,
              cursorPos: cursorPos ?? t.cursorPos,
              dirty: t.filePath ? true : false,
              updatedAt: now,
            }
          : t,
      ),
    };
    set({ editorSession: next, editorSaving: true });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      false,
    );
  },

  renameEditorTab: (tabId, title) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const cur = get().editorSession;
    const next: EditorSessionState = {
      ...cur,
      tabs: cur.tabs.map((t) =>
        t.id === tabId ? { ...t, title: trimmed, updatedAt: Date.now() } : t,
      ),
    };
    set({ editorSession: next, editorSaving: true });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  setEditorTabLanguage: (tabId, language) => {
    const cur = get().editorSession;
    const next: EditorSessionState = {
      ...cur,
      tabs: cur.tabs.map((t) => (t.id === tabId ? { ...t, language } : t)),
    };
    set({ editorSession: next });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  openDiskFileInEditor: async (path) => {
    const disk = await sessionBridge.readEditorFile(path);
    const cur = get().editorSession;
    const existing = cur.tabs.find((t) => t.filePath === disk.path);
    if (existing) {
      const next: EditorSessionState = {
        ...cur,
        isOpen: true,
        activeTabId: existing.id,
      };
      set({ editorSession: next });
      scheduleEditorPersist(
        next,
        (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
        true,
      );
      return;
    }

    const newTab: EditorTabSnapshot = {
      id: createId("file"),
      title: disk.name,
      content: disk.content,
      language: disk.language,
      filePath: disk.path,
      dirty: false,
      cursorPos: 0,
      updatedAt: Date.now(),
    };
    const next: EditorSessionState = {
      ...cur,
      isOpen: true,
      activeTabId: newTab.id,
      tabs: [...cur.tabs, newTab],
    };
    set({ editorSession: next, editorSaving: true });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  saveEditorTabToDisk: async (tabId, targetPath) => {
    const cur = get().editorSession;
    const tab = cur.tabs.find((t) => t.id === tabId);
    if (!tab) throw new Error("未找到对应编辑器标签");
    const dest = targetPath?.trim() || tab.filePath;
    if (!dest) throw new Error("请输入保存路径");

    const savedPath = await sessionBridge.writeEditorFile(dest, tab.content);
    const name = savedPath.split(/[\\/]/).filter(Boolean).pop() || tab.title;
    const next: EditorSessionState = {
      ...cur,
      tabs: cur.tabs.map((t) =>
        t.id === tabId
          ? {
              ...t,
              title: name,
              filePath: savedPath,
              dirty: false,
              updatedAt: Date.now(),
            }
          : t,
      ),
    };
    set({ editorSession: next });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
    return savedPath;
  },

  restoreClosedEditorTab: (historyId) => {
    const cur = get().editorSession;
    const history = cur.closedHistory ?? [];
    if (history.length === 0) return false;
    const target = historyId
      ? history.find((h) => h.id === historyId)
      : history[0];
    if (!target) return false;

    const nextHistory = history.filter((h) => h.id !== target.id);
    const restored: EditorTabSnapshot = {
      id: createId("restored"),
      title: target.title,
      content: target.content,
      language: target.language,
      filePath: target.filePath,
      dirty: target.dirty,
      cursorPos: 0,
      updatedAt: Date.now(),
    };

    // 若当前仅剩 1 个全新的空白「未命名-1」占位标签，直接替换它避免多出一个空页
    const onlyEmptyPlaceholder =
      cur.tabs.length === 1 &&
      !cur.tabs[0].filePath &&
      cur.tabs[0].content.trim() === "";

    const nextTabs = onlyEmptyPlaceholder ? [restored] : [...cur.tabs, restored];
    const next: EditorSessionState = {
      ...cur,
      isOpen: true,
      activeTabId: restored.id,
      tabs: nextTabs,
      closedHistory: nextHistory,
    };
    set({
      editorSession: next,
      editorSaving: true,
      editorUndoToast: null,
    });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
    return true;
  },

  deleteClosedEditorTab: (historyId) => {
    const cur = get().editorSession;
    const next: EditorSessionState = {
      ...cur,
      closedHistory: (cur.closedHistory ?? []).filter((h) => h.id !== historyId),
    };
    set({ editorSession: next });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  clearClosedEditorHistory: () => {
    const cur = get().editorSession;
    const next: EditorSessionState = { ...cur, closedHistory: [] };
    set({ editorSession: next, editorUndoToast: null });
    scheduleEditorPersist(
      next,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },

  dismissEditorUndoToast: () => set({ editorUndoToast: null }),

  flushEditorSessionNow: () => {
    const cur = get().editorSession;
    scheduleEditorPersist(
      cur,
      (ts) => set({ editorSaving: false, editorLastSavedAt: ts }),
      true,
    );
  },
  sendJsonToToolbox: (content) =>
    set({
      toolsOpen: true,
      toolsLauncherOpen: false,
      activeToolTab: "json",
      pendingJsonPayload: content,
    }),
  consumePendingJsonPayload: () => set({ pendingJsonPayload: null }),
  triggerSearchInActivePane: () =>
    set((state) => ({ searchTriggerCounter: state.searchTriggerCounter + 1 })),
}));
