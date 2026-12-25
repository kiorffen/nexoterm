import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Braces,
  Trash2,
} from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface DiffToolProps {
  theme: TerminalTheme;
}

interface DiffLine {
  type: "equal" | "add" | "del";
  oldLineNo: number | null;
  newLineNo: number | null;
  text: string;
}

const SAMPLE_LEFT = `{
  "service": "nexoterm-api",
  "version": "0.4.0",
  "features": {
    "tools": 11,
    "fileExplorer": true
  },
  "timeoutMs": 5000
}`;

const SAMPLE_RIGHT = `{
  "timeoutMs": 3000,
  "service": "nexoterm-api",
  "features": {
    "fileExplorer": true,
    "tools": 20,
    "portInspector": true
  },
  "version": "0.5.0"
}`;

function sortJsonKeysDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortJsonKeysDeep);
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(val as Record<string, unknown>).sort()) {
      out[key] = sortJsonKeysDeep((val as Record<string, unknown>)[key]);
    }
    return out;
  }
  return val;
}

/** 轻量 LCS 行级 Diff 算法（限制超大矩阵防止卡顿） */
function computeLineDiff(
  leftText: string,
  rightText: string,
  ignoreTrim: boolean,
): DiffLine[] {
  const a = leftText === "" ? [] : leftText.split(/\r?\n/);
  const b = rightText === "" ? [] : rightText.split(/\r?\n/);

  const norm = (s: string) => (ignoreTrim ? s.trim() : s);
  const m = a.length;
  const n = b.length;

  // 保护超大文本（超过 1500 行退化为按行逐一比对）
  if (m * n > 2_000_000) {
    const maxLen = Math.max(m, n);
    const out: DiffLine[] = [];
    for (let i = 0; i < maxLen; i++) {
      if (i < m && i < n && norm(a[i]) === norm(b[i])) {
        out.push({ type: "equal", oldLineNo: i + 1, newLineNo: i + 1, text: b[i] });
      } else {
        if (i < m) out.push({ type: "del", oldLineNo: i + 1, newLineNo: null, text: a[i] });
        if (i < n) out.push({ type: "add", oldLineNo: null, newLineNo: i + 1, text: b[i] });
      }
    }
    return out;
  }

  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (norm(a[i]) === norm(b[j])) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (norm(a[i]) === norm(b[j])) {
      out.push({ type: "equal", oldLineNo: i + 1, newLineNo: j + 1, text: b[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "del", oldLineNo: i + 1, newLineNo: null, text: a[i] });
      i++;
    } else {
      out.push({ type: "add", oldLineNo: null, newLineNo: j + 1, text: b[j] });
      j++;
    }
  }
  while (i < m) {
    out.push({ type: "del", oldLineNo: i + 1, newLineNo: null, text: a[i] });
    i++;
  }
  while (j < n) {
    out.push({ type: "add", oldLineNo: null, newLineNo: j + 1, text: b[j] });
    j++;
  }
  return out;
}

export function DiffTool({ theme }: DiffToolProps) {
  const [left, setLeft] = useState(SAMPLE_LEFT);
  const [right, setRight] = useState(SAMPLE_RIGHT);
  const [ignoreTrim, setIgnoreTrim] = useState(false);
  const [onlyChanges, setOnlyChanges] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const normalizeBothJson = () => {
    try {
      const parsedL = JSON.parse(left);
      const parsedR = JSON.parse(right);
      setLeft(JSON.stringify(sortJsonKeysDeep(parsedL), null, 2));
      setRight(JSON.stringify(sortJsonKeysDeep(parsedR), null, 2));
      setNotice("已将两侧 JSON 按键名排序并格式化，消除字段顺序干扰");
      setTimeout(() => setNotice(null), 2200);
    } catch {
      setNotice("至少有一侧不是合法 JSON，无法执行 JSON 规范化排序");
      setTimeout(() => setNotice(null), 2200);
    }
  };

  const diffLines = useMemo(
    () => computeLineDiff(left, right, ignoreTrim),
    [left, right, ignoreTrim],
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let equal = 0;
    for (const line of diffLines) {
      if (line.type === "add") added++;
      else if (line.type === "del") removed++;
      else equal++;
    }
    return { added, removed, equal };
  }, [diffLines]);

  const visibleLines = useMemo(
    () => (onlyChanges ? diffLines.filter((l) => l.type !== "equal") : diffLines),
    [diffLines, onlyChanges],
  );

  return (
    <div className="space-y-3 text-xs">
      {/* 操作栏 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={normalizeBothJson}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-110"
            style={{
              backgroundColor: theme.ui.accentSoft,
              color: theme.ui.accent,
              border: `1px solid ${theme.ui.accent}`,
            }}
          >
            <Braces className="h-3.5 w-3.5" />
            <span>JSON 键排序再对比</span>
          </button>

          <button
            type="button"
            onClick={() => setIgnoreTrim((v) => !v)}
            className="rounded-lg px-2 py-1 text-[11px] transition"
            style={{
              backgroundColor: ignoreTrim
                ? theme.ui.accentSoft
                : theme.ui.elevatedBg,
              color: ignoreTrim ? theme.ui.accent : theme.ui.textMuted,
              border: `1px solid ${ignoreTrim ? theme.ui.accent : theme.ui.border}`,
            }}
          >
            忽略空白
          </button>

          <button
            type="button"
            onClick={() => setOnlyChanges((v) => !v)}
            className="rounded-lg px-2 py-1 text-[11px] transition"
            style={{
              backgroundColor: onlyChanges
                ? theme.ui.accentSoft
                : theme.ui.elevatedBg,
              color: onlyChanges ? theme.ui.accent : theme.ui.textMuted,
              border: `1px solid ${onlyChanges ? theme.ui.accent : theme.ui.border}`,
            }}
          >
            仅看差异
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="互换 A / B"
            onClick={() => {
              const tmp = left;
              setLeft(right);
              setRight(tmp);
            }}
            className="rounded-md p-1.5 opacity-70 transition hover:bg-white/10 hover:opacity-100"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="清空"
            onClick={() => {
              setLeft("");
              setRight("");
            }}
            className="rounded-md p-1.5 opacity-70 transition hover:bg-white/10 hover:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {notice && (
        <div
          className="rounded-lg px-2.5 py-1.5 text-[11px]"
          style={{
            backgroundColor: theme.ui.accentSoft,
            color: theme.ui.accent,
          }}
        >
          {notice}
        </div>
      )}

      {/* 双栏输入区 */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <div className="text-[10px] font-medium opacity-60">原始文本 (A)</div>
          <textarea
            rows={6}
            value={left}
            onChange={(e) => setLeft(e.target.value)}
            placeholder="粘贴旧版本文本或 JSON..."
            className="w-full resize-y rounded-xl p-2.5 font-mono text-[11px] leading-relaxed outline-none"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
              color: theme.ui.textPrimary,
            }}
          />
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-medium opacity-60">目标文本 (B)</div>
          <textarea
            rows={6}
            value={right}
            onChange={(e) => setRight(e.target.value)}
            placeholder="粘贴新版本文本或 JSON..."
            className="w-full resize-y rounded-xl p-2.5 font-mono text-[11px] leading-relaxed outline-none"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
              color: theme.ui.textPrimary,
            }}
          />
        </div>
      </div>

      {/* 差异结果面板 */}
      <div
        className="overflow-hidden rounded-xl"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div
          className="flex items-center justify-between px-3 py-2 text-[11px]"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            borderBottom: `1px solid ${theme.ui.border}`,
          }}
        >
          <span className="font-semibold">差异视图</span>
          <div className="flex items-center gap-2.5 font-mono text-[10px]">
            <span style={{ color: "#34d399" }}>+{stats.added} 新增</span>
            <span style={{ color: "#f87171" }}>-{stats.removed} 删除</span>
            <span className="opacity-55">{stats.equal} 相同</span>
          </div>
        </div>

        {stats.added === 0 && stats.removed === 0 ? (
          <div className="py-6 text-center text-[11px] text-emerald-400">
            两侧内容完全一致，无差异
          </div>
        ) : (
          <div className="max-h-72 overflow-auto font-mono text-[11px] leading-5">
            {visibleLines.map((line, idx) => {
              const bg =
                line.type === "add"
                  ? "rgba(52, 211, 153, 0.12)"
                  : line.type === "del"
                    ? "rgba(248, 113, 113, 0.13)"
                    : "transparent";
              const sign = line.type === "add" ? "+" : line.type === "del" ? "-" : " ";
              const signColor =
                line.type === "add"
                  ? "#34d399"
                  : line.type === "del"
                    ? "#f87171"
                    : theme.ui.textMuted;
              return (
                <div
                  key={idx}
                  className="flex items-start px-2"
                  style={{ backgroundColor: bg }}
                >
                  <span className="w-7 shrink-0 select-none pr-1.5 text-right text-[10px] opacity-40 tabular-nums">
                    {line.oldLineNo ?? ""}
                  </span>
                  <span className="w-7 shrink-0 select-none pr-1.5 text-right text-[10px] opacity-40 tabular-nums">
                    {line.newLineNo ?? ""}
                  </span>
                  <span
                    className="w-4 shrink-0 select-none font-bold"
                    style={{ color: signColor }}
                  >
                    {sign}
                  </span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-all">
                    {line.text || " "}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
