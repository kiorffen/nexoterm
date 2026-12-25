import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldEllipsis,
} from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface CryptoToolProps {
  theme: TerminalTheme;
}

/** 纯 TypeScript 标准 MD5 (RFC 1321)，零外部依赖 */
function md5Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }

  for (let offset = 0; offset < paddedLen; offset += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true);
    }
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const sum = (A + F + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((sum << S[i]) | (sum >>> (32 - S[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, a0, true);
  outView.setUint32(4, b0, true);
  outView.setUint32(8, c0, true);
  outView.setUint32(12, d0, true);
  return Array.from(out, (b) => b.toString(16).padStart(2, "0")).join("");
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** RFC 9562 UUID v7（时间递增有序，适合数据库主键） */
function generateUuidV7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const ts = BigInt(Date.now());
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function generateRandomHex(byteLen: number): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function CryptoTool({ theme }: CryptoToolProps) {
  const [mode, setMode] = useState<"hash" | "gen">("hash");
  const [text, setText] = useState("NexoTerm v0.5.0");
  const [hmacKey, setHmacKey] = useState("");
  const [uppercase, setUppercase] = useState(false);
  const [hashes, setHashes] = useState<Record<string, string>>({});

  // 密码与 ID 生成器状态
  const [pwdLen, setPwdLen] = useState(20);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useDigits, setUseDigits] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [noAmbiguous, setNoAmbiguous] = useState(true);
  const [password, setPassword] = useState("");
  const [uuids, setUuids] = useState<{ v4: string; v7: string; key32: string }>({
    v4: "",
    v7: "",
    key32: "",
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function compute() {
      const enc = new TextEncoder();
      const data = enc.encode(text);
      const md5 = md5Hex(text);
      const [sha1, sha256, sha384, sha512] = await Promise.all([
        crypto.subtle.digest("SHA-1", data),
        crypto.subtle.digest("SHA-256", data),
        crypto.subtle.digest("SHA-384", data),
        crypto.subtle.digest("SHA-512", data),
      ]);

      let hmac = "";
      if (hmacKey) {
        const key = await crypto.subtle.importKey(
          "raw",
          enc.encode(hmacKey),
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign"],
        );
        const sig = await crypto.subtle.sign("HMAC", key, data);
        hmac = toHex(sig);
      }

      if (!cancelled) {
        setHashes({
          MD5: md5,
          "SHA-1": toHex(sha1),
          "SHA-256": toHex(sha256),
          "SHA-384": toHex(sha384),
          "SHA-512": toHex(sha512),
          ...(hmac ? { "HMAC-SHA256": hmac } : {}),
        });
      }
    }
    void compute();
    return () => {
      cancelled = true;
    };
  }, [text, hmacKey]);

  const regeneratePassword = useCallback(() => {
    let pool = "";
    if (useUpper) pool += noAmbiguous ? "ABCDEFGHJKLMNPQRSTUVWXYZ" : "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (useLower) pool += noAmbiguous ? "abcdefghijkmnopqrstuvwxyz" : "abcdefghijklmnopqrstuvwxyz";
    if (useDigits) pool += noAmbiguous ? "23456789" : "0123456789";
    if (useSymbols) pool += "!@#$%^&*-_=+?";
    if (!pool) pool = "abcdefghijkmnopqrstuvwxyz23456789";

    const bytes = new Uint32Array(pwdLen);
    crypto.getRandomValues(bytes);
    let out = "";
    for (let i = 0; i < pwdLen; i++) {
      out += pool[bytes[i] % pool.length];
    }
    setPassword(out);
  }, [pwdLen, useUpper, useLower, useDigits, useSymbols, noAmbiguous]);

  const regenerateIds = useCallback(() => {
    setUuids({
      v4: crypto.randomUUID(),
      v7: generateUuidV7(),
      key32: generateRandomHex(32),
    });
  }, []);

  useEffect(() => {
    regeneratePassword();
  }, [regeneratePassword]);

  useEffect(() => {
    regenerateIds();
  }, [regenerateIds]);

  const copyVal = (id: string, value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1200);
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* 顶部模式切换 */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl p-1"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <button
          type="button"
          onClick={() => setMode("hash")}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-semibold transition"
          style={{
            backgroundColor:
              mode === "hash" ? theme.ui.accentSoft : "transparent",
            color: mode === "hash" ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <ShieldEllipsis className="h-3.5 w-3.5" />
          <span>Hash & HMAC 摘要</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("gen")}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-semibold transition"
          style={{
            backgroundColor:
              mode === "gen" ? theme.ui.accentSoft : "transparent",
            color: mode === "gen" ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span>强密码 / UUID / 密钥</span>
        </button>
      </div>

      {mode === "hash" ? (
        <>
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">明文输入</span>
              <button
                type="button"
                onClick={() => setUppercase((v) => !v)}
                className="rounded px-2 py-0.5 font-mono text-[10px] transition"
                style={{
                  backgroundColor: uppercase
                    ? theme.ui.accentSoft
                    : theme.ui.surfaceBg,
                  color: uppercase ? theme.ui.accent : theme.ui.textMuted,
                }}
              >
                {uppercase ? "UPPERCASE" : "lowercase"}
              </button>
            </div>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="输入要计算摘要的字符串..."
              className="w-full resize-y rounded-lg p-2.5 font-mono text-xs outline-none"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                border: `1px solid ${theme.ui.border}`,
                color: theme.ui.textPrimary,
              }}
            />
            <input
              value={hmacKey}
              onChange={(e) => setHmacKey(e.target.value)}
              placeholder="可选：输入 HMAC Secret 自动计算 HMAC-SHA256"
              className="w-full rounded-lg px-2.5 py-1.5 font-mono text-[11px] outline-none"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                border: `1px solid ${theme.ui.border}`,
                color: theme.ui.textPrimary,
              }}
            />
          </div>

          <div className="space-y-1.5">
            {Object.entries(hashes).map(([alg, rawVal]) => {
              const val = uppercase ? rawVal.toUpperCase() : rawVal;
              const copied = copiedId === alg;
              return (
                <div
                  key={alg}
                  className="rounded-xl p-2.5"
                  style={{
                    backgroundColor: theme.ui.elevatedBg,
                    border: `1px solid ${theme.ui.border}`,
                  }}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                      style={{
                        backgroundColor: theme.ui.accentSoft,
                        color: theme.ui.accent,
                      }}
                    >
                      {alg}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyVal(alg, val)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition hover:bg-white/10"
                      style={{ color: copied ? "#34d399" : theme.ui.textMuted }}
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? "已复制" : "复制"}
                    </button>
                  </div>
                  <div className="break-all font-mono text-[11px] opacity-90">
                    {val}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {/* 强随机密码生成器 */}
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">安全随机密码（CSPRNG）</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={regeneratePassword}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition hover:brightness-110"
                  style={{
                    backgroundColor: theme.ui.accentSoft,
                    color: theme.ui.accent,
                  }}
                >
                  <RefreshCw className="h-3 w-3" />
                  换一个
                </button>
                <button
                  type="button"
                  onClick={() => copyVal("pwd", password)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition hover:bg-white/10"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    color: copiedId === "pwd" ? "#34d399" : theme.ui.textPrimary,
                  }}
                >
                  {copiedId === "pwd" ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedId === "pwd" ? "已复制" : "复制"}
                </button>
              </div>
            </div>

            <div
              className="break-all rounded-lg p-3 font-mono text-sm font-bold tracking-wide"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                border: `1px solid ${theme.ui.border}`,
                color: "#34d399",
              }}
            >
              {password}
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="shrink-0 opacity-65">长度：{pwdLen} 位</span>
              <input
                type="range"
                min={8}
                max={64}
                value={pwdLen}
                onChange={(e) => setPwdLen(Number(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-emerald-400"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "A-Z 大写", active: useUpper, toggle: () => setUseUpper((v) => !v) },
                { label: "a-z 小写", active: useLower, toggle: () => setUseLower((v) => !v) },
                { label: "0-9 数字", active: useDigits, toggle: () => setUseDigits((v) => !v) },
                { label: "!@# 符号", active: useSymbols, toggle: () => setUseSymbols((v) => !v) },
                { label: "排除 0O1lI", active: noAmbiguous, toggle: () => setNoAmbiguous((v) => !v) },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={opt.toggle}
                  className="rounded-md px-2 py-1 text-[10px] font-medium transition"
                  style={{
                    backgroundColor: opt.active
                      ? theme.ui.accentSoft
                      : theme.ui.surfaceBg,
                    color: opt.active ? theme.ui.accent : theme.ui.textMuted,
                    border: `1px solid ${opt.active ? theme.ui.accent : theme.ui.border}`,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* UUID v4 / v7 & 256-bit Secret */}
          <div
            className="space-y-2 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">UUID 与 256-bit 密钥</span>
              <button
                type="button"
                onClick={regenerateIds}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition hover:brightness-110"
                style={{
                  backgroundColor: theme.ui.accentSoft,
                  color: theme.ui.accent,
                }}
              >
                <RefreshCw className="h-3 w-3" />
                重新生成
              </button>
            </div>

            {[
              { id: "v4", label: "UUID v4（完全随机）", val: uuids.v4 },
              { id: "v7", label: "UUID v7（时间递增有序）", val: uuids.v7 },
              { id: "key32", label: "256-bit Hex 密钥（64字符）", val: uuids.key32 },
            ].map((row) => (
              <div
                key={row.id}
                className="rounded-lg p-2.5"
                style={{
                  backgroundColor: theme.ui.surfaceBg,
                  border: `1px solid ${theme.ui.border}`,
                }}
              >
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span className="opacity-60">{row.label}</span>
                  <button
                    type="button"
                    onClick={() => copyVal(row.id, row.val)}
                    className="inline-flex items-center gap-1 transition hover:opacity-100"
                    style={{
                      color: copiedId === row.id ? "#34d399" : theme.ui.accent,
                    }}
                  >
                    {copiedId === row.id ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedId === row.id ? "已复制" : "复制"}
                  </button>
                </div>
                <div className="break-all font-mono text-[11px]">{row.val}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
