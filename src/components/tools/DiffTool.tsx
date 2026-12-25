import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Braces,
  ChevronDown,
  ChevronUp,
  Columns2,
  Rows2,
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

interface SplitRow {
  kind: "equal" | "modify" | "del" | "add";
  left: DiffLine | null;
  right: DiffLine | null;
}

interface InlineSegment {
  text: string;
  changed: boolean;
}

const SAMPLE_LEFT = `{
  "service": "nexoterm-api",
  "region": "ap-east-1",
  "logLevel": "info",
  "retries": 3,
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
  "region": "ap-east-1",
  "logLevel": "info",
  "retries": 3,
  "features": {
    "fileExplorer": true,
    "tools": 20,
    "bottomEditor": true
  },
  "version": "0.6.1"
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

/** 将连续的删除/新增行成对对齐为双列行 */
function buildSplitRows(raw: DiffLine[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let i = 0;
  while (i < raw.length) {
    if (raw[i].type === "equal") {
      rows.push({ kind: "equal", left: raw[i], right: raw[i] });
      i++;
      continue;
    }
    const dels: DiffLine[] = [];
    const adds: DiffLine[] = [];
    while (i < raw.length && raw[i].type !== "equal") {
      if (raw[i].type === "del") dels.push(raw[i]);
      else adds.push(raw[i]);
      i++;
    }
    const maxLen = Math.max(dels.length, adds.length);
    for (let k = 0; k < maxLen; k++) {
      const l = dels[k] ?? null;
      const r = adds[k] ?? null;
      rows.push({
        kind: l && r ? "modify" : l ? "del" : "add",
        left: l,
        right: r,
      });
    }
  }
  return rows;
}

/** 计算左右成对修改行的首尾公共前后缀，突出具体变动的字符片段 */
function diffPairSegments(
  a: string,
  b: string,
): { left: InlineSegment[]; right: InlineSegment[] } {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start++;
  }
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }

  const build = (str: string, endIdx: number): InlineSegment[] => {
    const segs: InlineSegment[] = [];
    if (start > 0) segs.push({ text: str.slice(0, start), changed: false });
    if (endIdx >= start) {
      segs.push({ text: str.slice(start, endIdx + 1), changed: true });
    }
    if (endIdx + 1 < str.length) {
      segs.push({ text: str.slice(endIdx + 1), changed: false });
    }
    return segs.length > 0 ? segs : [{ text: str, changed: false }];
  };

  return {
    left: build(a, endA),
    right: build(b, endB),
  };
}

export function DiffTool({ theme }: DiffToolProps) {
  const [left, setLeft] = useState(SAMPLE_LEFT);
  const [right, setRight] = useState(SAMPLE_RIGHT);
  const [viewMode, setViewMode] = useState<"split" | "unified">("split");
  const [inputsCollapsed, setInputsCollapsed] = useState(false);
  const [ignoreTrim, setIgnoreTrim] = useState(false);
  const [onlyChanges, setOnlyChanges] = useState(false);
  const [foldUnchanged, setFoldUnchanged] = useState(false);
  const [expandedHunks, setExpandedHunks] = useState<Set<number>>(
    () => new Set(),
  );
  const [notice, setNotice] = useState<string | null>(null);

  const normalizeBothJson = () => {
    try {
      const parsedL = JSON.parse(left);
      const parsedR = JSON.parse(right);
      setLeft(JSON.stringify(sortJsonKeysDeep(parsedL), null, 2));
      setRight(JSON.stringify(sortJsonKeysDeep(parsedR), null, 2));
      setExpandedHunks(new Set());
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

  const splitRows = useMemo(() => buildSplitRows(diffLines), [diffLines]);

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

  const visibleUnifiedLines = useMemo(
    () => (onlyChanges ? diffLines.filter((l) => l.type !== "equal") : diffLines),
    [diffLines, onlyChanges],
  );

  // 为双列视图构造可选折叠块（当开启「折叠相同行」且未开启「仅看差异」时）
  const splitDisplayBlocks = useMemo(() => {
    const base = onlyChanges
      ? splitRows.filter((r) => r.kind !== "equal")
      : splitRows;

    if (!foldUnchanged || onlyChanges) {
      return base.map((row) => ({ type: "row" as const, row }));
    }

    const blocks: (
      | { type: "row"; row: SplitRow }
      | { type: "fold"; hunkId: number; count: number }
    )[] = [];
    let i = 0;
    let hunkId = 0;
    while (i < base.length) {
      if (base[i].kind !== "equal") {
        blocks.push({ type: "row", row: base[i] });
        i++;
        continue;
      }
      const start = i;
      while (i < base.length && base[i].kind === "equal") i++;
      const len = i - start;
      if (len >= 5) {
        const curId = hunkId++;
        if (expandedHunks.has(curId)) {
          for (let k = start; k < i; k++) {
            blocks.push({ type: "row", row: base[k] });
          }
        } else {
          blocks.push({ type: "row", row: base[start] });
          blocks.push({ type: "fold", hunkId: curId, count: len - 2 });
          blocks.push({ type: "row", row: base[i - 1] });
        }
      } else {
        for (let k = start; k < i; k++) {
          blocks.push({ type: "row", row: base[k] });
        }
      }
    }
    return blocks;
  }, [splitRows, onlyChanges, foldUnchanged, expandedHunks]);

  const hatchStyle = {
    backgroundImage:
      "repeating-linear-gradient(-45deg, rgba(148,163,184,0.05), rgba(148,163,184,0.05) 5px, transparent 5px, transparent 10px)",
  };

  return (
    <div className="space-y-3 text-xs">
      {/* 操作工具栏 */}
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

          {viewMode === "split" && !onlyChanges && (
            <button
              type="button"
              onClick={() => {
                setFoldUnchanged((v) => !v);
                setExpandedHunks(new Set());
              }}
              className="rounded-lg px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor: foldUnchanged
                  ? theme.ui.accentSoft
                  : theme.ui.elevatedBg,
                color: foldUnchanged ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${foldUnchanged ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              折叠相同行
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title={inputsCollapsed ? "展开上方输入区" : "收起上方输入区以增大对比视野"}
            onClick={() => setInputsCollapsed((v) => !v)}
            className="inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-[11px] opacity-75 transition hover:bg-white/10 hover:opacity-100"
          >
            {inputsCollapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>展开输入</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>收起输入</span>
              </>
            )}
          </button>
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

      {/* 可折叠双栏输入区 */}
      {!inputsCollapsed && (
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
      )}

      {/* 差异结果面板（支持双列并排 + 字符级高亮 / 行内合并双模式） */}
      <div
        className="overflow-hidden rounded-xl"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px]"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            borderBottom: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="font-semibold">差异视图</span>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span style={{ color: "#34d399" }}>+{stats.added} 新增</span>
              <span style={{ color: "#f87171" }}>-{stats.removed} 删除</span>
              <span className="opacity-55">{stats.equal} 相同</span>
            </div>
          </div>

          {/* 极简哑光「双列 / 行内」分段切换器 */}
          <div
            className="flex items-center rounded-md p-0.5 text-[10px]"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition"
              style={{
                backgroundColor:
                  viewMode === "split" ? theme.ui.accentSoft : "transparent",
                color:
                  viewMode === "split" ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              <Columns2 className="h-3 w-3" />
              <span>双列</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("unified")}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition"
              style={{
                backgroundColor:
                  viewMode === "unified" ? theme.ui.accentSoft : "transparent",
                color:
                  viewMode === "unified" ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              <Rows2 className="h-3 w-3" />
              <span>行内</span>
            </button>
          </div>
        </div>

        {stats.added === 0 && stats.removed === 0 ? (
          <div className="py-6 text-center text-[11px] text-emerald-400">
            两侧内容完全一致，无差异
          </div>
        ) : viewMode === "split" ? (
          <>
            {/* 双列标题条 */}
            <div
              className="grid grid-cols-2 border-b px-2 py-1 text-[10px] opacity-60"
              style={{
                backgroundColor: theme.ui.titlebarBg,
                borderColor: theme.ui.border,
              }}
            >
              <div>原始文本 (A)</div>
              <div className="pl-2">目标文本 (B)</div>
            </div>

            <div
              className={`${
                inputsCollapsed ? "max-h-[62vh]" : "max-h-80"
              } overflow-auto font-mono text-[11px] leading-5`}
            >
              {splitDisplayBlocks.map((block, bIdx) => {
                if (block.type === "fold") {
                  return (
                    <button
                      key={`fold-${block.hunkId}`}
                      type="button"
                      onClick={() => {
                        setExpandedHunks((prev) => {
                          const next = new Set(prev);
                          next.add(block.hunkId);
                          return next;
                        });
                      }}
                      className="w-full border-y py-1 text-center font-sans text-[10px] transition hover:brightness-125"
                      style={{
                        backgroundColor: theme.ui.accentSoft,
                        color: theme.ui.accent,
                        borderColor: theme.ui.border,
                      }}
                    >
                      ⋯ 点击展开中间 {block.count} 行未变动内容 ⋯
                    </button>
                  );
                }

                const { row } = block;
                const pairSegs =
                  row.kind === "modify" && row.left && row.right
                    ? diffPairSegments(row.left.text, row.right.text)
                    : null;

                const leftBg = !row.left
                  ? undefined
                  : row.kind === "equal"
                    ? "transparent"
                    : "rgba(248, 113, 113, 0.13)";
                const rightBg = !row.right
                  ? undefined
                  : row.kind === "equal"
                    ? "transparent"
                    : "rgba(52, 211, 153, 0.12)";

                return (
                  <div
                    key={bIdx}
                    className="grid grid-cols-2 border-b"
                    style={{ borderColor: "rgba(148,163,184,0.08)" }}
                  >
                    {/* 左列 (A) */}
                    <div
                      className="flex min-w-0 items-start border-r"
                      style={{
                        ...(row.left ? { backgroundColor: leftBg } : hatchStyle),
                        borderColor: theme.ui.border,
                      }}
                    >
                      <span className="w-7 shrink-0 select-none pr-1.5 text-right text-[10px] opacity-40 tabular-nums">
                        {row.left?.oldLineNo ?? ""}
                      </span>
                      <span
                        className="w-3.5 shrink-0 select-none font-bold"
                        style={{
                          color:
                            row.left && row.kind !== "equal"
                              ? "#f87171"
                              : "transparent",
                        }}
                      >
                        {row.left && row.kind !== "equal" ? "-" : " "}
                      </span>
                      <span className="min-w-0 flex-1 whitespace-pre-wrap break-all pr-1.5">
                        {pairSegs
                          ? pairSegs.left.map((seg, si) =>
                              seg.changed ? (
                                <span
                                  key={si}
                                  className="rounded px-0.5"
                                  style={{
                                    backgroundColor: "rgba(248, 113, 113, 0.36)",
                                  }}
                                >
                                  {seg.text}
                                </span>
                              ) : (
                                <span key={si}>{seg.text}</span>
                              ),
                            )
                          : (row.left?.text ?? "\u00A0")}
                      </span>
                    </div>

                    {/* 右列 (B) */}
                    <div
                      className="flex min-w-0 items-start"
                      style={row.right ? { backgroundColor: rightBg } : hatchStyle}
                    >
                      <span className="w-7 shrink-0 select-none pr-1.5 text-right text-[10px] opacity-40 tabular-nums">
                        {row.right?.newLineNo ?? ""}
                      </span>
                      <span
                        className="w-3.5 shrink-0 select-none font-bold"
                        style={{
                          color:
                            row.right && row.kind !== "equal"
                              ? "#34d399"
                              : "transparent",
                        }}
                      >
                        {row.right && row.kind !== "equal" ? "+" : " "}
                      </span>
                      <span className="min-w-0 flex-1 whitespace-pre-wrap break-all pr-1.5">
                        {pairSegs
                          ? pairSegs.right.map((seg, si) =>
                              seg.changed ? (
                                <span
                                  key={si}
                                  className="rounded px-0.5"
                                  style={{
                                    backgroundColor: "rgba(52, 211, 153, 0.32)",
                                  }}
                                >
                                  {seg.text}
                                </span>
                              ) : (
                                <span key={si}>{seg.text}</span>
                              ),
                            )
                          : (row.right?.text ?? "\u00A0")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* 行内合并模式 */
          <div
            className={`${
              inputsCollapsed ? "max-h-[62vh]" : "max-h-80"
            } overflow-auto font-mono text-[11px] leading-5`}
          >
            {visibleUnifiedLines.map((line, idx) => {
              const bg =
                line.type === "add"
                  ? "rgba(52, 211, 153, 0.12)"
                  : line.type === "del"
                    ? "rgba(248, 113, 113, 0.13)"
                    : "transparent";
              const sign =
                line.type === "add" ? "+" : line.type === "del" ? "-" : " ";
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
