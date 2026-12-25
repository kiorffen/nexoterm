import { useEffect, useMemo, useRef, useState } from "react";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  highlightSelectionMatches,
  openSearchPanel,
  searchKeymap,
} from "@codemirror/search";
import { tags } from "@lezer/highlight";
import { json } from "@codemirror/lang-json";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";
import { markdown } from "@codemirror/lang-markdown";
import { yaml } from "@codemirror/lang-yaml";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import {
  Braces,
  Check,
  ChevronUp,
  Copy,
  CornerDownRight,
  FileCode2,
  FileText,
  History,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  WrapText,
  X,
} from "lucide-react";
import { resolveTheme } from "../themes/presets";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type { EditorLanguageId, TerminalTheme } from "../types/terminal";

const LANGUAGE_OPTIONS: { id: EditorLanguageId; label: string }[] = [
  { id: "plain", label: "Plain Text" },
  { id: "json", label: "JSON" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "sql", label: "SQL" },
  { id: "yaml", label: "YAML" },
  { id: "markdown", label: "Markdown" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "shell", label: "Shell / Config" },
];

function getLanguageExtension(lang: EditorLanguageId): Extension {
  switch (lang) {
    case "json":
      return json();
    case "javascript":
      return javascript({ jsx: true });
    case "typescript":
      return javascript({ jsx: true, typescript: true });
    case "python":
      return python();
    case "sql":
      return sql();
    case "yaml":
      return yaml();
    case "markdown":
      return markdown();
    case "html":
      return html();
    case "css":
      return css();
    default:
      return [];
  }
}

function buildEditorTheme(theme: TerminalTheme, fontFamily: string): Extension {
  const dark = theme.isDark;
  const syntaxStyle = HighlightStyle.define([
    { tag: tags.keyword, color: dark ? "#c084fc" : "#7c3aed" },
    { tag: tags.operator, color: dark ? "#38bdf8" : "#0284c7" },
    { tag: tags.string, color: dark ? "#34d399" : "#059669" },
    { tag: tags.number, color: dark ? "#fbbf24" : "#d97706" },
    { tag: tags.bool, color: dark ? "#fb923c" : "#ea580c" },
    { tag: tags.null, color: dark ? "#f87171" : "#dc2626" },
    { tag: tags.propertyName, color: dark ? "#60a5fa" : "#2563eb" },
    { tag: tags.variableName, color: theme.ui.textPrimary },
    { tag: tags.function(tags.variableName), color: dark ? "#38bdf8" : "#0284c7" },
    { tag: tags.comment, color: theme.ui.textMuted, fontStyle: "italic" },
    { tag: tags.tagName, color: dark ? "#f472b6" : "#db2777" },
    { tag: tags.attributeName, color: dark ? "#fbbf24" : "#b45309" },
    { tag: tags.heading, color: theme.ui.accent, fontWeight: "700" },
  ]);

  const cmTheme = EditorView.theme(
    {
      "&": {
        height: "100%",
        backgroundColor: theme.ui.surfaceBg,
        color: theme.ui.textPrimary,
        fontSize: "12.5px",
        fontFamily,
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily,
        lineHeight: "1.55",
      },
      ".cm-content": {
        caretColor: theme.ui.accent,
        padding: "8px 10px",
      },
      ".cm-gutters": {
        backgroundColor: theme.ui.titlebarBg,
        color: theme.ui.textMuted,
        borderRight: `1px solid ${theme.ui.border}`,
        minWidth: "40px",
        userSelect: "none",
      },
      ".cm-activeLineGutter": {
        backgroundColor: theme.ui.accentSoft,
        color: theme.ui.accent,
      },
      ".cm-activeLine": {
        backgroundColor: dark
          ? "rgba(148, 163, 184, 0.06)"
          : "rgba(15, 23, 42, 0.04)",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: theme.ui.accent,
        borderLeftWidth: "2px",
      },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
        backgroundColor: theme.ui.accentSoft,
      },
      ".cm-selectionMatch": {
        backgroundColor: dark
          ? "rgba(56, 189, 248, 0.2)"
          : "rgba(14, 165, 233, 0.18)",
        borderRadius: "2px",
      },
      ".cm-panels": {
        backgroundColor: theme.ui.elevatedBg,
        color: theme.ui.textPrimary,
        borderBottom: `1px solid ${theme.ui.border}`,
      },
      ".cm-search": {
        padding: "6px 10px",
        fontSize: "12px",
      },
      ".cm-textfield": {
        backgroundColor: theme.ui.surfaceBg,
        color: theme.ui.textPrimary,
        border: `1px solid ${theme.ui.border}`,
        borderRadius: "6px",
        padding: "3px 8px",
        outline: "none",
      },
      ".cm-button": {
        backgroundImage: "none",
        backgroundColor: theme.ui.surfaceBg,
        color: theme.ui.textPrimary,
        border: `1px solid ${theme.ui.border}`,
        borderRadius: "6px",
        padding: "2px 8px",
        cursor: "pointer",
      },
      ".cm-button:hover": {
        borderColor: theme.ui.accent,
        color: theme.ui.accent,
      },
    },
    { dark },
  );

  return [cmTheme, syntaxHighlighting(syntaxStyle)];
}

export function BottomEditor() {
  const settings = useWorkspaceStore((s) => s.settings);
  const session = useWorkspaceStore((s) => s.editorSession);
  const saving = useWorkspaceStore((s) => s.editorSaving);
  const lastSavedAt = useWorkspaceStore((s) => s.editorLastSavedAt);
  const undoToast = useWorkspaceStore((s) => s.editorUndoToast);

  const setEditorOpen = useWorkspaceStore((s) => s.setEditorOpen);
  const setEditorHeight = useWorkspaceStore((s) => s.setEditorHeight);
  const toggleEditorWordWrap = useWorkspaceStore((s) => s.toggleEditorWordWrap);
  const createEditorTab = useWorkspaceStore((s) => s.createEditorTab);
  const closeEditorTab = useWorkspaceStore((s) => s.closeEditorTab);
  const setActiveEditorTab = useWorkspaceStore((s) => s.setActiveEditorTab);
  const updateEditorTabContent = useWorkspaceStore(
    (s) => s.updateEditorTabContent,
  );
  const renameEditorTab = useWorkspaceStore((s) => s.renameEditorTab);
  const setEditorTabLanguage = useWorkspaceStore((s) => s.setEditorTabLanguage);
  const saveEditorTabToDisk = useWorkspaceStore((s) => s.saveEditorTabToDisk);
  const restoreClosedEditorTab = useWorkspaceStore(
    (s) => s.restoreClosedEditorTab,
  );
  const deleteClosedEditorTab = useWorkspaceStore(
    (s) => s.deleteClosedEditorTab,
  );
  const clearClosedEditorHistory = useWorkspaceStore(
    (s) => s.clearClosedEditorHistory,
  );
  const dismissEditorUndoToast = useWorkspaceStore(
    (s) => s.dismissEditorUndoToast,
  );
  const flushEditorSessionNow = useWorkspaceStore(
    (s) => s.flushEditorSessionNow,
  );
  const writeToActiveTerminal = useWorkspaceStore((s) => s.writeToActiveTerminal);
  const sendJsonToToolbox = useWorkspaceStore((s) => s.sendJsonToToolbox);

  const theme = resolveTheme(settings.themeId, settings.customThemes);

  const [expanded, setExpanded] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [historyMenuOpen, setHistoryMenuOpen] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsPath, setSaveAsPath] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompRef = useRef(new Compartment());
  const wrapCompRef = useRef(new Compartment());
  const themeCompRef = useRef(new Compartment());
  const activeTabIdRef = useRef(session.activeTabId);

  const activeTab = useMemo(
    () =>
      session.tabs.find((t) => t.id === session.activeTabId) ?? session.tabs[0],
    [session.tabs, session.activeTabId],
  );

  activeTabIdRef.current = activeTab?.id ?? "";

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2200);
  };

  // 窗口卸载前立刻强制落盘一次 Hot Exit 会话，确保零丢失
  useEffect(() => {
    const onBeforeUnload = () => {
      flushEditorSessionNow();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [flushEditorSessionNow]);

  // 点击页面空白处关闭自绘语言菜单 / 最近关闭浮层
  useEffect(() => {
    if (!langMenuOpen && !historyMenuOpen) return;
    const onDocClick = () => {
      setLangMenuOpen(false);
      setHistoryMenuOpen(false);
    };
    window.addEventListener("click", onDocClick);
    return () => window.removeEventListener("click", onDocClick);
  }, [langMenuOpen, historyMenuOpen]);

  // 撤销恢复条 5.5 秒后自动淡出
  useEffect(() => {
    if (!undoToast) return;
    const t = window.setTimeout(() => dismissEditorUndoToast(), 5500);
    return () => window.clearTimeout(t);
  }, [undoToast, dismissEditorUndoToast]);

  // 挂载与切换活动标签页时初始化 CodeMirror 6 实例
  useEffect(() => {
    if (!session.isOpen || !editorHostRef.current || !activeTab) return;

    const currentTabId = activeTab.id;
    const initialAnchor = Math.min(
      Math.max(0, activeTab.cursorPos || 0),
      activeTab.content.length,
    );

    const state = EditorState.create({
      doc: activeTab.content,
      selection: { anchor: initialAnchor },
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        drawSelection(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        bracketMatching(),
        rectangularSelection(),
        crosshairCursor(),
        highlightSelectionMatches(),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          indentWithTab,
        ]),
        langCompRef.current.of(getLanguageExtension(activeTab.language)),
        wrapCompRef.current.of(session.wordWrap ? EditorView.lineWrapping : []),
        themeCompRef.current.of(buildEditorTheme(theme, settings.fontFamily)),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const text = update.state.doc.toString();
            const pos = update.state.selection.main.head;
            updateEditorTabContent(currentTabId, text, pos);
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: editorHostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // 仅在展开状态或切换标签 ID 时重建视图（避免打字时重绘丢失焦点和撤销栈）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.isOpen, activeTab?.id]);

  // 动态响应语言切换、自动换行与全局主题变更（不重置撤销历史与光标）
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeTab) return;
    view.dispatch({
      effects: [
        langCompRef.current.reconfigure(
          getLanguageExtension(activeTab.language),
        ),
        wrapCompRef.current.reconfigure(
          session.wordWrap ? EditorView.lineWrapping : [],
        ),
        themeCompRef.current.reconfigure(
          buildEditorTheme(theme, settings.fontFamily),
        ),
      ],
    });
  }, [activeTab?.language, session.wordWrap, theme, settings.fontFamily, activeTab]);

  if (!session.isOpen || !activeTab) return null;

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(true);
    setExpanded(false);
    const startY = e.clientY;
    const startH = session.height;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = startY - moveEvent.clientY;
      const maxH = Math.max(260, Math.floor(window.innerHeight * 0.78));
      const nextH = Math.min(maxH, Math.max(160, startH + delta));
      setEditorHeight(nextH);
    };

    const onMouseUp = () => {
      setDragging(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const handleSaveAction = async () => {
    if (activeTab.filePath) {
      try {
        const saved = await saveEditorTabToDisk(activeTab.id);
        flashToast(`已保存至 ${saved}`);
      } catch (err) {
        flashToast(err instanceof Error ? err.message : String(err));
      }
    } else {
      const ext =
        activeTab.language === "json"
          ? ".json"
          : activeTab.language === "sql"
            ? ".sql"
            : activeTab.language === "shell"
              ? ".sh"
              : activeTab.language === "markdown"
                ? ".md"
                : ".txt";
      setSaveAsPath(`~/Desktop/${activeTab.title}${ext}`);
      setSaveAsOpen(true);
    }
  };

  const handleConfirmSaveAs = async () => {
    if (!saveAsPath.trim()) return;
    try {
      const saved = await saveEditorTabToDisk(activeTab.id, saveAsPath.trim());
      setSaveAsOpen(false);
      flashToast(`已另存为 ${saved}`);
    } catch (err) {
      flashToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSendToTerminal = async () => {
    const view = viewRef.current;
    let payload = "";
    if (view) {
      const sel = view.state.selection.main;
      if (!sel.empty) {
        payload = view.state.sliceDoc(sel.from, sel.to);
      } else {
        payload = view.state.doc.toString();
      }
    } else {
      payload = activeTab.content;
    }
    const cleaned = payload.trim();
    if (!cleaned) {
      flashToast("当前内容为空");
      return;
    }
    const ok = await writeToActiveTerminal(cleaned.replace(/\r?\n/g, "\r") + "\r");
    flashToast(ok ? "已发送至当前终端" : "未找到活动终端会话");
  };

  const handleCopyAll = () => {
    void navigator.clipboard.writeText(activeTab.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent) => {
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    // 拦截编辑器区域内的 ⌘F / ⌘S / ⌘N，不与终端快捷键冲突
    if (mod && k === "f") {
      e.preventDefault();
      e.stopPropagation();
      if (viewRef.current) openSearchPanel(viewRef.current);
      return;
    }
    if (mod && k === "s") {
      e.preventDefault();
      e.stopPropagation();
      void handleSaveAction();
      return;
    }
    if (mod && k === "n") {
      e.preventDefault();
      e.stopPropagation();
      createEditorTab();
      return;
    }
    if (mod && e.shiftKey && k === "t") {
      e.preventDefault();
      e.stopPropagation();
      restoreClosedEditorTab();
    }
  };

  const closedHistory = session.closedHistory ?? [];

  const lineCount = activeTab.content
    ? activeTab.content.split(/\r?\n/).length
    : 1;
  const savedTimeText = lastSavedAt
    ? new Date(lastSavedAt).toTimeString().slice(0, 8)
    : "";
  const currentLangLabel =
    LANGUAGE_OPTIONS.find((l) => l.id === activeTab.language)?.label ??
    "Plain Text";
  const looksLikeJson =
    activeTab.language === "json" ||
    activeTab.content.trim().startsWith("{") ||
    activeTab.content.trim().startsWith("[");

  return (
    <section
      data-bottom-editor="true"
      onKeyDown={handleEditorKeyDown}
      className="relative flex w-full shrink-0 flex-col overflow-hidden"
      style={{
        height: expanded ? "68vh" : `${session.height}px`,
        backgroundColor: theme.ui.surfaceBg,
        borderTop: `1px solid ${theme.ui.border}`,
        color: theme.ui.textPrimary,
      }}
    >
      {dragging && <div className="fixed inset-0 z-50 cursor-row-resize" />}

      {/* 顶部边缘拖拽调高手柄 */}
      <div
        onMouseDown={handleResizeStart}
        title="上下拖拽调整底部编辑器高度"
        className="group absolute inset-x-0 top-0 z-30 h-1.5 cursor-row-resize"
      >
        <div
          className={`h-[2px] w-full transition-opacity ${
            dragging ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
          style={{ backgroundColor: theme.ui.accent }}
        />
      </div>

      {/* 方案 A 顶部 Sublime 风格多标签栏 */}
      <div
        className="flex h-9 shrink-0 items-center justify-between gap-2 px-2 select-none"
        style={{
          backgroundColor: theme.ui.titlebarBg,
          borderBottom: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {session.tabs.map((tab) => {
            const active = tab.id === activeTab.id;
            const isRenaming = renamingTabId === tab.id;
            return (
              <div
                key={tab.id}
                onClick={() => setActiveEditorTab(tab.id)}
                onAuxClick={(e) => {
                  if (e.button === 1) closeEditorTab(tab.id);
                }}
                onDoubleClick={() => {
                  if (!tab.filePath) {
                    setRenamingTabId(tab.id);
                    setRenameDraft(tab.title);
                  }
                }}
                title={tab.filePath || "双击重命名草稿（关闭或崩溃自动恢复）"}
                className="group flex h-7 max-w-[180px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs transition"
                style={{
                  backgroundColor: active
                    ? theme.ui.accentSoft
                    : "transparent",
                  color: active ? theme.ui.accent : theme.ui.textMuted,
                  border: `1px solid ${active ? theme.ui.border : "transparent"}`,
                }}
              >
                {tab.filePath ? (
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-80" />
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0 opacity-75" />
                )}

                {isRenaming ? (
                  <input
                    autoFocus
                    value={renameDraft}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => {
                      if (renameDraft.trim()) {
                        renameEditorTab(tab.id, renameDraft);
                      }
                      setRenamingTabId(null);
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === "Enter") {
                        if (renameDraft.trim()) {
                          renameEditorTab(tab.id, renameDraft);
                        }
                        setRenamingTabId(null);
                      } else if (e.key === "Escape") {
                        setRenamingTabId(null);
                      }
                    }}
                    className="w-24 rounded bg-black/25 px-1 text-xs outline-none"
                    style={{ color: theme.ui.textPrimary }}
                  />
                ) : (
                  <span className="truncate font-medium">{tab.title}</span>
                )}

                {tab.dirty ? (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                    title="已自动热暂存，按 ⌘S 写回原磁盘文件"
                  />
                ) : !tab.filePath && tab.content.trim().length > 0 ? (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/70"
                    title="有内容草稿（关闭后自动进入最近关闭回收站）"
                  />
                ) : null}

                <button
                  type="button"
                  title="关闭标签页"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeEditorTab(tab.id);
                  }}
                  className={`ml-0.5 rounded p-0.5 transition hover:bg-white/15 ${
                    active ? "opacity-70 hover:opacity-100" : "opacity-0 group-hover:opacity-75"
                  }`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            title="新建草稿标签 (⌘N)"
            onClick={() => createEditorTab()}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 右侧极简线性操作按钮 */}
        <div className="flex shrink-0 items-center gap-1">
          {/* 最近关闭（持久化回收站） */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              title="最近关闭的有内容草稿（最多保留 20 条，⌘⇧T 秒恢复）"
              onClick={() => {
                setLangMenuOpen(false);
                setHistoryMenuOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] transition hover:bg-white/10"
              style={{
                backgroundColor: historyMenuOpen
                  ? theme.ui.accentSoft
                  : "transparent",
                color: historyMenuOpen ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              <History className="h-3.5 w-3.5" />
              {closedHistory.length > 0 && (
                <span
                  className="rounded px-1 font-mono text-[10px]"
                  style={{
                    backgroundColor: theme.ui.accentSoft,
                    color: theme.ui.accent,
                  }}
                >
                  {closedHistory.length}
                </span>
              )}
            </button>

            {historyMenuOpen && (
              <div
                className="absolute top-8 right-0 z-50 w-72 space-y-1.5 rounded-xl p-2 shadow-2xl"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                  color: theme.ui.textPrimary,
                }}
              >
                <div
                  className="flex items-center justify-between border-b px-1.5 pb-1.5 text-[11px]"
                  style={{ borderColor: theme.ui.border }}
                >
                  <span className="font-semibold">
                    最近关闭 ({closedHistory.length}/20)
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] opacity-55">
                      ⌘⇧T
                    </span>
                    {closedHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          clearClosedEditorHistory();
                          setHistoryMenuOpen(false);
                        }}
                        className="text-[10px] opacity-65 transition hover:text-red-400 hover:opacity-100"
                      >
                        清空
                      </button>
                    )}
                  </div>
                </div>

                {closedHistory.length === 0 ? (
                  <div className="py-6 text-center text-[11px] opacity-55">
                    暂无已关闭的有内容草稿
                  </div>
                ) : (
                  <div className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
                    {closedHistory.map((item) => {
                      const firstLine =
                        item.content
                          .split(/\r?\n/)
                          .find((l) => l.trim().length > 0) || "(空行)";
                      const timeText = item.closedAt
                        ? new Date(item.closedAt).toTimeString().slice(0, 8)
                        : "";
                      return (
                        <div
                          key={item.id}
                          className="group flex items-start justify-between gap-2 rounded-lg p-2 transition hover:brightness-110"
                          style={{
                            backgroundColor: theme.ui.surfaceBg,
                            border: `1px solid ${theme.ui.border}`,
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium">
                              <span className="truncate">{item.title}</span>
                              {timeText && (
                                <span className="shrink-0 font-mono text-[9px] opacity-45">
                                  {timeText}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[10px] opacity-55">
                              {firstLine}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                restoreClosedEditorTab(item.id);
                                setHistoryMenuOpen(false);
                              }}
                              className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold transition hover:brightness-110"
                              style={{
                                backgroundColor: theme.ui.accentSoft,
                                color: theme.ui.accent,
                              }}
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              恢复
                            </button>
                            <button
                              type="button"
                              title="永久移除"
                              onClick={() => deleteClosedEditorTab(item.id)}
                              className="rounded p-1 opacity-40 transition hover:bg-white/10 hover:text-red-400 hover:opacity-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            title="查找与替换 (⌘F)"
            onClick={() => viewRef.current && openSearchPanel(viewRef.current)}
            className="rounded-md p-1.5 transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            <Search className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={expanded ? "还原编辑器高度" : "展开大视野模式"}
            onClick={() => setExpanded((v) => !v)}
            className="rounded-md p-1.5 transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            {expanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            title="收起底部编辑器 (⌘⇧E)"
            onClick={() => setEditorOpen(false)}
            className="rounded-md p-1.5 transition hover:bg-white/10"
            style={{ color: theme.ui.textMuted }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 可选行内「另存为」路径输入条 */}
      {saveAsOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleConfirmSaveAs();
          }}
          className="flex shrink-0 items-center gap-2 px-3 py-1.5 text-xs"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            borderBottom: `1px solid ${theme.ui.border}`,
          }}
        >
          <span className="shrink-0 opacity-70">保存到路径：</span>
          <input
            autoFocus
            value={saveAsPath}
            onChange={(e) => setSaveAsPath(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSaveAsOpen(false);
            }}
            placeholder="输入路径（支持 ~/Desktop/note.txt）..."
            className="min-w-0 flex-1 rounded px-2 py-1 font-mono text-[11px] outline-none"
            style={{
              backgroundColor: theme.ui.surfaceBg,
              border: `1px solid ${theme.ui.accent}`,
              color: theme.ui.textPrimary,
            }}
          />
          <button
            type="submit"
            className="rounded px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: theme.ui.accentSoft,
              color: theme.ui.accent,
            }}
          >
            保存
          </button>
          <button
            type="button"
            onClick={() => setSaveAsOpen(false)}
            className="rounded px-2 py-1 text-[11px] opacity-65 hover:opacity-100"
          >
            取消
          </button>
        </form>
      )}

      {/* CodeMirror 6 主编辑区域 */}
      <div ref={editorHostRef} className="min-h-0 flex-1 overflow-hidden" />

      {/* 极简哑光底部状态栏 */}
      <div
        className="flex h-7 shrink-0 items-center justify-between gap-2 px-3 text-[11px] select-none"
        style={{
          backgroundColor: theme.ui.titlebarBg,
          borderTop: `1px solid ${theme.ui.border}`,
          color: theme.ui.textMuted,
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          {undoToast ? (
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="truncate font-medium"
                style={{ color: theme.ui.accent }}
              >
                已关闭「{undoToast.title}」并存入最近关闭
              </span>
              <button
                type="button"
                onClick={() => restoreClosedEditorTab(undoToast.historyId)}
                className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition hover:brightness-110"
                style={{
                  backgroundColor: theme.ui.accentSoft,
                  color: theme.ui.accent,
                  border: `1px solid ${theme.ui.accent}`,
                }}
              >
                <RotateCcw className="h-2.5 w-2.5" />
                撤销恢复 (⌘⇧T)
              </button>
            </div>
          ) : (
            <>
              <span
                className="shrink-0 font-medium"
                style={{ color: saving ? "#fbbf24" : "#34d399" }}
              >
                {saving
                  ? "● 正在暂存..."
                  : `● 已自动暂存${savedTimeText ? ` ${savedTimeText}` : ""}`}
              </span>
              <span className="hidden shrink-0 font-mono text-[10px] opacity-75 sm:inline">
                {lineCount} 行 · {activeTab.content.length} 字符
              </span>
              {activeTab.filePath && (
                <span
                  title={activeTab.filePath}
                  className="hidden truncate font-mono text-[10px] opacity-60 md:inline"
                >
                  {activeTab.filePath}
                </span>
              )}
              {toast && (
                <span
                  className="truncate font-medium"
                  style={{ color: theme.ui.accent }}
                >
                  · {toast}
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* 自定义哑光语法选择器（无原生反光下拉框） */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] transition hover:brightness-115"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${langMenuOpen ? theme.ui.accent : theme.ui.border}`,
                color: theme.ui.textPrimary,
              }}
            >
              <span>{currentLangLabel}</span>
              <ChevronUp className="h-3 w-3 opacity-60" />
            </button>

            {langMenuOpen && (
              <div
                className="absolute right-0 bottom-7 z-40 max-h-56 w-36 overflow-y-auto rounded-lg p-1 shadow-2xl"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                  color: theme.ui.textPrimary,
                }}
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const selected = opt.id === activeTab.language;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setEditorTabLanguage(activeTab.id, opt.id);
                        setLangMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left font-mono text-[11px] transition hover:bg-white/10"
                      style={{
                        backgroundColor: selected
                          ? theme.ui.accentSoft
                          : "transparent",
                        color: selected ? theme.ui.accent : theme.ui.textPrimary,
                      }}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-3 w-3" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            title="切换自动换行"
            onClick={toggleEditorWordWrap}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition"
            style={{
              backgroundColor: session.wordWrap
                ? theme.ui.accentSoft
                : theme.ui.elevatedBg,
              color: session.wordWrap ? theme.ui.accent : theme.ui.textMuted,
              border: `1px solid ${session.wordWrap ? theme.ui.accent : theme.ui.border}`,
            }}
          >
            <WrapText className="h-3 w-3" />
            <span>换行</span>
          </button>

          <button
            type="button"
            title="复制全文"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition hover:bg-white/10"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
              color: copied ? "#34d399" : theme.ui.textPrimary,
            }}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "已复制" : "复制"}</span>
          </button>

          {looksLikeJson && (
            <button
              type="button"
              title="将当前内容送到右侧 JSON 序列化分析器"
              onClick={() => {
                sendJsonToToolbox(activeTab.content);
                flashToast("已送入右侧 JSON 分析器");
              }}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition hover:brightness-110"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
                color: theme.ui.textPrimary,
              }}
            >
              <Braces className="h-3 w-3" />
              <span>JSON分析</span>
            </button>
          )}

          <button
            type="button"
            title={activeTab.filePath ? "保存到原磁盘文件 (⌘S)" : "另存为本地文件 (⌘S)"}
            onClick={() => void handleSaveAction()}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition hover:brightness-110"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${activeTab.dirty ? "#fbbf24" : theme.ui.border}`,
              color: activeTab.dirty ? "#fbbf24" : theme.ui.textPrimary,
            }}
          >
            <Save className="h-3 w-3" />
            <span>{activeTab.filePath ? "保存" : "另存为"}</span>
          </button>

          <button
            type="button"
            title="将选中内容（或全文）发送到当前终端执行"
            onClick={() => void handleSendToTerminal()}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition hover:brightness-110"
            style={{
              backgroundColor: theme.ui.accentSoft,
              color: theme.ui.accent,
              border: `1px solid ${theme.ui.accent}`,
            }}
          >
            <CornerDownRight className="h-3 w-3" />
            <span>送终端</span>
          </button>
        </div>
      </div>
    </section>
  );
}
