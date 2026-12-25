import { useMemo, useState } from "react";
import { ArrowLeftRight, Check, Copy, Image as ImageIcon, Trash2 } from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface Base64ToolProps {
  theme: TerminalTheme;
}

/** 支持完整 UTF-8 中文编码的 Base64 工具函数 */
function encodeUtf8Base64(text: string, urlSafe: boolean): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  let encoded = btoa(binary);
  if (urlSafe) {
    encoded = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  return encoded;
}

function decodeUtf8Base64(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, "");
  // 自动兼容 URL-Safe Base64（将 - _ 还原并补齐 =）
  let normalized = cleaned.replace(/-/g, "+").replace(/_/g, "/");
  const mod = normalized.length % 4;
  if (mod === 2) normalized += "==";
  else if (mod === 3) normalized += "=";
  else if (mod === 1) throw new Error("Base64 字符串长度不合法");

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export function Base64Tool({ theme }: Base64ToolProps) {
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const [input, setInput] = useState("NexoTerm · 支持 UTF-8 中文与 URL-Safe Base64!");
  const [copied, setCopied] = useState(false);

  const imageDataUri = useMemo(() => {
    const trimmed = input.trim();
    if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(trimmed)) {
      return trimmed;
    }
    return null;
  }, [input]);

  const result = useMemo(() => {
    if (!input) return { ok: true as const, text: "", bytes: 0 };
    if (imageDataUri && mode === "decode") {
      return {
        ok: true as const,
        text: "[检测到图片 Data URI，已在下方直接预览图像]",
        bytes: input.length,
      };
    }
    try {
      const text =
        mode === "encode"
          ? encodeUtf8Base64(input, urlSafe)
          : decodeUtf8Base64(input);
      const bytes = new TextEncoder().encode(text).length;
      return { ok: true as const, text, bytes };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Base64 内容无效",
      };
    }
  }, [input, mode, urlSafe, imageDataUri]);

  const handleCopy = async () => {
    if (!result.ok || !result.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1300);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* 顶部模式栏 */}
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
              { id: "encode", label: "文本 → Base64" },
              { id: "decode", label: "Base64 → 文本" },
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
          <button
            type="button"
            title="JWT / Token 常用的 URL-Safe Base64（- 和 _ 替代 + / 并省略 =）"
            onClick={() => setUrlSafe((v) => !v)}
            className="rounded-md px-2 py-1 text-[11px] font-medium transition"
            style={{
              backgroundColor: urlSafe ? theme.ui.accentSoft : theme.ui.elevatedBg,
              color: urlSafe ? theme.ui.accent : theme.ui.textMuted,
              border: `1px solid ${urlSafe ? theme.ui.accent : theme.ui.border}`,
            }}
          >
            URL-Safe
          </button>

          <button
            type="button"
            title="互换输入输出并切换方向"
            disabled={!result.ok || !result.text || Boolean(imageDataUri)}
            onClick={() => {
              if (!result.ok) return;
              setInput(result.text);
              setMode((m) => (m === "encode" ? "decode" : "encode"));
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

      {/* 输入框 */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] opacity-65">
          <span>{mode === "encode" ? "原始文本（UTF-8）" : "Base64 字符串（自动兼容 URL-Safe）"}</span>
          <span className="font-mono">{new TextEncoder().encode(input).length} B</span>
        </div>
        <textarea
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
          placeholder={
            mode === "encode"
              ? "输入任意文本或中文..."
              : "粘贴 Base64 字符串或 data:image/png;base64,... 图片数据..."
          }
          className="w-full resize-y rounded-xl p-3 font-mono text-xs leading-relaxed outline-none placeholder:opacity-45"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        />
      </div>

      {/* 输出框 */}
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
          <span className="font-mono opacity-70">
            {result.ok ? `输出 · ${result.bytes} B` : "解码错误"}
          </span>
          <button
            type="button"
            disabled={!result.ok || !result.text}
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 font-medium disabled:opacity-40"
            style={{ color: theme.ui.accent }}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "已复制" : "复制结果"}</span>
          </button>
        </div>
        <div className="max-h-52 overflow-auto p-3 font-mono text-xs leading-relaxed break-all select-text">
          {result.ok ? (
            result.text || <span className="opacity-45">等待输入...</span>
          ) : (
            <span className="text-red-400">解码失败：{result.error}</span>
          )}
        </div>
      </div>

      {/* 图片 Data URI 实时预览 */}
      {imageDataUri && (
        <div
          className="space-y-2 rounded-xl p-3.5"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex items-center gap-1.5 font-medium">
            <ImageIcon className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
            <span>图片 Data URI 实时预览</span>
          </div>
          <div className="flex justify-center rounded-lg bg-black/25 p-3">
            <img
              src={imageDataUri}
              alt="Base64 Preview"
              className="max-h-48 rounded-md object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
