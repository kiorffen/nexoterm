import { create } from "zustand";
import { DEFAULT_SETTINGS, sessionBridge } from "../core/sessionBridge";
import type {
  AppSettings,
  PaneNode,
  SplitDirection,
  SystemInfo,
  TabItem,
  TerminalTheme,
  ToolTabId,
} from "../types/terminal";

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
  pendingJsonPayload: null,
  searchTriggerCounter: 0,

  bootstrap: async () => {
    const [systemInfo, settings] = await Promise.all([
      sessionBridge.getSystemInfo(),
      sessionBridge.loadSettings(),
    ]);
    set({ systemInfo, settings });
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
