import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Moon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  Sunrise,
  Sunset,
  X,
} from "lucide-react";
import { DEFAULT_SETTINGS } from "../../core/sessionBridge";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";
import type { TerminalTheme } from "../../types/terminal";

interface WorldClockToolProps {
  theme: TerminalTheme;
}

interface CityOption {
  /** 持久化存储 ID（默认 5 城直接与 IANA 时区对齐，额外同区城市使用 city:* 标识） */
  id: string;
  timeZone: string;
  name: string;
  enName: string;
  country: string;
  flag: string;
  keywords: string[];
}

const CITY_CATALOG: CityOption[] = [
  // 默认 5 城
  { id: "Asia/Shanghai", timeZone: "Asia/Shanghai", name: "上海", enName: "Shanghai", country: "中国", flag: "🇨🇳", keywords: ["shanghai", "china", "beijing", "cst", "北京", "上海", "中国"] },
  { id: "Asia/Singapore", timeZone: "Asia/Singapore", name: "新加坡", enName: "Singapore", country: "新加坡", flag: "🇸🇬", keywords: ["singapore", "sg", "sgt", "新加坡"] },
  { id: "America/Los_Angeles", timeZone: "America/Los_Angeles", name: "洛杉矶", enName: "Los Angeles", country: "美国", flag: "🇺🇸", keywords: ["la", "los angeles", "pst", "pdt", "california", "美国", "美西", "洛杉矶"] },
  { id: "America/New_York", timeZone: "America/New_York", name: "华盛顿", enName: "Washington, D.C.", country: "美国", flag: "🇺🇸", keywords: ["washington", "dc", "est", "edt", "usa", "美国", "美东", "华盛顿"] },
  { id: "Europe/London", timeZone: "Europe/London", name: "伦敦", enName: "London", country: "英国", flag: "🇬🇧", keywords: ["london", "uk", "gmt", "bst", "英国", "伦敦"] },

  // 亚太热门
  { id: "city:beijing", timeZone: "Asia/Shanghai", name: "北京", enName: "Beijing", country: "中国", flag: "🇨🇳", keywords: ["beijing", "bj", "china", "北京"] },
  { id: "Asia/Hong_Kong", timeZone: "Asia/Hong_Kong", name: "香港", enName: "Hong Kong", country: "中国香港", flag: "🇭🇰", keywords: ["hk", "hong kong", "香港"] },
  { id: "Asia/Taipei", timeZone: "Asia/Taipei", name: "台北", enName: "Taipei", country: "中国台湾", flag: "🇹🇼", keywords: ["taipei", "tw", "台北"] },
  { id: "Asia/Tokyo", timeZone: "Asia/Tokyo", name: "东京", enName: "Tokyo", country: "日本", flag: "🇯🇵", keywords: ["tokyo", "japan", "jst", "东京", "日本"] },
  { id: "Asia/Seoul", timeZone: "Asia/Seoul", name: "首尔", enName: "Seoul", country: "韩国", flag: "🇰🇷", keywords: ["seoul", "korea", "kst", "首尔", "韩国"] },
  { id: "Asia/Bangkok", timeZone: "Asia/Bangkok", name: "曼谷", enName: "Bangkok", country: "泰国", flag: "🇹🇭", keywords: ["bangkok", "thailand", "曼谷", "泰国"] },
  { id: "Asia/Kuala_Lumpur", timeZone: "Asia/Kuala_Lumpur", name: "吉隆坡", enName: "Kuala Lumpur", country: "马来西亚", flag: "🇲🇾", keywords: ["kl", "malaysia", "吉隆坡", "马来西亚"] },
  { id: "Asia/Ho_Chi_Minh", timeZone: "Asia/Ho_Chi_Minh", name: "胡志明市", enName: "Ho Chi Minh", country: "越南", flag: "🇻🇳", keywords: ["vietnam", "saigon", "胡志明", "越南"] },
  { id: "Asia/Jakarta", timeZone: "Asia/Jakarta", name: "雅加达", enName: "Jakarta", country: "印度尼西亚", flag: "🇮🇩", keywords: ["jakarta", "indonesia", "雅加达", "印尼"] },
  { id: "Asia/Makassar", timeZone: "Asia/Makassar", name: "巴厘岛", enName: "Bali", country: "印度尼西亚", flag: "🇮🇩", keywords: ["bali", "denpasar", "巴厘岛"] },
  { id: "Asia/Manila", timeZone: "Asia/Manila", name: "马尼拉", enName: "Manila", country: "菲律宾", flag: "🇵🇭", keywords: ["manila", "philippines", "马尼拉"] },
  { id: "Asia/Kolkata", timeZone: "Asia/Kolkata", name: "孟买 / 新德里", enName: "Mumbai / Delhi", country: "印度", flag: "🇮🇳", keywords: ["india", "ist", "mumbai", "delhi", "bangalore", "印度", "班加罗尔"] },
  { id: "Asia/Dubai", timeZone: "Asia/Dubai", name: "迪拜", enName: "Dubai", country: "阿联酋", flag: "🇦🇪", keywords: ["dubai", "uae", "迪拜", "阿联酋"] },
  { id: "Asia/Riyadh", timeZone: "Asia/Riyadh", name: "利雅得", enName: "Riyadh", country: "沙特", flag: "🇸🇦", keywords: ["riyadh", "saudi", "利雅得", "沙特"] },
  { id: "Asia/Qatar", timeZone: "Asia/Qatar", name: "多哈", enName: "Doha", country: "卡塔尔", flag: "🇶🇦", keywords: ["doha", "qatar", "多哈", "卡塔尔"] },
  { id: "Asia/Almaty", timeZone: "Asia/Almaty", name: "阿拉木图", enName: "Almaty", country: "哈萨克斯坦", flag: "🇰🇿", keywords: ["almaty", "kazakhstan", "阿拉木图"] },

  // 美洲热门
  { id: "city:new-york", timeZone: "America/New_York", name: "纽约", enName: "New York", country: "美国", flag: "🇺🇸", keywords: ["nyc", "new york", "est", "edt", "纽约", "美股"] },
  { id: "city:san-francisco", timeZone: "America/Los_Angeles", name: "旧金山 / 硅谷", enName: "San Francisco", country: "美国", flag: "🇺🇸", keywords: ["sf", "silicon valley", "bay area", "旧金山", "硅谷"] },
  { id: "city:seattle", timeZone: "America/Los_Angeles", name: "西雅图", enName: "Seattle", country: "美国", flag: "🇺🇸", keywords: ["seattle", "西雅图"] },
  { id: "America/Chicago", timeZone: "America/Chicago", name: "芝加哥", enName: "Chicago", country: "美国", flag: "🇺🇸", keywords: ["chicago", "cst", "cdt", "芝加哥", "美中"] },
  { id: "America/Denver", timeZone: "America/Denver", name: "丹佛", enName: "Denver", country: "美国", flag: "🇺🇸", keywords: ["denver", "mst", "丹佛"] },
  { id: "Pacific/Honolulu", timeZone: "Pacific/Honolulu", name: "檀香山 / 夏威夷", enName: "Honolulu", country: "美国", flag: "🇺🇸", keywords: ["hawaii", "honolulu", "夏威夷"] },
  { id: "America/Toronto", timeZone: "America/Toronto", name: "多伦多", enName: "Toronto", country: "加拿大", flag: "🇨🇦", keywords: ["toronto", "canada", "多伦多", "加拿大"] },
  { id: "America/Vancouver", timeZone: "America/Vancouver", name: "温哥华", enName: "Vancouver", country: "加拿大", flag: "🇨🇦", keywords: ["vancouver", "canada", "温哥华", "加拿大"] },
  { id: "America/Mexico_City", timeZone: "America/Mexico_City", name: "墨西哥城", enName: "Mexico City", country: "墨西哥", flag: "🇲🇽", keywords: ["mexico", "墨西哥"] },
  { id: "America/Sao_Paulo", timeZone: "America/Sao_Paulo", name: "圣保罗", enName: "São Paulo", country: "巴西", flag: "🇧🇷", keywords: ["brazil", "sao paulo", "巴西", "圣保罗"] },
  { id: "America/Argentina/Buenos_Aires", timeZone: "America/Argentina/Buenos_Aires", name: "布宜诺斯艾利斯", enName: "Buenos Aires", country: "阿根廷", flag: "🇦🇷", keywords: ["argentina", "阿根廷"] },

  // 欧洲热门
  { id: "Europe/Paris", timeZone: "Europe/Paris", name: "巴黎", enName: "Paris", country: "法国", flag: "🇫🇷", keywords: ["paris", "france", "cet", "巴黎", "法国"] },
  { id: "Europe/Berlin", timeZone: "Europe/Berlin", name: "柏林 / 法兰克福", enName: "Berlin / Frankfurt", country: "德国", flag: "🇩🇪", keywords: ["berlin", "frankfurt", "germany", "柏林", "法兰克福", "德国"] },
  { id: "Europe/Amsterdam", timeZone: "Europe/Amsterdam", name: "阿姆斯特丹", enName: "Amsterdam", country: "荷兰", flag: "🇳🇱", keywords: ["amsterdam", "netherlands", "阿姆斯特丹", "荷兰"] },
  { id: "Europe/Zurich", timeZone: "Europe/Zurich", name: "苏黎世", enName: "Zurich", country: "瑞士", flag: "🇨🇭", keywords: ["zurich", "switzerland", "苏黎世", "瑞士"] },
  { id: "Europe/Madrid", timeZone: "Europe/Madrid", name: "马德里", enName: "Madrid", country: "西班牙", flag: "🇪🇸", keywords: ["madrid", "spain", "马德里", "西班牙"] },
  { id: "Europe/Rome", timeZone: "Europe/Rome", name: "罗马 / 米兰", enName: "Rome / Milan", country: "意大利", flag: "🇮🇹", keywords: ["rome", "milan", "italy", "罗马", "米兰", "意大利"] },
  { id: "Europe/Dublin", timeZone: "Europe/Dublin", name: "都柏林", enName: "Dublin", country: "爱尔兰", flag: "🇮🇪", keywords: ["dublin", "ireland", "都柏林", "爱尔兰"] },
  { id: "Europe/Stockholm", timeZone: "Europe/Stockholm", name: "斯德哥尔摩", enName: "Stockholm", country: "瑞典", flag: "🇸🇪", keywords: ["stockholm", "sweden", "斯德哥尔摩", "瑞典"] },
  { id: "Europe/Lisbon", timeZone: "Europe/Lisbon", name: "里斯本", enName: "Lisbon", country: "葡萄牙", flag: "🇵🇹", keywords: ["lisbon", "portugal", "里斯本", "葡萄牙"] },
  { id: "Europe/Athens", timeZone: "Europe/Athens", name: "雅典", enName: "Athens", country: "希腊", flag: "🇬🇷", keywords: ["athens", "greece", "雅典", "希腊"] },
  { id: "Europe/Istanbul", timeZone: "Europe/Istanbul", name: "伊斯坦布尔", enName: "Istanbul", country: "土耳其", flag: "🇹🇷", keywords: ["istanbul", "turkey", "伊斯坦布尔", "土耳其"] },
  { id: "Europe/Moscow", timeZone: "Europe/Moscow", name: "莫斯科", enName: "Moscow", country: "俄罗斯", flag: "🇷🇺", keywords: ["moscow", "russia", "莫斯科", "俄罗斯"] },
  { id: "Europe/Belgrade", timeZone: "Europe/Belgrade", name: "贝尔格莱德", enName: "Belgrade", country: "塞尔维亚", flag: "🇷🇸", keywords: ["belgrade", "serbia", "贝尔格莱德", "塞尔维亚"] },

  // 大洋洲与非洲
  { id: "Australia/Sydney", timeZone: "Australia/Sydney", name: "悉尼", enName: "Sydney", country: "澳大利亚", flag: "🇦🇺", keywords: ["sydney", "australia", "aest", "悉尼", "澳洲"] },
  { id: "Australia/Melbourne", timeZone: "Australia/Melbourne", name: "墨尔本", enName: "Melbourne", country: "澳大利亚", flag: "🇦🇺", keywords: ["melbourne", "australia", "墨尔本"] },
  { id: "Pacific/Auckland", timeZone: "Pacific/Auckland", name: "奥克兰", enName: "Auckland", country: "新西兰", flag: "🇳🇿", keywords: ["auckland", "nz", "奥克兰", "新西兰"] },
  { id: "Africa/Cairo", timeZone: "Africa/Cairo", name: "开罗", enName: "Cairo", country: "埃及", flag: "🇪🇬", keywords: ["cairo", "egypt", "开罗", "埃及"] },
  { id: "Africa/Johannesburg", timeZone: "Africa/Johannesburg", name: "约翰内斯堡", enName: "Johannesburg", country: "南非", flag: "🇿🇦", keywords: ["south africa", "南非"] },
  { id: "UTC", timeZone: "UTC", name: "UTC 世界标准时", enName: "Coordinated Universal Time", country: "全球标准", flag: "🌐", keywords: ["utc", "gmt", "zulu", "标准时间"] },
];

function resolveCity(id: string): CityOption {
  const found = CITY_CATALOG.find((c) => c.id === id);
  if (found) return found;
  // 若配置文件存了其他合法 IANA 时区，优雅兜底
  const tail = id.split("/").pop()?.replace(/_/g, " ") || id;
  return {
    id,
    timeZone: id,
    name: tail,
    enName: id,
    country: "自定义时区",
    flag: "🌐",
    keywords: [id.toLowerCase()],
  };
}

/** 计算指定时刻在目标时区相对 UTC 的分钟偏移（东区为正，如上海 = +480） */
function getTzOffsetMinutes(date: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = dtf.formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** 检测该时区在指定时刻是否处于夏令时 (DST) */
function isInDst(date: Date, timeZone: string): boolean {
  const year = date.getUTCFullYear();
  const jan = getTzOffsetMinutes(new Date(Date.UTC(year, 0, 15, 12)), timeZone);
  const jul = getTzOffsetMinutes(new Date(Date.UTC(year, 6, 15, 12)), timeZone);
  if (jan === jul) return false;
  const cur = getTzOffsetMinutes(date, timeZone);
  return cur === Math.max(jan, jul);
}

function formatOffsetLabel(minutes: number): string {
  const sign = minutes >= 0 ? "+" : "-";
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, "0")}`;
}

function formatDiffFromBeijing(offsetMinutes: number): string {
  const diffMin = offsetMinutes - 480; // 上海/北京为 UTC+8
  if (diffMin === 0) return "同北京时间";
  const sign = diffMin > 0 ? "+" : "-";
  const abs = Math.abs(diffMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `比北京 ${sign}${h}h` : `比北京 ${sign}${h}h${m}m`;
}

function getPeriodBadge(hour: number) {
  if (hour >= 6 && hour < 9) {
    return { label: "清晨", Icon: Sunrise, color: "#fbbf24" };
  }
  if (hour >= 9 && hour < 18) {
    return { label: "工作时段", Icon: Sun, color: "#34d399" };
  }
  if (hour >= 18 && hour < 21) {
    return { label: "傍晚", Icon: Sunset, color: "#fb923c" };
  }
  return { label: "夜间", Icon: Moon, color: "#818cf8" };
}

export function WorldClockTool({ theme }: WorldClockToolProps) {
  const settings = useWorkspaceStore((s) => s.settings);
  const updateWorldClockSlot = useWorkspaceStore((s) => s.updateWorldClockSlot);
  const setWorldClockCities = useWorkspaceStore((s) => s.setWorldClockCities);

  const [nowMs, setNowMs] = useState(() => Date.now());
  // 跨时区对照滑块偏移（分钟）：0 表示实时模式
  const [scrubMinutes, setScrubMinutes] = useState(0);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [citySearch, setCitySearch] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const cityIds = useMemo(() => {
    const raw = settings.worldClockCities;
    if (Array.isArray(raw) && raw.length === 5) return raw;
    return DEFAULT_SETTINGS.worldClockCities;
  }, [settings.worldClockCities]);

  const effectiveDate = useMemo(
    () => new Date(nowMs + scrubMinutes * 60000),
    [nowMs, scrubMinutes],
  );

  const isScrubbing = scrubMinutes !== 0;

  const cards = useMemo(() => {
    return cityIds.map((id, idx) => {
      const city = resolveCity(id);
      const offsetMin = getTzOffsetMinutes(effectiveDate, city.timeZone);
      const dst = isInDst(effectiveDate, city.timeZone);

      const timeStr = new Intl.DateTimeFormat("en-GB", {
        timeZone: city.timeZone,
        hour: "2-digit",
        minute: "2-digit",
        second: isScrubbing ? undefined : "2-digit",
        hour12: false,
      }).format(effectiveDate);

      const hourNum = Number(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: city.timeZone,
          hour: "2-digit",
          hour12: false,
        }).format(effectiveDate),
      );

      const dateStr = new Intl.DateTimeFormat("zh-CN", {
        timeZone: city.timeZone,
        month: "2-digit",
        day: "2-digit",
        weekday: "short",
      }).format(effectiveDate);

      const period = getPeriodBadge(Number.isFinite(hourNum) ? hourNum % 24 : 12);

      return {
        idx,
        city,
        timeStr,
        dateStr,
        offsetLabel: formatOffsetLabel(offsetMin),
        diffLabel: formatDiffFromBeijing(offsetMin),
        dst,
        period,
      };
    });
  }, [cityIds, effectiveDate, isScrubbing]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return CITY_CATALOG;
    return CITY_CATALOG.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.enName.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.timeZone.toLowerCase().includes(q) ||
        c.keywords.some((k) => k.includes(q)),
    );
  }, [citySearch]);

  const isDefault =
    cityIds.join(",") === DEFAULT_SETTINGS.worldClockCities.join(",");

  const scrubHoursText =
    scrubMinutes === 0
      ? "当前实时"
      : `${scrubMinutes > 0 ? "+" : ""}${(scrubMinutes / 60).toFixed(
          scrubMinutes % 60 === 0 ? 0 : 1,
        )} 小时`;

  return (
    <div className="space-y-3.5 text-xs">
      {/* 跨时区对照滑块卡片 */}
      <div
        className="space-y-2 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${isScrubbing ? theme.ui.accent : theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold">
            <SlidersHorizontal
              className="h-3.5 w-3.5"
              style={{ color: theme.ui.accent }}
            />
            <span>跨时区时间对照</span>
            <span
              className="rounded-full px-2 py-0.5 font-mono text-[10px] font-medium"
              style={{
                backgroundColor: isScrubbing
                  ? theme.ui.accentSoft
                  : theme.ui.surfaceBg,
                color: isScrubbing ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              {scrubHoursText}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {isScrubbing && (
              <button
                type="button"
                onClick={() => setScrubMinutes(0)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition hover:brightness-110"
                style={{
                  backgroundColor: theme.ui.accentSoft,
                  color: theme.ui.accent,
                }}
              >
                <Clock className="h-3 w-3" />
                回到现在
              </button>
            )}
            {!isDefault && (
              <button
                type="button"
                title="恢复默认 5 城（上海/新加坡/洛杉矶/华盛顿/伦敦）"
                onClick={() => setWorldClockCities(DEFAULT_SETTINGS.worldClockCities)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] transition hover:bg-white/10"
                style={{
                  backgroundColor: theme.ui.surfaceBg,
                  color: theme.ui.textMuted,
                }}
              >
                <RotateCcw className="h-3 w-3" />
                默认5城
              </button>
            )}
          </div>
        </div>

        <input
          type="range"
          min={-720}
          max={720}
          step={30}
          value={scrubMinutes}
          onChange={(e) => setScrubMinutes(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer accent-emerald-400"
        />

        <div className="flex justify-between font-mono text-[10px] opacity-50">
          <span>-12h</span>
          <span>-6h</span>
          <span>现在</span>
          <span>+6h</span>
          <span>+12h</span>
        </div>
      </div>

      {/* 5 城时钟卡片列表 */}
      <div className="space-y-2">
        {cards.map((item) => {
          const PeriodIcon = item.period.Icon;
          const isEditing = editingSlot === item.idx;
          return (
            <div
              key={`${item.idx}-${item.city.id}`}
              className="overflow-hidden rounded-xl transition"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${isEditing ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg leading-none">{item.city.flag}</span>
                    <span className="truncate text-sm font-semibold">
                      {item.city.name}
                    </span>
                    <span className="truncate text-[11px] opacity-55">
                      {item.city.enName}
                    </span>
                    {item.dst && (
                      <span
                        className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                        style={{
                          backgroundColor: "rgba(251, 191, 36, 0.16)",
                          color: "#fbbf24",
                        }}
                      >
                        夏令时 DST
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] opacity-65">
                    <span className="inline-flex items-center gap-1" style={{ color: item.period.color }}>
                      <PeriodIcon className="h-3 w-3" />
                      {item.period.label}
                    </span>
                    <span>·</span>
                    <span className="font-mono">{item.offsetLabel}</span>
                    <span>·</span>
                    <span>{item.diffLabel}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end">
                  <div className="font-mono text-xl font-bold tracking-tight tabular-nums">
                    {item.timeStr}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[10px]">
                    <span className="opacity-60">{item.dateStr}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCitySearch("");
                        setEditingSlot(isEditing ? null : item.idx);
                      }}
                      className="rounded px-1.5 py-0.5 font-medium transition hover:brightness-110"
                      style={{
                        backgroundColor: isEditing
                          ? theme.ui.accentSoft
                          : theme.ui.surfaceBg,
                        color: isEditing ? theme.ui.accent : theme.ui.textMuted,
                      }}
                    >
                      {isEditing ? "收起" : "更换"}
                    </button>
                  </div>
                </div>
              </div>

              {/* 内联哑光城市替换面板（避免原生下拉框） */}
              {isEditing && (
                <div
                  className="space-y-2 border-t p-2.5"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    borderColor: theme.ui.border,
                  }}
                >
                  <div
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5"
                    style={{
                      backgroundColor: theme.ui.elevatedBg,
                      border: `1px solid ${theme.ui.border}`,
                    }}
                  >
                    <Search className="h-3.5 w-3.5 opacity-55" />
                    <input
                      autoFocus
                      value={citySearch}
                      onChange={(e) => setCitySearch(e.target.value)}
                      placeholder="搜索城市 / 国家 / 时区缩写（如 东京 / NYC / 巴黎 / 悉尼）..."
                      className="w-full bg-transparent text-xs outline-none placeholder:opacity-45"
                    />
                    {citySearch && (
                      <button
                        type="button"
                        onClick={() => setCitySearch("")}
                        className="opacity-60 hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                    {filteredCities.map((opt) => {
                      const selected = opt.id === item.city.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            updateWorldClockSlot(item.idx, opt.id);
                            setEditingSlot(null);
                            setCitySearch("");
                          }}
                          className="flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 text-left transition hover:brightness-110"
                          style={{
                            backgroundColor: selected
                              ? theme.ui.accentSoft
                              : theme.ui.elevatedBg,
                            border: `1px solid ${selected ? theme.ui.accent : theme.ui.border}`,
                          }}
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span>{opt.flag}</span>
                            <div className="min-w-0">
                              <div className="truncate text-[11px] font-medium">
                                {opt.name}
                              </div>
                              <div className="truncate text-[9px] opacity-55">
                                {opt.country}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {filteredCities.length === 0 && (
                      <div className="col-span-2 py-4 text-center text-[11px] opacity-55">
                        未找到匹配城市
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="text-[10px] leading-relaxed opacity-50">
        说明：基于系统标准 IANA 时区库自动识别欧美夏令时切换，自定义 5 城配置将自动持久化保存。
      </div>
    </div>
  );
}
