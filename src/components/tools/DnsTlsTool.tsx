import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Globe,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { sessionBridge } from "../../core/sessionBridge";
import type { DnsTlsReport, TerminalTheme } from "../../types/terminal";

interface DnsTlsToolProps {
  theme: TerminalTheme;
}

const SAMPLE_HOSTS = ["github.com", "cloudflare.com", "apple.com"];
const DNS_TYPES = ["全部", "A", "AAAA", "CNAME", "MX", "TXT", "NS"] as const;

export function DnsTlsTool({ theme }: DnsTlsToolProps) {
  const [input, setInput] = useState("github.com");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<DnsTlsReport | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("全部");
  const [showAllSans, setShowAllSans] = useState(false);
  const [copiedVal, setCopiedVal] = useState<string | null>(null);

  const runInspect = async (target?: string) => {
    const host = (target ?? input).trim();
    if (!host) return;
    if (target) setInput(target);
    setLoading(true);
    setError(null);
    setShowAllSans(false);
    try {
      const res = await sessionBridge.inspectDnsTls(host);
      setReport(res);
      setTypeFilter("全部");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const filteredRecords = useMemo(() => {
    if (!report) return [];
    if (typeFilter === "全部") return report.records;
    return report.records.filter((r) => r.recordType === typeFilter);
  }, [report, typeFilter]);

  const copyValue = (val: string) => {
    void navigator.clipboard.writeText(val);
    setCopiedVal(val);
    setTimeout(() => setCopiedVal(null), 1200);
  };

  const certBadge = useMemo(() => {
    if (!report) return null;
    const { tls } = report;
    if (!tls.ok) {
      return {
        label: "证书获取失败",
        color: "#f87171",
        bg: "rgba(248, 113, 113, 0.14)",
        Icon: ShieldAlert,
      };
    }
    const days = tls.daysRemaining;
    if (days !== null && days <= 0) {
      return {
        label: `已过期 ${Math.abs(days)} 天`,
        color: "#f87171",
        bg: "rgba(248, 113, 113, 0.14)",
        Icon: ShieldAlert,
      };
    }
    if (days !== null && days <= 30) {
      return {
        label: `即将过期 · 剩 ${days} 天`,
        color: "#fbbf24",
        bg: "rgba(251, 191, 36, 0.14)",
        Icon: ShieldAlert,
      };
    }
    return {
      label: days !== null ? `证书有效 · 剩 ${days} 天` : "证书有效",
      color: "#34d399",
      bg: "rgba(52, 211, 153, 0.14)",
      Icon: ShieldCheck,
    };
  }, [report]);

  return (
    <div className="space-y-3.5 text-xs">
      {/* 域名输入卡 */}
      <div
        className="space-y-2.5 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex gap-2">
          <div
            className="flex flex-1 items-center gap-2 rounded-lg px-2.5 py-2"
            style={{
              backgroundColor: theme.ui.surfaceBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <Search className="h-3.5 w-3.5 shrink-0 opacity-55" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void runInspect();
              }}
              placeholder="输入域名或 URL（如 api.github.com 或 example.com:8443）"
              className="w-full bg-transparent font-mono text-xs outline-none placeholder:font-sans placeholder:opacity-45"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void runInspect()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition hover:brightness-110 disabled:opacity-50"
            style={{
              backgroundColor: theme.ui.accentSoft,
              color: theme.ui.accent,
              border: `1px solid ${theme.ui.accent}`,
            }}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            <span>体检</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="opacity-55">快速示例：</span>
          {SAMPLE_HOSTS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => void runInspect(h)}
              className="rounded px-2 py-0.5 font-mono transition hover:brightness-110"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                color: theme.ui.textMuted,
              }}
            >
              {h}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          className="rounded-xl p-3 text-red-300"
          style={{
            backgroundColor: "rgba(248, 113, 113, 0.12)",
            border: "1px solid rgba(248, 113, 113, 0.35)",
          }}
        >
          {error}
        </div>
      )}

      {report && (
        <>
          {/* SSL/TLS 证书健康卡片 */}
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                {certBadge && (
                  <certBadge.Icon
                    className="h-4 w-4"
                    style={{ color: certBadge.color }}
                  />
                )}
                <span>SSL / TLS 证书</span>
                <span className="font-mono text-[11px] opacity-60">
                  {report.host}:{report.port}
                </span>
              </div>
              {certBadge && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: certBadge.bg,
                    color: certBadge.color,
                  }}
                >
                  {certBadge.label}
                </span>
              )}
            </div>

            {!report.tls.ok ? (
              <div className="text-[11px] text-red-300 opacity-85">
                {report.tls.error || "目标主机未开启 HTTPS 或 TLS 握手失败"}
              </div>
            ) : (
              <div className="space-y-2 text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  <div
                    className="rounded-lg p-2"
                    style={{ backgroundColor: theme.ui.surfaceBg }}
                  >
                    <div className="text-[10px] opacity-55">TLS 协议</div>
                    <div className="mt-0.5 font-mono font-semibold">
                      {report.tls.protocol || "-"}
                    </div>
                  </div>
                  <div
                    className="rounded-lg p-2"
                    style={{ backgroundColor: theme.ui.surfaceBg }}
                  >
                    <div className="text-[10px] opacity-55">加密套件</div>
                    <div className="mt-0.5 truncate font-mono font-semibold" title={report.tls.cipher}>
                      {report.tls.cipher || "-"}
                    </div>
                  </div>
                </div>

                <div
                  className="space-y-1.5 rounded-lg p-2.5"
                  style={{ backgroundColor: theme.ui.surfaceBg }}
                >
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0 opacity-55">颁发给 (Subject)</span>
                    <span className="truncate font-mono" title={report.tls.subject}>
                      {report.tls.subject || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0 opacity-55">颁发机构 (Issuer)</span>
                    <span className="truncate font-mono" title={report.tls.issuer}>
                      {report.tls.issuer || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0 opacity-55">生效时间</span>
                    <span className="font-mono">{report.tls.validFrom || "-"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0 opacity-55">到期时间</span>
                    <span className="font-mono font-semibold">
                      {report.tls.validTo || "-"}
                    </span>
                  </div>
                </div>

                {report.tls.sans.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] opacity-60">
                      <span>SAN 覆盖域名 ({report.tls.sans.length})</span>
                      {report.tls.sans.length > 8 && (
                        <button
                          type="button"
                          onClick={() => setShowAllSans((v) => !v)}
                          className="inline-flex items-center gap-0.5 hover:opacity-100"
                          style={{ color: theme.ui.accent }}
                        >
                          {showAllSans ? "收起" : "展开全部"}
                          {showAllSans ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(showAllSans
                        ? report.tls.sans
                        : report.tls.sans.slice(0, 8)
                      ).map((san) => (
                        <span
                          key={san}
                          className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                          style={{
                            backgroundColor: theme.ui.surfaceBg,
                            border: `1px solid ${theme.ui.border}`,
                          }}
                        >
                          {san}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* DNS 解析记录卡片 */}
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold">
                <Globe className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
                <span>DNS 解析记录 ({report.records.length})</span>
              </div>
              <span className="font-mono text-[10px] opacity-55">
                {report.dnsSource} · {report.latencyMs}ms
              </span>
            </div>

            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              {DNS_TYPES.map((t) => {
                const count =
                  t === "全部"
                    ? report.records.length
                    : report.records.filter((r) => r.recordType === t).length;
                if (t !== "全部" && count === 0) return null;
                const active = typeFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium transition"
                    style={{
                      backgroundColor: active
                        ? theme.ui.accentSoft
                        : theme.ui.surfaceBg,
                      color: active ? theme.ui.accent : theme.ui.textMuted,
                      border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                    }}
                  >
                    {t} ({count})
                  </button>
                );
              })}
            </div>

            {filteredRecords.length === 0 ? (
              <div className="py-4 text-center text-[11px] opacity-55">
                未查询到相关 DNS 解析记录
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredRecords.map((rec, idx) => {
                  const isCopied = copiedVal === rec.value;
                  return (
                    <div
                      key={`${rec.recordType}-${rec.value}-${idx}`}
                      className="flex items-start justify-between gap-2 rounded-lg px-2.5 py-2"
                      style={{
                        backgroundColor: theme.ui.surfaceBg,
                        border: `1px solid ${theme.ui.border}`,
                      }}
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <span
                          className="mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                          style={{
                            backgroundColor: theme.ui.accentSoft,
                            color: theme.ui.accent,
                          }}
                        >
                          {rec.recordType}
                        </span>
                        <div className="min-w-0">
                          <div className="break-all font-mono text-[11px]">
                            {rec.value}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] opacity-50">
                            {rec.name} · TTL {rec.ttl}s
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        title="复制记录值"
                        onClick={() => copyValue(rec.value)}
                        className="shrink-0 rounded p-1 opacity-60 transition hover:bg-white/10 hover:opacity-100"
                        style={{
                          color: isCopied ? "#34d399" : theme.ui.textMuted,
                        }}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
