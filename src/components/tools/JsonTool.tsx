import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownAZ,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Minimize2,
  Quote,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";
import type { TerminalTheme } from "../../types/terminal";

interface JsonToolProps {
  theme: TerminalTheme;
  isWide: boolean;
}

type JsonViewMode = "code" | "tree";

const SAMPLE_JSON =
  '"{\\"service\\":\\"nexoterm-edge\\",\\"status\\":\\"ok\\",\\"latency_ms\\":18,\\"node\\":{\\"asn\\":\\"AS13335\\",\\"region\\":\\"us-west\\",\\"tags\\":[\\"residential\\",\\"clean\\"]}}"';

/** 递归按 Key 字典序排序 */
function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeys);
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortJsonKeys((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

/** 智能解析 JSON（自动兼容二次转义的 JSON 字符串，例如日志里的 \"...\"） */
function parseSmartJson(raw: string): { value: unknown; unescaped: boolean } {
  const trimmed = raw.trim();
  const first = JSON.parse(trimmed);
  if (typeof first === "string") {
    const inner = first.trim();
    if (
      (inner.startsWith("{") && inner.endsWith("}")) ||
      (inner.startsWith("[") && inner.endsWith("]"))
    ) {
      try {
        return { value: JSON.parse(inner), unescaped: true };
      } catch {
        return { value: first, unescaped: false };
      }
    }
  }
  return { value: first, unescaped: false };
}

function calcJsonStats(value: unknown, depth = 1): { nodes: number; maxDepth: number } {
  if (value === null || typeof value !== "object") {
    return { nodes: 1, maxDepth: depth };
  }
  const items = Array.isArray(value) ? value : Object.values(value);
  let nodes = 1;
  let maxDepth = depth;
  for (const item of items) {
    const sub = calcJsonStats(item, depth + 1);
    nodes += sub.nodes;
    if (sub.maxDepth > maxDepth) maxDepth = sub.maxDepth;
  }
  return { nodes, maxDepth };
}

interface TreeNodeProps {
  keyLabel?: string;
  value: unknown;
  path: string;
  depth: number;
  theme: TerminalTheme;
  onCopyPath: (path: string, value: unknown) => void;
}

function JsonTreeNode({
  keyLabel,
  value,
  path,
  depth,
  theme,
  onCopyPath,
}: TreeNodeProps) {
  const [expanded, setExpanded] = useState(depth < 3);

  const isObj = value !== null && typeof value === "object";
  const isArr = Array.isArray(value);

  if (!isObj) {
    const color =
      typeof value === "string"
        ? theme.xterm.green || "#34d399"
        : typeof value === "number"
          ? theme.xterm.magenta || "#c084fc"
          : typeof value === "boolean"
            ? theme.xterm.yellow || "#fbbf24"
            : theme.ui.textMuted;

    const rendered =
      typeof value === "string" ? `"${value}"` : String(value);

    return (
      <div className="group flex items-center justify-between gap-2 rounded px-1.5 py-0.5 hover:bg-white/5">
        <div className="min-w-0 break-all">
          {keyLabel !== undefined && (
            <>
              <span style={{ color: theme.xterm.cyan || theme.ui.accent }}>
                &quot;{keyLabel}&quot;
              </span>
              <span className="opacity-60">: </span>
            </>
          )}
          <span style={{ color }}>{rendered}</span>
        </div>
        <button
          type="button"
          onClick={() => onCopyPath(path, value)}
          title={`复制路径 ${path}`}
          className="shrink-0 rounded px-1.5 py-0.5 text-[10px] opacity-0 transition hover:bg-white/10 group-hover:opacity-85"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            color: theme.ui.accent,
          }}
        >
          {path}
        </button>
      </div>
    );
  }

  const entries = isArr
    ? (value as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div>
      <div className="group flex items-center justify-between gap-2 rounded px-1 py-0.5 hover:bg-white/5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 items-center gap-1 text-left"
        >
          {expanded ? (
            <ChevronDown className="h-3 w-3 shrink-0 opacity-65" />
          ) : (
            <ChevronRight className="h-3 w-3 shrink-0 opacity-65" />
          )}
          {keyLabel !== undefined && (
            <>
              <span style={{ color: theme.xterm.cyan || theme.ui.accent }}>
                &quot;{keyLabel}&quot;
              </span>
              <span className="opacity-60">: </span>
            </>
          )}
          <span className="opacity-60">
            {isArr ? `[ ${entries.length} items ]` : `{ ${entries.length} keys }`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onCopyPath(path, value)}
          title={`复制节点路径 ${path}`}
          className="shrink-0 rounded px-1.5 py-0.5 text-[10px] opacity-0 transition hover:bg-white/10 group-hover:opacity-85"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            color: theme.ui.accent,
          }}
        >
          {path}
        </button>
      </div>

      {expanded && (
        <div
          className="ml-2.5 pl-2.5"
          style={{ borderLeft: `1px solid ${theme.ui.border}` }}
        >
          {entries.map(([k, v]) => (
            <JsonTreeNode
              key={k}
              keyLabel={isArr ? undefined : k}
              value={v}
              path={isArr ? `${path}[${k}]` : `${path}.${k}`}
              depth={depth + 1}
              theme={theme}
              onCopyPath={onCopyPath}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function JsonTool({ theme, isWide }: JsonToolProps) {
  const pendingJsonPayload = useWorkspaceStore((s) => s.pendingJsonPayload);
  const consumePendingJsonPayload = useWorkspaceStore(
    (s) => s.consumePendingJsonPayload,
  );
  const [rawInput, setRawInput] = useState(SAMPLE_JSON);
  const [indent, setIndent] = useState<2 | 4>(2);
  const [viewMode, setViewMode] = useState<JsonViewMode>("code");
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // 接收来自文件管理器一键送入的 JSON 文件内容
  useEffect(() => {
    if (pendingJsonPayload !== null) {
      setRawInput(pendingJsonPayload);
      consumePendingJsonPayload();
    }
  }, [pendingJsonPayload, consumePendingJsonPayload]);

  const analysis = useMemo(() => {
    if (!rawInput.trim()) {
      return {
        empty: true as const,
        valid: false as const,
      };
    }
    try {
      const { value, unescaped } = parseSmartJson(rawInput);
      const formatted = JSON.stringify(value, null, indent);
      const bytes = new Blob([formatted]).size;
      const stats = calcJsonStats(value);
      return {
        empty: false as const,
        valid: true as const,
        value,
        unescaped,
        formatted,
        bytes,
        stats,
      };
    } catch (err) {
      return {
        empty: false as const,
        valid: false as const,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [rawInput, indent]);

  const flashCopied = (text: string) => {
    setCopiedMsg(text);
    window.setTimeout(() => setCopiedMsg(null), 1600);
  };

  const applyTransform = (mode: "pretty" | "minify" | "escape" | "sort") => {
    if (!analysis.valid) return;
    if (mode === "pretty") {
      setRawInput(JSON.stringify(analysis.value, null, indent));
    } else if (mode === "minify") {
      setRawInput(JSON.stringify(analysis.value));
    } else if (mode === "escape") {
      setRawInput(JSON.stringify(JSON.stringify(analysis.value)));
    } else if (mode === "sort") {
      setRawInput(JSON.stringify(sortJsonKeys(analysis.value), null, indent));
    }
  };

  const handleCopyOutput = async () => {
    const content = analysis.valid ? analysis.formatted : rawInput;
    try {
      await navigator.clipboard.writeText(content);
      flashCopied("已复制结果");
    } catch {
      // ignore
    }
  };

  const handleCopyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      flashCopied(`已复制 ${path}`);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 text-xs">
      {/* 工具动作栏 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={() => applyTransform("pretty")}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition hover:brightness-110 disabled:opacity-45"
            style={{
              backgroundColor: theme.ui.accentSoft,
              color: theme.ui.accent,
            }}
          >
            <Sparkles className="h-3 w-3" />
            <span>{analysis.valid && analysis.unescaped ? "反转义并美化" : "格式化"}</span>
          </button>
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={() => applyTransform("minify")}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition hover:bg-white/10 disabled:opacity-45"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <Minimize2 className="h-3 w-3" />
            <span>压缩</span>
          </button>
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={() => applyTransform("escape")}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition hover:bg-white/10 disabled:opacity-45"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <Quote className="h-3 w-3" />
            <span>转义</span>
          </button>
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={() => applyTransform("sort")}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition hover:bg-white/10 disabled:opacity-45"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <ArrowDownAZ className="h-3 w-3" />
            <span>键排序</span>
          </button>
          <button
            type="button"
            onClick={() => setIndent((v) => (v === 2 ? 4 : 2))}
            className="rounded-md px-2 py-1 font-mono text-[11px] opacity-80 transition hover:bg-white/10"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            {indent}空格
          </button>
          <button
            type="button"
            title="清空输入"
            onClick={() => setRawInput("")}
            className="rounded-md p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 源码 / 结构树视图切换 */}
        <div
          className="flex items-center rounded-lg p-0.5"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          {(
            [
              { id: "code", label: "源码" },
              { id: "tree", label: "结构树" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className="rounded-md px-2.5 py-0.5 text-[11px] font-medium transition"
              style={{
                backgroundColor:
                  viewMode === tab.id ? theme.ui.accentSoft : "transparent",
                color:
                  viewMode === tab.id ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 输入与结果区：宽屏自动左右双栏，标准宽度上下布局 */}
      <div
        className={`grid min-h-0 flex-1 gap-3 ${
          isWide ? "grid-cols-2" : "grid-rows-[minmax(120px,0.8fr)_minmax(180px,1.2fr)]"
        }`}
      >
        {/* 原始输入区 */}
        <div className="flex min-h-0 flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="opacity-65">原始文本（自动识别二次转义 JSON）</span>
            {analysis.empty ? (
              <span className="opacity-50">等待输入</span>
            ) : analysis.valid ? (
              <span className="font-medium text-emerald-400">
                ✓ 有效{analysis.unescaped ? "（已自动反转义）" : ""}
              </span>
            ) : (
              <span className="font-medium text-red-400">✕ 语法错误</span>
            )}
          </div>
          <textarea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            spellCheck={false}
            placeholder='粘贴 JSON 或带 \" 的序列化字符串...'
            className="min-h-0 flex-1 resize-none rounded-xl p-3 font-mono text-xs leading-relaxed outline-none placeholder:opacity-45"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          />
        </div>

        {/* 解析与树状分析区 */}
        <div
          className="flex min-h-0 flex-col overflow-hidden rounded-xl"
          style={{
            backgroundColor: theme.ui.titlebarBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div
            className="flex shrink-0 items-center justify-between px-3 py-1.5 text-[11px]"
            style={{ borderBottom: `1px solid ${theme.ui.border}` }}
          >
            <span className="font-mono opacity-70">
              {analysis.valid
                ? `${analysis.bytes} B · 深度 ${analysis.stats.maxDepth} · ${analysis.stats.nodes} 节点`
                : "解析输出"}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyOutput()}
              className="inline-flex items-center gap-1 font-medium transition hover:opacity-100"
              style={{ color: theme.ui.accent }}
            >
              {copiedMsg ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>{copiedMsg}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>复制结果</span>
                </>
              )}
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed select-text">
            {analysis.empty ? (
              <div className="py-8 text-center opacity-50">
                在输入框粘贴 JSON 后实时呈现解析结果与节点树
              </div>
            ) : !analysis.valid ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-400">
                <div className="font-semibold">JSON 语法解析失败</div>
                <div className="mt-1 opacity-90">{analysis.error}</div>
              </div>
            ) : viewMode === "code" ? (
              <pre className="whitespace-pre-wrap break-all">
                {analysis.formatted}
              </pre>
            ) : (
              <JsonTreeNode
                value={analysis.value}
                path="$"
                depth={0}
                theme={theme}
                onCopyPath={(p) => void handleCopyPath(p)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
