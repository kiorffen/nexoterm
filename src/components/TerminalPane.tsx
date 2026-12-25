import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { WebglAddon } from "@xterm/addon-webgl";
import {
  ChevronDown,
  ChevronUp,
  Columns2,
  RotateCw,
  Rows2,
  Search,
  X,
} from "lucide-react";
import { sessionBridge } from "../core/sessionBridge";
import { resolveTheme } from "../themes/presets";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type { PaneNode } from "../types/terminal";

interface TerminalPaneProps {
  tabId: string;
  pane: Extract<PaneNode, { type: "leaf" }>;
  isActive: boolean;
  isTabVisible: boolean;
  canClose: boolean;
}

export function TerminalPane({
  tabId,
  pane,
  isActive,
  isTabVisible,
  canClose,
}: TerminalPaneProps) {
  const settings = useWorkspaceStore((s) => s.settings);
  const systemInfo = useWorkspaceStore((s) => s.systemInfo);
  const searchTriggerCounter = useWorkspaceStore((s) => s.searchTriggerCounter);
  const setActivePane = useWorkspaceStore((s) => s.setActivePane);
  const splitActivePane = useWorkspaceStore((s) => s.splitActivePane);
  const closePane = useWorkspaceStore((s) => s.closePane);
  const updatePaneMeta = useWorkspaceStore((s) => s.updatePaneMeta);

  const theme = resolveTheme(settings.themeId, settings.customThemes);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const searchRef = useRef<SearchAddon | null>(null);
  const webglRef = useRef<WebglAddon | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const [restartToken, setRestartToken] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastSearchCounterRef = useRef(searchTriggerCounter);

  const isMac = systemInfo.platform === "macos";

  // 响应全局 Cmd+F 搜索触发（仅激活且可见的面板响应）
  useEffect(() => {
    if (searchTriggerCounter !== lastSearchCounterRef.current) {
      lastSearchCounterRef.current = searchTriggerCounter;
      if (isActive && isTabVisible) {
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    }
  }, [searchTriggerCounter, isActive, isTabVisible]);

  const ptyResizeTimerRef = useRef<number | undefined>(undefined);

  // 执行尺寸自适应：前端画面即时 fit 无黑边延迟，后端 PTY resize 做 40ms 防抖
  const fitAndSyncSize = useCallback(() => {
    const term = termRef.current;
    const fit = fitRef.current;
    const container = containerRef.current;
    if (!term || !fit || !container) return;
    if (container.clientWidth < 30 || container.clientHeight < 30) return;

    try {
      fit.fit();
      const cols = term.cols;
      const rows = term.rows;
      updatePaneMeta(tabId, pane.id, { cols, rows });
      window.clearTimeout(ptyResizeTimerRef.current);
      ptyResizeTimerRef.current = window.setTimeout(() => {
        if (sessionIdRef.current) {
          void sessionBridge.resizeSession(sessionIdRef.current, cols, rows);
        }
      }, 40);
    } catch {
      // 忽略容器隐藏时的偶发 fit 异常
    }
  }, [pane.id, tabId, updatePaneMeta]);

  // 初始化 xterm.js 与后端 PTY 会话
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const initialSettings = useWorkspaceStore.getState().settings;
    const initialTheme = resolveTheme(
      initialSettings.themeId,
      initialSettings.customThemes,
    );

    const term = new Terminal({
      fontFamily: initialSettings.fontFamily,
      fontSize: initialSettings.fontSize,
      lineHeight: initialSettings.lineHeight,
      cursorStyle: initialSettings.cursorStyle,
      cursorInactiveStyle: "outline",
      cursorBlink: initialSettings.cursorBlink,
      scrollback: initialSettings.scrollback,
      theme: initialTheme.xterm,
      allowProposedApi: true,
      macOptionIsMeta: true,
      rightClickSelectsWord: true,
    });

    const fitAddon = new FitAddon();
    const searchAddon = new SearchAddon();
    const webLinksAddon = new WebLinksAddon();

    term.loadAddon(fitAddon);
    term.loadAddon(searchAddon);
    term.loadAddon(webLinksAddon);
    term.open(container);

    // 尝试启用 WebGL GPU 加速渲染，失败时自动降级到默认渲染器
    if (initialSettings.useWebgl) {
      try {
        const webgl = new WebglAddon();
        webgl.onContextLoss(() => {
          webgl.dispose();
          webglRef.current = null;
        });
        term.loadAddon(webgl);
        webglRef.current = webgl;
      } catch {
        webglRef.current = null;
      }
    }

    // 拦截应用级快捷键，放行其他键盘输入给 Shell
    term.attachCustomKeyEventHandler((ev) => {
      if (ev.type !== "keydown") return true;
      const primary = isMac ? ev.metaKey : ev.ctrlKey && ev.shiftKey;
      const key = ev.key.toLowerCase();

      // macOS Cmd+C：有选区时复制文本，无选区时不拦截
      if (isMac && ev.metaKey && !ev.shiftKey && key === "c" && term.hasSelection()) {
        void navigator.clipboard.writeText(term.getSelection());
        term.clearSelection();
        return false;
      }

      if (
        primary &&
        ["t", "w", "d", "k", "j", "e", "f", ",", "=", "+", "-", "0", "p", "[", "]"].includes(key)
      ) {
        return false;
      }

      if (isMac && ev.metaKey && key >= "1" && key <= "9") {
        return false;
      }

      return true;
    });

    termRef.current = term;
    fitRef.current = fitAddon;
    searchRef.current = searchAddon;

    // 首次计算行列尺寸
    try {
      fitAddon.fit();
    } catch {
      // ignore
    }
    const cols = Math.max(term.cols || 80, 20);
    const rows = Math.max(term.rows || 24, 5);

    // 订阅终端标题变化（例如 zsh/bash 通过 OSC 序列上报当前目录或命令）
    const titleDisposable = term.onTitleChange((nextTitle) => {
      if (nextTitle.trim()) {
        updatePaneMeta(tabId, pane.id, { title: nextTitle.trim() });
      }
    });

    // 用户键入数据实时写入后端 PTY
    const dataDisposable = term.onData((data) => {
      if (sessionIdRef.current) {
        void sessionBridge.writeSession(sessionIdRef.current, data);
      }
    });

    updatePaneMeta(tabId, pane.id, {
      status: "connecting",
      exitCode: undefined,
      cols,
      rows,
    });

    // 启动后端 PTY 会话并挂载流式输出通道
    sessionBridge
      .createSession(
        {
          kind: "local",
          shell: initialSettings.defaultShell || undefined,
          cwd: pane.initialCwd || undefined,
          cols,
          rows,
        },
        (evt) => {
          if (disposed) return;
          if (evt.event === "output") {
            term.write(new Uint8Array(evt.data.bytes));
          } else if (evt.event === "exit") {
            updatePaneMeta(tabId, pane.id, {
              status: "exited",
              exitCode: evt.data.code,
            });
            term.writeln(
              `\r\n\x1b[90m[进程已退出，退出码: ${evt.data.code ?? 0}]\x1b[0m`,
            );
          } else if (evt.event === "error") {
            updatePaneMeta(tabId, pane.id, { status: "error" });
            term.writeln(`\r\n\x1b[31m[错误] ${evt.data.message}\x1b[0m`);
          }
        },
      )
      .then((info) => {
        if (disposed) {
          void sessionBridge.closeSession(info.id);
          return;
        }
        sessionIdRef.current = info.id;
        updatePaneMeta(tabId, pane.id, {
          sessionId: info.id,
          title: info.title,
          shell: info.shell,
          cwd: info.cwd,
          status: "running",
        });
        fitAndSyncSize();
        if (isActive && isTabVisible) {
          term.focus();
        }
      })
      .catch((err: unknown) => {
        if (disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        updatePaneMeta(tabId, pane.id, { status: "error" });
        term.writeln(`\x1b[33mNexoTerm 提示：\x1b[0m${msg}`);
      });

    // 监听容器尺寸变动：用 rAF 即时刷新画布避免缩放闪出黑边
    let rafId = 0;
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!disposed) fitAndSyncSize();
      });
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(ptyResizeTimerRef.current);
      resizeObserver.disconnect();
      titleDisposable.dispose();
      dataDisposable.dispose();

      if (sessionIdRef.current) {
        void sessionBridge.closeSession(sessionIdRef.current);
        sessionIdRef.current = null;
      }
      if (webglRef.current) {
        try {
          webglRef.current.dispose();
        } catch {
          // ignore
        }
        webglRef.current = null;
      }
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
      searchRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartToken]);

  // 热更新主题、字体、字号、行高与光标，无需重启终端
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.theme = theme.xterm;
    term.options.fontFamily = settings.fontFamily;
    term.options.fontSize = settings.fontSize;
    term.options.lineHeight = settings.lineHeight;
    term.options.cursorStyle = settings.cursorStyle;
    term.options.cursorInactiveStyle = "outline";
    term.options.cursorBlink = settings.cursorBlink;
    term.options.scrollback = settings.scrollback;
    term.refresh(0, Math.max(0, term.rows - 1));
    fitAndSyncSize();
  }, [
    theme,
    settings.fontFamily,
    settings.fontSize,
    settings.lineHeight,
    settings.cursorStyle,
    settings.cursorBlink,
    settings.scrollback,
    fitAndSyncSize,
  ]);

  // 切换标签页或激活当前面板时自动重新适配尺寸并聚焦
  useEffect(() => {
    if (isTabVisible) {
      const id = requestAnimationFrame(() => {
        fitAndSyncSize();
        if (isActive && !searchOpen) {
          termRef.current?.focus();
        }
      });
      return () => cancelAnimationFrame(id);
    }
  }, [isActive, isTabVisible, searchOpen, fitAndSyncSize]);

  // 页内搜索
  const handleSearch = (direction: "next" | "prev") => {
    if (!searchQuery.trim() || !searchRef.current) return;
    if (direction === "next") {
      searchRef.current.findNext(searchQuery, { caseSensitive });
    } else {
      searchRef.current.findPrevious(searchQuery, { caseSensitive });
    }
  };

  return (
    <div
      className="group relative flex h-full w-full flex-col overflow-hidden transition-colors"
      style={{
        backgroundColor: theme.ui.appBg,
        boxShadow: canClose
          ? isActive
            ? `inset 0 0 0 1px ${theme.ui.accent}66`
            : `inset 0 0 0 1px ${theme.ui.border}`
          : "none",
      }}
      onMouseDown={() => {
        if (!isActive) setActivePane(tabId, pane.id);
      }}
    >
      {/* 悬浮微操作栏（分屏/搜索/关闭） */}
      <div
        className="pointer-events-none absolute top-2 right-2.5 z-20 flex items-center gap-1 rounded-md px-1.5 py-1 opacity-0 backdrop-blur-md transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100"
        style={{
          backgroundColor: `${theme.ui.elevatedBg}dd`,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <button
          type="button"
          title="向右分屏"
          onClick={(e) => {
            e.stopPropagation();
            splitActivePane("vertical", pane.id);
          }}
          className="rounded p-1 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Columns2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="向下分屏"
          onClick={(e) => {
            e.stopPropagation();
            splitActivePane("horizontal", pane.id);
          }}
          className="rounded p-1 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Rows2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="终端内搜索"
          onClick={(e) => {
            e.stopPropagation();
            setSearchOpen(true);
            requestAnimationFrame(() => searchInputRef.current?.focus());
          }}
          className="rounded p-1 transition hover:bg-white/10"
          style={{ color: theme.ui.textMuted }}
        >
          <Search className="h-3.5 w-3.5" />
        </button>
        {canClose && (
          <button
            type="button"
            title="关闭此分屏"
            onClick={(e) => {
              e.stopPropagation();
              closePane(tabId, pane.id);
            }}
            className="rounded p-1 transition hover:bg-red-500/20 hover:text-red-400"
            style={{ color: theme.ui.textMuted }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* 浮动搜索栏 */}
      {searchOpen && (
        <div
          className="absolute top-2.5 right-3 z-30 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
            color: theme.ui.textPrimary,
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Search className="h-3.5 w-3.5 shrink-0 opacity-60" />
          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim()) {
                searchRef.current?.findNext(e.target.value, { caseSensitive });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSearch(e.shiftKey ? "prev" : "next");
              } else if (e.key === "Escape") {
                setSearchOpen(false);
                termRef.current?.focus();
              }
            }}
            placeholder="在终端输出中搜索..."
            className="w-44 bg-transparent text-xs outline-none placeholder:opacity-50"
          />
          <button
            type="button"
            title="区分大小写"
            onClick={() => setCaseSensitive((v) => !v)}
            className="rounded px-1.5 py-0.5 text-[11px] font-medium transition"
            style={{
              backgroundColor: caseSensitive ? theme.ui.accentSoft : "transparent",
              color: caseSensitive ? theme.ui.accent : theme.ui.textMuted,
            }}
          >
            Aa
          </button>
          <button
            type="button"
            title="上一个"
            onClick={() => handleSearch("prev")}
            className="rounded p-1 hover:bg-white/10"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="下一个"
            onClick={() => handleSearch("next")}
            className="rounded p-1 hover:bg-white/10"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="关闭搜索"
            onClick={() => {
              setSearchOpen(false);
              termRef.current?.focus();
            }}
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 终端实际渲染容器：外层留足四周安全内边距并同步主题背景，避免缩放或余数行露黑边 */}
      <div
        className="min-h-0 flex-1 overflow-hidden px-3 py-2"
        style={{ backgroundColor: theme.xterm.background || theme.ui.appBg }}
      >
        <div ref={containerRef} className="h-full w-full overflow-hidden" />
      </div>

      {/* 进程退出或异常时的优雅重建提示栏 */}
      {(pane.status === "exited" || pane.status === "error") && (
        <div
          className="flex items-center justify-between px-3.5 py-2 text-xs"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            borderTop: `1px solid ${theme.ui.border}`,
            color: theme.ui.textPrimary,
          }}
        >
          <span className="opacity-85">
            {pane.status === "exited"
              ? `终端会话已结束（退出码 ${pane.exitCode ?? 0}）`
              : "终端会话启动或运行异常"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRestartToken((v) => v + 1)}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition hover:brightness-110"
              style={{
                backgroundColor: theme.ui.accentSoft,
                color: theme.ui.accent,
              }}
            >
              <RotateCw className="h-3 w-3" />
              重新启动
            </button>
            {canClose && (
              <button
                type="button"
                onClick={() => closePane(tabId, pane.id)}
                className="rounded-md px-2 py-1 opacity-75 transition hover:bg-white/10 hover:opacity-100"
              >
                关闭面板
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
