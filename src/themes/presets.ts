import type { ITheme } from "@xterm/xterm";
import type { TerminalTheme } from "../types/terminal";

/**
 * NexoTerm 内置主题库（含 Solarized Dark/Light、Dracula、One Dark Pro、Gruvbox 等经典配色）
 */
export const THEME_PRESETS: TerminalTheme[] = [
  {
    id: "midnight-aurora",
    name: "Midnight Aurora",
    isDark: true,
    ui: {
      appBg: "#0b0f1a",
      titlebarBg: "#090d16",
      surfaceBg: "#111827",
      elevatedBg: "#161f33",
      border: "rgba(148, 163, 184, 0.14)",
      accent: "#38bdf8",
      accentSoft: "rgba(56, 189, 248, 0.16)",
      textPrimary: "#e2e8f0",
      textMuted: "#7f8ea3",
    },
    xterm: {
      background: "#0b0f1a",
      foreground: "#e2e8f0",
      cursor: "#38bdf8",
      cursorAccent: "#0b0f1a",
      selectionBackground: "rgba(56, 189, 248, 0.28)",
      black: "#1e293b",
      red: "#f87171",
      green: "#34d399",
      yellow: "#fbbf24",
      blue: "#60a5fa",
      magenta: "#a78bfa",
      cyan: "#38bdf8",
      white: "#cbd5e1",
      brightBlack: "#475569",
      brightRed: "#fca5a5",
      brightGreen: "#6ee7b7",
      brightYellow: "#fde047",
      brightBlue: "#93c5fd",
      brightMagenta: "#c4b5fd",
      brightCyan: "#7dd3fc",
      brightWhite: "#f8fafc",
    },
  },
  {
    id: "solarized-dark",
    name: "Solarized Dark",
    isDark: true,
    ui: {
      appBg: "#002b36",
      titlebarBg: "#00212b",
      surfaceBg: "#073642",
      elevatedBg: "#0d4352",
      border: "rgba(147, 161, 161, 0.18)",
      accent: "#2aa198",
      accentSoft: "rgba(42, 161, 152, 0.2)",
      textPrimary: "#93a1a1",
      textMuted: "#657b83",
    },
    xterm: {
      background: "#002b36",
      foreground: "#839496",
      cursor: "#93a1a1",
      cursorAccent: "#002b36",
      selectionBackground: "rgba(7, 54, 66, 0.9)",
      black: "#073642",
      red: "#dc322f",
      green: "#859900",
      yellow: "#b58900",
      blue: "#268bd2",
      magenta: "#d33682",
      cyan: "#2aa198",
      white: "#eee8d5",
      brightBlack: "#586e75",
      brightRed: "#cb4b16",
      brightGreen: "#859900",
      brightYellow: "#b58900",
      brightBlue: "#839496",
      brightMagenta: "#6c71c4",
      brightCyan: "#93a1a1",
      brightWhite: "#fdf6e3",
    },
  },
  {
    id: "solarized-light",
    name: "Solarized Light",
    isDark: false,
    ui: {
      appBg: "#fdf6e3",
      titlebarBg: "#eee8d5",
      surfaceBg: "#f8f0dc",
      elevatedBg: "#e9e1cc",
      border: "rgba(88, 110, 117, 0.18)",
      accent: "#268bd2",
      accentSoft: "rgba(38, 139, 210, 0.15)",
      textPrimary: "#586e75",
      textMuted: "#839496",
    },
    xterm: {
      background: "#fdf6e3",
      foreground: "#657b83",
      cursor: "#586e75",
      cursorAccent: "#fdf6e3",
      selectionBackground: "rgba(238, 232, 213, 0.95)",
      black: "#073642",
      red: "#dc322f",
      green: "#859900",
      yellow: "#b58900",
      blue: "#268bd2",
      magenta: "#d33682",
      cyan: "#2aa198",
      white: "#eee8d5",
      brightBlack: "#002b36",
      brightRed: "#cb4b16",
      brightGreen: "#586e75",
      brightYellow: "#657b83",
      brightBlue: "#839496",
      brightMagenta: "#6c71c4",
      brightCyan: "#93a1a1",
      brightWhite: "#fdf6e3",
    },
  },
  {
    id: "dracula",
    name: "Dracula",
    isDark: true,
    ui: {
      appBg: "#282a36",
      titlebarBg: "#21222c",
      surfaceBg: "#2e303e",
      elevatedBg: "#383a4c",
      border: "rgba(248, 248, 242, 0.13)",
      accent: "#bd93f9",
      accentSoft: "rgba(189, 147, 249, 0.2)",
      textPrimary: "#f8f8f2",
      textMuted: "#8b92b2",
    },
    xterm: {
      background: "#282a36",
      foreground: "#f8f8f2",
      cursor: "#f8f8f2",
      cursorAccent: "#282a36",
      selectionBackground: "rgba(68, 71, 90, 0.8)",
      black: "#21222c",
      red: "#ff5555",
      green: "#50fa7b",
      yellow: "#f1fa8c",
      blue: "#bd93f9",
      magenta: "#ff79c6",
      cyan: "#8be9fd",
      white: "#f8f8f2",
      brightBlack: "#6272a4",
      brightRed: "#ff6e6e",
      brightGreen: "#69ff94",
      brightYellow: "#ffffa5",
      brightBlue: "#d6acff",
      brightMagenta: "#ff92df",
      brightCyan: "#a4ffff",
      brightWhite: "#ffffff",
    },
  },
  {
    id: "one-dark-pro",
    name: "One Dark Pro",
    isDark: true,
    ui: {
      appBg: "#282c34",
      titlebarBg: "#21252b",
      surfaceBg: "#2c313c",
      elevatedBg: "#353b48",
      border: "rgba(171, 178, 191, 0.14)",
      accent: "#61afef",
      accentSoft: "rgba(97, 175, 239, 0.18)",
      textPrimary: "#abb2bf",
      textMuted: "#7f848e",
    },
    xterm: {
      background: "#282c34",
      foreground: "#abb2bf",
      cursor: "#528bff",
      cursorAccent: "#282c34",
      selectionBackground: "rgba(62, 68, 81, 0.85)",
      black: "#3f4451",
      red: "#e06c75",
      green: "#98c379",
      yellow: "#e5c07b",
      blue: "#61afef",
      magenta: "#c678dd",
      cyan: "#56b6c2",
      white: "#d7dae0",
      brightBlack: "#5c6370",
      brightRed: "#e06c75",
      brightGreen: "#98c379",
      brightYellow: "#e5c07b",
      brightBlue: "#61afef",
      brightMagenta: "#c678dd",
      brightCyan: "#56b6c2",
      brightWhite: "#ffffff",
    },
  },
  {
    id: "gruvbox-dark",
    name: "Gruvbox Dark",
    isDark: true,
    ui: {
      appBg: "#282828",
      titlebarBg: "#1d2021",
      surfaceBg: "#32302f",
      elevatedBg: "#3c3836",
      border: "rgba(235, 219, 178, 0.14)",
      accent: "#fe8019",
      accentSoft: "rgba(254, 128, 25, 0.18)",
      textPrimary: "#ebdbb2",
      textMuted: "#a89984",
    },
    xterm: {
      background: "#282828",
      foreground: "#ebdbb2",
      cursor: "#ebdbb2",
      cursorAccent: "#282828",
      selectionBackground: "rgba(102, 92, 84, 0.75)",
      black: "#282828",
      red: "#cc241d",
      green: "#98971a",
      yellow: "#d79921",
      blue: "#458588",
      magenta: "#b16286",
      cyan: "#689d6a",
      white: "#a89984",
      brightBlack: "#928374",
      brightRed: "#fb4934",
      brightGreen: "#b8bb26",
      brightYellow: "#fabd2f",
      brightBlue: "#83a598",
      brightMagenta: "#d3869b",
      brightCyan: "#8ec07c",
      brightWhite: "#ebdbb2",
    },
  },
  {
    id: "obsidian-emerald",
    name: "Obsidian Emerald",
    isDark: true,
    ui: {
      appBg: "#0d1117",
      titlebarBg: "#090d12",
      surfaceBg: "#131922",
      elevatedBg: "#1a222e",
      border: "rgba(148, 163, 184, 0.14)",
      accent: "#2dd4bf",
      accentSoft: "rgba(45, 212, 191, 0.16)",
      textPrimary: "#e6edf3",
      textMuted: "#7d8590",
    },
    xterm: {
      background: "#0d1117",
      foreground: "#e6edf3",
      cursor: "#2dd4bf",
      cursorAccent: "#0d1117",
      selectionBackground: "rgba(45, 212, 191, 0.25)",
      black: "#21262d",
      red: "#ff7b72",
      green: "#3fb950",
      yellow: "#d29922",
      blue: "#58a6ff",
      magenta: "#bc8cff",
      cyan: "#2dd4bf",
      white: "#b1bac4",
      brightBlack: "#484f58",
      brightRed: "#ffa198",
      brightGreen: "#56d364",
      brightYellow: "#e3b341",
      brightBlue: "#79c0ff",
      brightMagenta: "#d2a8ff",
      brightCyan: "#5eead4",
      brightWhite: "#f0f6fc",
    },
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    isDark: true,
    ui: {
      appBg: "#1a1b26",
      titlebarBg: "#16161e",
      surfaceBg: "#1f2335",
      elevatedBg: "#24283b",
      border: "rgba(169, 177, 214, 0.15)",
      accent: "#7aa2f7",
      accentSoft: "rgba(122, 162, 247, 0.18)",
      textPrimary: "#c0caf5",
      textMuted: "#737aa2",
    },
    xterm: {
      background: "#1a1b26",
      foreground: "#c0caf5",
      cursor: "#c0caf5",
      cursorAccent: "#1a1b26",
      selectionBackground: "rgba(122, 162, 247, 0.28)",
      black: "#15161e",
      red: "#f7768e",
      green: "#9ece6a",
      yellow: "#e0af68",
      blue: "#7aa2f7",
      magenta: "#bb9af7",
      cyan: "#7dcfff",
      white: "#a9b1d6",
      brightBlack: "#414868",
      brightRed: "#f7768e",
      brightGreen: "#9ece6a",
      brightYellow: "#e0af68",
      brightBlue: "#7aa2f7",
      brightMagenta: "#bb9af7",
      brightCyan: "#7dcfff",
      brightWhite: "#c0caf5",
    },
  },
  {
    id: "catppuccin-mocha",
    name: "Catppuccin Mocha",
    isDark: true,
    ui: {
      appBg: "#1e1e2e",
      titlebarBg: "#181825",
      surfaceBg: "#242437",
      elevatedBg: "#313244",
      border: "rgba(205, 214, 244, 0.14)",
      accent: "#cba6f7",
      accentSoft: "rgba(203, 166, 247, 0.18)",
      textPrimary: "#cdd6f4",
      textMuted: "#7f849c",
    },
    xterm: {
      background: "#1e1e2e",
      foreground: "#cdd6f4",
      cursor: "#f5e0dc",
      cursorAccent: "#1e1e2e",
      selectionBackground: "rgba(203, 166, 247, 0.28)",
      black: "#45475a",
      red: "#f38ba8",
      green: "#a6e3a1",
      yellow: "#f9e2af",
      blue: "#89b4fa",
      magenta: "#f5c2e7",
      cyan: "#94e2d5",
      white: "#bac2de",
      brightBlack: "#585b70",
      brightRed: "#f38ba8",
      brightGreen: "#a6e3a1",
      brightYellow: "#f9e2af",
      brightBlue: "#89b4fa",
      brightMagenta: "#f5c2e7",
      brightCyan: "#94e2d5",
      brightWhite: "#a6adc8",
    },
  },
  {
    id: "nord-frost",
    name: "Nord Frost",
    isDark: true,
    ui: {
      appBg: "#242933",
      titlebarBg: "#1f242d",
      surfaceBg: "#2e3440",
      elevatedBg: "#3b4252",
      border: "rgba(216, 222, 233, 0.14)",
      accent: "#88c0d0",
      accentSoft: "rgba(136, 192, 208, 0.18)",
      textPrimary: "#eceff4",
      textMuted: "#8c97a8",
    },
    xterm: {
      background: "#242933",
      foreground: "#d8dee9",
      cursor: "#88c0d0",
      cursorAccent: "#242933",
      selectionBackground: "rgba(136, 192, 208, 0.28)",
      black: "#3b4252",
      red: "#bf616a",
      green: "#a3be8c",
      yellow: "#ebcb8b",
      blue: "#81a1c1",
      magenta: "#b48ead",
      cyan: "#88c0d0",
      white: "#e5e9f0",
      brightBlack: "#4c566a",
      brightRed: "#bf616a",
      brightGreen: "#a3be8c",
      brightYellow: "#ebcb8b",
      brightBlue: "#81a1c1",
      brightMagenta: "#b48ead",
      brightCyan: "#8fbcbb",
      brightWhite: "#eceff4",
    },
  },
  {
    id: "daylight-paper",
    name: "Daylight Paper",
    isDark: false,
    ui: {
      appBg: "#f8fafc",
      titlebarBg: "#eef2f6",
      surfaceBg: "#ffffff",
      elevatedBg: "#f1f5f9",
      border: "rgba(15, 23, 42, 0.12)",
      accent: "#0284c7",
      accentSoft: "rgba(2, 132, 199, 0.12)",
      textPrimary: "#0f172a",
      textMuted: "#64748b",
    },
    xterm: {
      background: "#f8fafc",
      foreground: "#1e293b",
      cursor: "#0284c7",
      cursorAccent: "#f8fafc",
      selectionBackground: "rgba(2, 132, 199, 0.22)",
      black: "#334155",
      red: "#dc2626",
      green: "#16a34a",
      yellow: "#ca8a04",
      blue: "#2563eb",
      magenta: "#9333ea",
      cyan: "#0891b2",
      white: "#cbd5e1",
      brightBlack: "#64748b",
      brightRed: "#ef4444",
      brightGreen: "#22c55e",
      brightYellow: "#eab308",
      brightBlue: "#3b82f6",
      brightMagenta: "#a855f7",
      brightCyan: "#06b6d4",
      brightWhite: "#0f172a",
    },
  },
];

/** 合并内置主题与用户自定义主题 */
export function getAllThemes(customThemes: TerminalTheme[] = []): TerminalTheme[] {
  return [...THEME_PRESETS, ...customThemes];
}

export function resolveTheme(
  themeId: string,
  customThemes: TerminalTheme[] = [],
): TerminalTheme {
  return (
    customThemes.find((t) => t.id === themeId) ??
    THEME_PRESETS.find((t) => t.id === themeId) ??
    THEME_PRESETS[0]
  );
}

/** 兼容保留 */
export function getThemeById(themeId: string): TerminalTheme {
  return resolveTheme(themeId);
}

/** 解析 #RRGGBB 为 RGB 三元组 */
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [15, 23, 42];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

function shiftColor(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + amount, g + amount, b + amount);
}

function isDarkHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.55;
}

/** 根据终端背景/前景/强调色自动派生协调的 UI 外壳色板 */
export function deriveUiPalette(
  background: string,
  foreground: string,
  accent: string,
): { isDark: boolean; ui: TerminalTheme["ui"] } {
  const dark = isDarkHex(background);
  const [ar, ag, ab] = hexToRgb(accent);
  const [fr, fg, fb] = hexToRgb(foreground);

  return {
    isDark: dark,
    ui: {
      appBg: background,
      titlebarBg: dark ? shiftColor(background, -7) : shiftColor(background, -12),
      surfaceBg: dark ? shiftColor(background, 8) : shiftColor(background, 4),
      elevatedBg: dark ? shiftColor(background, 16) : shiftColor(background, -8),
      border: dark ? "rgba(226, 232, 240, 0.14)" : "rgba(15, 23, 42, 0.14)",
      accent,
      accentSoft: `rgba(${ar}, ${ag}, ${ab}, ${dark ? 0.18 : 0.14})`,
      textPrimary: foreground,
      textMuted: `rgba(${fr}, ${fg}, ${fb}, 0.62)`,
    },
  };
}

/**
 * 解析外部粘贴的 JSON 主题（支持 NexoTerm 完整格式，也兼容 Windows Terminal / xterm 配色 JSON）
 */
export function parseImportedThemeJson(raw: string): TerminalTheme {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("JSON 格式无效，需要一个对象");
  }

  // 若本身是 NexoTerm 格式
  if (parsed.xterm && typeof parsed.xterm === "object") {
    const xterm = parsed.xterm as ITheme;
    const bg = xterm.background || "#0b0f1a";
    const fg = xterm.foreground || "#e2e8f0";
    const accent =
      (parsed.ui as TerminalTheme["ui"] | undefined)?.accent ||
      xterm.cyan ||
      xterm.blue ||
      "#38bdf8";
    const derived = deriveUiPalette(bg, fg, accent);

    return {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      name:
        typeof parsed.name === "string" && parsed.name.trim()
          ? parsed.name.trim()
          : "Imported Theme",
      isDark:
        typeof parsed.isDark === "boolean" ? parsed.isDark : derived.isDark,
      ui: (parsed.ui as TerminalTheme["ui"]) || derived.ui,
      xterm: {
        ...THEME_PRESETS[0].xterm,
        ...xterm,
      },
    };
  }

  // 兼容 Windows Terminal / 通用扁平配色 JSON（background / foreground / cursorColor / purple 等）
  const str = (key: string, fallback: string) =>
    typeof parsed[key] === "string" && (parsed[key] as string).trim()
      ? (parsed[key] as string).trim()
      : fallback;

  const bg = str("background", "#002b36");
  const fg = str("foreground", "#839496");
  const cursor = str("cursor", str("cursorColor", fg));
  const accent = str("cyan", str("blue", "#38bdf8"));
  const derived = deriveUiPalette(bg, fg, accent);

  return {
    id: `custom-${crypto.randomUUID().slice(0, 8)}`,
    name: str("name", "Imported Theme"),
    isDark: derived.isDark,
    ui: derived.ui,
    xterm: {
      background: bg,
      foreground: fg,
      cursor,
      cursorAccent: bg,
      selectionBackground: str("selectionBackground", derived.ui.accentSoft),
      black: str("black", "#073642"),
      red: str("red", "#dc322f"),
      green: str("green", "#859900"),
      yellow: str("yellow", "#b58900"),
      blue: str("blue", "#268bd2"),
      magenta: str("magenta", str("purple", "#d33682")),
      cyan: str("cyan", "#2aa198"),
      white: str("white", "#eee8d5"),
      brightBlack: str("brightBlack", "#586e75"),
      brightRed: str("brightRed", "#cb4b16"),
      brightGreen: str("brightGreen", "#859900"),
      brightYellow: str("brightYellow", "#b58900"),
      brightBlue: str("brightBlue", "#839496"),
      brightMagenta: str("brightMagenta", str("brightPurple", "#6c71c4")),
      brightCyan: str("brightCyan", "#93a1a1"),
      brightWhite: str("brightWhite", "#fdf6e3"),
    },
  };
}
