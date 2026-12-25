import { useMemo, useState } from "react";
import { Check, Copy, Regex } from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface RegexToolProps {
  theme: TerminalTheme;
}

const REGEX_TEMPLATES = [
  { label: "邮箱", pattern: "[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}", flags: "g" },
  { label: "IPv4", pattern: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b", flags: "g" },
  { label: "URL", pattern: "https?:\\/\\/[\\w.-]+(?:\\/[\\w./?%&=-]*)?", flags: "g" },
  { label: "中国手机号", pattern: "\\b1[3-9]\\d{9}\\b", flags: "g" },
  { label: "日期", pattern: "(\\d{4})-(\\d{2})-(\\d{2})", flags: "g" },
  { label: "中文", pattern: "[\\u4e00-\\u9fa5]+", flags: "g" },
  { label: "Hex 颜色", pattern: "#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b", flags: "g" },
];

const SAMPLE_TEXT = `2026-12-25 [INFO] node=10.24.0.18 user=dev@nexoterm.dev
Endpoint: https://api.nexoterm.dev/v1/health?env=prod
Backup IP: 192.168.1.254 | Phone: 13800138000 | Color: #38bdf8`;

interface MatchItem {
  index: number;
  end: number;
  text: string;
  groups: string[];
}

export function RegexTool({ theme }: RegexToolProps) {
  const [pattern, setPattern] = useState("\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b");
  const [flags, setFlags] = useState("g");
  const [sample, setSample] = useState(SAMPLE_TEXT);
  const [copied, setCopied] = useState(false);

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, "") : prev + f));
  };

  const evalResult = useMemo(() => {
    if (!pattern) return { error: null, matches: [] as MatchItem[] };
    try {
      const re = new RegExp(pattern, flags);
      const matches: MatchItem[] = [];
      if (flags.includes("g")) {
        let m: RegExpExecArray | null;
        let guard = 0;
        while ((m = re.exec(sample)) !== null && guard < 500) {
          guard++;
          matches.push({
            index: m.index,
            end: m.index + m[0].length,
            text: m[0],
            groups: m.slice(1).map((g) => g ?? ""),
          });
          if (m[0].length === 0) {
            re.lastIndex++;
          }
        }
      } else {
        const m = re.exec(sample);
        if (m) {
          matches.push({
            index: m.index,
            end: m.index + m[0].length,
            text: m[0],
            groups: m.slice(1).map((g) => g ?? ""),
          });
        }
      }
      return { error: null, matches };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : String(err),
        matches: [] as MatchItem[],
      };
    }
  }, [pattern, flags, sample]);

  // 切分高亮片段
  const highlightedParts = useMemo(() => {
    if (evalResult.error || evalResult.matches.length === 0) {
      return [{ text: sample, hit: false }];
    }
    const parts: { text: string; hit: boolean }[] = [];
    let cursor = 0;
    for (const m of evalResult.matches) {
      if (m.index > cursor) {
        parts.push({ text: sample.slice(cursor, m.index), hit: false });
      }
      if (m.end > m.index) {
        parts.push({ text: sample.slice(m.index, m.end), hit: true });
      }
      cursor = Math.max(cursor, m.end);
    }
    if (cursor < sample.length) {
      parts.push({ text: sample.slice(cursor), hit: false });
    }
    return parts;
  }, [sample, evalResult]);

  const copyAllMatches = () => {
    const out = evalResult.matches.map((m) => m.text).join("\n");
    void navigator.clipboard.writeText(out);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="space-y-3 text-xs">
      {/* 正则输入与标志卡 */}
      <div
        className="space-y-2.5 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold">
            <Regex className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
            <span>正则表达式</span>
          </span>
          <div className="flex items-center gap-1">
            {[
              { f: "g", tip: "全局匹配" },
              { f: "i", tip: "忽略大小写" },
              { f: "m", tip: "多行模式" },
              { f: "s", tip: "点号匹配换行" },
            ].map((item) => {
              const active = flags.includes(item.f);
              return (
                <button
                  key={item.f}
                  type="button"
                  title={item.tip}
                  onClick={() => toggleFlag(item.f)}
                  className="rounded px-2 py-0.5 font-mono text-[11px] font-bold transition"
                  style={{
                    backgroundColor: active
                      ? theme.ui.accentSoft
                      : theme.ui.surfaceBg,
                    color: active ? theme.ui.accent : theme.ui.textMuted,
                    border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                  }}
                >
                  {item.f}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 font-mono text-xs"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            border: `1px solid ${evalResult.error ? "#f87171" : theme.ui.border}`,
          }}
        >
          <span className="opacity-45">/</span>
          <input
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="输入正则表达式..."
            className="w-full bg-transparent outline-none"
          />
          <span className="opacity-45">/{flags}</span>
        </div>

        {/* 常用正则模板库 */}
        <div className="flex flex-wrap gap-1.5">
          {REGEX_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                setPattern(tpl.pattern);
                setFlags(tpl.flags);
              }}
              className="rounded-md px-2 py-0.5 text-[10px] transition hover:brightness-110"
              style={{
                backgroundColor:
                  pattern === tpl.pattern
                    ? theme.ui.accentSoft
                    : theme.ui.surfaceBg,
                color:
                  pattern === tpl.pattern ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${pattern === tpl.pattern ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      {evalResult.error && (
        <div
          className="rounded-xl p-2.5 font-mono text-[11px] text-red-300"
          style={{
            backgroundColor: "rgba(248, 113, 113, 0.12)",
            border: "1px solid rgba(248, 113, 113, 0.35)",
          }}
        >
          语法错误：{evalResult.error}
        </div>
      )}

      {/* 测试文本输入 */}
      <div className="space-y-1">
        <div className="text-[10px] font-medium opacity-60">测试文本</div>
        <textarea
          rows={4}
          value={sample}
          onChange={(e) => setSample(e.target.value)}
          className="w-full resize-y rounded-xl p-2.5 font-mono text-[11px] leading-relaxed outline-none"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
            color: theme.ui.textPrimary,
          }}
        />
      </div>

      {/* 高亮命中预览 */}
      <div
        className="overflow-hidden rounded-xl"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div
          className="flex items-center justify-between px-3 py-2 text-[11px]"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            borderBottom: `1px solid ${theme.ui.border}`,
          }}
        >
          <span className="font-semibold">
            匹配高亮（共{" "}
            <span className="font-mono" style={{ color: theme.ui.accent }}>
              {evalResult.matches.length}
            </span>{" "}
            处）
          </span>
          {evalResult.matches.length > 0 && (
            <button
              type="button"
              onClick={copyAllMatches}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition hover:bg-white/10"
              style={{ color: copied ? "#34d399" : theme.ui.accent }}
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "已复制全部结果" : "复制命中项"}
            </button>
          )}
        </div>
        <div className="max-h-40 overflow-auto whitespace-pre-wrap break-all p-3 font-mono text-[11px] leading-relaxed">
          {highlightedParts.map((part, i) =>
            part.hit ? (
              <mark
                key={i}
                className="rounded px-0.5 font-semibold"
                style={{
                  backgroundColor: theme.ui.accentSoft,
                  color: theme.ui.accent,
                  border: `1px solid ${theme.ui.accent}`,
                }}
              >
                {part.text}
              </mark>
            ) : (
              <span key={i}>{part.text}</span>
            ),
          )}
        </div>
      </div>

      {/* 捕获分组详情列表 */}
      {evalResult.matches.length > 0 && (
        <div className="space-y-1">
          {evalResult.matches.slice(0, 30).map((m, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 font-mono text-[11px]"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] opacity-45">#{idx + 1}</span>
                <span className="font-semibold" style={{ color: theme.ui.accent }}>
                  {m.text}
                </span>
                {m.groups.length > 0 && (
                  <span className="text-[10px] opacity-65">
                    分组: [{m.groups.join(", ")}]
                  </span>
                )}
              </div>
              <span className="text-[10px] opacity-45">
                idx {m.index}..{m.end}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
