import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Braces,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  CornerDownLeft,
  Crosshair,
  ExternalLink,
  FileCode2,
  FileImage,
  FileJson,
  Files,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Home,
  Loader2,
  Pencil,
  RefreshCw,
  Scissors,
  Search,
  Star,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { sessionBridge } from "../core/sessionBridge";
import { resolveTheme } from "../themes/presets";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import type {
  DirectoryListing,
  FilePreviewResult,
  FsEntry,
  QuickLocation,
  TerminalTheme,
} from "../types/terminal";

type SortBy = "name" | "mtime" | "ctime" | "size";
type RightColMode = "size" | "mtime" | "ctime";

function formatShortTime(ms: number): string {
  if (!ms) return "-";
  const d = new Date(ms);
  const now = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  if (d.getFullYear() === now.getFullYear()) {
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${mm}-${dd} ${hh}:${mi}`;
  }
  const yy = String(d.getFullYear()).slice(-2);
  return `${yy}-${mm}-${dd}`;
}

function formatFullTime(ms: number): string {
  if (!ms) return "-";
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function formatFileSize(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** 安全转义 Shell 单引号路径，避免含空格或特殊字符路径执行异常 */
function quoteShellPath(raw: string): string {
  return `'${raw.replace(/'/g, "'\\''")}'`;
}

function renderEntryIcon(entry: FsEntry, theme: TerminalTheme) {
  if (entry.kind === "dir") {
    return (
      <Folder
        className="h-3.5 w-3.5 shrink-0"
        style={{ color: theme.xterm.blue || theme.ui.accent }}
      />
    );
  }
  if (entry.ext === "json") {
    return (
      <FileJson
        className="h-3.5 w-3.5 shrink-0"
        style={{ color: theme.xterm.yellow || "#fbbf24" }}
      />
    );
  }
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(entry.ext)) {
    return (
      <FileImage
        className="h-3.5 w-3.5 shrink-0"
        style={{ color: theme.xterm.magenta || "#c084fc" }}
      />
    );
  }
  if (
    [
      "ts",
      "tsx",
      "js",
      "jsx",
      "rs",
      "py",
      "go",
      "sh",
      "zsh",
      "toml",
      "yaml",
      "yml",
      "css",
      "html",
    ].includes(entry.ext)
  ) {
    return (
      <FileCode2
        className="h-3.5 w-3.5 shrink-0"
        style={{ color: theme.xterm.green || "#34d399" }}
      />
    );
  }
  return <FileText className="h-3.5 w-3.5 shrink-0 opacity-65" />;
}

export function FileExplorer() {
  const open = useWorkspaceStore((s) => s.fileExplorerOpen);
  const setOpen = useWorkspaceStore((s) => s.setFileExplorerOpen);
  const settings = useWorkspaceStore((s) => s.settings);
  const togglePinnedDir = useWorkspaceStore((s) => s.togglePinnedDir);
  const createTab = useWorkspaceStore((s) => s.createTab);
  const getActiveSessionId = useWorkspaceStore((s) => s.getActiveSessionId);
  const writeToActiveTerminal = useWorkspaceStore((s) => s.writeToActiveTerminal);
  const sendJsonToToolbox = useWorkspaceStore((s) => s.sendJsonToToolbox);
  const openDiskFileInEditor = useWorkspaceStore((s) => s.openDiskFileInEditor);

  const theme = resolveTheme(settings.themeId, settings.customThemes);

  const [width, setWidth] = useState(300);
  const [dragging, setDragging] = useState(false);

  const [listing, setListing] = useState<DirectoryListing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("name");
  const [rightCol, setRightCol] = useState<RightColMode>("size");
  const [hoveredEntry, setHoveredEntry] = useState<FsEntry | null>(null);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [quickLocations, setQuickLocations] = useState<QuickLocation[]>([]);

  // 浏览器式前进/后退历史栈
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  // 可编辑路径地址栏
  const [editingPath, setEditingPath] = useState(false);
  const [pathDraft, setPathDraft] = useState("");
  const pathInputRef = useRef<HTMLInputElement | null>(null);

  // 新建文件夹 & 重命名 & 废纸篓二次确认
  const [creatingDir, setCreatingDir] = useState(false);
  const [newDirName, setNewDirName] = useState("");
  const [renamingEntry, setRenamingEntry] = useState<FsEntry | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmTrashEntry, setConfirmTrashEntry] = useState<FsEntry | null>(null);

  // 右键菜单（条目菜单 + 空白处菜单）
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    entry: FsEntry;
  } | null>(null);
  const [emptyMenu, setEmptyMenu] = useState<{ x: number; y: number } | null>(
    null,
  );

  // 文件复制 / 剪切状态（同时同步 macOS / Windows 系统文件剪贴板）
  const [fileClipboard, setFileClipboard] = useState<{
    path: string;
    name: string;
    mode: "copy" | "cut";
  } | null>(null);
  const [pasting, setPasting] = useState(false);

  // 底部极速文件预览
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [preview, setPreview] = useState<FilePreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2200);
  }, []);

  const loadDir = useCallback(
    async (
      targetPath?: string | null,
      options?: { pushHistory?: boolean; hiddenOverride?: boolean },
    ) => {
      const hidden = options?.hiddenOverride ?? showHidden;
      setLoading(true);
      setError(null);
      try {
        const res = await sessionBridge.listDirectory(targetPath, hidden);
        setListing(res);
        setFilterText("");
        if (options?.pushHistory !== false) {
          setHistory((prev) => {
            const sliced = prev.slice(0, historyIdx + 1);
            if (sliced[sliced.length - 1] === res.path) return sliced;
            const next = [...sliced, res.path];
            setHistoryIdx(next.length - 1);
            return next;
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [historyIdx, showHidden],
  );

  // 首次打开时拉取系统快捷入口，并自动对齐当前激活终端的工作目录！
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!open || initializedRef.current) return;
    initializedRef.current = true;
    void sessionBridge.getQuickLocations().then(setQuickLocations);

    const init = async () => {
      const sid = getActiveSessionId();
      const cwd = sid ? await sessionBridge.getSessionCwd(sid) : null;
      await loadDir(cwd || undefined, { pushHistory: true });
    };
    void init();
  }, [open, getActiveSessionId, loadDir]);

  // 切换显示隐藏文件时刷新当前目录
  const handleToggleHidden = () => {
    const next = !showHidden;
    setShowHidden(next);
    if (listing?.path) {
      void loadDir(listing.path, { pushHistory: false, hiddenOverride: next });
    }
  };

  // 点击页面其他位置收起右键菜单、排序菜单与书签弹层
  useEffect(() => {
    if (!contextMenu && !emptyMenu && !sortMenuOpen && !bookmarksOpen) return;
    const close = () => {
      setContextMenu(null);
      setEmptyMenu(null);
      setSortMenuOpen(false);
      setBookmarksOpen(false);
    };
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [contextMenu, emptyMenu, sortMenuOpen, bookmarksOpen]);

  // 同步当前激活终端的实时工作目录到文件管理器
  const handleSyncFromTerminal = async () => {
    const sid = getActiveSessionId();
    if (!sid) {
      flashToast("当前没有活跃终端会话");
      return;
    }
    const cwd = await sessionBridge.getSessionCwd(sid);
    if (cwd) {
      await loadDir(cwd, { pushHistory: true });
      flashToast("已同步至终端当前目录");
    } else {
      flashToast("未能读取终端当前路径");
    }
  };

  // 让终端一键 cd 到指定目录
  const handleCdInTerminal = async (dirPath: string) => {
    const ok = await writeToActiveTerminal(`cd ${quoteShellPath(dirPath)}\r`);
    flashToast(ok ? "已向终端发送 cd 命令" : "当前无活跃终端");
  };

  // 将安全引号路径插入终端当前光标处
  const handleInsertPath = async (targetPath: string) => {
    const ok = await writeToActiveTerminal(`${quoteShellPath(targetPath)} `);
    flashToast(ok ? "已插入路径到终端" : "当前无活跃终端");
  };

  const handleCopyPath = async (targetPath: string) => {
    try {
      await navigator.clipboard.writeText(targetPath);
      flashToast("已复制完整路径");
    } catch {
      flashToast("复制失败");
    }
  };

  // 复制真实文件/目录（同步写入系统剪贴板，可直接 ⌘V 粘贴到 Finder / 微信 / 飞书等）
  const handleCopyFile = async (entry: FsEntry) => {
    setFileClipboard({ path: entry.path, name: entry.name, mode: "copy" });
    try {
      await sessionBridge.copyFilesToClipboard([entry.path]);
      flashToast(`已复制「${entry.name}」，可粘贴到目录或 Finder`);
    } catch {
      flashToast(`已在应用内复制「${entry.name}」`);
    }
  };

  // 剪切真实文件/目录（移动到目标目录）
  const handleCutFile = (entry: FsEntry) => {
    setFileClipboard({ path: entry.path, name: entry.name, mode: "cut" });
    flashToast(`已剪切「${entry.name}」，在目标目录粘贴即可移动`);
  };

  // 粘贴文件/目录（优先尊重应用内剪切，否则读取系统剪贴板以支持从 Finder 复制过来粘贴）
  const handlePasteFiles = async (targetDir?: string) => {
    const dest = targetDir || listing?.path;
    if (!dest || pasting) return;

    setPasting(true);
    try {
      let mode: "copy" | "cut" = "copy";
      let sources: string[] | null = null;

      if (fileClipboard?.mode === "cut") {
        mode = "cut";
        sources = [fileClipboard.path];
      } else {
        const sysFiles = await sessionBridge.getClipboardFiles();
        if (sysFiles.length > 0) {
          sources = sysFiles;
          mode = "copy";
        } else if (fileClipboard) {
          sources = [fileClipboard.path];
          mode = "copy";
        }
      }

      const res = await sessionBridge.pasteEntries(dest, sources, mode);
      if (mode === "cut") {
        setFileClipboard(null);
      }
      if (listing?.path) {
        await loadDir(listing.path, { pushHistory: false });
      }
      const actionText = res.mode === "cut" ? "已移动" : "已粘贴";
      if (res.pasted.length === 1) {
        const name = res.pasted[0].split(/[\\/]/).filter(Boolean).pop() || "";
        flashToast(`${actionText}「${name}」`);
      } else {
        flashToast(`${actionText} ${res.pasted.length} 项`);
      }
    } catch (err) {
      flashToast(err instanceof Error ? err.message : "粘贴失败");
    } finally {
      setPasting(false);
    }
  };

  // 在文件管理器内响应 ⌘C / ⌘X / ⌘V 文件操作（输入框内保留原生文本编辑）
  const handleExplorerKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest("input, textarea, [contenteditable='true']")) {
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    if (!mod || e.shiftKey || e.altKey) return;
    const key = e.key.toLowerCase();

    if (key === "v") {
      e.preventDefault();
      e.stopPropagation();
      void handlePasteFiles();
      return;
    }
    if ((key === "c" || key === "x") && selectedPath && listing) {
      const entry = listing.entries.find((it) => it.path === selectedPath);
      if (!entry) return;
      e.preventDefault();
      e.stopPropagation();
      if (key === "c") {
        void handleCopyFile(entry);
      } else {
        handleCutFile(entry);
      }
    }
  };

  const handleOpenPreview = async (entry: FsEntry) => {
    setSelectedPath(entry.path);
    setPreviewLoading(true);
    try {
      const res = await sessionBridge.readFilePreview(entry.path);
      setPreview(res);
    } catch (err) {
      flashToast(err instanceof Error ? err.message : "预览失败");
      setPreview(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCreateDir = async () => {
    if (!listing?.path || !newDirName.trim()) {
      setCreatingDir(false);
      return;
    }
    try {
      await sessionBridge.createDirectory(listing.path, newDirName.trim());
      setNewDirName("");
      setCreatingDir(false);
      await loadDir(listing.path, { pushHistory: false });
      flashToast("已创建文件夹");
    } catch (err) {
      flashToast(err instanceof Error ? err.message : "创建失败");
    }
  };

  const handleRenameSubmit = async () => {
    if (!renamingEntry || !renameDraft.trim()) {
      setRenamingEntry(null);
      return;
    }
    if (renameDraft.trim() === renamingEntry.name) {
      setRenamingEntry(null);
      return;
    }
    try {
      await sessionBridge.renameEntry(renamingEntry.path, renameDraft.trim());
      setRenamingEntry(null);
      if (listing?.path) {
        await loadDir(listing.path, { pushHistory: false });
      }
      flashToast("已重命名");
    } catch (err) {
      flashToast(err instanceof Error ? err.message : "重命名失败");
    }
  };

  const handleConfirmTrash = async () => {
    if (!confirmTrashEntry) return;
    const target = confirmTrashEntry;
    setConfirmTrashEntry(null);
    try {
      await sessionBridge.trashEntry(target.path);
      if (preview?.path === target.path) {
        setPreview(null);
        setSelectedPath(null);
      }
      if (listing?.path) {
        await loadDir(listing.path, { pushHistory: false });
      }
      flashToast(`已将「${target.name}」移至废纸篓`);
    } catch (err) {
      flashToast(err instanceof Error ? err.message : "移至废纸篓失败");
    }
  };

  // 构建面包屑路径段（主目录自动折叠为 ~ 显示）
  const breadcrumbs = useMemo(() => {
    if (!listing) return [];
    const { path, homePath } = listing;
    const segments: { label: string; fullPath: string }[] = [];

    if (homePath && (path === homePath || path.startsWith(`${homePath}/`))) {
      segments.push({ label: "~", fullPath: homePath });
      const rest = path.slice(homePath.length).split("/").filter(Boolean);
      let acc = homePath;
      for (const part of rest) {
        acc = `${acc}/${part}`;
        segments.push({ label: part, fullPath: acc });
      }
      return segments;
    }

    const parts = path.split("/").filter(Boolean);
    segments.push({ label: "/", fullPath: "/" });
    let acc = "";
    for (const part of parts) {
      acc = `${acc}/${part}`;
      segments.push({ label: part, fullPath: acc });
    }
    return segments;
  }, [listing]);

  const filteredEntries = useMemo(() => {
    if (!listing) return [];
    const q = filterText.trim().toLowerCase();
    const list = q
      ? listing.entries.filter((e) => e.name.toLowerCase().includes(q))
      : [...listing.entries];

    list.sort((a, b) => {
      const aDir = a.kind === "dir" ? 1 : 0;
      const bDir = b.kind === "dir" ? 1 : 0;
      if (aDir !== bDir) return bDir - aDir;
      if (sortBy === "size") return b.size - a.size;
      if (sortBy === "mtime") return b.modifiedMs - a.modifiedMs;
      if (sortBy === "ctime") return b.createdMs - a.createdMs;
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });
    return list;
  }, [listing, filterText, sortBy]);

  if (!open) return null;

  const isPinned = Boolean(
    listing?.path && settings.pinnedDirs.includes(listing.path),
  );
  const canBack = historyIdx > 0;
  const canForward = historyIdx >= 0 && historyIdx < history.length - 1;

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(true);
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(540, Math.max(220, startW + (ev.clientX - startX)));
      setWidth(next);
    };
    const onUp = () => {
      setDragging(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <aside
      tabIndex={-1}
      onKeyDown={handleExplorerKeyDown}
      className="relative flex h-full shrink-0 flex-col overflow-hidden text-xs outline-none select-none"
      style={{
        width: `${width}px`,
        backgroundColor: theme.ui.surfaceBg,
        borderRight: `1px solid ${theme.ui.border}`,
        color: theme.ui.textPrimary,
      }}
    >
      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}

      {/* 右侧边缘拖拽调宽手柄 */}
      <div
        onMouseDown={handleResizeStart}
        title="拖拽调整文件管理器宽度"
        className="group absolute inset-y-0 right-0 z-30 w-1.5 cursor-col-resize"
      >
        <div
          className={`ml-auto h-full w-[2px] transition-opacity ${
            dragging ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
          style={{ backgroundColor: theme.ui.accent }}
        />
      </div>

      {/* 顶栏控制区 */}
      <div
        className="shrink-0 space-y-2 px-2.5 py-2"
        style={{
          backgroundColor: theme.ui.titlebarBg,
          borderBottom: `1px solid ${theme.ui.border}`,
        }}
      >
        {/* 导航 + 终端双向同步动作 */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canBack}
              title="后退"
              onClick={() => {
                if (!canBack) return;
                const nextIdx = historyIdx - 1;
                setHistoryIdx(nextIdx);
                void loadDir(history[nextIdx], { pushHistory: false });
              }}
              className="rounded p-1 transition hover:bg-white/10 disabled:opacity-30"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canForward}
              title="前进"
              onClick={() => {
                if (!canForward) return;
                const nextIdx = historyIdx + 1;
                setHistoryIdx(nextIdx);
                void loadDir(history[nextIdx], { pushHistory: false });
              }}
              className="rounded p-1 transition hover:bg-white/10 disabled:opacity-30"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!listing?.parentPath}
              title="上级目录"
              onClick={() =>
                listing?.parentPath && void loadDir(listing.parentPath)
              }
              className="rounded p-1 transition hover:bg-white/10 disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="主目录 (~)"
              onClick={() => void loadDir(listing?.homePath || "~")}
              className="rounded p-1 transition hover:bg-white/10"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              title="同步当前终端的实时工作目录"
              onClick={() => void handleSyncFromTerminal()}
              className="rounded p-1 transition hover:bg-white/10"
              style={{ color: theme.ui.textMuted }}
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="让终端一键 cd 到当前浏览目录"
              onClick={() =>
                listing?.path && void handleCdInTerminal(listing.path)
              }
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition hover:brightness-110"
              style={{
                backgroundColor: theme.ui.accentSoft,
                color: theme.ui.accent,
              }}
            >
              <Terminal className="h-3 w-3" />
              <span>cd</span>
            </button>
            <button
              type="button"
              title="显示/隐藏点文件 (.env / .git)"
              onClick={handleToggleHidden}
              className="rounded px-1.5 py-0.5 font-mono text-[10px] transition"
              style={{
                backgroundColor: showHidden
                  ? theme.ui.accentSoft
                  : "transparent",
                color: showHidden ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${showHidden ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              .*
            </button>
            <button
              type="button"
              title="新建文件夹"
              onClick={() => {
                setCreatingDir(true);
                setNewDirName("");
              }}
              className="rounded p-1 transition hover:bg-white/10"
              style={{ color: theme.ui.textMuted }}
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="刷新"
              onClick={() =>
                listing?.path && void loadDir(listing.path, { pushHistory: false })
              }
              className="rounded p-1 transition hover:bg-white/10"
              style={{ color: theme.ui.textMuted }}
            >
              <RefreshCw
                className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              title="收起文件管理器 (⌘E)"
              onClick={() => setOpen(false)}
              className="rounded p-1 transition hover:bg-white/10"
              style={{ color: theme.ui.textMuted }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 可点击 / 可直接输入跳转的面包屑路径栏 */}
        <div
          className="flex items-center gap-1 rounded-lg px-2 py-1"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          {editingPath ? (
            <form
              className="flex flex-1 items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                setEditingPath(false);
                if (pathDraft.trim()) {
                  void loadDir(pathDraft.trim());
                }
              }}
            >
              <input
                ref={pathInputRef}
                value={pathDraft}
                onChange={(e) => setPathDraft(e.target.value)}
                onBlur={() => setEditingPath(false)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditingPath(false);
                }}
                placeholder="输入绝对路径或 ~/目录 回车跳转..."
                className="w-full bg-transparent font-mono text-[11px] outline-none"
              />
            </form>
          ) : (
            <div
              onDoubleClick={() => {
                setPathDraft(listing?.path || "~");
                setEditingPath(true);
                requestAnimationFrame(() => pathInputRef.current?.select());
              }}
              title="单击切换目录，双击直接输入路径跳转"
              className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto whitespace-nowrap font-mono text-[11px]"
            >
              {breadcrumbs.map((seg, idx) => (
                <span key={seg.fullPath} className="inline-flex items-center">
                  {idx > 0 && <span className="mx-0.5 opacity-35">/</span>}
                  <button
                    type="button"
                    onClick={() => void loadDir(seg.fullPath)}
                    className={`rounded px-1 py-0.5 transition hover:bg-white/10 ${
                      idx === breadcrumbs.length - 1
                        ? "font-semibold"
                        : "opacity-70"
                    }`}
                  >
                    {seg.label}
                  </button>
                </span>
              ))}
            </div>
          )}

          <button
            type="button"
            title="直接输入路径跳转"
            onClick={() => {
              setPathDraft(listing?.path || "~");
              setEditingPath(true);
              requestAnimationFrame(() => pathInputRef.current?.select());
            }}
            className="shrink-0 rounded p-0.5 opacity-60 transition hover:bg-white/10 hover:opacity-100"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            title={isPinned ? "取消收藏当前目录" : "收藏当前目录（同时可在 ⌘K 秒切）"}
            onClick={() => listing?.path && togglePinnedDir(listing.path)}
            className="shrink-0 rounded p-0.5 transition hover:bg-white/10"
            style={{ color: isPinned ? "#fbbf24" : theme.ui.textMuted }}
          >
            <Star
              className="h-3 w-3"
              fill={isPinned ? "#fbbf24" : "none"}
            />
          </button>
        </div>

        {/* 快捷书签弹层入口 + 快速过滤 + 排序（方案 A：头部精简为 3 行，彻底告别杂乱混排截断） */}
        <div className="relative flex items-center gap-1.5">
          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              title="我的收藏与系统常用位置（已同步至 ⌘K 秒切）"
              onClick={() => {
                setSortMenuOpen(false);
                setBookmarksOpen((v) => !v);
              }}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition hover:brightness-110"
              style={{
                backgroundColor: bookmarksOpen
                  ? theme.ui.accentSoft
                  : theme.ui.elevatedBg,
                border: `1px solid ${bookmarksOpen ? theme.ui.accent : theme.ui.border}`,
                color: bookmarksOpen ? theme.ui.accent : theme.ui.textPrimary,
              }}
            >
              <Star
                className="h-3 w-3 shrink-0 text-amber-400"
                fill={settings.pinnedDirs.length > 0 ? "#fbbf24" : "none"}
              />
              <span>书签</span>
              {settings.pinnedDirs.length > 0 && (
                <span className="font-mono text-[10px] opacity-70">
                  {settings.pinnedDirs.length}
                </span>
              )}
            </button>

            {bookmarksOpen && (
              <div
                className="absolute right-0 left-0 top-8 z-40 space-y-2.5 rounded-xl p-2.5 shadow-2xl"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                  color: theme.ui.textPrimary,
                }}
              >
                {/* 上半区：我的收藏目录 */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-1 text-[10px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                      <Star className="h-2.5 w-2.5" fill="#fbbf24" />
                      <span>我的收藏 ({settings.pinnedDirs.length})</span>
                    </span>
                    <span className="opacity-50">同步至 ⌘K 秒切</span>
                  </div>

                  {settings.pinnedDirs.length === 0 ? (
                    <div className="py-3 text-center text-[11px] opacity-50">
                      暂无收藏，点击地址栏右侧 ☆ 即可添加
                    </div>
                  ) : (
                    <div className="max-h-40 space-y-0.5 overflow-y-auto pr-0.5">
                      {settings.pinnedDirs.map((dir) => {
                        const label =
                          dir.split(/[\\/]/).filter(Boolean).pop() || dir;
                        const active = listing?.path === dir;
                        return (
                          <div
                            key={`pin-${dir}`}
                            onClick={() => {
                              setBookmarksOpen(false);
                              void loadDir(dir);
                            }}
                            title={dir}
                            className="group relative flex h-9 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 transition-colors hover:bg-white/10"
                            style={{
                              backgroundColor: active
                                ? theme.ui.accentSoft
                                : "transparent",
                            }}
                          >
                            <div className="min-w-0 flex-1 pr-12">
                              <div
                                className="truncate text-[11px] font-medium leading-tight"
                                style={{
                                  color: active
                                    ? theme.ui.accent
                                    : theme.ui.textPrimary,
                                }}
                              >
                                {label}
                              </div>
                              <div className="mt-0.5 truncate font-mono text-[9px] leading-tight opacity-50">
                                {dir}
                              </div>
                            </div>
                            <div className="pointer-events-none absolute right-1.5 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
                              <button
                                type="button"
                                title="在终端中 cd 到此目录"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setBookmarksOpen(false);
                                  void handleCdInTerminal(dir);
                                }}
                                className="rounded px-1.5 py-0.5 font-mono text-[10px] font-medium transition hover:brightness-110"
                                style={{
                                  backgroundColor: theme.ui.accentSoft,
                                  color: theme.ui.accent,
                                }}
                              >
                                cd
                              </button>
                              <button
                                type="button"
                                title="取消收藏"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePinnedDir(dir);
                                }}
                                className="rounded p-1 opacity-65 transition hover:bg-white/15 hover:text-red-400 hover:opacity-100"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div
                  className="h-[1px]"
                  style={{ backgroundColor: theme.ui.border }}
                />

                {/* 下半区：系统常用位置（规整 2 列哑光网格，绝不截断） */}
                <div className="space-y-1.5">
                  <div className="px-1 text-[10px] font-semibold opacity-60">
                    系统常用位置
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {quickLocations.map((loc) => {
                      const active = listing?.path === loc.path;
                      return (
                        <button
                          key={loc.path}
                          type="button"
                          title={loc.path}
                          onClick={() => {
                            setBookmarksOpen(false);
                            void loadDir(loc.path);
                          }}
                          className="h-7 truncate rounded-lg px-2 text-left text-[11px] font-medium transition hover:brightness-115"
                          style={{
                            backgroundColor: active
                              ? theme.ui.accentSoft
                              : theme.ui.surfaceBg,
                            color: active
                              ? theme.ui.accent
                              : theme.ui.textPrimary,
                            border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                          }}
                        >
                          {loc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md px-2"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <Search className="h-3 w-3 shrink-0 opacity-50" />
            <input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="过滤当前目录..."
              className="w-full bg-transparent text-[11px] outline-none placeholder:opacity-45"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText("")}
                className="opacity-60 hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          {/* 自定义哑光平面排序菜单（替代 macOS WKWebView 带反光的原生 <select>） */}
          <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                setBookmarksOpen(false);
                setSortMenuOpen((v) => !v);
              }}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] transition hover:brightness-110"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${sortMenuOpen ? theme.ui.accent : theme.ui.border}`,
                color: theme.ui.textPrimary,
              }}
            >
              <span>
                {sortBy === "name"
                  ? "名称"
                  : sortBy === "mtime"
                    ? "修改"
                    : sortBy === "ctime"
                      ? "创建"
                      : "大小"}
              </span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </button>

            {sortMenuOpen && (
              <div
                className="absolute right-0 z-40 mt-1 w-28 rounded-lg p-1 shadow-xl"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                  color: theme.ui.textPrimary,
                }}
              >
                {(
                  [
                    { id: "name", label: "名称" },
                    { id: "mtime", label: "修改时间" },
                    { id: "ctime", label: "创建时间" },
                    { id: "size", label: "文件大小" },
                  ] as { id: SortBy; label: string }[]
                ).map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSortBy(opt.id);
                        // 排序与右列显示指标智能联动
                        if (
                          opt.id === "size" ||
                          opt.id === "mtime" ||
                          opt.id === "ctime"
                        ) {
                          setRightCol(opt.id);
                        }
                        setSortMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] transition hover:bg-white/10"
                      style={{
                        backgroundColor: active
                          ? theme.ui.accentSoft
                          : "transparent",
                        color: active ? theme.ui.accent : theme.ui.textPrimary,
                      }}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="h-3 w-3" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 方案 A：紧凑单行右列显示切换（大小 / 修改 / 创建） */}
        <div className="flex items-center justify-between pt-0.5 text-[10px]">
          <span className="opacity-50">右列指标</span>
          <div
            className="flex items-center gap-0.5 rounded-md p-0.5"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            {(
              [
                { id: "size", label: "大小" },
                { id: "mtime", label: "修改" },
                { id: "ctime", label: "创建" },
              ] as { id: RightColMode; label: string }[]
            ).map((col) => {
              const active = rightCol === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setRightCol(col.id)}
                  className="rounded px-2 py-0.5 font-medium transition"
                  style={{
                    backgroundColor: active
                      ? theme.ui.accentSoft
                      : "transparent",
                    color: active ? theme.ui.accent : theme.ui.textMuted,
                  }}
                >
                  {col.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 行内新建文件夹输入框 */}
      {creatingDir && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCreateDir();
          }}
          className="flex items-center gap-1.5 px-2.5 py-1.5"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            borderBottom: `1px solid ${theme.ui.border}`,
          }}
        >
          <FolderPlus className="h-3.5 w-3.5 shrink-0" style={{ color: theme.ui.accent }} />
          <input
            autoFocus
            value={newDirName}
            onChange={(e) => setNewDirName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setCreatingDir(false);
            }}
            placeholder="输入新文件夹名称，回车创建"
            className="min-w-0 flex-1 bg-transparent text-[11px] outline-none"
          />
          <button
            type="submit"
            className="rounded p-1 hover:bg-white/10"
            style={{ color: theme.ui.accent }}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCreatingDir(false)}
            className="rounded p-1 opacity-60 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* 文件复制 / 剪切状态提示条（一键粘贴到当前目录） */}
      {fileClipboard && (
        <div
          className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            borderBottom: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex min-w-0 items-center gap-1.5">
            {fileClipboard.mode === "cut" ? (
              <Scissors className="h-3 w-3 shrink-0 text-amber-400" />
            ) : (
              <Files
                className="h-3 w-3 shrink-0"
                style={{ color: theme.ui.accent }}
              />
            )}
            <span className="truncate opacity-85">
              {fileClipboard.mode === "cut" ? "已剪切" : "已复制"}「
              {fileClipboard.name}」
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={pasting || !listing?.path}
              onClick={() => void handlePasteFiles()}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium transition hover:brightness-110 disabled:opacity-45"
              style={{
                backgroundColor: theme.ui.accentSoft,
                color: theme.ui.accent,
              }}
            >
              {pasting ? "粘贴中..." : "粘贴到此"}
            </button>
            <button
              type="button"
              title="清除剪贴板状态"
              onClick={() => setFileClipboard(null)}
              className="rounded p-0.5 opacity-55 hover:bg-white/10 hover:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* 轻量 Toast 反馈条 */}
      {toast && (
        <div
          className="px-3 py-1 text-[11px] font-medium"
          style={{
            backgroundColor: theme.ui.accentSoft,
            color: theme.ui.accent,
            borderBottom: `1px solid ${theme.ui.border}`,
          }}
        >
          {toast}
        </div>
      )}

      {/* 文件与目录滚动列表（右键空白处可粘贴文件 / 新建文件夹） */}
      <div
        className="min-h-0 flex-1 overflow-y-auto p-1.5"
        onContextMenu={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          setContextMenu(null);
          setEmptyMenu({ x: e.clientX, y: e.clientY });
        }}
      >
        {error ? (
          <div className="m-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-[11px] text-red-400">
            {error}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-12 text-center text-[11px] opacity-50">
            {loading ? "正在加载目录..." : "当前目录为空或无匹配项"}
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredEntries.map((entry) => {
              const isSelected = selectedPath === entry.path;
              const isRenaming = renamingEntry?.path === entry.path;

              if (isRenaming) {
                return (
                  <form
                    key={entry.path}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleRenameSubmit();
                    }}
                    className="flex h-8 items-center gap-1.5 rounded-lg px-2"
                    style={{
                      backgroundColor: theme.ui.elevatedBg,
                      border: `1px solid ${theme.ui.accent}`,
                    }}
                  >
                    {renderEntryIcon(entry, theme)}
                    <input
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => setRenamingEntry(null)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setRenamingEntry(null);
                      }}
                      className="min-w-0 flex-1 bg-transparent text-[11px] outline-none"
                    />
                  </form>
                );
              }

              const isCut =
                fileClipboard?.mode === "cut" &&
                fileClipboard.path === entry.path;

              return (
                <div
                  key={entry.path}
                  onClick={() => {
                    setSelectedPath(entry.path);
                    if (entry.kind === "dir") {
                      void loadDir(entry.path);
                    } else {
                      void handleOpenPreview(entry);
                    }
                  }}
                  onMouseEnter={() => setHoveredEntry(entry)}
                  onMouseLeave={() =>
                    setHoveredEntry((cur) =>
                      cur?.path === entry.path ? null : cur,
                    )
                  }
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setEmptyMenu(null);
                    setSelectedPath(entry.path);
                    setContextMenu({ x: e.clientX, y: e.clientY, entry });
                  }}
                  title={`${entry.name}\n修改时间：${formatFullTime(entry.modifiedMs)}\n创建时间：${formatFullTime(entry.createdMs)}${entry.kind !== "dir" ? `\n文件大小：${formatFileSize(entry.size)}` : ""}`}
                  className="group relative flex h-8 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 transition-colors hover:bg-white/5"
                  style={{
                    backgroundColor: isSelected
                      ? theme.ui.accentSoft
                      : undefined,
                    opacity: isCut ? 0.42 : entry.isHidden ? 0.72 : 1,
                  }}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2 pr-1">
                    {renderEntryIcon(entry, theme)}
                    <span
                      className={`truncate text-[12px] leading-none ${
                        entry.kind === "dir" ? "font-medium" : ""
                      }`}
                    >
                      {entry.name}
                    </span>
                  </div>

                  {/* 固定槽位 + opacity 切换，彻底杜绝 hover 时行高变化导致的列表上下晃动 */}
                  <div className="relative flex h-6 shrink-0 items-center justify-end">
                    {(rightCol !== "size" || entry.kind !== "dir") && (
                      <span className="whitespace-nowrap font-mono text-[10px] opacity-50 transition-opacity group-hover:opacity-0">
                        {rightCol === "size"
                          ? formatFileSize(entry.size)
                          : rightCol === "mtime"
                            ? formatShortTime(entry.modifiedMs)
                            : formatShortTime(entry.createdMs)}
                      </span>
                    )}
                    <div className="pointer-events-none absolute right-0 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
                      <button
                        type="button"
                        title="插入路径到终端光标处"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleInsertPath(entry.path);
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded transition hover:bg-white/15"
                        style={{ color: theme.ui.accent }}
                      >
                        <CornerDownLeft className="h-3 w-3" />
                      </button>
                      {entry.kind === "dir" && (
                        <button
                          type="button"
                          title="在终端中 cd 到此目录"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCdInTerminal(entry.path);
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded transition hover:bg-white/15"
                          style={{ color: theme.ui.textMuted }}
                        >
                          <Terminal className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 底部内置极速文件预览卡（文本 / JSON / 图片） */}
      {(preview || previewLoading) && (
        <div
          className="flex max-h-[240px] shrink-0 flex-col overflow-hidden"
          style={{
            backgroundColor: theme.ui.titlebarBg,
            borderTop: `1px solid ${theme.ui.border}`,
          }}
        >
          <div
            className="flex shrink-0 items-center justify-between gap-1.5 px-2.5 py-1.5"
            style={{ borderBottom: `1px solid ${theme.ui.border}` }}
          >
            <div className="min-w-0">
              <div className="truncate font-mono text-[11px] font-semibold">
                {preview?.name || "正在加载预览..."}
              </div>
              {preview && (
                <div className="space-y-0.5 text-[10px] opacity-60">
                  <div>
                    {formatFileSize(preview.size)}
                    {preview.truncated ? " · 已截取前 128 KB" : ""}
                  </div>
                  <div className="font-mono text-[9px] leading-tight">
                    改 {formatFullTime(preview.modifiedMs)}
                  </div>
                  <div className="font-mono text-[9px] leading-tight opacity-85">
                    建 {formatFullTime(preview.createdMs)}
                  </div>
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {preview?.kind === "text" && (
                <button
                  type="button"
                  title="在底部多标签编辑器中打开编辑"
                  onClick={() => {
                    void openDiskFileInEditor(preview.path)
                      .then(() => flashToast("已在底部编辑器打开"))
                      .catch((err) =>
                        flashToast(
                          err instanceof Error ? err.message : String(err),
                        ),
                      );
                  }}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition hover:brightness-110"
                  style={{
                    backgroundColor: theme.ui.accentSoft,
                    color: theme.ui.accent,
                  }}
                >
                  <FileCode2 className="h-3 w-3" />
                  <span>编辑</span>
                </button>
              )}
              {preview?.kind === "text" &&
                preview.content &&
                preview.ext === "json" && (
                  <button
                    type="button"
                    title="发送到右侧 JSON 序列化分析器"
                    onClick={() => {
                      if (preview.content) {
                        sendJsonToToolbox(preview.content);
                        flashToast("已送入右侧 JSON 分析器");
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition hover:brightness-110"
                    style={{
                      backgroundColor: theme.ui.accentSoft,
                      color: theme.ui.accent,
                    }}
                  >
                    <Braces className="h-3 w-3" />
                    <span>JSON分析</span>
                  </button>
                )}
              {preview && (
                <button
                  type="button"
                  title="用系统默认程序打开"
                  onClick={() => void sessionBridge.openWithDefaultApp(preview.path)}
                  className="rounded p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
                >
                  <ExternalLink className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                title="关闭预览"
                onClick={() => {
                  setPreview(null);
                  setSelectedPath(null);
                }}
                className="rounded p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto p-2.5 select-text">
            {previewLoading ? (
              <div className="flex items-center justify-center py-6 opacity-60">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : preview?.kind === "image" && preview.dataUri ? (
              <div className="flex items-center justify-center">
                <img
                  src={preview.dataUri}
                  alt={preview.name}
                  className="max-h-40 rounded-lg object-contain"
                />
              </div>
            ) : preview?.kind === "text" ? (
              <pre className="whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed opacity-90">
                {preview.content}
              </pre>
            ) : (
              <div className="space-y-2 py-4 text-center text-[11px] opacity-65">
                <div>二进制文件（{formatFileSize(preview?.size ?? 0)}），暂不支持纯文本预览</div>
                {preview && (
                  <button
                    type="button"
                    onClick={() => void sessionBridge.revealInOs(preview.path)}
                    className="rounded-md px-2.5 py-1 font-medium"
                    style={{
                      backgroundColor: theme.ui.accentSoft,
                      color: theme.ui.accent,
                    }}
                  >
                    在 Finder 中显示
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 固定高度底部状态栏（悬停即时显示完整改/建时间，零布局晃动） */}
      <div
        className="flex h-6 shrink-0 items-center justify-between gap-2 px-2.5 font-mono text-[10px]"
        style={{
          backgroundColor: theme.ui.titlebarBg,
          borderTop: `1px solid ${theme.ui.border}`,
          color: theme.ui.textMuted,
        }}
      >
        {hoveredEntry ? (
          <>
            <span className="truncate">
              改 {formatShortTime(hoveredEntry.modifiedMs)} · 建{" "}
              {formatShortTime(hoveredEntry.createdMs)}
            </span>
            <span className="shrink-0 opacity-80">
              {hoveredEntry.kind === "dir"
                ? "目录"
                : formatFileSize(hoveredEntry.size)}
            </span>
          </>
        ) : (
          <>
            <span className="opacity-65">{filteredEntries.length} 项</span>
            <span className="opacity-45">悬停查看创建/修改时间</span>
          </>
        )}
      </div>

      {/* 右键操作菜单 */}
      {contextMenu && (
        <div
          className="fixed z-50 w-48 rounded-xl p-1 shadow-2xl"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 200),
            top: Math.min(contextMenu.y, window.innerHeight - 360),
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
            color: theme.ui.textPrimary,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.entry.kind === "dir" && (
            <>
              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.entry.path;
                  setContextMenu(null);
                  void handleCdInTerminal(p);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
              >
                <Terminal className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
                <span>在终端中 cd 到此目录</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.entry.path;
                  setContextMenu(null);
                  createTab(p);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>在此目录新建终端标签</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.entry.path;
                  setContextMenu(null);
                  togglePinnedDir(p);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
              >
                <Star className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  {settings.pinnedDirs.includes(contextMenu.entry.path)
                    ? "取消收藏此目录"
                    : "收藏此目录"}
                </span>
              </button>
            </>
          )}
          {contextMenu.entry.kind === "file" && (
            <button
              type="button"
              onClick={() => {
                const p = contextMenu.entry.path;
                setContextMenu(null);
                void openDiskFileInEditor(p)
                  .then(() => flashToast("已在底部编辑器打开"))
                  .catch((err) =>
                    flashToast(err instanceof Error ? err.message : String(err)),
                  );
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
            >
              <FileCode2 className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
              <span>在底部编辑器打开</span>
            </button>
          )}
          <div
            className="my-1 h-[1px]"
            style={{ backgroundColor: theme.ui.border }}
          />
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.entry;
              setContextMenu(null);
              void handleCopyFile(target);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <span className="flex items-center gap-2">
              <Files className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
              <span>复制</span>
            </span>
            <span className="font-mono text-[10px] opacity-45">⌘C</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.entry;
              setContextMenu(null);
              handleCutFile(target);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <span className="flex items-center gap-2">
              <Scissors className="h-3.5 w-3.5" />
              <span>剪切</span>
            </span>
            <span className="font-mono text-[10px] opacity-45">⌘X</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const targetDir =
                contextMenu.entry.kind === "dir"
                  ? contextMenu.entry.path
                  : listing?.path;
              setContextMenu(null);
              void handlePasteFiles(targetDir);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <span className="flex items-center gap-2">
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>
                {contextMenu.entry.kind === "dir"
                  ? "粘贴到此文件夹"
                  : "粘贴到当前目录"}
              </span>
            </span>
            <span className="font-mono text-[10px] opacity-45">⌘V</span>
          </button>
          <div
            className="my-1 h-[1px]"
            style={{ backgroundColor: theme.ui.border }}
          />
          <button
            type="button"
            onClick={() => {
              const p = contextMenu.entry.path;
              setContextMenu(null);
              void handleInsertPath(p);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <CornerDownLeft className="h-3.5 w-3.5" />
            <span>插入路径到终端</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const p = contextMenu.entry.path;
              setContextMenu(null);
              void handleCopyPath(p);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>复制完整路径</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const p = contextMenu.entry.path;
              setContextMenu(null);
              void sessionBridge.revealInOs(p);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>在 Finder 中显示</span>
          </button>
          <div
            className="my-1 h-[1px]"
            style={{ backgroundColor: theme.ui.border }}
          />
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.entry;
              setContextMenu(null);
              setRenamingEntry(target);
              setRenameDraft(target.name);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>重命名</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.entry;
              setContextMenu(null);
              setConfirmTrashEntry(target);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-red-400 hover:bg-red-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>移至废纸篓</span>
          </button>
        </div>
      )}

      {/* 文件列表空白区域右键菜单 */}
      {emptyMenu && (
        <div
          className="fixed z-50 w-48 rounded-xl p-1 shadow-2xl"
          style={{
            left: Math.min(emptyMenu.x, window.innerWidth - 200),
            top: Math.min(emptyMenu.y, window.innerHeight - 160),
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
            color: theme.ui.textPrimary,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setEmptyMenu(null);
              void handlePasteFiles();
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <span className="flex items-center gap-2">
              <ClipboardPaste
                className="h-3.5 w-3.5"
                style={{ color: theme.ui.accent }}
              />
              <span>粘贴文件到此目录</span>
            </span>
            <span className="font-mono text-[10px] opacity-45">⌘V</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEmptyMenu(null);
              setCreatingDir(true);
              setNewDirName("");
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>新建文件夹</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEmptyMenu(null);
              if (listing?.path) {
                void loadDir(listing.path, { pushHistory: false });
              }
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>刷新</span>
          </button>
        </div>
      )}

      {/* 安全移至废纸篓二次确认弹窗 */}
      {confirmTrashEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onMouseDown={() => setConfirmTrashEntry(null)}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-2xl p-5 shadow-2xl"
            style={{
              backgroundColor: theme.ui.surfaceBg,
              border: `1px solid ${theme.ui.border}`,
              color: theme.ui.textPrimary,
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-semibold">确认移至废纸篓？</div>
            <p className="text-xs leading-relaxed opacity-80">
              将把 <span className="font-mono font-semibold">{confirmTrashEntry.name}</span>{" "}
              移入系统废纸篓（可在系统废纸篓中找回）。
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTrashEntry(null)}
                className="rounded-lg px-3 py-1.5 text-xs hover:bg-white/10"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmTrash()}
                className="rounded-lg bg-red-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
              >
                移至废纸篓
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
