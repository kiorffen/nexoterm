import { useMemo, useState } from "react";
import { Check, Copy, Network, ShieldCheck, ShieldX } from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface CidrToolProps {
  theme: TerminalTheme;
}

const PRESETS = [
  "10.0.1.0/24",
  "172.16.0.0/16",
  "192.168.1.0/26",
  "10.244.0.0/20",
  "192.0.2.10/30",
];

function parseIpv4(ip: string): number | null {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const v = Number(p);
    if (v < 0 || v > 255) return null;
    num = ((num << 8) | v) >>> 0;
  }
  return num >>> 0;
}

function intToIpv4(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join(".");
}

function intToBinaryOctets(num: number): string {
  return [
    ((num >>> 24) & 255).toString(2).padStart(8, "0"),
    ((num >>> 16) & 255).toString(2).padStart(8, "0"),
    ((num >>> 8) & 255).toString(2).padStart(8, "0"),
    (num & 255).toString(2).padStart(8, "0"),
  ].join(".");
}

function classifyIpv4(num: number): string {
  const a = (num >>> 24) & 255;
  const b = (num >>> 16) & 255;
  if (a === 10) return "私有内网 (RFC 1918 · A 类)";
  if (a === 172 && b >= 16 && b <= 31) return "私有内网 (RFC 1918 · B 类)";
  if (a === 192 && b === 168) return "私有内网 (RFC 1918 · C 类)";
  if (a === 127) return "本机回环 (Loopback)";
  if (a === 169 && b === 254) return "链路本地 (APIPA)";
  if (a === 100 && b >= 64 && b <= 127) return "运营商级 NAT (CGNAT · RFC 6598)";
  if (a >= 224 && a <= 239) return "组播地址 (Multicast)";
  return "公网可路由地址";
}

export function CidrTool({ theme }: CidrToolProps) {
  const [cidrInput, setCidrInput] = useState("10.0.1.0/24");
  const [checkIpInput, setCheckIpInput] = useState("10.0.1.42");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const calc = useMemo(() => {
    const trimmed = cidrInput.trim();
    const [ipPart, prefixPart] = trimmed.split("/");
    const ipInt = parseIpv4(ipPart || "");
    if (ipInt === null) {
      return { error: "请输入合法 IPv4 CIDR（如 10.0.1.0/24）" };
    }
    const prefix = prefixPart === undefined || prefixPart === "" ? 24 : Number(prefixPart);
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      return { error: "掩码前缀长度必须在 0 ~ 32 之间" };
    }

    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const wildcard = (~mask) >>> 0;
    const network = (ipInt & mask) >>> 0;
    const broadcast = (network | wildcard) >>> 0;
    const totalIps = Math.pow(2, 32 - prefix);

    let firstUsable: number;
    let lastUsable: number;
    let usableCount: number;
    if (prefix === 32) {
      firstUsable = network;
      lastUsable = network;
      usableCount = 1;
    } else if (prefix === 31) {
      // RFC 3021 点对点链路
      firstUsable = network;
      lastUsable = broadcast;
      usableCount = 2;
    } else {
      firstUsable = (network + 1) >>> 0;
      lastUsable = (broadcast - 1) >>> 0;
      usableCount = Math.max(0, totalIps - 2);
    }

    return {
      error: null,
      ipInt,
      prefix,
      canonical: `${intToIpv4(network)}/${prefix}`,
      network,
      broadcast,
      mask,
      wildcard,
      firstUsable,
      lastUsable,
      totalIps,
      usableCount,
      classification: classifyIpv4(network),
      binaryNetwork: intToBinaryOctets(network),
      binaryMask: intToBinaryOctets(mask),
    };
  }, [cidrInput]);

  const checkResult = useMemo(() => {
    if (calc.error || !checkIpInput.trim()) return null;
    const target = parseIpv4(checkIpInput);
    if (target === null) return { valid: false, error: "IPv4 格式无效" };
    const inRange =
      (target & calc.mask!) >>> 0 === calc.network!;
    return { valid: true, inRange };
  }, [calc, checkIpInput]);

  const updatePrefix = (nextPrefix: number) => {
    const ipPart = cidrInput.split("/")[0]?.trim() || "10.0.1.0";
    setCidrInput(`${ipPart}/${nextPrefix}`);
  };

  const copyText = (k: string, v: string) => {
    void navigator.clipboard.writeText(v);
    setCopiedKey(k);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* CIDR 输入卡 */}
      <div
        className="space-y-2.5 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold">
            <Network className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
            <span>IPv4 CIDR 网段</span>
          </span>
          {!calc.error && (
            <span className="font-mono text-[10px] opacity-60">
              {calc.classification}
            </span>
          )}
        </div>

        <input
          value={cidrInput}
          onChange={(e) => setCidrInput(e.target.value)}
          placeholder="例如：10.0.1.0/24"
          className="w-full rounded-lg px-3 py-2 font-mono text-sm font-semibold outline-none"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            border: `1px solid ${calc.error ? "#f87171" : theme.ui.accent}`,
            color: theme.ui.textPrimary,
          }}
        />

        {!calc.error && (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="shrink-0 font-mono opacity-65">/{calc.prefix}</span>
            <input
              type="range"
              min={8}
              max={32}
              value={Math.max(8, calc.prefix!)}
              onChange={(e) => updatePrefix(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-emerald-400"
            />
            <span className="shrink-0 font-mono text-[10px] opacity-55">
              /8 ~ /32
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setCidrInput(p)}
              className="rounded-md px-2 py-0.5 font-mono text-[10px] transition hover:brightness-110"
              style={{
                backgroundColor:
                  cidrInput.trim() === p
                    ? theme.ui.accentSoft
                    : theme.ui.surfaceBg,
                color:
                  cidrInput.trim() === p ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${cidrInput.trim() === p ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {calc.error ? (
        <div
          className="rounded-xl p-3 text-red-300"
          style={{
            backgroundColor: "rgba(248, 113, 113, 0.12)",
            border: "1px solid rgba(248, 113, 113, 0.35)",
          }}
        >
          {calc.error}
        </div>
      ) : (
        <>
          {/* 核心指标卡片 */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { k: "canonical", label: "规范 CIDR", val: calc.canonical! },
              { k: "mask", label: "子网掩码", val: intToIpv4(calc.mask!) },
              { k: "first", label: "首个可用 IP", val: intToIpv4(calc.firstUsable!) },
              { k: "last", label: "末个可用 IP", val: intToIpv4(calc.lastUsable!) },
              { k: "broadcast", label: "广播地址", val: intToIpv4(calc.broadcast!) },
              { k: "wildcard", label: "反掩码 (Wildcard)", val: intToIpv4(calc.wildcard!) },
              { k: "usable", label: "可用主机数", val: calc.usableCount!.toLocaleString("en-US") },
              { k: "total", label: "总 IP 地址数", val: calc.totalIps!.toLocaleString("en-US") },
            ].map((item) => (
              <div
                key={item.k}
                onClick={() => copyText(item.k, item.val)}
                className="group cursor-pointer rounded-xl p-2.5 transition hover:brightness-110"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                }}
              >
                <div className="flex items-center justify-between text-[10px] opacity-60">
                  <span>{item.label}</span>
                  {copiedKey === item.k ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 opacity-0 transition group-hover:opacity-80" />
                  )}
                </div>
                <div className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          {/* 32 位二进制视图 */}
          <div
            className="space-y-1.5 rounded-xl p-3 font-mono text-[11px]"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="font-sans text-[10px] opacity-60">二进制位视图</div>
            <div className="flex justify-between gap-2">
              <span className="opacity-55">网络</span>
              <span>{calc.binaryNetwork}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="opacity-55">掩码</span>
              <span style={{ color: theme.ui.accent }}>{calc.binaryMask}</span>
            </div>
          </div>

          {/* IP 归属校验器 */}
          <div
            className="space-y-2 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">IP 归属校验</span>
              {checkResult && checkResult.valid && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold"
                  style={{
                    color: checkResult.inRange ? "#34d399" : "#f87171",
                  }}
                >
                  {checkResult.inRange ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      属于该网段
                    </>
                  ) : (
                    <>
                      <ShieldX className="h-3.5 w-3.5" />
                      不在该网段
                    </>
                  )}
                </span>
              )}
              {checkResult && !checkResult.valid && (
                <span className="text-[10px] text-amber-300">
                  {checkResult.error}
                </span>
              )}
            </div>

            <input
              value={checkIpInput}
              onChange={(e) => setCheckIpInput(e.target.value)}
              placeholder="输入任意 IPv4 地址检测是否落在当前 CIDR 内..."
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
