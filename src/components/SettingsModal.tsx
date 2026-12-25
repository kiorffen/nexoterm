import { useState } from "react";
import { Check, Info, Palette, RotateCcw, Terminal, X } from "lucide-react";
import { getThemeById, THEME_PRESETS } from "../themes/presets";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type { CursorStyle } from "../types/terminal";

type SettingsTab = "appearance" | "terminal" | "about";

export function SettingsModal() {
  const open = useWorkspaceStore((s) => s.settingsOpen);
  const setOpen = useWorkspaceStore((s) => s.setSettingsOpen);
  const settings = useWorkspaceStore((s) => s.settings);
  const systemInfo = useWorkspaceStore((s) => s.systemInfo);
  const updateSettings = useWorkspaceStore((s) => s.updateSettings);
  const resetSettings = useWorkspaceStore((s) => s.resetSettings);

  const [tab, setTab] = useState<SettingsTab>("appearance");
  const theme = getThemeById(settings.themeId);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="flex h-[520px] w-full max-w-2xl overflow-hidden rounded-2xl shadow-2xl"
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
                  onClick={() => setTab(item.id)}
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
                : tab === "terminal"
                  ? "终端行为与渲染引擎"
                  : "关于 NexoTerm"}
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 transition hover:bg-white/10"
              style={{ color: theme.ui.textMuted }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            {tab === "appearance" && (
              <>
                <div>
                  <div className="mb-2.5 font-medium">配色主题</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {THEME_PRESETS.map((preset) => {
                      const active = preset.id === settings.themeId;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => updateSettings({ themeId: preset.id })}
                          className="flex items-center justify-between rounded-xl p-3 text-left transition"
                          style={{
                            backgroundColor: preset.ui.appBg,
                            border: active
                              ? `1.5px solid ${preset.ui.accent}`
                              : `1px solid ${theme.ui.border}`,
                            color: preset.ui.textPrimary,
                          }}
                        >
                          <div>
                            <div className="text-xs font-semibold">
                              {preset.name}
                            </div>
                            <div className="mt-1.5 flex items-center gap-1">
                              {[
                                preset.xterm.cyan,
                                preset.xterm.blue,
                                preset.xterm.magenta,
                                preset.xterm.green,
                                preset.xterm.yellow,
                              ].map((color, idx) => (
                                <span
                                  key={idx}
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                              ))}
                            </div>
                          </div>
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
                        </button>
                      );
                    })}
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

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">光标样式</div>
                    <div className="mt-0.5 text-[11px] opacity-60">
                      支持竖线、块状与下划线三种光标风格
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg p-1" style={{ backgroundColor: theme.ui.elevatedBg }}>
                    {(
                      [
                        { id: "bar", label: "竖线" },
                        { id: "block", label: "块状" },
                        { id: "underline", label: "下划线" },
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
              </>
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

                <div className="flex items-center justify-between rounded-xl p-3" style={{ backgroundColor: theme.ui.elevatedBg }}>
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

                <div className="flex items-center justify-between rounded-xl p-3" style={{ backgroundColor: theme.ui.elevatedBg }}>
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
                  一款基于 Tauri v2 (Rust) + React + xterm.js 构建的轻量级现代终端，采用可插拔
                  Session 抽象层设计，便于后续扩展 SSH、SFTP、Docker 与 AI 工作流。
                </p>

                <div
                  className="mt-5 w-full rounded-xl p-3.5 text-left text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: theme.ui.elevatedBg,
                    border: `1px solid ${theme.ui.border}`,
                  }}
                >
                  <div className="mb-1.5 font-semibold" style={{ color: theme.ui.accent }}>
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
