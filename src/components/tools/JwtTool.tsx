import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  KeyRound,
  ShieldCheck,
  ShieldX,
  Trash2,
} from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface JwtToolProps {
  theme: TerminalTheme;
}

const SAMPLE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEwMjQiLCJuYW1lIjoiTmV4b1Rlcm0gRGV2Iiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzM1MTA0MDAwLCJleHAiOjE5MjQ5MDU2MDB9.8Z4Q6k8m0fL0m6mM9uX2nE_7lH5w3cR9tB1pY4vN2zA";

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + "=".repeat(padLen);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> {
  const bytes = base64UrlToBytes(segment);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as Record<string, unknown>;
}

function formatEpoch(sec: unknown): string | null {
  if (typeof sec !== "number" || !Number.isFinite(sec)) return null;
  const d = new Date(sec * 1000);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("zh-CN", { hour12: false });
}

function formatDuration(diffSec: number): string {
  const abs = Math.abs(Math.round(diffSec));
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  if (hours > 0) return `${hours} 小时 ${mins} 分钟`;
  return `${mins} 分钟`;
}

export function JwtTool({ theme }: JwtToolProps) {
  const [rawInput, setRawInput] = useState(SAMPLE_JWT);
  const [secret, setSecret] = useState("");
  const [verifyState, setVerifyState] = useState<
    "idle" | "valid" | "invalid" | "unsupported"
  >("idle");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parsed = useMemo(() => {
    const cleaned = rawInput.trim().replace(/^Bearer\s+/i, "");
    if (!cleaned) return { empty: true as const };
    const parts = cleaned.split(".");
    if (parts.length !== 3) {
      return {
        empty: false as const,
        error: "JWT 格式无效：标准 JWT 应包含由「.」分隔的 3 段（Header.Payload.Signature）",
      };
    }
    try {
      const header = decodeBase64UrlJson(parts[0]);
      const payload = decodeBase64UrlJson(parts[1]);
      return {
        empty: false as const,
        error: null,
        headerRaw: parts[0],
        payloadRaw: parts[1],
        signatureRaw: parts[2],
        header,
        payload,
      };
    } catch (err) {
      return {
        empty: false as const,
        error: `解码失败：${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }, [rawInput]);

  // 本地 Web Crypto HMAC 验签（HS256 / HS384 / HS512）
  useEffect(() => {
    let cancelled = false;
    async function verify() {
      if (parsed.empty || parsed.error || !secret) {
        setVerifyState("idle");
        return;
      }
      const alg = String(parsed.header?.alg ?? "").toUpperCase();
      const hashMap: Record<string, string> = {
        HS256: "SHA-256",
        HS384: "SHA-384",
        HS512: "SHA-512",
      };
      const hashName = hashMap[alg];
      if (!hashName) {
        setVerifyState("unsupported");
        return;
      }
      try {
        const enc = new TextEncoder();
        const key = await crypto.subtle.importKey(
          "raw",
          enc.encode(secret),
          { name: "HMAC", hash: hashName },
          false,
          ["sign"],
        );
        const signingInput = `${parsed.headerRaw}.${parsed.payloadRaw}`;
        const sigBuf = await crypto.subtle.sign(
          "HMAC",
          key,
          enc.encode(signingInput),
        );
        const computed = bytesToBase64Url(new Uint8Array(sigBuf));
        if (!cancelled) {
          setVerifyState(
            computed === parsed.signatureRaw ? "valid" : "invalid",
          );
        }
      } catch {
        if (!cancelled) setVerifyState("invalid");
      }
    }
    void verify();
    return () => {
      cancelled = true;
    };
  }, [parsed, secret]);

  const expInfo = useMemo(() => {
    if (parsed.empty || parsed.error || !parsed.payload) return null;
    const exp = parsed.payload.exp;
    if (typeof exp !== "number") return null;
    const diff = exp - Date.now() / 1000;
    if (diff <= 0) {
      return {
        expired: true,
        label: `已过期 ${formatDuration(diff)}`,
        color: "#f87171",
        bg: "rgba(248, 113, 113, 0.14)",
      };
    }
    if (diff < 3600) {
      return {
        expired: false,
        label: `即将过期 · 剩 ${formatDuration(diff)}`,
        color: "#fbbf24",
        bg: "rgba(251, 191, 36, 0.14)",
      };
    }
    return {
      expired: false,
      label: `有效 · 剩 ${formatDuration(diff)}`,
      color: "#34d399",
      bg: "rgba(52, 211, 153, 0.14)",
    };
  }, [parsed]);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* Token 输入区 */}
      <div
        className="space-y-2 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold">
            <KeyRound className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
            <span>JWT Token（自动忽略 Bearer 前缀）</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRawInput(SAMPLE_JWT)}
              className="rounded px-2 py-0.5 text-[10px] opacity-70 transition hover:opacity-100"
              style={{ backgroundColor: theme.ui.surfaceBg }}
            >
              示例
            </button>
            <button
              type="button"
              onClick={() => setRawInput("")}
              className="rounded p-1 opacity-60 transition hover:bg-white/10 hover:opacity-100"
              title="清空"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <textarea
          rows={3}
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder="粘贴 JWT 字符串（100% 本地解码，绝不上传网络）..."
          className="w-full resize-y rounded-lg p-2.5 font-mono text-[11px] leading-relaxed outline-none"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            border: `1px solid ${theme.ui.border}`,
            color: theme.ui.textPrimary,
          }}
        />
      </div>

      {!parsed.empty && parsed.error && (
        <div
          className="flex items-center gap-2 rounded-xl p-3 text-red-300"
          style={{
            backgroundColor: "rgba(248, 113, 113, 0.12)",
            border: "1px solid rgba(248, 113, 113, 0.35)",
          }}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{parsed.error}</span>
        </div>
      )}

      {!parsed.empty && !parsed.error && parsed.header && parsed.payload && (
        <>
          {/* 状态与时间声明速览 */}
          <div
            className="space-y-2 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="rounded px-2 py-0.5 font-mono text-[11px] font-bold"
                  style={{
                    backgroundColor: theme.ui.accentSoft,
                    color: theme.ui.accent,
                  }}
                >
                  {String(parsed.header.alg ?? "UNKNOWN")}
                </span>
                <span className="font-mono text-[11px] opacity-65">
                  {String(parsed.header.typ ?? "JWT")}
                </span>
              </div>

              {expInfo ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                  style={{ backgroundColor: expInfo.bg, color: expInfo.color }}
                >
                  <Clock className="h-3 w-3" />
                  {expInfo.label}
                </span>
              ) : (
                <span className="text-[10px] opacity-55">未包含 exp 过期时间</span>
              )}
            </div>

            <div
              className="grid grid-cols-1 gap-1 rounded-lg p-2 text-[11px]"
              style={{ backgroundColor: theme.ui.surfaceBg }}
            >
              {[
                { key: "sub", label: "主体 (sub)", val: parsed.payload.sub ? String(parsed.payload.sub) : null },
                { key: "iss", label: "签发方 (iss)", val: parsed.payload.iss ? String(parsed.payload.iss) : null },
                { key: "iat", label: "签发时间 (iat)", val: formatEpoch(parsed.payload.iat) },
                { key: "nbf", label: "生效时间 (nbf)", val: formatEpoch(parsed.payload.nbf) },
                { key: "exp", label: "过期时间 (exp)", val: formatEpoch(parsed.payload.exp) },
              ]
                .filter((r) => r.val)
                .map((row) => (
                  <div key={row.key} className="flex justify-between gap-2">
                    <span className="opacity-55">{row.label}</span>
                    <span className="font-mono">{row.val}</span>
                  </div>
                ))}
            </div>
          </div>

          {/* Header & Payload JSON 块 */}
          {[
            {
              key: "header",
              title: "Header（头部）",
              json: JSON.stringify(parsed.header, null, 2),
            },
            {
              key: "payload",
              title: "Payload（载荷）",
              json: JSON.stringify(parsed.payload, null, 2),
            },
          ].map((block) => (
            <div
              key={block.key}
              className="overflow-hidden rounded-xl"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div
                className="flex items-center justify-between px-3 py-2"
                style={{
                  backgroundColor: theme.ui.surfaceBg,
                  borderBottom: `1px solid ${theme.ui.border}`,
                }}
              >
                <span className="text-[11px] font-semibold opacity-80">
                  {block.title}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(block.key, block.json)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition hover:bg-white/10"
                  style={{ color: theme.ui.accent }}
                >
                  {copiedKey === block.key ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedKey === block.key ? "已复制" : "复制"}
                </button>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed">
                {block.json}
              </pre>
            </div>
          ))}

          {/* 本地 HMAC 签名验证 */}
          <div
            className="space-y-2 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">本地 HMAC 签名校验（HS256 / 384 / 512）</span>
              {verifyState === "valid" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  签名匹配
                </span>
              )}
              {verifyState === "invalid" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-400">
                  <ShieldX className="h-3.5 w-3.5" />
                  签名不匹配
                </span>
              )}
              {verifyState === "unsupported" && (
                <span className="text-[10px] text-amber-300">
                  非 HS* 算法（如 RS256 需公钥）
                </span>
              )}
            </div>

            <input
              type="text"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="输入签名密钥 Secret（纯浏览器本地 Web Crypto 验签，不会外发）..."
              className="w-full rounded-lg px-2.5 py-1.5 font-mono text-xs outline-none"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                border: `1px solid ${theme.ui.border}`,
                color: theme.ui.textPrimary,
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
