import { useMemo, useState } from "react";
import { ArrowLeftRight, Check, Copy, Link2, Trash2 } from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface UrlToolProps {
  theme: TerminalTheme;
}

type EncodeScope = "component" | "uri";

const SAMPLE_URL =
  "https://api.example.com/v1/search?q=%E4%B8%AD%E6%96%87%E6%B5%8B%E8%AF%95&env=prod&redirect=https%3A%2F%2Fnexoterm.dev%2Fcallback";

export function UrlTool({ theme }: UrlToolProps) {
  const [input, setInput] = useState(SAMPLE_URL);
  const [scope, setScope] = useState<EncodeScope>("component");
  const [mode, setMode] = useState<"decode" | "encode">("decode");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const output = useMemo(() => {
    if (!input) return { ok: true as const, text: "" };
    try {
      const text =
        mode === "encode"
          ? scope === "component"
            ? encodeURIComponent(input)
            : encodeURI(input)
          : scope === "component"
            ? decodeURIComponent(input)
            : decodeURI(input);
      return { ok: true as const, text };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "URL 编码格式无效",
      };
    }
  }, [input, mode, scope]);

  // 自动拆解有效网址的 Protocol / Host / Path / Query 参数表
  const parsedUrl = useMemo(() => {
    const candidate = input.trim();
    if (!/^https?:\/\//i.test(candidate)) return null;
    try {
      const u = new URL(candidate);
      const params: [string, string][] = [];
      u.searchParams.forEach((v, k) => params.push([k, v]));
      return {
        protocol: u.protocol,
        host: u.host,
        pathname: u.pathname,
        hash: u.hash,
        params,
      };
    } catch {
      return null;
    }
  }, [input]);

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1300);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* 操作栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex items-center rounded-lg p-0.5"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          {(
            [
              { id: "decode", label: "URL 解码" },
              { id: "encode", label: "URL 编码" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium transition"
              style={{
                backgroundColor:
                  mode === m.id ? theme.ui.accentSoft : "transparent",
                color: mode === m.id ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div
            className="flex items-center rounded-lg p-0.5 text-[11px]"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <button
              type="button"
              title="encodeURIComponent / decodeURIComponent（编码参数值）"
              onClick={() => setScope("component")}
              className="rounded-md px-2 py-0.5 transition"
              style={{
                backgroundColor:
                  scope === "component" ? theme.ui.accentSoft : "transparent",
                color:
                  scope === "component" ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              Component
            </button>
            <button
              type="button"
              title="encodeURI / decodeURI（保留 : / ? & 等结构字符）"
              onClick={() => setScope("uri")}
              className="rounded-md px-2 py-0.5 transition"
              style={{
                backgroundColor:
                  scope === "uri" ? theme.ui.accentSoft : "transparent",
                color: scope === "uri" ? theme.ui.accent : theme.ui.textMuted,
              }}
            >
              完整 URI
            </button>
          </div>

          <button
            type="button"
            title="将输出结果回填到输入框并切换方向"
            disabled={!output.ok || !output.text}
            onClick={() => {
              if (!output.ok) return;
              setInput(output.text);
              setMode((m) => (m === "decode" ? "encode" : "decode"));
            }}
            className="rounded-md p-1.5 transition hover:bg-white/10 disabled:opacity-40"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="清空"
            onClick={() => setInput("")}
            className="rounded-md p-1.5 opacity-70 transition hover:bg-white/10 hover:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 输入 */}
      <div className="space-y-1">
        <div className="text-[11px] opacity-65">输入内容</div>
        <textarea
          rows={4}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
          placeholder="粘贴带 %XX 编码的 URL 或原始参数字符串..."
          className="w-full resize-y rounded-xl p-3 font-mono text-xs leading-relaxed outline-none placeholder:opacity-45"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        />
      </div>

      {/* 输出 */}
      <div
        className="overflow-hidden rounded-xl"
        style={{
          backgroundColor: theme.ui.titlebarBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div
          className="flex items-center justify-between px-3 py-1.5 text-[11px]"
          style={{ borderBottom: `1px solid ${theme.ui.border}` }}
        >
          <span className="opacity-70">
            {mode === "decode" ? "解码结果" : "编码结果"}
          </span>
          <button
            type="button"
            disabled={!output.ok || !output.text}
            onClick={() => output.ok && void copyText("url-out", output.text)}
            className="inline-flex items-center gap-1 font-medium disabled:opacity-40"
            style={{ color: theme.ui.accent }}
          >
            {copiedKey === "url-out" ? (
              <Check className="h-3 w-3" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span>{copiedKey === "url-out" ? "已复制" : "复制结果"}</span>
          </button>
        </div>
        <div className="max-h-40 overflow-auto p-3 font-mono text-xs leading-relaxed break-all select-text">
          {output.ok ? (
            output.text || <span className="opacity-45">等待输入...</span>
          ) : (
            <span className="text-red-400">解析失败：{output.error}</span>
          )}
        </div>
      </div>

      {/* 智能 Query 参数拆解表 */}
      {parsedUrl && (
        <div
          className="space-y-2.5 rounded-xl p-3.5"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex items-center gap-1.5 font-medium">
            <Link2 className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
            <span>URL 结构与 Query 参数自动拆解</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div
              className="rounded-lg px-2.5 py-1.5"
              style={{ backgroundColor: theme.ui.titlebarBg }}
            >
              <div className="text-[10px] opacity-55">Host</div>
              <div className="truncate font-mono">{parsedUrl.host}</div>
            </div>
            <div
              className="rounded-lg px-2.5 py-1.5"
              style={{ backgroundColor: theme.ui.titlebarBg }}
            >
              <div className="text-[10px] opacity-55">Path</div>
              <div className="truncate font-mono">{parsedUrl.pathname}</div>
            </div>
          </div>

          {parsedUrl.params.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] opacity-60">
                Query 参数（共 {parsedUrl.params.length} 项，已自动解码）
              </div>
              {parsedUrl.params.map(([k, v], idx) => (
                <div
                  key={`${k}-${idx}`}
                  onClick={() => void copyText(`qp-${idx}`, v)}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition hover:bg-white/5"
                  style={{ backgroundColor: theme.ui.titlebarBg }}
                >
                  <span className="shrink-0 font-semibold" style={{ color: theme.ui.accent }}>
                    {k}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-right opacity-90">
                    {v}
                  </span>
                  {copiedKey === `qp-${idx}` ? (
                    <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 shrink-0 opacity-45" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
