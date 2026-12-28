import type { ITheme } from "@xterm/xterm";

export type SessionKind = "local";

export type CursorStyle = "block" | "underline" | "bar";

export type SplitDirection = "horizontal" | "vertical";

export interface SystemInfo {
  platform: string;
  arch: string;
  defaultShell: string;
  appVersion: string;
}

export interface AppSettings {
  themeId: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  cursorStyle: CursorStyle;
  cursorBlink: boolean;
  scrollback: number;
  defaultShell: string;
  useWebgl: boolean;
  opacity: number;
  customThemes: TerminalTheme[];
  pinnedDirs: string[];
  pinnedTools: ToolTabId[];
  worldClockCities: string[];
}

export interface SessionInfo {
  id: string;
  title: string;
  shell: string;
  cwd: string;
  kind: SessionKind;
}

export interface CreateSessionConfig {
  kind?: SessionKind;
  shell?: string;
  cwd?: string;
  cols: number;
  rows: number;
  env?: Record<string, string>;
}

export type SessionEvent =
  | { event: "output"; data: { bytes: number[] } }
  | { event: "exit"; data: { code: number | null } }
  | { event: "error"; data: { message: string } };

/** 递归分屏树节点 */
export type PaneNode =
  | {
      type: "leaf";
      id: string;
      title: string;
      shell?: string;
      cwd?: string;
      initialCwd?: string;
      cols?: number;
      rows?: number;
      sessionId?: string;
      status: "connecting" | "running" | "exited" | "error";
      exitCode?: number | null;
    }
  | {
      type: "split";
      id: string;
      direction: SplitDirection;
      /** 首个子区域占比（0.15 ~ 0.85） */
      ratio: number;
      first: PaneNode;
      second: PaneNode;
    };

export interface TabItem {
  id: string;
  title: string;
  customTitle?: string;
  root: PaneNode;
  activePaneId: string;
  createdAt: number;
}

export interface TerminalTheme {
  id: string;
  name: string;
  isDark: boolean;
  ui: {
    appBg: string;
    titlebarBg: string;
    surfaceBg: string;
    elevatedBg: string;
    border: string;
    accent: string;
    accentSoft: string;
    textPrimary: string;
    textMuted: string;
  };
  xterm: ITheme;
}

export interface CommandItem {
  id: string;
  title: string;
  category: string;
  shortcut?: string;
  keywords?: string[];
  run: () => void;
}

export type ToolTabId =
  | "bin"
  | "ip"
  | "json"
  | "whois"
  | "timestamp"
  | "url"
  | "base64"
  | "tax"
  | "fx"
  | "clock"
  | "visa"
  | "ports"
  | "dns"
  | "jwt"
  | "diff"
  | "cron"
  | "crypto"
  | "regex"
  | "loan"
  | "cidr";

export type ToolCategory = "网络" | "编解码" | "金融" | "开发" | "生活/出行";

export interface ExchangeRatesResult {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
  source: string;
  cached: boolean;
}

export interface ListeningPortItem {
  port: number;
  protocol: string;
  bindAddress: string;
  pid: number;
  processName: string;
  user: string;
  command: string;
}

export interface DnsRecordItem {
  recordType: string;
  name: string;
  value: string;
  ttl: number;
}

export interface TlsCertInfo {
  ok: boolean;
  host: string;
  port: number;
  protocol: string;
  cipher: string;
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  daysRemaining: number | null;
  sans: string[];
  error: string | null;
}

export interface DnsTlsReport {
  host: string;
  port: number;
  dnsSource: string;
  records: DnsRecordItem[];
  tls: TlsCertInfo;
  latencyMs: number;
}

export interface WhoisLookupResult {
  domain: string;
  registrar: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  statuses: string[];
  nameservers: string[];
  dnssec: string;
  protocol: string;
  rawText: string;
  cached: boolean;
}

export interface BinLookupResult {
  bin: string;
  scheme: string;
  cardType: string;
  brand: string;
  prepaid: boolean | null;
  bank: string;
  country: string;
  countryEmoji: string;
  source: string;
  cached: boolean;
}

export interface ExitIpProbe {
  label: string;
  ip: string;
  location: string;
  ok: boolean;
  latencyMs: number;
}

export interface IpGeoInfo {
  country: string;
  countryCode: string;
  region: string;
  city: string;
  timezone: string;
  isp: string;
  org: string;
  asn: string;
}

export interface IpRiskFlags {
  isDatacenter: boolean;
  isProxy: boolean;
  isVpn: boolean;
  isTor: boolean;
  isAbuser: boolean;
  isMobile: boolean;
}

export interface IpRiskSummary {
  riskScore: number;
  purityScore: number;
  level: "low" | "medium" | "high" | string;
  levelText: string;
  conclusion: string;
}

export interface IpPurityReport {
  ip: string;
  isPrivate: boolean;
  source: string;
  networkType: string;
  geo: IpGeoInfo;
  risk: IpRiskSummary;
  flags: IpRiskFlags;
  cached: boolean;
}

export interface FsEntry {
  name: string;
  path: string;
  kind: "dir" | "file" | "symlink" | string;
  size: number;
  modifiedMs: number;
  createdMs: number;
  isHidden: boolean;
  ext: string;
}

export interface DirectoryListing {
  path: string;
  parentPath: string | null;
  homePath: string;
  entries: FsEntry[];
}

export interface FilePreviewResult {
  path: string;
  name: string;
  kind: "text" | "image" | "binary" | string;
  size: number;
  modifiedMs: number;
  createdMs: number;
  truncated: boolean;
  content: string | null;
  dataUri: string | null;
  ext: string;
}

export interface QuickLocation {
  label: string;
  path: string;
}

export interface PasteResult {
  pasted: string[];
  skipped: string[];
  mode: "copy" | "cut" | string;
}

export type EditorLanguageId =
  | "plain"
  | "json"
  | "javascript"
  | "typescript"
  | "python"
  | "sql"
  | "yaml"
  | "markdown"
  | "html"
  | "css"
  | "shell";

export interface EditorTabSnapshot {
  id: string;
  title: string;
  content: string;
  language: EditorLanguageId;
  filePath: string | null;
  dirty: boolean;
  cursorPos: number;
  updatedAt: number;
}

export interface ClosedEditorTab {
  id: string;
  title: string;
  content: string;
  language: EditorLanguageId;
  filePath: string | null;
  dirty: boolean;
  closedAt: number;
}

export interface EditorSessionState {
  isOpen: boolean;
  height: number;
  wordWrap: boolean;
  activeTabId: string;
  nextUntitledSeq: number;
  tabs: EditorTabSnapshot[];
  closedHistory: ClosedEditorTab[];
}

export interface EditorDiskFile {
  path: string;
  name: string;
  content: string;
  language: EditorLanguageId;
}
