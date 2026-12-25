import { useState } from "react";
import { CreditCard, History, Loader2, Search } from "lucide-react";
import { sessionBridge } from "../../core/sessionBridge";
import type { BinLookupResult, TerminalTheme } from "../../types/terminal";

interface BinToolProps {
  theme: TerminalTheme;
}

const QUICK_SAMPLES = [
  { bin: "486520", label: "Wise" },
  { bin: "622588", label: "招行" },
  { bin: "531188", label: "Revolut" },
  { bin: "414720", label: "Chase" },
  { bin: "424242", label: "Stripe 测试" },
];

function formatCardType(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower === "debit") return "借记卡 · Debit";
  if (lower === "credit") return "信用卡 · Credit";
  return raw || "未知类型";
}

function formatSource(source: string, cached: boolean): string {
  const base =
    source === "offline"
      ? "本地离线高频库"
      : source === "binlist.net"
        ? "binlist.net 在线"
        : "本地规则识别";
  return cached ? `${base} (缓存)` : base;
}

export function BinTool({ theme }: BinToolProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BinLookupResult | null>(null);
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("nexoterm.tools.binHistory");
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const runLookup = async (override?: string) => {
    const raw = (override ?? input).trim();
    const digits = raw.replace(/\D/g, "");
    if (digits.length < 6) {
      setError("请输入至少 6 位卡 BIN 数字前缀（最多自动取前 8 位）");
      return;
    }

    const prefix = digits.slice(0, 8);
    if (override !== undefined) {
      setInput(prefix);
    }
    setLoading(true);
    setError(null);

    try {
      const res = await sessionBridge.lookupBin(prefix);
      setResult(res);
      setHistory((prev) => {
        const next = [res.bin, ...prev.filter((b) => b !== res.bin)].slice(0, 6);
        try {
          localStorage.setItem("nexoterm.tools.binHistory", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-medium opacity-85">
            输入 6–8 位卡 BIN 号段前缀
          </span>
          <span className="text-[11px] opacity-55">仅解析公开前缀，不保存完整卡号</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup();
          }}
          className="flex gap-2"
        >
          <div
            className="flex flex-1 items-center gap-2 rounded-lg px-3 py-2"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <Search className="h-3.5 w-3.5 shrink-0 opacity-55" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="例如 486520 / 622588 / 531188"
              className="w-full bg-transparent font-mono text-xs outline-none placeholder:opacity-45"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 font-semibold transition hover:brightness-110 disabled:opacity-50"
            style={{
              backgroundColor: theme.ui.accent,
              color: theme.ui.appBg,
            }}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "查询"}
          </button>
        </form>

        {/* 快捷示例 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] opacity-55">示例：</span>
          {QUICK_SAMPLES.map((s) => (
            <button
              key={s.bin}
              type="button"
              onClick={() => void runLookup(s.bin)}
              className="rounded-md px-2 py-0.5 text-[11px] transition hover:brightness-125"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
                color: theme.ui.textMuted,
              }}
            >
              <span className="font-mono">{s.bin}</span> · {s.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-red-400">
          {error}
        </div>
      )}

      {/* 查询结果卡片 */}
      {result ? (
        <div
          className="space-y-3.5 rounded-xl p-4"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded-md px-2 py-0.5 font-bold"
                  style={{
                    backgroundColor: theme.ui.accentSoft,
                    color: theme.ui.accent,
                  }}
                >
                  {result.scheme || "未知卡组织"}
                </span>
                <span
                  className="rounded-md px-2 py-0.5 text-[11px]"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                  }}
                >
                  {formatCardType(result.cardType)}
                </span>
              </div>
              <div className="mt-2.5 text-sm font-semibold">
                {result.bank || "未收录具体发卡行名称"}
              </div>
            </div>

            <div className="shrink-0 text-right">
              <div className="text-sm font-medium">
                {result.countryEmoji} {result.country || "未知地区"}
              </div>
              <div className="mt-0.5 font-mono text-[11px] opacity-60">
                BIN {result.bin}
              </div>
            </div>
          </div>

          <div
            className="grid grid-cols-2 gap-2 pt-3"
            style={{ borderTop: `1px solid ${theme.ui.border}` }}
          >
            <div
              className="rounded-lg p-2.5"
              style={{ backgroundColor: theme.ui.titlebarBg }}
            >
              <div className="text-[11px] opacity-55">卡种品牌</div>
              <div className="mt-0.5 font-medium">{result.brand || "—"}</div>
            </div>
            <div
              className="rounded-lg p-2.5"
              style={{ backgroundColor: theme.ui.titlebarBg }}
            >
              <div className="text-[11px] opacity-55">预付卡属性</div>
              <div className="mt-0.5 font-medium">
                {result.prepaid === null
                  ? "未知"
                  : result.prepaid
                    ? "是 (Prepaid 预付卡)"
                    : "否 (非预付卡)"}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] opacity-60">
            <span>前缀长度：{result.bin.length} 位</span>
            <span>来源：{formatSource(result.source, result.cached)}</span>
          </div>
        </div>
      ) : (
        <div
          className="flex flex-col items-center justify-center rounded-xl py-10 text-center opacity-60"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px dashed ${theme.ui.border}`,
          }}
        >
          <CreditCard className="mb-2 h-7 w-7 opacity-60" />
          <div className="font-medium">输入卡号前 6–8 位即时查询归属信息</div>
          <div className="mt-1 text-[11px]">
            内置国内外高频离线库，未命中自动经由 Rust 后端查询 binlist.net
          </div>
        </div>
      )}

      {/* 最近查询历史 */}
      {history.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] opacity-60">
            <History className="h-3 w-3" />
            <span>最近查询</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {history.map((bin) => (
              <button
                key={bin}
                type="button"
                onClick={() => void runLookup(bin)}
                className="rounded-md px-2 py-1 font-mono text-[11px] transition hover:brightness-125"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                }}
              >
                {bin}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
