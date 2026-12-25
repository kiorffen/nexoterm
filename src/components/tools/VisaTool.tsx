import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Globe,
  Info,
  PlaneLanding,
  PlaneTakeoff,
  Search,
  X,
} from "lucide-react";
import {
  INBOUND_TRANSIT_240H,
  INBOUND_UNILATERAL_30D,
  OUTBOUND_VISA_LIST,
  VISA_DATA_UPDATED,
  type ContinentName,
  type OutboundPolicyType,
} from "../../data/visaData";
import type { TerminalTheme } from "../../types/terminal";

interface VisaToolProps {
  theme: TerminalTheme;
}

const POLICY_TABS: ("全部" | OutboundPolicyType)[] = [
  "全部",
  "互免签证",
  "单方面免签",
  "落地签",
  "电子签/eTA",
];

const CONTINENT_TABS: ("全部" | ContinentName)[] = [
  "全部",
  "亚洲",
  "欧洲",
  "美洲",
  "大洋洲",
  "非洲",
];

const POLICY_BADGE_COLORS: Record<
  OutboundPolicyType,
  { bg: string; fg: string }
> = {
  互免签证: { bg: "rgba(52, 211, 153, 0.14)", fg: "#34d399" },
  单方面免签: { bg: "rgba(56, 189, 248, 0.14)", fg: "#38bdf8" },
  落地签: { bg: "rgba(251, 191, 36, 0.14)", fg: "#fbbf24" },
  "电子签/eTA": { bg: "rgba(167, 139, 250, 0.14)", fg: "#a78bfa" },
};

export function VisaTool({ theme }: VisaToolProps) {
  const [direction, setDirection] = useState<"outbound" | "inbound">("outbound");
  const [query, setQuery] = useState("");
  const [policyFilter, setPolicyFilter] = useState<"全部" | OutboundPolicyType>(
    "全部",
  );
  const [continentFilter, setContinentFilter] = useState<"全部" | ContinentName>(
    "全部",
  );
  const [inboundTab, setInboundTab] = useState<"unilateral" | "transit240">(
    "unilateral",
  );
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const outboundFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OUTBOUND_VISA_LIST.filter((item) => {
      if (policyFilter !== "全部" && item.policy !== policyFilter) return false;
      if (continentFilter !== "全部" && item.continent !== continentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.enName.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q) ||
        item.continent.includes(q) ||
        item.policy.includes(q) ||
        (item.aliases?.some((a) => a.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [query, policyFilter, continentFilter]);

  const policyCounts = useMemo(() => {
    const map: Record<string, number> = { 全部: OUTBOUND_VISA_LIST.length };
    for (const item of OUTBOUND_VISA_LIST) {
      map[item.policy] = (map[item.policy] ?? 0) + 1;
    }
    return map;
  }, []);

  const inboundSource =
    inboundTab === "unilateral" ? INBOUND_UNILATERAL_30D : INBOUND_TRANSIT_240H;

  const inboundFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inboundSource
      .map((group) => ({
        ...group,
        countries: q
          ? group.countries.filter(
              (c) =>
                c.toLowerCase().includes(q) || group.continent.includes(q),
            )
          : group.countries,
      }))
      .filter((g) => g.countries.length > 0);
  }, [inboundSource, query]);

  const inboundTotalCount = useMemo(
    () => inboundFiltered.reduce((sum, g) => sum + g.countries.length, 0),
    [inboundFiltered],
  );

  const copyVerifyLink = (url: string) => {
    void navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 1500);
  };

  return (
    <div className="space-y-3 text-xs">
      {/* 顶部双视角切换：中国护照出境 vs 外籍来华免签 */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl p-1"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <button
          type="button"
          onClick={() => {
            setDirection("outbound");
            setQuery("");
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition"
          style={{
            backgroundColor:
              direction === "outbound" ? theme.ui.accentSoft : "transparent",
            color:
              direction === "outbound" ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <PlaneTakeoff className="h-3.5 w-3.5" />
          <span>中国护照出境 ({OUTBOUND_VISA_LIST.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setDirection("inbound");
            setQuery("");
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition"
          style={{
            backgroundColor:
              direction === "inbound" ? theme.ui.accentSoft : "transparent",
            color:
              direction === "inbound" ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <PlaneLanding className="h-3.5 w-3.5" />
          <span>外籍来华免签</span>
        </button>
      </div>

      {/* 关键词搜索框 */}
      <div
        className="flex items-center gap-2 rounded-xl px-3 py-2"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <Search className="h-3.5 w-3.5 shrink-0 opacity-55" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            direction === "outbound"
              ? "搜索国家、英文名或热门地（如 新加坡 / 巴厘岛 / 济州岛 / 迪拜）..."
              : "搜索来华免签国家或大洲（如 法国 / 日本 / 美国 / 澳大利亚）..."
          }
          className="w-full bg-transparent text-xs outline-none placeholder:opacity-45"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="opacity-60 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {direction === "outbound" ? (
        <>
          {/* 签证类型与大洲筛选胶囊 */}
          <div className="space-y-1.5">
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              {POLICY_TABS.map((tab) => {
                const active = policyFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPolicyFilter(tab)}
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition"
                    style={{
                      backgroundColor: active
                        ? theme.ui.accentSoft
                        : theme.ui.elevatedBg,
                      color: active ? theme.ui.accent : theme.ui.textMuted,
                      border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                    }}
                  >
                    {tab}
                    <span className="ml-1 font-mono text-[10px] opacity-65">
                      {policyCounts[tab] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              {CONTINENT_TABS.map((c) => {
                const active = continentFilter === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setContinentFilter(c)}
                    className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium transition"
                    style={{
                      backgroundColor: active
                        ? theme.ui.accentSoft
                        : theme.ui.surfaceBg,
                      color: active ? theme.ui.accent : theme.ui.textMuted,
                      border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                    }}
                  >
                    {c}
                  </button>
                );
              })}
              <span className="ml-auto shrink-0 text-[10px] opacity-50">
                匹配 {outboundFiltered.length} 项
              </span>
            </div>
          </div>

          {/* 出境目的地列表 */}
          {outboundFiltered.length === 0 ? (
            <div className="py-10 text-center opacity-55">
              未找到匹配的国家或地区，可尝试搜索英文名或切换“全部”筛选
            </div>
          ) : (
            <div className="space-y-1.5">
              {outboundFiltered.map((item) => {
                const badge = POLICY_BADGE_COLORS[item.policy];
                return (
                  <div
                    key={`${item.name}-${item.policy}`}
                    className="rounded-xl p-3"
                    style={{
                      backgroundColor: theme.ui.elevatedBg,
                      border: `1px solid ${theme.ui.border}`,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-lg leading-none">{item.flag}</span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold">{item.name}</span>
                            <span className="text-[10px] opacity-55">
                              {item.enName}
                            </span>
                            <span className="rounded px-1 py-0.5 text-[9px] opacity-60" style={{ backgroundColor: theme.ui.surfaceBg }}>
                              {item.continent}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className="rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                          style={{
                            backgroundColor: theme.ui.surfaceBg,
                            color: theme.ui.textPrimary,
                          }}
                        >
                          {item.stayDays}
                        </span>
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: badge.bg,
                            color: badge.fg,
                          }}
                        >
                          {item.policy}
                        </span>
                      </div>
                    </div>

                    <div className="mt-1.5 text-[11px] leading-relaxed opacity-70">
                      {item.note}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* 外籍人士来华免签 / 240h 过境免签 */
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setInboundTab("unilateral")}
              className="flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition"
              style={{
                backgroundColor:
                  inboundTab === "unilateral"
                    ? theme.ui.accentSoft
                    : theme.ui.elevatedBg,
                color:
                  inboundTab === "unilateral"
                    ? theme.ui.accent
                    : theme.ui.textMuted,
                border: `1px solid ${inboundTab === "unilateral" ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              单方面免签 30 天（50 国）
            </button>
            <button
              type="button"
              onClick={() => setInboundTab("transit240")}
              className="flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition"
              style={{
                backgroundColor:
                  inboundTab === "transit240"
                    ? theme.ui.accentSoft
                    : theme.ui.elevatedBg,
                color:
                  inboundTab === "transit240"
                    ? theme.ui.accent
                    : theme.ui.textMuted,
                border: `1px solid ${inboundTab === "transit240" ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              240h 过境免签（57 国）
            </button>
          </div>

          <div
            className="rounded-xl p-2.5 text-[11px] leading-relaxed opacity-80"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            {inboundTab === "unilateral" ? (
              <>
                <span className="font-semibold" style={{ color: theme.ui.accent }}>
                  30 天单方面免签政策：
                </span>
                适用国家持普通护照人员来华经商、旅游观光、探亲访友、交流访问或过境，单次停留不超过{" "}
                <strong className="font-mono">30 天</strong>
                （另加 28 个全面互免签证国家亦可免签入境）。
              </>
            ) : (
              <>
                <span className="font-semibold" style={{ color: theme.ui.accent }}>
                  240 小时（10 天）过境免签：
                </span>
                持有效国际旅行证件及确定日期与座位的联程客票，从中国过境前往{" "}
                <strong>第三国（地区）</strong>
                ，可从适用口岸免签入境并在允许区域内跨省停留不超过{" "}
                <strong className="font-mono">240 小时</strong>。
              </>
            )}
          </div>

          {inboundFiltered.length === 0 ? (
            <div className="py-10 text-center opacity-55">
              未找到匹配的来华免签国家
            </div>
          ) : (
            <div className="space-y-2">
              {inboundFiltered.map((group) => (
                <div
                  key={group.continent}
                  className="space-y-2 rounded-xl p-3"
                  style={{
                    backgroundColor: theme.ui.elevatedBg,
                    border: `1px solid ${theme.ui.border}`,
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <Globe
                        className="h-3.5 w-3.5"
                        style={{ color: theme.ui.accent }}
                      />
                      {group.continent}
                    </span>
                    <span className="font-mono text-[10px] opacity-60">
                      {group.countries.length} 国
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.countries.map((country) => (
                      <span
                        key={country}
                        className="rounded-md px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: theme.ui.surfaceBg,
                          border: `1px solid ${theme.ui.border}`,
                        }}
                      >
                        {country}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              <div className="text-right font-mono text-[10px] opacity-55">
                当前展示共 {inboundTotalCount} 国
              </div>
            </div>
          )}
        </div>
      )}

      {/* 底部数据核对日期与官方核验渠道 */}
      <div
        className="space-y-2 rounded-xl p-3 text-[11px]"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-start gap-2 opacity-75">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: theme.ui.accent }} />
          <div className="leading-relaxed">
            数据核对日期：<span className="font-mono font-semibold">{VISA_DATA_UPDATED}</span>
            。签证政策随外交协定动态调整，出行购票前请务必以官方最新公告及 IATA 要求为准（移民管理热线 <span className="font-mono">12367</span>）。
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pl-5">
          {[
            { label: "中国领事服务网 (cs.mfa.gov.cn)", url: "https://cs.mfa.gov.cn" },
            { label: "国家移民管理局 (nia.gov.cn)", url: "https://www.nia.gov.cn" },
          ].map((link) => {
            const copied = copiedUrl === link.url;
            return (
              <button
                key={link.url}
                type="button"
                onClick={() => copyVerifyLink(link.url)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition hover:brightness-110"
                style={{
                  backgroundColor: theme.ui.surfaceBg,
                  border: `1px solid ${theme.ui.border}`,
                  color: copied ? "#34d399" : theme.ui.accent,
                }}
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? "已复制网址" : link.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
