import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  History,
  Loader2,
  Radar,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";
import { sessionBridge } from "../../core/sessionBridge";
import type { TerminalTheme, WhoisLookupResult } from "../../types/terminal";

interface WhoisToolProps {
  theme: TerminalTheme;
}

const SAMPLE_DOMAINS = ["github.com", "cloudflare.com", "rust-lang.org", "openai.com"];

function formatDateText(raw: string): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function calcDaysLeft(expiresAt: string): number | null {
  if (!expiresAt) return null;
  const t = new Date(expiresAt).getTime();
  if (Number.isNaN(t)) return null;
  return Math.ceil((t - Date.now()) / (1000 * 60 * 60 * 24));
}

export function WhoisTool({ theme }: WhoisToolProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WhoisLookupResult | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("nexoterm.tools.whoisHistory");
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const runLookup = async (override?: string) => {
    const query = (override ?? input).trim();
    if (!query) {
      setError("请输入域名或完整网址（例如 github.com）");
      return;
    }
    if (override !== undefined) setInput(override);
    setLoading(true);
    setError(null);
    setShowRaw(false);
    try {
      const res = await sessionBridge.lookupWhois(query);
      setResult(res);
      setHistory((prev) => {
        const next = [res.domain, ...prev.filter((d) => d !== res.domain)].slice(0, 6);
        try {
          localStorage.setItem("nexoterm.tools.whoisHistory", JSON.stringify(next));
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

  const daysLeft = result ? calcDaysLeft(result.expiresAt) : null;
  const expiryColor =
    daysLeft === null
      ? theme.ui.textMuted
      : daysLeft <= 30
        ? "#f87171"
        : daysLeft <= 90
          ? "#fbbf24"
          : "#34d399";

  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-medium opacity-85">域名 WHOIS / RDAP 查询</span>
          <span className="text-[11px] opacity-55">支持粘贴网址自动提取主域名</span>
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
              placeholder="输入域名，例如 github.com 或 https://docs.github.com"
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

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] opacity-55">示例：</span>
          {SAMPLE_DOMAINS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => void runLookup(d)}
              className="rounded-md px-2 py-0.5 font-mono text-[11px] transition hover:brightness-125"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
                color: theme.ui.textMuted,
              }}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-red-400">
          {error}
        </div>
      )}

      {result ? (
        <div className="space-y-3">
          {/* 域名主信息与到期倒计时 */}
          <div
            className="space-y-3 rounded-xl p-4"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-sm font-bold">{result.domain}</div>
                <div className="mt-1 text-[11px] opacity-75">
                  注册商：{result.registrar || "未公开"}
                </div>
              </div>
              {daysLeft !== null && (
                <span
                  className="shrink-0 rounded-md px-2 py-1 font-mono text-[11px] font-semibold"
                  style={{
                    backgroundColor: `${expiryColor}22`,
                    color: expiryColor,
                  }}
                >
                  {daysLeft >= 0 ? `剩余 ${daysLeft} 天` : `已过期 ${Math.abs(daysLeft)} 天`}
                </span>
              )}
            </div>

            <div
              className="grid grid-cols-2 gap-2.5 pt-3 text-[11px]"
              style={{ borderTop: `1px solid ${theme.ui.border}` }}
            >
              <div
                className="rounded-lg p-2.5"
                style={{ backgroundColor: theme.ui.titlebarBg }}
              >
                <div className="opacity-55">注册时间</div>
                <div className="mt-0.5 font-mono">
                  {formatDateText(result.createdAt)}
                </div>
              </div>
              <div
                className="rounded-lg p-2.5"
                style={{ backgroundColor: theme.ui.titlebarBg }}
              >
                <div className="opacity-55">到期时间</div>
                <div className="mt-0.5 font-mono" style={{ color: expiryColor }}>
                  {formatDateText(result.expiresAt)}
                </div>
              </div>
              <div
                className="rounded-lg p-2.5"
                style={{ backgroundColor: theme.ui.titlebarBg }}
              >
                <div className="opacity-55">最近更新</div>
                <div className="mt-0.5 font-mono">
                  {formatDateText(result.updatedAt)}
                </div>
              </div>
              <div
                className="rounded-lg p-2.5"
                style={{ backgroundColor: theme.ui.titlebarBg }}
              >
                <div className="flex items-center gap-1 opacity-55">
                  <ShieldCheck className="h-3 w-3" />
                  <span>DNSSEC</span>
                </div>
                <div className="mt-0.5 font-medium">{result.dnssec}</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] opacity-55">
              <span>协议：{result.protocol}</span>
              <span>{result.cached ? "命中 10 分钟缓存" : "实时查询"}</span>
            </div>
          </div>

          {/* NS 域名服务器 */}
          {result.nameservers.length > 0 && (
            <div
              className="space-y-2 rounded-xl p-3.5"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium opacity-80">
                <Server className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
                <span>Name Servers ({result.nameservers.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.nameservers.map((ns) => (
                  <span
                    key={ns}
                    className="rounded-md px-2 py-1 font-mono text-[11px]"
                    style={{
                      backgroundColor: theme.ui.titlebarBg,
                      border: `1px solid ${theme.ui.border}`,
                    }}
                  >
                    {ns}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 域名状态 */}
          {result.statuses.length > 0 && (
            <div
              className="space-y-2 rounded-xl p-3.5"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="text-[11px] font-medium opacity-80">域名状态</div>
              <div className="flex flex-wrap gap-1.5">
                {result.statuses.map((st) => (
                  <span
                    key={st}
                    className="rounded-md px-2 py-0.5 font-mono text-[10px]"
                    style={{
                      backgroundColor: theme.ui.accentSoft,
                      color: theme.ui.accent,
                    }}
                  >
                    {st}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 原始 WHOIS / RDAP 报文折叠区 */}
          {result.rawText && (
            <div
              className="overflow-hidden rounded-xl"
              style={{
                backgroundColor: theme.ui.titlebarBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="flex items-center justify-between px-3 py-2">
                <button
                  type="button"
                  onClick={() => setShowRaw((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium opacity-80 hover:opacity-100"
                >
                  {showRaw ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                  <span>查看原始 WHOIS / RDAP 响应</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(result.rawText);
                    setCopiedRaw(true);
                    window.setTimeout(() => setCopiedRaw(false), 1400);
                  }}
                  className="inline-flex items-center gap-1 text-[11px]"
                  style={{ color: theme.ui.accent }}
                >
                  {copiedRaw ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedRaw ? "已复制" : "复制原始报文"}</span>
                </button>
              </div>
              {showRaw && (
                <pre
                  className="max-h-56 overflow-auto p-3 font-mono text-[10px] leading-relaxed opacity-80 select-text"
                  style={{ borderTop: `1px solid ${theme.ui.border}` }}
                >
                  {result.rawText}
                </pre>
              )}
            </div>
          )}
        </div>
      ) : (
        <div
          className="flex flex-col items-center justify-center rounded-xl py-10 text-center opacity-60"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px dashed ${theme.ui.border}`,
          }}
        >
          <Radar className="mb-2 h-7 w-7 opacity-60" />
          <div className="font-medium">输入域名查看注册商、到期时间与 NS 解析记录</div>
          <div className="mt-1 text-[11px]">
            Rust 原生双轨引擎：优先 RDAP (HTTPS)，自动降级 TCP 43 端口 WHOIS
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] opacity-60">
            <History className="h-3 w-3" />
            <span>最近查询</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {history.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => void runLookup(d)}
                className="rounded-md px-2 py-1 font-mono text-[11px] transition hover:brightness-125"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                }}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
