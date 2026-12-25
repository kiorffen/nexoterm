import { useMemo, useState } from "react";
import { CalendarClock, Check, Copy } from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface CronToolProps {
  theme: TerminalTheme;
}

const PRESETS = [
  { label: "每 5 分钟", expr: "*/5 * * * *" },
  { label: "每小时整点", expr: "0 * * * *" },
  { label: "每天 03:00", expr: "0 3 * * *" },
  { label: "工作日 09:30", expr: "30 9 * * 1-5" },
  { label: "每周一 08:00", expr: "0 8 * * 1" },
  { label: "每月 1 日 00:00", expr: "0 0 1 * *" },
];

const WEEK_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function parseCronField(
  raw: string,
  min: number,
  max: number,
  isDow = false,
): Set<number> | null {
  const result = new Set<number>();
  const parts = raw.split(",");

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) return null;

    const [rangePart, stepStr] = trimmed.split("/");
    let step = 1;
    if (stepStr !== undefined) {
      step = Number(stepStr);
      if (!Number.isInteger(step) || step <= 0) return null;
    }

    let start = min;
    let end = max;
    if (rangePart === "*") {
      start = min;
      end = max;
    } else if (rangePart.includes("-")) {
      const [a, b] = rangePart.split("-").map(Number);
      if (!Number.isInteger(a) || !Number.isInteger(b)) return null;
      start = a;
      end = b;
    } else {
      const val = Number(rangePart);
      if (!Number.isInteger(val)) return null;
      start = val;
      end = stepStr !== undefined ? max : val;
    }

    if (start < min || end > max || start > end) return null;
    for (let v = start; v <= end; v += step) {
      result.add(isDow && v === 7 ? 0 : v);
    }
  }

  return result.size > 0 ? result : null;
}

function describeCronZh(fields: string[]): string {
  const [min, hour, dom, mon, dow] = fields;
  const parts: string[] = [];

  if (mon !== "*") parts.push(`${mon} 月`);
  if (dow !== "*") {
    if (dow === "1-5") parts.push("每个工作日（周一至周五）");
    else if (dow === "0,6" || dow === "6,0") parts.push("每周末");
    else if (/^\d$/.test(dow)) parts.push(`每${WEEK_NAMES[Number(dow) % 7]}`);
    else parts.push(`星期(${dow})`);
  }
  if (dom !== "*") parts.push(`每月 ${dom} 日`);

  if (hour === "*" && min.startsWith("*/")) {
    parts.push(`每隔 ${min.slice(2)} 分钟执行一次`);
  } else if (hour === "*" && min === "*") {
    parts.push("每分钟执行一次");
  } else if (hour === "*") {
    parts.push(`每小时第 ${min} 分钟`);
  } else if (hour.startsWith("*/")) {
    parts.push(`每隔 ${hour.slice(2)} 小时（第 ${min} 分）`);
  } else if (/^\d+$/.test(hour) && /^\d+$/.test(min)) {
    parts.push(
      `${hour.padStart(2, "0")}:${min.padStart(2, "0")}`,
    );
  } else {
    parts.push(`${hour} 时 ${min} 分`);
  }

  if (mon === "*" && dom === "*" && dow === "*" && !parts[0]?.startsWith("每")) {
    return `每天 ${parts.join(" ")}`;
  }
  return parts.join(" ");
}

function computeNextRuns(
  expr: string,
  count: number,
  useUtc: boolean,
): {
  error: string | null;
  hasSeconds: boolean;
  fields: string[];
  description: string;
  runs: Date[];
} {
  const tokens = expr.trim().split(/\s+/).filter(Boolean);
  if (tokens.length !== 5 && tokens.length !== 6) {
    return {
      error: "标准 Cron 需包含 5 段（分 时 日 月 周）或 6 段（秒 分 时 日 月 周）",
      hasSeconds: false,
      fields: [],
      description: "",
      runs: [],
    };
  }

  const hasSeconds = tokens.length === 6;
  const secRaw = hasSeconds ? tokens[0] : "0";
  const [minRaw, hourRaw, domRaw, monRaw, dowRaw] = hasSeconds
    ? tokens.slice(1)
    : tokens;

  const secSet = parseCronField(secRaw, 0, 59);
  const minSet = parseCronField(minRaw, 0, 59);
  const hourSet = parseCronField(hourRaw, 0, 23);
  const domSet = parseCronField(domRaw, 1, 31);
  const monSet = parseCronField(monRaw, 1, 12);
  const dowSet = parseCronField(dowRaw, 0, 7, true);

  if (!secSet || !minSet || !hourSet || !domSet || !monSet || !dowSet) {
    return {
      error: "字段语法或取值范围有误，请检查各段数字（支持 * / , -）",
      hasSeconds,
      fields: tokens,
      description: "",
      runs: [],
    };
  }

  const domWild = domRaw === "*";
  const dowWild = dowRaw === "*";

  const runs: Date[] = [];
  const cursor = new Date();
  cursor.setMilliseconds(0);
  if (hasSeconds) {
    cursor.setSeconds(cursor.getSeconds() + 1);
  } else {
    cursor.setSeconds(0);
    cursor.setMinutes(cursor.getMinutes() + 1);
  }

  // 安全迭代上限（覆盖未来最多 4 年）
  const maxSteps = 200_000;
  let steps = 0;

  while (runs.length < count && steps < maxSteps) {
    steps++;
    const mon = (useUtc ? cursor.getUTCMonth() : cursor.getMonth()) + 1;
    if (!monSet.has(mon)) {
      if (useUtc) {
        cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
        cursor.setUTCHours(0, 0, 0, 0);
      } else {
        cursor.setMonth(cursor.getMonth() + 1, 1);
        cursor.setHours(0, 0, 0, 0);
      }
      continue;
    }

    const dom = useUtc ? cursor.getUTCDate() : cursor.getDate();
    const dow = useUtc ? cursor.getUTCDay() : cursor.getDay();
    const dayMatch =
      domWild && dowWild
        ? true
        : domWild
          ? dowSet.has(dow)
          : dowWild
            ? domSet.has(dom)
            : domSet.has(dom) || dowSet.has(dow);

    if (!dayMatch) {
      if (useUtc) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        cursor.setUTCHours(0, 0, 0, 0);
      } else {
        cursor.setDate(cursor.getDate() + 1);
        cursor.setHours(0, 0, 0, 0);
      }
      continue;
    }

    const hour = useUtc ? cursor.getUTCHours() : cursor.getHours();
    if (!hourSet.has(hour)) {
      if (useUtc) {
        cursor.setUTCHours(cursor.getUTCHours() + 1, 0, 0, 0);
      } else {
        cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
      }
      continue;
    }

    const min = useUtc ? cursor.getUTCMinutes() : cursor.getMinutes();
    if (!minSet.has(min)) {
      if (useUtc) {
        cursor.setUTCMinutes(cursor.getUTCMinutes() + 1, 0, 0);
      } else {
        cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
      }
      continue;
    }

    const sec = useUtc ? cursor.getUTCSeconds() : cursor.getSeconds();
    if (hasSeconds && !secSet.has(sec)) {
      cursor.setSeconds(cursor.getSeconds() + 1);
      continue;
    }

    runs.push(new Date(cursor.getTime()));
    if (hasSeconds) {
      cursor.setSeconds(cursor.getSeconds() + 1);
    } else {
      cursor.setMinutes(cursor.getMinutes() + 1);
    }
  }

  const desc =
    (hasSeconds && secRaw !== "0" ? `第 ${secRaw} 秒 · ` : "") +
    describeCronZh([minRaw, hourRaw, domRaw, monRaw, dowRaw]);

  return {
    error: null,
    hasSeconds,
    fields: tokens,
    description: desc,
    runs,
  };
}

export function CronTool({ theme }: CronToolProps) {
  const [expr, setExpr] = useState("30 9 * * 1-5");
  const [useUtc, setUseUtc] = useState(false);
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () => computeNextRuns(expr, 10, useUtc),
    [expr, useUtc],
  );

  const fieldLabels = result.hasSeconds
    ? ["秒", "分", "时", "日", "月", "周"]
    : ["分", "时", "日", "月", "周"];

  const copyExpr = () => {
    void navigator.clipboard.writeText(expr.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* 表达式输入卡 */}
      <div
        className="space-y-2.5 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-semibold">
            <CalendarClock
              className="h-3.5 w-3.5"
              style={{ color: theme.ui.accent }}
            />
            <span>Cron 表达式（支持 5 位标准 / 6 位秒级）</span>
          </span>
          <div className="flex items-center gap-1">
            {(["local", "utc"] as const).map((tz) => {
              const active = tz === "utc" ? useUtc : !useUtc;
              return (
                <button
                  key={tz}
                  type="button"
                  onClick={() => setUseUtc(tz === "utc")}
                  className="rounded px-2 py-0.5 text-[10px] font-medium transition"
                  style={{
                    backgroundColor: active
                      ? theme.ui.accentSoft
                      : theme.ui.surfaceBg,
                    color: active ? theme.ui.accent : theme.ui.textMuted,
                  }}
                >
                  {tz === "local" ? "本地时区" : "UTC"}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="例如：*/15 * * * *"
            className="flex-1 rounded-lg px-3 py-2 font-mono text-sm font-semibold tracking-wider outline-none"
            style={{
              backgroundColor: theme.ui.surfaceBg,
              border: `1px solid ${result.error ? "#f87171" : theme.ui.accent}`,
              color: theme.ui.textPrimary,
            }}
          />
          <button
            type="button"
            onClick={copyExpr}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-2 text-[11px] font-medium transition hover:brightness-110"
            style={{
              backgroundColor: theme.ui.surfaceBg,
              border: `1px solid ${theme.ui.border}`,
              color: copied ? "#34d399" : theme.ui.textPrimary,
            }}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "已复制" : "复制"}</span>
          </button>
        </div>

        {/* 高频模板胶囊 */}
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.expr}
              type="button"
              onClick={() => setExpr(p.expr)}
              className="rounded-md px-2 py-1 text-[10px] transition hover:brightness-110"
              style={{
                backgroundColor:
                  expr.trim() === p.expr
                    ? theme.ui.accentSoft
                    : theme.ui.surfaceBg,
                color:
                  expr.trim() === p.expr
                    ? theme.ui.accent
                    : theme.ui.textMuted,
                border: `1px solid ${expr.trim() === p.expr ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {result.error ? (
        <div
          className="rounded-xl p-3 text-red-300"
          style={{
            backgroundColor: "rgba(248, 113, 113, 0.12)",
            border: "1px solid rgba(248, 113, 113, 0.35)",
          }}
        >
          {result.error}
        </div>
      ) : (
        <>
          {/* 中文语义翻译 + 字段拆解 */}
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="text-[11px] opacity-60">自然语言解释</div>
            <div
              className="text-sm font-semibold"
              style={{ color: theme.ui.accent }}
            >
              {result.description}
            </div>

            <div className="grid grid-cols-5 gap-1.5 pt-1" style={{ gridTemplateColumns: `repeat(${fieldLabels.length}, minmax(0, 1fr))` }}>
              {fieldLabels.map((label, idx) => (
                <div
                  key={label}
                  className="rounded-lg p-2 text-center"
                  style={{ backgroundColor: theme.ui.surfaceBg }}
                >
                  <div className="text-[10px] opacity-55">{label}</div>
                  <div className="mt-0.5 font-mono text-xs font-bold">
                    {result.fields[idx]}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 未来 10 次触发时间 */}
          <div
            className="overflow-hidden rounded-xl"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div
              className="flex items-center justify-between px-3 py-2 text-[11px] font-semibold"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                borderBottom: `1px solid ${theme.ui.border}`,
              }}
            >
              <span>未来 10 次预计触发时间</span>
              <span className="font-mono text-[10px] opacity-55">
                {useUtc ? "UTC+0" : "Local Time"}
              </span>
            </div>

            <div className="divide-y font-mono text-[11px] tabular-nums" style={{ borderColor: theme.ui.border }}>
              {result.runs.map((d, idx) => {
                const formatted = new Intl.DateTimeFormat("zh-CN", {
                  timeZone: useUtc ? "UTC" : undefined,
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                  weekday: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: false,
                }).format(d);
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-1.5"
                  >
                    <span className="opacity-45">#{String(idx + 1).padStart(2, "0")}</span>
                    <span>{formatted}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
