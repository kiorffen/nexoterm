import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { sessionBridge } from "../../core/sessionBridge";
import type {
  ExitIpProbe,
  IpPurityReport,
  TerminalTheme,
} from "../../types/terminal";

interface IpPurityToolProps {
  theme: TerminalTheme;
}

export function IpPurityTool({ theme }: IpPurityToolProps) {
  const [ipInput, setIpInput] = useState("");
  const [probes, setProbes] = useState<ExitIpProbe[]>([]);
  const [probing, setProbing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<IpPurityReport | null>(null);
  const [copiedIp, setCopiedIp] = useState(false);

  const runInspect = useCallback(async (targetIp?: string) => {
    const query = targetIp !== undefined ? targetIp : ipInput;
    if (targetIp !== undefined) setIpInput(targetIp);
    setLoading(true);
    setError(null);
    try {
      const res = await sessionBridge.inspectIpPurity(query);
      setReport(res);
      if (!query.trim() && res.ip) {
        setIpInput(res.ip);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [ipInput]);

  const runProbeExits = useCallback(async () => {
    setProbing(true);
    try {
      const list = await sessionBridge.probeExitIps();
      setProbes(list);
      const firstOk = list.find((p) => p.ok && p.ip);
      if (firstOk && !report) {
        void runInspect(firstOk.ip);
      }
    } finally {
      setProbing(false);
    }
  }, [report, runInspect]);

  useEffect(() => {
    void runProbeExits();
    // 仅在首次打开 IP 纯净度面板时自动探测本机多路出口
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(true);
      window.setTimeout(() => setCopiedIp(false), 1400);
    } catch {
      // ignore
    }
  };

  const levelColor =
    report?.risk.level === "high"
      ? "#f87171"
      : report?.risk.level === "medium"
        ? "#fbbf24"
        : "#34d399";
  const levelBg =
    report?.risk.level === "high"
      ? "rgba(248, 113, 113, 0.16)"
      : report?.risk.level === "medium"
        ? "rgba(251, 191, 36, 0.16)"
        : "rgba(52, 211, 153, 0.16)";

  const ringCircumference = 163.36;
  const purity = report?.risk.purityScore ?? 0;
  const ringOffset = ringCircumference * (1 - purity / 100);

  const flagItems = report
    ? [
        { label: "机房 IDC", hit: report.flags.isDatacenter },
        { label: "代理 Proxy", hit: report.flags.isProxy },
        { label: "VPN 节点", hit: report.flags.isVpn },
        { label: "Tor 匿名网", hit: report.flags.isTor },
        { label: "历史滥用", hit: report.flags.isAbuser },
        { label: "移动蜂窝", hit: report.flags.isMobile, neutral: true },
      ]
    : [];

  return (
    <div className="space-y-4 text-xs">
      {/* 多路出口对比（类似 ip.coffee） */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-medium opacity-85">本机多路出口检测</span>
          <button
            type="button"
            disabled={probing}
            onClick={() => void runProbeExits()}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition hover:bg-white/10 disabled:opacity-50"
            style={{ color: theme.ui.accent }}
          >
            <RefreshCw className={`h-3 w-3 ${probing ? "animate-spin" : ""}`} />
            <span>刷新出口</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(probes.length > 0
            ? probes
            : [
                { label: "主出口 (ipinfo)", ip: "", location: "探测中...", ok: false, latencyMs: 0 },
                { label: "国际出口 (ipify)", ip: "", location: "探测中...", ok: false, latencyMs: 0 },
                { label: "国内参考 (ipip)", ip: "", location: "探测中...", ok: false, latencyMs: 0 },
              ]
          ).map((probe) => (
            <button
              key={probe.label}
              type="button"
              disabled={!probe.ok}
              onClick={() => void runInspect(probe.ip)}
              className="rounded-xl p-2.5 text-left transition hover:brightness-110 disabled:opacity-60"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border:
                  report?.ip && report.ip === probe.ip
                    ? `1px solid ${theme.ui.accent}`
                    : `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] opacity-65">
                  {probe.label}
                </span>
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: probe.ok ? "#34d399" : "#94a3b8" }}
                />
              </div>
              <div className="mt-1 truncate font-mono text-[11px] font-semibold">
                {probe.ok ? probe.ip : probing ? "检测中..." : "不可达"}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] opacity-60">
                <span className="truncate">{probe.location}</span>
                {probe.ok && (
                  <span className="ml-1 shrink-0 font-mono">
                    {probe.latencyMs}ms
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 手动 IP 深度体检输入 */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runInspect();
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
            value={ipInput}
            onChange={(e) => setIpInput(e.target.value)}
            placeholder="留空测本机公网 IP，或输入任意 IPv4 / IPv6"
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
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "体检"}
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-red-400">
          {error}
        </div>
      )}

      {/* 纯净度综合评分仪表盘 */}
      {report ? (
        <div className="space-y-3">
          <div
            className="flex items-center gap-4 rounded-xl p-4"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="rgba(148,163,184,0.2)"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke={levelColor}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-sm font-bold">{purity}</span>
                <span className="text-[10px] opacity-60">纯净度</span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                  style={{ backgroundColor: levelBg, color: levelColor }}
                >
                  {report.risk.level === "low" ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : (
                    <ShieldAlert className="h-3 w-3" />
                  )}
                  {report.risk.levelText}
                </span>
                <span
                  className="rounded-md px-2 py-0.5 text-[11px]"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                  }}
                >
                  {report.networkType}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed opacity-80">
                {report.risk.conclusion}
              </p>
            </div>
          </div>

          {/* 2x3 风险特征矩阵 */}
          <div className="grid grid-cols-3 gap-2">
            {flagItems.map((item) => {
              const bad = item.hit && !item.neutral;
              const statusColor = bad
                ? "#f87171"
                : item.hit && item.neutral
                  ? theme.ui.accent
                  : "#34d399";
              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-lg px-2.5 py-2"
                  style={{
                    backgroundColor: bad
                      ? "rgba(248, 113, 113, 0.12)"
                      : theme.ui.elevatedBg,
                    border: `1px solid ${bad ? "rgba(248,113,113,0.35)" : theme.ui.border}`,
                  }}
                >
                  <span className="text-[11px] opacity-85">{item.label}</span>
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: statusColor }}
                  >
                    {item.hit ? (item.neutral ? "是" : "命中") : "正常"}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 地理与 ASN 详细卡片 */}
          <div
            className="space-y-2.5 rounded-xl p-3.5"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div
              className="flex items-center justify-between pb-2"
              style={{ borderBottom: `1px solid ${theme.ui.border}` }}
            >
              <div className="flex items-center gap-2">
                <Globe className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
                <span className="font-mono text-xs font-semibold">
                  {report.ip}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] opacity-55">
                  风险分 {report.risk.riskScore}/100 · {report.source}
                  {report.cached ? " (缓存)" : ""}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyIp(report.ip)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition hover:bg-white/10"
                  style={{ color: theme.ui.accent }}
                >
                  {copiedIp ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedIp ? "已复制" : "复制"}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-[11px]">
              <div>
                <div className="opacity-55">归属地区</div>
                <div className="mt-0.5 font-medium">
                  {[report.geo.country, report.geo.region, report.geo.city]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </div>
              </div>
              <div>
                <div className="opacity-55">时区</div>
                <div className="mt-0.5 font-mono">
                  {report.geo.timezone || "—"}
                </div>
              </div>
              <div>
                <div className="opacity-55">ASN 自治号</div>
                <div className="mt-0.5 truncate font-mono">
                  {report.geo.asn || "—"}
                </div>
              </div>
              <div>
                <div className="opacity-55">ISP / 组织</div>
                <div className="mt-0.5 truncate">
                  {report.geo.isp || report.geo.org || "—"}
                </div>
              </div>
            </div>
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
          {loading ? (
            <>
              <Loader2 className="mb-2 h-6 w-6 animate-spin" />
              <div>正在并行分析 IP 归属与纯净度风控指标...</div>
            </>
          ) : (
            <>
              <Globe className="mb-2 h-7 w-7 opacity-60" />
              <div>点击上方任意出口或输入公网 IP 开始体检</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
