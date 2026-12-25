import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Edit3,
  Info,
  Palette,
  Plus,
  RotateCcw,
  Terminal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  deriveUiPalette,
  getAllThemes,
  parseImportedThemeJson,
  resolveTheme,
  THEME_PRESETS,
} from "../themes/presets";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type { CursorStyle, TerminalTheme } from "../types/terminal";

type SettingsTab = "appearance" | "theme-studio" | "terminal" | "about";

type XtermColorKey =
  | "background"
  | "foreground"
  | "cursor"
  | "cursorAccent"
  | "selectionBackground"
  | "black"
  | "red"
  | "green"
  | "yellow"
  | "blue"
  | "magenta"
  | "cyan"
  | "white"
  | "brightBlack"
  | "brightRed"
  | "brightGreen"
  | "brightYellow"
  | "brightBlue"
  | "brightMagenta"
  | "brightCyan"
  | "brightWhite";

const ANSI_COLOR_FIELDS: {
  key: XtermColorKey;
  label: string;
}[] = [
  { key: "black", label: "黑" },
  { key: "red", label: "红" },
  { key: "green", label: "绿" },
  { key: "yellow", label: "黄" },
  { key: "blue", label: "蓝" },
  { key: "magenta", label: "紫" },
  { key: "cyan", label: "青" },
  { key: "white", label: "白" },
  { key: "brightBlack", label: "亮黑" },
  { key: "brightRed", label: "亮红" },
  { key: "brightGreen", label: "亮绿" },
  { key: "brightYellow", label: "亮黄" },
  { key: "brightBlue", label: "亮蓝" },
  { key: "brightMagenta", label: "亮紫" },
  { key: "brightCyan", label: "亮青" },
  { key: "brightWhite", label: "亮白" },
];

function cloneAsCustomTheme(base: TerminalTheme): TerminalTheme {
  return {
    id: `custom-${crypto.randomUUID().slice(0, 8)}`,
    name: `${base.name} (自定义)`,
    isDark: base.isDark,
    ui: { ...base.ui },
    xterm: { ...base.xterm },
  };
}

export function SettingsModal() {
  const open = useWorkspaceStore((s) => s.settingsOpen);
  const setOpen = useWorkspaceStore((s) => s.setSettingsOpen);
  const settings = useWorkspaceStore((s) => s.settings);
  const systemInfo = useWorkspaceStore((s) => s.systemInfo);
  const updateSettings = useWorkspaceStore((s) => s.updateSettings);
  const resetSettings = useWorkspaceStore((s) => s.resetSettings);
  const saveCustomTheme = useWorkspaceStore((s) => s.saveCustomTheme);
  const deleteCustomTheme = useWorkspaceStore((s) => s.deleteCustomTheme);

  const [tab, setTab] = useState<SettingsTab>("appearance");
  const [draftTheme, setDraftTheme] = useState<TerminalTheme | null>(null);
  const [importText, setImportText] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const theme = resolveTheme(settings.themeId, settings.customThemes);
  const allThemes = getAllThemes(settings.customThemes);
  const builtInIds = new Set(THEME_PRESETS.map((t) => t.id));

  if (!open) return null;

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const openEditorWith = (source: TerminalTheme, isNewCopy: boolean) => {
    const next = isNewCopy ? cloneAsCustomTheme(source) : structuredClone(source);
    setDraftTheme(next);
    setTab("theme-studio");
  };

  const updateDraftColor = (
    field: "accent" | XtermColorKey,
    value: string,
  ) => {
    const base = draftTheme ?? cloneAsCustomTheme(theme);
    const nextXterm = { ...base.xterm };
    let accent = base.ui.accent;

    if (field === "accent") {
      accent = value;
    } else {
      nextXterm[field] = value;
      if (field === "background") {
        nextXterm.cursorAccent = value;
      }
    }

    const bg = nextXterm.background || "#0b0f1a";
    const fg = nextXterm.foreground || "#e2e8f0";
    const derived = deriveUiPalette(bg, fg, accent);

    const updated: TerminalTheme = {
      ...base,
      isDark: derived.isDark,
      ui: derived.ui,
      xterm: {
        ...nextXterm,
        selectionBackground: derived.ui.accentSoft,
      },
    };
    setDraftTheme(updated);
  };

  const handleSaveDraft = () => {
    if (!draftTheme) return;
    const trimmedName = draftTheme.name.trim() || "未命名主题";
    const finalTheme: TerminalTheme = { ...draftTheme, name: trimmedName };
    saveCustomTheme(finalTheme, true);
    setDraftTheme(finalTheme);
    flashNotice(`已保存并应用主题「${trimmedName}」`);
  };

  const handleExportJson = async (target: TerminalTheme) => {
    const json = JSON.stringify(target, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      flashNotice(`已复制「${target.name}」JSON 配置到剪贴板`);
    } catch {
      flashNotice("复制失败，请手动查看剪贴板权限");
    }
  };

  const handleImportJson = () => {
    try {
      const imported = parseImportedThemeJson(importText);
      saveCustomTheme(imported, true);
      setDraftTheme(imported);
      setImportText("");
      setImportOpen(false);
      flashNotice(`已成功导入并应用主题「${imported.name}」`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "JSON 解析失败";
      flashNotice(`导入失败：${msg}`);
    }
  };

  const activeDraft = draftTheme ?? cloneAsCustomTheme(theme);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="flex h-[580px] w-full max-w-3xl overflow-hidden rounded-2xl shadow-2xl"
        style={{
          backgroundColor: theme.ui.surfaceBg,
          border: `1px solid ${theme.ui.border}`,
          color: theme.ui.textPrimary,
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* 左侧导航栏 */}
        <aside
          className="flex w-44 shrink-0 flex-col justify-between p-3"
          style={{
            backgroundColor: theme.ui.titlebarBg,
            borderRight: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="space-y-1">
            <div className="mb-3 flex items-center gap-2 px-2 py-1">
              <img
                src="/logo.png"
                alt="NexoTerm"
                className="h-5 w-5 rounded-[5px]"
              />
              <span className="text-xs font-semibold">偏好设置</span>
            </div>

            {(
              [
                { id: "appearance", label: "外观与主题", icon: Palette },
                { id: "theme-studio", label: "定制主题", icon: Edit3 },
                { id: "terminal", label: "终端与性能", icon: Terminal },
                { id: "about", label: "关于 NexoTerm", icon: Info },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === "theme-studio" && !draftTheme) {
                      setDraftTheme(
                        builtInIds.has(theme.id)
                          ? cloneAsCustomTheme(theme)
                          : structuredClone(theme),
                      );
                    }
                    setTab(item.id);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition"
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

          <button
            type="button"
            onClick={resetSettings}
            className="flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            <RotateCcw className="h-3 w-3" />
            <span>恢复默认配置</span>
          </button>
        </aside>

        {/* 右侧内容区 */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className="flex items-center justify-between px-5 py-3.5"
            style={{ borderBottom: `1px solid ${theme.ui.border}` }}
          >
            <h2 className="text-sm font-semibold">
              {tab === "appearance"
                ? "外观与主题配色"
                : tab === "theme-studio"
                  ? "主题工坊（可视化自定义 / JSON 导入导出）"
                  : tab === "terminal"
                    ? "终端行为与渲染引擎"
                    : "关于 NexoTerm"}
            </h2>
            <div className="flex items-center gap-2">
              {notice && (
                <span
                  className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: theme.ui.accentSoft,
                    color: theme.ui.accent,
                  }}
                >
                  {notice}
                </span>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 transition hover:bg-white/10"
                style={{ color: theme.ui.textMuted }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            {tab === "appearance" && (
              <>
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="font-medium">
                      配色主题（内置 {THEME_PRESETS.length} 套 + 自定义{" "}
                      {settings.customThemes.length} 套）
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditorWith(theme, true)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition hover:brightness-110"
                      style={{
                        backgroundColor: theme.ui.accentSoft,
                        color: theme.ui.accent,
                      }}
                    >
                      <Plus className="h-3 w-3" />
                      <span>基于当前主题定制</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {allThemes.map((preset) => {
                      const active = preset.id === settings.themeId;
                      const isCustom = !builtInIds.has(preset.id);
                      return (
                        <div
                          key={preset.id}
                          onClick={() => updateSettings({ themeId: preset.id })}
                          className="group relative flex cursor-pointer items-center justify-between rounded-xl p-3 text-left transition"
                          style={{
                            backgroundColor: preset.ui.appBg,
                            border: active
                              ? `1.5px solid ${preset.ui.accent}`
                              : `1px solid ${theme.ui.border}`,
                            color: preset.ui.textPrimary,
                          }}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold">
                                {preset.name}
                              </span>
                              {isCustom && (
                                <span
                                  className="shrink-0 rounded px-1 py-0.5 text-[9px] font-medium"
                                  style={{
                                    backgroundColor: preset.ui.accentSoft,
                                    color: preset.ui.accent,
                                  }}
                                >
                                  自定义
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 flex items-center gap-1">
                              {[
                                preset.xterm.red,
                                preset.xterm.green,
                                preset.xterm.yellow,
                                preset.xterm.blue,
                                preset.xterm.magenta,
                                preset.xterm.cyan,
                              ].map((color, idx) => (
                                <span
                                  key={idx}
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {isCustom && (
                              <>
                                <button
                                  type="button"
                                  title="编辑主题"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditorWith(preset, false);
                                  }}
                                  className="rounded p-1 opacity-0 transition hover:bg-white/15 group-hover:opacity-100"
                                >
                                  <Edit3 className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="删除主题"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteCustomTheme(preset.id);
                                  }}
                                  className="rounded p-1 opacity-0 transition hover:bg-red-500/20 hover:text-red-400 group-hover:opacity-100"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </>
                            )}
                            {active && (
                              <span
                                className="flex h-5 w-5 items-center justify-center rounded-full"
                                style={{
                                  backgroundColor: preset.ui.accent,
                                  color: preset.ui.appBg,
                                }}
                              >
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 光标样式：默认方块，一键切换 */}
                <div className="flex items-center justify-between rounded-xl p-3" style={{ backgroundColor: theme.ui.elevatedBg }}>
                  <div>
                    <div className="font-medium">输入光标样式</div>
                    <div className="mt-0.5 text-[11px] opacity-65">
                      支持经典方块 (Block)、竖线 (Bar) 与下划线 (Underline)，实时生效
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-1 rounded-lg p-1"
                    style={{ backgroundColor: theme.ui.titlebarBg }}
                  >
                    {(
                      [
                        { id: "block", label: "▉ 方块" },
                        { id: "bar", label: "▏ 竖线" },
                        { id: "underline", label: "▁ 下划线" },
                      ] as { id: CursorStyle; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateSettings({ cursorStyle: opt.id })}
                        className="rounded-md px-2.5 py-1 text-[11px] font-medium transition"
                        style={{
                          backgroundColor:
                            settings.cursorStyle === opt.id
                              ? theme.ui.accentSoft
                              : "transparent",
                          color:
                            settings.cursorStyle === opt.id
                              ? theme.ui.accent
                              : theme.ui.textMuted,
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">字体大小</span>
                      <span style={{ color: theme.ui.accent }}>
                        {settings.fontSize} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={24}
                      value={settings.fontSize}
                      onChange={(e) =>
                        updateSettings({ fontSize: Number(e.target.value) })
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">行高</span>
                      <span style={{ color: theme.ui.accent }}>
                        {settings.lineHeight.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.0}
                      max={1.8}
                      step={0.05}
                      value={settings.lineHeight}
                      onChange={(e) =>
                        updateSettings({ lineHeight: Number(e.target.value) })
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="font-medium">等宽字体族 (Font Family)</span>
                  <input
                    type="text"
                    value={settings.fontFamily}
                    onChange={(e) =>
                      updateSettings({ fontFamily: e.target.value })
                    }
                    className="w-full rounded-lg px-3 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: theme.ui.elevatedBg,
                      border: `1px solid ${theme.ui.border}`,
                    }}
                  />
                </label>
              </>
            )}

            {tab === "theme-studio" && (
              <div className="space-y-4">
                {/* 顶部操作条 */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={activeDraft.name}
                      onChange={(e) =>
                        setDraftTheme({ ...activeDraft, name: e.target.value })
                      }
                      placeholder="输入自定义主题名称"
                      className="w-48 rounded-lg px-3 py-1.5 text-xs font-medium outline-none"
                      style={{
                        backgroundColor: theme.ui.elevatedBg,
                        border: `1px solid ${theme.ui.border}`,
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => openEditorWith(theme, true)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:bg-white/10"
                      style={{
                        backgroundColor: theme.ui.elevatedBg,
                        color: theme.ui.textMuted,
                      }}
                    >
                      <Copy className="h-3 w-3" />
                      <span>复制当前主题</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setImportOpen((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:bg-white/10"
                      style={{
                        backgroundColor: theme.ui.elevatedBg,
                        color: theme.ui.textPrimary,
                      }}
                    >
                      <Upload className="h-3 w-3" />
                      <span>导入 JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportJson(activeDraft)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:bg-white/10"
                      style={{
                        backgroundColor: theme.ui.elevatedBg,
                        color: theme.ui.textPrimary,
                      }}
                    >
                      <Download className="h-3 w-3" />
                      <span>复制 JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition hover:brightness-110"
                      style={{
                        backgroundColor: theme.ui.accent,
                        color: theme.ui.appBg,
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>保存并应用</span>
                    </button>
                  </div>
                </div>

                {/* JSON 导入面板 */}
                {importOpen && (
                  <div
                    className="space-y-2 rounded-xl p-3"
                    style={{
                      backgroundColor: theme.ui.elevatedBg,
                      border: `1px solid ${theme.ui.border}`,
                    }}
                  >
                    <div className="text-[11px] opacity-75">
                      粘贴 NexoTerm、Windows Terminal 或标准 xterm 配色 JSON（支持 Solarized / Dracula / iTerm2 转换后的 JSON）：
                    </div>
                    <textarea
                      rows={4}
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder='{"name": "My Solarized", "background": "#002b36", "foreground": "#839496", "cursorColor": "#93a1a1", ...}'
                      className="w-full rounded-lg p-2 font-mono text-[11px] outline-none"
                      style={{
                        backgroundColor: theme.ui.titlebarBg,
                        border: `1px solid ${theme.ui.border}`,
                      }}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setImportOpen(false)}
                        className="rounded-md px-2.5 py-1 text-[11px] opacity-75 hover:bg-white/10"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={handleImportJson}
                        className="rounded-md px-3 py-1 text-[11px] font-medium"
                        style={{
                          backgroundColor: theme.ui.accentSoft,
                          color: theme.ui.accent,
                        }}
                      >
                        解析并导入
                      </button>
                    </div>
                  </div>
                )}

                {/* 实时迷你终端预览框 */}
                <div
                  className="rounded-xl p-3.5 font-mono text-xs leading-relaxed shadow-inner"
                  style={{
                    backgroundColor: activeDraft.xterm.background,
                    color: activeDraft.xterm.foreground,
                    border: `1px solid ${activeDraft.ui.border}`,
                  }}
                >
                  <div>
                    <span style={{ color: activeDraft.xterm.green }}>➜</span>{" "}
                    <span style={{ color: activeDraft.xterm.cyan }}>~/nexoterm</span>{" "}
                    <span style={{ color: activeDraft.xterm.magenta }}>git:(main)</span>{" "}
                    <span>ls -la</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                    <span style={{ color: activeDraft.xterm.blue }}>src/</span>
                    <span style={{ color: activeDraft.xterm.blue }}>src-tauri/</span>
                    <span style={{ color: activeDraft.xterm.green }}>build.sh*</span>
                    <span style={{ color: activeDraft.xterm.yellow }}>package.json</span>
                    <span style={{ color: activeDraft.xterm.red }}>error.log</span>
                  </div>
                  <div className="mt-1 flex items-center">
                    <span style={{ color: activeDraft.xterm.green }}>➜</span>
                    <span className="ml-2">echo &quot;hello&quot;</span>
                    <span
                      className="ml-0.5 inline-block h-3.5 w-2 align-middle"
                      style={{
                        backgroundColor: activeDraft.xterm.cursor,
                      }}
                    />
                  </div>
                </div>

                {/* 核心 4 色取色器 */}
                <div>
                  <div className="mb-2 font-medium">核心配色（UI 外壳自动联动配色）</div>
                  <div className="grid grid-cols-4 gap-2.5">
                    {(
                      [
                        {
                          key: "background",
                          label: "终端背景",
                          value: activeDraft.xterm.background || "#0b0f1a",
                        },
                        {
                          key: "foreground",
                          label: "默认文字",
                          value: activeDraft.xterm.foreground || "#e2e8f0",
                        },
                        {
                          key: "cursor",
                          label: "光标颜色",
                          value: activeDraft.xterm.cursor || "#38bdf8",
                        },
                        {
                          key: "accent",
                          label: "界面强调色",
                          value: activeDraft.ui.accent || "#38bdf8",
                        },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2"
                        style={{
                          backgroundColor: theme.ui.elevatedBg,
                          border: `1px solid ${theme.ui.border}`,
                        }}
                      >
                        <div>
                          <div className="text-[11px] font-medium">{item.label}</div>
                          <div className="font-mono text-[10px] opacity-65">
                            {item.value}
                          </div>
                        </div>
                        <input
                          type="color"
                          value={item.value.startsWith("#") ? item.value.slice(0, 7) : "#38bdf8"}
                          onChange={(e) =>
                            updateDraftColor(item.key, e.target.value)
                          }
                          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* 完整 16 色 ANSI 调色板 */}
                <div>
                  <div className="mb-2 font-medium">ANSI 16 色终端调色板</div>
                  <div className="grid grid-cols-4 gap-2">
                    {ANSI_COLOR_FIELDS.map(({ key, label }) => {
                      const val =
                        (activeDraft.xterm[key] as string | undefined) || "#64748b";
                      return (
                        <label
                          key={key}
                          className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5"
                          style={{
                            backgroundColor: theme.ui.elevatedBg,
                            border: `1px solid ${theme.ui.border}`,
                          }}
                        >
                          <span className="text-[11px] opacity-85">{label}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] opacity-55">
                              {val}
                            </span>
                            <input
                              type="color"
                              value={val.startsWith("#") ? val.slice(0, 7) : "#64748b"}
                              onChange={(e) =>
                                updateDraftColor(key, e.target.value)
                              }
                              className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent"
                            />
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === "terminal" && (
              <>
                <label className="block space-y-1.5">
                  <span className="font-medium">自定义默认 Shell（留空则自动探测）</span>
                  <input
                    type="text"
                    value={settings.defaultShell}
                    placeholder={systemInfo.defaultShell}
                    onChange={(e) =>
                      updateSettings({ defaultShell: e.target.value })
                    }
                    className="w-full rounded-lg px-3 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: theme.ui.elevatedBg,
                      border: `1px solid ${theme.ui.border}`,
                    }}
                  />
                  <div className="text-[11px] opacity-60">
                    当前系统探测值：{systemInfo.defaultShell}（新建标签页或分屏时生效）
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">历史回滚行数 (Scrollback)</span>
                    <span style={{ color: theme.ui.accent }}>
                      {settings.scrollback.toLocaleString()} 行
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1000}
                    max={50000}
                    step={1000}
                    value={settings.scrollback}
                    onChange={(e) =>
                      updateSettings({ scrollback: Number(e.target.value) })
                    }
                    className="w-full accent-sky-400"
                  />
                </label>

                <div
                  className="flex items-center justify-between rounded-xl p-3"
                  style={{ backgroundColor: theme.ui.elevatedBg }}
                >
                  <div>
                    <div className="font-medium">光标闪烁</div>
                    <div className="mt-0.5 text-[11px] opacity-60">
                      开启后终端输入光标将呈现呼吸闪烁效果
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.cursorBlink}
                    onChange={(e) =>
                      updateSettings({ cursorBlink: e.target.checked })
                    }
                    className="h-4 w-4 accent-sky-400"
                  />
                </div>

                <div
                  className="flex items-center justify-between rounded-xl p-3"
                  style={{ backgroundColor: theme.ui.elevatedBg }}
                >
                  <div>
                    <div className="font-medium">启用 WebGL GPU 加速渲染</div>
                    <div className="mt-0.5 text-[11px] opacity-60">
                      显著提升大日志输出帧率（新建终端面板生效）
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.useWebgl}
                    onChange={(e) =>
                      updateSettings({ useWebgl: e.target.checked })
                    }
                    className="h-4 w-4 accent-sky-400"
                  />
                </div>
              </>
            )}

            {tab === "about" && (
              <div className="flex flex-col items-center py-4 text-center">
                <img
                  src="/logo.png"
                  alt="NexoTerm Logo"
                  className="h-20 w-20 rounded-2xl shadow-lg"
                />
                <h3 className="mt-4 text-base font-bold tracking-tight">
                  NexoTerm
                </h3>
                <p className="mt-1 text-xs opacity-65">
                  v{systemInfo.appVersion} · {systemInfo.platform} ({systemInfo.arch})
                </p>
                <p className="mt-3 max-w-sm text-xs leading-relaxed opacity-80">
                  一款基于 Tauri v2 (Rust) + React + xterm.js 构建的轻量级现代终端，支持
                  11 套经典配色与可视化自定义主题工坊，预留可扩展 Session 架构。
                </p>

                <div
                  className="mt-5 w-full rounded-xl p-3.5 text-left text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: theme.ui.elevatedBg,
                    border: `1px solid ${theme.ui.border}`,
                  }}
                >
                  <div
                    className="mb-1.5 font-semibold"
                    style={{ color: theme.ui.accent }}
                  >
                    常用快捷键（macOS）
                  </div>
                  <div className="grid grid-cols-2 gap-y-1 opacity-85">
                    <span>⌘T 新建标签页</span>
                    <span>⌘W 关闭当前分屏</span>
                    <span>⌘D 向右分屏</span>
                    <span>⌘⇧D 向下分屏</span>
                    <span>⌘K 命令面板</span>
                    <span>⌘F 页内搜索</span>
                    <span>⌘+ / ⌘- 缩放字号</span>
                    <span>⌘, 偏好设置</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
