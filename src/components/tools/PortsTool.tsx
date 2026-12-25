import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  RefreshCw,
  Search,
  Skull,
  Terminal,
  X,
} from "lucide-react";
import { sessionBridge } from "../../core/sessionBridge";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";
import type { ListeningPortItem, TerminalTheme } from "../../types/terminal";

interface PortsToolProps {
  theme: TerminalTheme;
}

const DEV_PORTS = new Set([
  80, 443, 1420, 3000, 3001, 3306, 4000, 4200, 5000, 5173, 5174, 5432, 6379,
  7000, 7890, 8000, 8080, 8081, 8443, 8888, 9000, 9222, 27017,
]);

export function PortsTool({ theme }: PortsToolProps) {
  const writeToActiveTerminal = useWorkspaceStore((s) => s.writeToActiveTerminal);

  const [ports, setPorts] = useState<ListeningPortItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "dev" | "local">("all");
  const [confirmPid, setConfirmPid] = useState<number | null>(null);
  const [killingPid, setKillingPid] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [copiedPort, setCopiedPort] = useState<string | null>(null);

  const loadPorts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await sessionBridge.listListeningPorts();
      setPorts(list);
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPorts();
  }, [loadPorts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ports.filter((item) => {
      if (filterMode === "dev" && !DEV_PORTS.has(item.port)) return false;
      if (
        filterMode === "local" &&
        !item.bindAddress.includes("127.0.0.1") &&
        !item.bindAddress.includes("::1") &&
        !item.bindAddress.includes("localhost")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.port).includes(q) ||
        String(item.pid).includes(q) ||
        item.processName.toLowerCase().includes(q) ||
        item.command.toLowerCase().includes(q) ||
        item.bindAddress.toLowerCase().includes(q)
      );
    });
  }, [ports, query, filterMode]);

  const handleKill = async (pid: number, force: boolean) => {
    setKillingPid(pid);
    setFeedback(null);
    try {
      const msg = await sessionBridge.killLocalProcess(pid, force);
      setFeedback({ kind: "ok", text: msg });
      setConfirmPid(null);
      setTimeout(() => {
        void loadPorts();
      }, 350);
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setKillingPid(null);
    }
  };

  const copyLocalUrl = (port: number) => {
    const url = `http://localhost:${port}`;
    void navigator.clipboard.writeText(url);
    setCopiedPort(String(port));
    setTimeout(() => setCopiedPort(null), 1200);
  };

  return (
    <div className="space-y-3 text-xs">
      {/* 搜索与刷新栏 */}
      <div className="flex items-center gap-1.5">
        <div
          className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <Search className="h-3.5 w-3.5 shrink-0 opacity-55" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="过滤端口 / 进程名 / PID / 命令（如 3000 / node / python）..."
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

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadPorts()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 font-medium transition hover:brightness-110 disabled:opacity-50"
          style={{
            backgroundColor: theme.ui.accentSoft,
            color: theme.ui.accent,
            border: `1px solid ${theme.ui.accent}`,
          }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>刷新</span>
        </button>
      </div>

      {/* 快捷筛选胶囊 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[
            { id: "all" as const, label: `全部监听 (${ports.length})` },
            { id: "dev" as const, label: "常用开发端口" },
            { id: "local" as const, label: "仅本机回环" },
          ].map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className="rounded-full px-2.5 py-1 text-[11px] font-medium transition"
                style={{
                  backgroundColor: active
                    ? theme.ui.accentSoft
                    : theme.ui.elevatedBg,
                  color: active ? theme.ui.accent : theme.ui.textMuted,
                  border: `1px solid ${active ? theme.ui.accent : theme.ui.border}`,
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[10px] opacity-55">
          显示 {filtered.length} 条
        </span>
      </div>

      {/* 操作反馈条 */}
      {feedback && (
        <div
          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px]"
          style={{
            backgroundColor:
              feedback.kind === "ok"
                ? "rgba(52, 211, 153, 0.12)"
                : "rgba(248, 113, 113, 0.14)",
            border: `1px solid ${
              feedback.kind === "ok"
                ? "rgba(52, 211, 153, 0.35)"
                : "rgba(248, 113, 113, 0.35)"
            }`,
            color: feedback.kind === "ok" ? "#34d399" : "#f87171",
          }}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 监听端口列表 */}
      {filtered.length === 0 ? (
        <div
          className="rounded-xl py-10 text-center opacity-55"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          {loading ? "正在扫描本机 TCP 监听端口..." : "当前没有匹配的监听端口"}
        </div>
      ) : (
        <div className="space-y-1.5">
          {filtered.map((item) => {
            const key = `${item.pid}-${item.port}-${item.bindAddress}`;
            const isConfirming = confirmPid === item.pid;
            const isKilling = killingPid === item.pid;
            const isCopied = copiedPort === String(item.port);
            return (
              <div
                key={key}
                className="space-y-2 rounded-xl p-3"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${isConfirming ? "#f87171" : theme.ui.border}`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="shrink-0 rounded-lg px-2 py-1 font-mono text-xs font-bold tabular-nums"
                      style={{
                        backgroundColor: theme.ui.accentSoft,
                        color: theme.ui.accent,
                      }}
                    >
                      :{item.port}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold">
                          {item.processName || "Unknown"}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                          style={{ backgroundColor: theme.ui.surfaceBg }}
                        >
                          PID {item.pid}
                        </span>
                        <span className="font-mono text-[10px] opacity-55">
                          {item.bindAddress}
                        </span>
                      </div>
                      {item.command && (
                        <div
                          title={item.command}
                          className="mt-0.5 truncate font-mono text-[10px] opacity-55"
                        >
                          {item.command}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title={`复制 http://localhost:${item.port}`}
                      onClick={() => copyLocalUrl(item.port)}
                      className="rounded-md p-1.5 transition hover:bg-white/10"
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
                    <button
                      type="button"
                      title="在当前终端查看该端口详情 (lsof)"
                      onClick={() =>
                        void writeToActiveTerminal(`lsof -nP -i :${item.port}\r`)
                      }
                      className="rounded-md p-1.5 transition hover:bg-white/10"
                      style={{ color: theme.ui.textMuted }}
                    >
                      <Terminal className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="终止该进程"
                      onClick={() =>
                        setConfirmPid(isConfirming ? null : item.pid)
                      }
                      className="rounded-md px-2 py-1 text-[11px] font-medium transition hover:brightness-110"
                      style={{
                        backgroundColor: "rgba(248, 113, 113, 0.14)",
                        color: "#f87171",
                      }}
                    >
                      终止
                    </button>
                  </div>
                </div>

                {/* 内联二次确认防误杀栏 */}
                {isConfirming && (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[11px]"
                    style={{
                      backgroundColor: "rgba(248, 113, 113, 0.09)",
                      border: "1px solid rgba(248, 113, 113, 0.28)",
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5 text-red-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      确认结束 {item.processName} (PID {item.pid})？
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isKilling}
                        onClick={() => void handleKill(item.pid, false)}
                        className="rounded-md px-2 py-1 text-[10px] font-semibold transition hover:brightness-110 disabled:opacity-50"
                        style={{
                          backgroundColor: "rgba(251, 191, 36, 0.2)",
                          color: "#fbbf24",
                        }}
                      >
                        温和停止 (TERM)
                      </button>
                      <button
                        type="button"
                        disabled={isKilling}
                        onClick={() => void handleKill(item.pid, true)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition hover:brightness-110 disabled:opacity-50"
                        style={{
                          backgroundColor: "rgba(248, 113, 113, 0.24)",
                          color: "#fca5a5",
                        }}
                      >
                        <Skull className="h-3 w-3" />
                        强杀 (KILL)
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPid(null)}
                        className="rounded-md px-2 py-1 text-[10px] opacity-70 hover:opacity-100"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="text-[10px] leading-relaxed opacity-50">
        说明：以当前登录用户权限扫描本机 TCP 监听端口，可安全停止开发服务进程；系统 root 守护进程因权限保护无法直接终止。
      </div>
    </div>
  );
}
