import { Channel, invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  BinLookupResult,
  CreateSessionConfig,
  DirectoryListing,
  DnsTlsReport,
  ExchangeRatesResult,
  ExitIpProbe,
  FilePreviewResult,
  IpPurityReport,
  ListeningPortItem,
  QuickLocation,
  SessionEvent,
  SessionInfo,
  SystemInfo,
  WhoisLookupResult,
} from "../types/terminal";

/** 判断当前是否运行在 Tauri 桌面容器内 */
export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const DEFAULT_SETTINGS: AppSettings = {
  themeId: "midnight-aurora",
  fontFamily: "'JetBrains Mono', 'SF Mono', Menlo, Monaco, 'Cascadia Code', monospace",
  fontSize: 13,
  lineHeight: 1.35,
  cursorStyle: "block",
  cursorBlink: true,
  scrollback: 10000,
  defaultShell: "",
  useWebgl: true,
  opacity: 1.0,
  customThemes: [],
  pinnedDirs: [],
  pinnedTools: ["json", "ip", "whois", "bin"],
  worldClockCities: [
    "Asia/Shanghai",
    "Asia/Singapore",
    "America/Los_Angeles",
    "America/New_York",
    "Europe/London",
  ],
};

export const sessionBridge = {
  async getSystemInfo(): Promise<SystemInfo> {
    if (!isTauriRuntime()) {
      return {
        platform: "macos",
        arch: "aarch64",
        defaultShell: "/bin/zsh",
        appVersion: "0.1.0",
      };
    }
    return invoke<SystemInfo>("get_system_info");
  },

  async createSession(
    config: CreateSessionConfig,
    onEvent: (event: SessionEvent) => void,
  ): Promise<SessionInfo> {
    if (!isTauriRuntime()) {
      throw new Error("当前运行在纯浏览器预览模式，请通过 `npm run tauri:dev` 启动桌面终端。");
    }
    const channel = new Channel<SessionEvent>();
    channel.onmessage = onEvent;

    return invoke<SessionInfo>("create_session", {
      config: {
        kind: config.kind ?? "local",
        shell: config.shell || null,
        cwd: config.cwd || null,
        cols: config.cols,
        rows: config.rows,
        env: config.env ?? {},
      },
      onEvent: channel,
    });
  },

  async writeSession(sessionId: string, data: string): Promise<void> {
    if (!isTauriRuntime()) return;
    await invoke("write_session", { sessionId, data });
  },

  async resizeSession(sessionId: string, cols: number, rows: number): Promise<void> {
    if (!isTauriRuntime()) return;
    await invoke("resize_session", { sessionId, cols, rows });
  },

  async closeSession(sessionId: string): Promise<void> {
    if (!isTauriRuntime()) return;
    await invoke("close_session", { sessionId });
  },

  async loadSettings(): Promise<AppSettings> {
    if (!isTauriRuntime()) {
      const cached = localStorage.getItem("nexoterm.settings");
      if (cached) {
        try {
          return { ...DEFAULT_SETTINGS, ...JSON.parse(cached) };
        } catch {
          return DEFAULT_SETTINGS;
        }
      }
      return DEFAULT_SETTINGS;
    }
    try {
      const loaded = await invoke<AppSettings>("load_settings");
      return { ...DEFAULT_SETTINGS, ...loaded };
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    if (!isTauriRuntime()) {
      localStorage.setItem("nexoterm.settings", JSON.stringify(settings));
      return;
    }
    await invoke("save_settings", { settings });
  },

  async lookupBin(bin: string): Promise<BinLookupResult> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用 BIN 查询");
    }
    return invoke<BinLookupResult>("lookup_bin", { bin });
  },

  async probeExitIps(): Promise<ExitIpProbe[]> {
    if (!isTauriRuntime()) {
      return [];
    }
    return invoke<ExitIpProbe[]>("probe_exit_ips");
  },

  async inspectIpPurity(ip?: string): Promise<IpPurityReport> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用 IP 纯净度检测");
    }
    return invoke<IpPurityReport>("inspect_ip_purity", {
      ip: ip?.trim() ? ip.trim() : null,
    });
  },

  async lookupWhois(domain: string): Promise<WhoisLookupResult> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用域名 WHOIS 查询");
    }
    return invoke<WhoisLookupResult>("lookup_whois", { domain });
  },

  async fetchExchangeRates(
    base = "USD",
    forceRefresh = false,
  ): Promise<ExchangeRatesResult> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用实时汇率查询");
    }
    return invoke<ExchangeRatesResult>("fetch_exchange_rates", {
      base,
      forceRefresh,
    });
  },

  async listListeningPorts(): Promise<ListeningPortItem[]> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用端口占用管理");
    }
    return invoke<ListeningPortItem[]>("list_listening_ports");
  },

  async killLocalProcess(pid: number, force = false): Promise<string> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中终止本机进程");
    }
    return invoke<string>("kill_local_process", { pid, force });
  },

  async inspectDnsTls(domain: string): Promise<DnsTlsReport> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用 DNS 与 SSL 证书体检");
    }
    return invoke<DnsTlsReport>("inspect_dns_tls", { domain });
  },

  async getSessionCwd(sessionId: string): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    return invoke<string | null>("get_session_cwd", { sessionId });
  },

  async getQuickLocations(): Promise<QuickLocation[]> {
    if (!isTauriRuntime()) return [];
    return invoke<QuickLocation[]>("get_quick_locations");
  },

  async listDirectory(
    path?: string | null,
    showHidden = false,
  ): Promise<DirectoryListing> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用文件管理器");
    }
    return invoke<DirectoryListing>("list_directory", {
      path: path?.trim() ? path.trim() : null,
      showHidden,
    });
  },

  async readFilePreview(path: string): Promise<FilePreviewResult> {
    if (!isTauriRuntime()) {
      throw new Error("请在 NexoTerm 桌面端中使用文件预览");
    }
    return invoke<FilePreviewResult>("read_file_preview", { path });
  },

  async createDirectory(parent: string, name: string): Promise<string> {
    return invoke<string>("create_directory", { parent, name });
  },

  async renameEntry(path: string, newName: string): Promise<string> {
    return invoke<string>("rename_entry", { path, newName });
  },

  async trashEntry(path: string): Promise<void> {
    await invoke("trash_entry", { path });
  },

  async revealInOs(path: string): Promise<void> {
    await invoke("reveal_in_os", { path });
  },

  async openWithDefaultApp(path: string): Promise<void> {
    await invoke("open_with_default_app", { path });
  },
};
