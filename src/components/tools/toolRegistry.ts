import {
  ArrowLeftRight,
  Binary,
  Braces,
  Calculator,
  Clock,
  CreditCard,
  Globe,
  Globe2,
  Link2,
  Plane,
  Radar,
} from "lucide-react";
import type { ToolCategory, ToolTabId } from "../../types/terminal";

export interface ToolDefinition {
  id: ToolTabId;
  name: string;
  shortName: string;
  category: ToolCategory;
  description: string;
  keywords: string[];
  icon: typeof Braces;
}

/**
 * NexoTerm 统一工具注册表 (ADR-001)
 * 后续新增任意工具只需在此处注册一项并在 ToolsDrawer 挂载组件，
 * 顶栏置顶、全部工具启动器、分类筛选与 ⌘K 命令面板均自动同步生效。
 */
export const TOOL_REGISTRY: ToolDefinition[] = [
  {
    id: "json",
    name: "JSON 序列化分析",
    shortName: "JSON",
    category: "编解码",
    description: "自动反转义日志字符串、格式化/压缩、可折叠结构树一键复制 JSONPath",
    keywords: ["json", "format", "unescape", "tree", "格式化", "序列化"],
    icon: Braces,
  },
  {
    id: "ip",
    name: "IP 纯净度分析",
    shortName: "IP 体检",
    category: "网络",
    description: "多路出口探测、0-100 环形纯净度评分、家宽/IDC 识别与 6 项风控矩阵",
    keywords: ["ip", "purity", "coffee", "proxy", "vpn", "asn", "纯净度"],
    icon: Globe,
  },
  {
    id: "whois",
    name: "域名 WHOIS 查询",
    shortName: "WHOIS",
    category: "网络",
    description: "RDAP HTTPS 优先 + 43 端口 TCP WHOIS 兜底，查注册商、到期倒计时与 NS 记录",
    keywords: ["whois", "rdap", "domain", "dns", "ns", "域名", "到期"],
    icon: Radar,
  },
  {
    id: "bin",
    name: "BIN 卡号段查询",
    shortName: "BIN",
    category: "金融",
    description: "仅识别 6-8 位公开前缀，本地离线高频库 + Rust 在线兜底查询发卡行",
    keywords: ["bin", "card", "visa", "mastercard", "unionpay", "银行卡"],
    icon: CreditCard,
  },
  {
    id: "timestamp",
    name: "Unix 时间戳转换",
    shortName: "时间戳",
    category: "开发",
    description: "实时跳动时钟、自动识别 10/13 位秒与毫秒、多时区对照及反向日期转换",
    keywords: ["unix", "timestamp", "time", "date", "epoch", "时间戳", "日期"],
    icon: Clock,
  },
  {
    id: "url",
    name: "URL 编解码",
    shortName: "URL",
    category: "编解码",
    description: "支持 Component / 完整 URI 双模式编解码，自动拆解 Query 参数键值表",
    keywords: ["url", "uri", "encode", "decode", "query", "参数", "链接"],
    icon: Link2,
  },
  {
    id: "base64",
    name: "Base64 编解码",
    shortName: "Base64",
    category: "编解码",
    description: "完整 UTF-8 中文无乱码、支持 URL-Safe 模式及图片 Data URI 实时预览",
    keywords: ["base64", "b64", "utf8", "encode", "decode", "datauri", "编码"],
    icon: Binary,
  },
  {
    id: "tax",
    name: "个人所得税计算器",
    shortName: "个税",
    category: "金融",
    description: "累计预扣法 1~12 月实发逐月明细、专项附加扣除勾选与年终奖计税对比",
    keywords: ["tax", "salary", "income", "bonus", "个税", "所得税", "工资", "年终奖"],
    icon: Calculator,
  },
  {
    id: "fx",
    name: "主要货币汇率",
    shortName: "汇率",
    category: "金融",
    description: "双源实时中间价换算，12 种主流货币同步联动计算与离线兜底",
    keywords: ["fx", "exchange", "rate", "currency", "usd", "cny", "汇率", "换算", "外币"],
    icon: ArrowLeftRight,
  },
  {
    id: "clock",
    name: "世界时钟",
    shortName: "时钟",
    category: "生活/出行",
    description: "自定义 5 城全球时钟（默认沪/新/洛/华/伦），含夏令时识别与跨时区对比滑块",
    keywords: ["clock", "world", "timezone", "dst", "世界时钟", "时区", "上海", "伦敦", "洛杉矶"],
    icon: Globe2,
  },
  {
    id: "visa",
    name: "中国签证免签列表",
    shortName: "免签",
    category: "生活/出行",
    description: "中国护照出境免签/落地签/电子签速查 + 外籍来华 30 天免签与 240h 过境名单",
    keywords: ["visa", "passport", "travel", "免签", "签证", "护照", "落地签", "过境", "出行"],
    icon: Plane,
  },
];

export const TOOL_CATEGORIES: ("全部" | ToolCategory)[] = [
  "全部",
  "网络",
  "编解码",
  "开发",
  "金融",
  "生活/出行",
];

export function getToolDef(id: ToolTabId): ToolDefinition {
  return TOOL_REGISTRY.find((t) => t.id === id) ?? TOOL_REGISTRY[0];
}
