import type { ITheme } from "@xterm/xterm";

export type SessionKind = "local";

export type CursorStyle = "block" | "underline" | "bar";

export type SplitDirection = "horizontal" | "vertical";

export interface SystemInfo {
  platform: string;
  arch: string;
  defaultShell: string;
  appVersion: string;
}

export interface AppSettings {
  themeId: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  cursorStyle: CursorStyle;
  cursorBlink: boolean;
  scrollback: number;
  defaultShell: string;
  useWebgl: boolean;
  opacity: number;
  customThemes: TerminalTheme[];
}

export interface SessionInfo {
  id: string;
  title: string;
  shell: string;
  cwd: string;
  kind: SessionKind;
}

export interface CreateSessionConfig {
  kind?: SessionKind;
  shell?: string;
  cwd?: string;
  cols: number;
  rows: number;
  env?: Record<string, string>;
}

export type SessionEvent =
  | { event: "output"; data: { bytes: number[] } }
  | { event: "exit"; data: { code: number | null } }
  | { event: "error"; data: { message: string } };

/** 递归分屏树节点 */
export type PaneNode =
  | {
      type: "leaf";
      id: string;
      title: string;
      shell?: string;
      cwd?: string;
      cols?: number;
      rows?: number;
      sessionId?: string;
      status: "connecting" | "running" | "exited" | "error";
      exitCode?: number | null;
    }
  | {
      type: "split";
      id: string;
      direction: SplitDirection;
      /** 首个子区域占比（0.15 ~ 0.85） */
      ratio: number;
      first: PaneNode;
      second: PaneNode;
    };

export interface TabItem {
  id: string;
  title: string;
  customTitle?: string;
  root: PaneNode;
  activePaneId: string;
  createdAt: number;
}

export interface TerminalTheme {
  id: string;
  name: string;
  isDark: boolean;
  ui: {
    appBg: string;
    titlebarBg: string;
    surfaceBg: string;
    elevatedBg: string;
    border: string;
    accent: string;
    accentSoft: string;
    textPrimary: string;
    textMuted: string;
  };
  xterm: ITheme;
}

export interface CommandItem {
  id: string;
  title: string;
  category: string;
  shortcut?: string;
  keywords?: string[];
  run: () => void;
}
