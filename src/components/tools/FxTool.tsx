import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  Check,
  Copy,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { sessionBridge } from "../../core/sessionBridge";
import type { ExchangeRatesResult, TerminalTheme } from "../../types/terminal";

interface FxToolProps {
  theme: TerminalTheme;
}

interface CurrencyMeta {
  code: string;
  name: string;
  symbol: string;
  flag: string;
  fallbackPerUsd: number;
}

const MAJOR_CURRENCIES: CurrencyMeta[] = [
  { code: "CNY", name: "人民币", symbol: "¥", flag: "🇨🇳", fallbackPerUsd: 7.25 },
  { code: "USD", name: "美元", symbol: "$", flag: "🇺🇸", fallbackPerUsd: 1.0 },
  { code: "HKD", name: "港币", symbol: "HK$", flag: "🇭🇰", fallbackPerUsd: 7.78 },
  { code: "EUR", name: "欧元", symbol: "€", flag: "🇪🇺", fallbackPerUsd: 0.92 },
  { code: "GBP", name: "英镑", symbol: "£", flag: "🇬🇧", fallbackPerUsd: 0.79 },
  { code: "JPY", name: "日元", symbol: "¥", flag: "🇯🇵", fallbackPerUsd: 154.0 },
  { code: "SGD", name: "新加坡元", symbol: "S$", flag: "🇸🇬", fallbackPerUsd: 1.34 },
  { code: "AUD", name: "澳元", symbol: "A$", flag: "🇦🇺", fallbackPerUsd: 1.54 },
  { code: "CAD", name: "加元", symbol: "C$", flag: "🇨🇦", fallbackPerUsd: 1.4 },
  { code: "KRW", name: "韩元", symbol: "₩", flag: "🇰🇷", fallbackPerUsd: 1410.0 },
  { code: "CHF", name: "瑞士法郎", symbol: "Fr", flag: "🇨🇭", fallbackPerUsd: 0.88 },
  { code: "THB", name: "泰铢", symbol: "฿", flag: "🇹🇭", fallbackPerUsd: 34.3 },
];

const FALLBACK_USD_RATES: Record<string, number> = Object.fromEntries(
  MAJOR_CURRENCIES.map((c) => [c.code, c.fallbackPerUsd]),
);

const QUICK_BASES = ["CNY", "USD", "HKD", "EUR", "GBP", "JPY", "SGD"];

function formatConverted(value: number, code: string): string {
  if (!Number.isFinite(value)) return "0.00";
  const digits = code === "JPY" || code === "KRW" ? 1 : 2;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatUnitRate(value: number): string {
  if (!Number.isFinite(value)) return "-";
  if (value >= 100) return value.toFixed(2);
  if (value >= 1) return value.toFixed(4);
  return value.toFixed(5);
}

export function FxTool({ theme }: FxToolProps) {
  const [baseCode, setBaseCode] = useState("USD");
  const [amountInput, setAmountInput] = useState("100");
  const [data, setData] = useState<ExchangeRatesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadRates = useCallback(async (force = false) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // 始终以 USD 为底层锚点拉取一次即可在前端任意切换基准币种，避免重复请求
      const res = await sessionBridge.fetchExchangeRates("USD", force);
      setData(res);
      setOfflineFallback(false);
    } catch (err) {
      setOfflineFallback(true);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRates(false);
  }, [loadRates]);

  const usdRates = useMemo(
    () => ({
      ...FALLBACK_USD_RATES,
      ...(data?.rates ?? {}),
    }),
    [data],
  );

  const amount = Math.max(0, Number(amountInput) || 0);
  const basePerUsd = usdRates[baseCode] || 1;
  const baseMeta =
    MAJOR_CURRENCIES.find((c) => c.code === baseCode) ?? MAJOR_CURRENCIES[0];

  const rows = useMemo(() => {
    return MAJOR_CURRENCIES.map((cur) => {
      const targetPerUsd = usdRates[cur.code] || cur.fallbackPerUsd;
      const unitRate = targetPerUsd / basePerUsd;
      const converted = amount * unitRate;
      return {
        ...cur,
        unitRate,
        converted,
      };
    });
  }, [usdRates, basePerUsd, amount]);

  const handleCopy = (code: string, val: number) => {
    const digits = code === "JPY" || code === "KRW" ? 1 : 2;
    void navigator.clipboard.writeText(val.toFixed(digits));
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1200);
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* 基准输入卡 */}
      <div
        className="space-y-2.5 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-base leading-none">{baseMeta.flag}</span>
            <span className="font-semibold">
              {baseMeta.code} · {baseMeta.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              title="切换为 美元 ↔ 人民币 互换"
              onClick={() => setBaseCode((prev) => (prev === "USD" ? "CNY" : "USD"))}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition hover:bg-white/10"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                color: theme.ui.textMuted,
              }}
            >
              <ArrowUpDown className="h-3 w-3" />
              <span>USD/CNY</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadRates(true)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition hover:brightness-110 disabled:opacity-50"
              style={{
                backgroundColor: theme.ui.accentSoft,
                color: theme.ui.accent,
              }}
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              <span>刷新</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex flex-1 items-center gap-2 rounded-lg px-2.5 py-2"
            style={{
              backgroundColor: theme.ui.surfaceBg,
              border: `1px solid ${theme.ui.accent}`,
            }}
          >
            <span className="font-mono text-sm font-semibold opacity-65">
              {baseMeta.symbol}
            </span>
            <input
              type="number"
              min="0"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="输入金额..."
              className="w-full bg-transparent font-mono text-base font-bold tabular-nums outline-none"
            />
          </div>
        </div>

        {/* 快捷金额 + 基准币种切换胶囊 */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap gap-1">
            {QUICK_BASES.map((code) => {
              const active = code === baseCode;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setBaseCode(code)}
                  className="rounded-md px-2 py-0.5 font-mono text-[11px] font-medium transition"
                  style={{
                    backgroundColor: active
                      ? theme.ui.accentSoft
                      : theme.ui.surfaceBg,
                    color: active ? theme.ui.accent : theme.ui.textMuted,
                    border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                  }}
                >
                  {code}
                </button>
              );
            })}
          </div>
          <div className="flex gap-1">
            {[100, 1000, 10000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmountInput(String(val))}
                className="rounded px-1.5 py-0.5 font-mono text-[10px] opacity-65 transition hover:opacity-100"
                style={{ backgroundColor: theme.ui.surfaceBg }}
              >
                {val.toLocaleString("en-US")}
              </button>
            ))}
          </div>
        </div>

        {/* 数据源状态条 */}
        <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5 text-[10px] opacity-60">
          {offlineFallback ? (
            <span className="inline-flex items-center gap-1" style={{ color: "#fbbf24" }}>
              <WifiOff className="h-3 w-3" />
              当前离线，已启用内置参考汇率{errorMsg ? `（${errorMsg}）` : ""}
            </span>
          ) : data ? (
            <>
              <span>
                数据源：{data.source}
                {data.cached ? " · 缓存" : " · 实时"}
              </span>
              <span className="font-mono">{data.updatedAt || "刚刚更新"}</span>
            </>
          ) : (
            <span>正在拉取最新公开市场中间价...</span>
          )}
        </div>
      </div>

      {/* 12 种主要货币联动换算列表 */}
      <div className="space-y-1.5">
        {rows.map((item) => {
          const isBase = item.code === baseCode;
          const isCopied = copiedCode === item.code;
          return (
            <div
              key={item.code}
              onClick={() => setBaseCode(item.code)}
              className="group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 transition hover:brightness-110"
              style={{
                backgroundColor: isBase ? theme.ui.accentSoft : theme.ui.elevatedBg,
                border: `1px solid ${isBase ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="text-lg leading-none">{item.flag}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-semibold">{item.code}</span>
                    <span className="truncate text-[11px] opacity-70">
                      {item.name}
                    </span>
                    {isBase && (
                      <span
                        className="rounded px-1 py-0.5 text-[9px] font-semibold"
                        style={{
                          backgroundColor: theme.ui.surfaceBg,
                          color: theme.ui.accent,
                        }}
                      >
                        基准
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[10px] opacity-55 tabular-nums">
                    1 {baseCode} = {formatUnitRate(item.unitRate)} {item.code}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div className="text-right font-mono text-sm font-bold tabular-nums">
                  <span className="mr-0.5 text-[11px] font-normal opacity-60">
                    {item.symbol}
                  </span>
                  {formatConverted(item.converted, item.code)}
                </div>
                <button
                  type="button"
                  title={`复制 ${item.code} 金额`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopy(item.code, item.converted);
                  }}
                  className="rounded p-1 opacity-55 transition hover:bg-white/10 hover:opacity-100"
                  style={{ color: isCopied ? "#34d399" : theme.ui.textMuted }}
                >
                  {isCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-[10px] leading-relaxed opacity-50">
        提示：点击任意币种行即可切换为输入基准；公开接口提供国际市场中间价（30 分钟缓存），实际结售汇与刷卡入账请以银行实时牌价为准。
      </div>
    </div>
  );
}
