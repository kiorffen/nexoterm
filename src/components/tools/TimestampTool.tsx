import { useEffect, useMemo, useState } from "react";
import { Check, Clock, Copy, Pause, Play, RefreshCw } from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface TimestampToolProps {
  theme: TerminalTheme;
}

const TIMEZONES = [
  { id: "local", label: "本地时区", tz: undefined },
  { id: "shanghai", label: "北京 (UTC+8)", tz: "Asia/Shanghai" },
  { id: "utc", label: "UTC (格林威治)", tz: "UTC" },
  { id: "newyork", label: "纽约 (美东)", tz: "America/New_York" },
  { id: "tokyo", label: "东京 (UTC+9)", tz: "Asia/Tokyo" },
];

function formatInTz(date: Date, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function formatRelative(ms: number, nowMs: number): string {
  const diffSec = Math.round((ms - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  const suffix = diffSec >= 0 ? "后" : "前";
  if (abs < 5) return "刚刚";
  if (abs < 60) return `${abs} 秒${suffix}`;
  if (abs < 3600) return `${Math.floor(abs / 60)} 分钟${suffix}`;
  if (abs < 86400) return `${Math.floor(abs / 3600)} 小时${suffix}`;
  return `${Math.floor(abs / 86400)} 天${suffix}`;
}

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function TimestampTool({ theme }: TimestampToolProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [tsInput, setTsInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => toLocalDateTimeInput(new Date()));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1300);
    } catch {
      // ignore
    }
  };

  // 解析时间戳输入（自动识别 10 位秒 / 13 位毫秒 / 16 位微秒）
  const parsedFromTs = useMemo(() => {
    const trimmed = tsInput.trim();
    if (!trimmed) return null;
    if (!/^-?\d+$/.test(trimmed)) {
      return { error: "请输入纯数字 Unix 时间戳（如 10 位秒或 13 位毫秒）" };
    }
    const num = Number(trimmed);
    const digits = trimmed.replace("-", "").length;
    let ms = num;
    let unit = "毫秒 (ms)";
    if (digits <= 10) {
      ms = num * 1000;
      unit = "秒 (s)";
    } else if (digits >= 16) {
      ms = Math.floor(num / 1000);
      unit = "微秒 (μs)";
    }
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) {
      return { error: "时间戳超出有效日期范围" };
    }
    return { date, ms, unit };
  }, [tsInput]);

  // 解析日期字符串为时间戳
  const parsedFromDate = useMemo(() => {
    const raw = dateInput.trim();
    if (!raw) return null;
    const normalized = raw.includes("T") ? raw : raw.replace(" ", "T");
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) {
      return { error: "日期格式无法解析，推荐 YYYY-MM-DD HH:mm:ss 或 ISO 8601" };
    }
    return {
      sec: Math.floor(d.getTime() / 1000),
      ms: d.getTime(),
      iso: d.toISOString(),
    };
  }, [dateInput]);

  const nowSec = Math.floor(nowMs / 1000);

  return (
    <div className="space-y-4 text-xs">
      {/* 实时跳动当前 Unix 时间戳卡片 */}
      <div
        className="space-y-2.5 rounded-xl p-3.5"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-medium">
            <Clock className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
            <span>当前实时时间戳</span>
          </div>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition hover:bg-white/10"
            style={{
              backgroundColor: theme.ui.titlebarBg,
              color: theme.ui.textMuted,
            }}
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            <span>{paused ? "继续" : "暂停"}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void copyText("now-s", String(nowSec))}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-left transition hover:brightness-115"
            style={{
              backgroundColor: theme.ui.titlebarBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div>
              <div className="text-[10px] opacity-55">秒级 (10位)</div>
              <div className="mt-0.5 font-mono text-sm font-bold" style={{ color: theme.ui.accent }}>
                {nowSec}
              </div>
            </div>
            {copiedKey === "now-s" ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 opacity-55" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void copyText("now-ms", String(nowMs))}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-left transition hover:brightness-115"
            style={{
              backgroundColor: theme.ui.titlebarBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div>
              <div className="text-[10px] opacity-55">毫秒级 (13位)</div>
              <div className="mt-0.5 font-mono text-sm font-bold">
                {nowMs}
              </div>
            </div>
            {copiedKey === "now-ms" ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 opacity-55" />
            )}
          </button>
        </div>
      </div>

      {/* 1. 时间戳 -> 多时区日期 */}
      <div
        className="space-y-2.5 rounded-xl p-3.5"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between">
          <span className="font-medium">时间戳 → 日期时间</span>
          <button
            type="button"
            onClick={() => setTsInput(String(Math.floor(Date.now() / 1000)))}
            className="inline-flex items-center gap-1 text-[11px]"
            style={{ color: theme.ui.accent }}
          >
            <RefreshCw className="h-3 w-3" />
            <span>填入此刻</span>
          </button>
        </div>

        <input
          type="text"
          value={tsInput}
          onChange={(e) => setTsInput(e.target.value)}
          placeholder="输入 10 位秒或 13 位毫秒时间戳..."
          className="w-full rounded-lg px-3 py-2 font-mono text-xs outline-none"
          style={{
            backgroundColor: theme.ui.titlebarBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        />

        {parsedFromTs && "error" in parsedFromTs ? (
          <div className="text-[11px] text-red-400">{parsedFromTs.error}</div>
        ) : parsedFromTs ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] opacity-70">
              <span>自动识别精度：{parsedFromTs.unit}</span>
              <span style={{ color: theme.ui.accent }}>
                {formatRelative(parsedFromTs.ms, nowMs)}
              </span>
            </div>
            <div className="space-y-1">
              {TIMEZONES.map((z) => {
                const formatted = formatInTz(parsedFromTs.date, z.tz);
                return (
                  <div
                    key={z.id}
                    onClick={() => void copyText(`tz-${z.id}`, formatted)}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 transition hover:bg-white/5"
                    style={{ backgroundColor: theme.ui.titlebarBg }}
                  >
                    <span className="text-[11px] opacity-65">{z.label}</span>
                    <div className="flex items-center gap-1.5 font-mono text-[11px]">
                      <span>{formatted}</span>
                      {copiedKey === `tz-${z.id}` ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3 opacity-45" />
                      )}
                    </div>
                  </div>
                );
              })}
              <div
                onClick={() => void copyText("tz-iso", parsedFromTs.date.toISOString())}
                className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 transition hover:bg-white/5"
                style={{ backgroundColor: theme.ui.titlebarBg }}
              >
                <span className="text-[11px] opacity-65">ISO 8601</span>
                <div className="flex items-center gap-1.5 font-mono text-[11px]">
                  <span>{parsedFromTs.date.toISOString()}</span>
                  {copiedKey === "tz-iso" ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 opacity-45" />
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* 2. 日期时间 -> 时间戳 */}
      <div
        className="space-y-2.5 rounded-xl p-3.5"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between">
          <span className="font-medium">日期时间 → 时间戳</span>
          <button
            type="button"
            onClick={() => setDateInput(toLocalDateTimeInput(new Date()))}
            className="text-[11px]"
            style={{ color: theme.ui.accent }}
          >
            设为当前时间
          </button>
        </div>

        <input
          type="text"
          value={dateInput}
          onChange={(e) => setDateInput(e.target.value)}
          placeholder="YYYY-MM-DD HH:mm:ss 或 2026-12-25T14:55:00Z"
          className="w-full rounded-lg px-3 py-2 font-mono text-xs outline-none"
          style={{
            backgroundColor: theme.ui.titlebarBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        />

        {parsedFromDate && "error" in parsedFromDate ? (
          <div className="text-[11px] text-red-400">{parsedFromDate.error}</div>
        ) : parsedFromDate ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void copyText("out-s", String(parsedFromDate.sec))}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-left transition hover:brightness-115"
              style={{ backgroundColor: theme.ui.titlebarBg }}
            >
              <div>
                <div className="text-[10px] opacity-55">Unix 秒</div>
                <div className="mt-0.5 font-mono font-semibold" style={{ color: theme.ui.accent }}>
                  {parsedFromDate.sec}
                </div>
              </div>
              {copiedKey === "out-s" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 opacity-50" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void copyText("out-ms", String(parsedFromDate.ms))}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-left transition hover:brightness-115"
              style={{ backgroundColor: theme.ui.titlebarBg }}
            >
              <div>
                <div className="text-[10px] opacity-55">Unix 毫秒</div>
                <div className="mt-0.5 font-mono font-semibold">
                  {parsedFromDate.ms}
                </div>
              </div>
              {copiedKey === "out-ms" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 opacity-50" />
              )}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
