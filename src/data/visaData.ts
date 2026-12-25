export type OutboundPolicyType =
  | "互免签证"
  | "单方面免签"
  | "落地签"
  | "电子签/eTA";

export type ContinentName = "亚洲" | "欧洲" | "美洲" | "大洋洲" | "非洲";

export interface OutboundVisaEntry {
  flag: string;
  name: string;
  enName: string;
  continent: ContinentName;
  policy: OutboundPolicyType;
  stayDays: string;
  note: string;
  aliases?: string[];
}

export interface InboundVisaGroup {
  continent: ContinentName;
  countries: string[];
}

export const VISA_DATA_UPDATED = "2026-12";

/**
 * 中国普通护照出境便利政策速查库（互免 / 单方面免签 / 落地签 / 高频电子签）
 * 数据整理自中国领事服务网与各国移民局公开政策，仅供出行前快速检索参考。
 */
export const OUTBOUND_VISA_LIST: OutboundVisaEntry[] = [
  // ========= 互免签证（亚洲） =========
  { flag: "🇸🇬", name: "新加坡", enName: "Singapore", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "全面互免，入境前需在线填报 SG Arrival Card 电子入境卡", aliases: ["狮城", "sg"] },
  { flag: "🇹🇭", name: "泰国", enName: "Thailand", continent: "亚洲", policy: "互免签证", stayDays: "60 天", note: "中泰永久互免，单次停留最长 60 天（含曼谷、普吉岛、清迈）", aliases: ["曼谷", "普吉岛", "清迈", "芭提雅"] },
  { flag: "🇲🇾", name: "马来西亚", enName: "Malaysia", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "每 180 天累计不超过 90 天，入境前需填报 MDAC 电子入境卡", aliases: ["吉隆坡", "仙本那", "槟城", "亚庇"] },
  { flag: "🇦🇪", name: "阿联酋", enName: "UAE", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "全面互免，覆盖迪拜、阿布扎比，每 180 天累计不超 90 天", aliases: ["迪拜", "阿布扎比", "dubai"] },
  { flag: "🇶🇦", name: "卡塔尔", enName: "Qatar", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "全面互免，多哈转机及旅游入境丝滑", aliases: ["多哈", "doha"] },
  { flag: "🇲🇻", name: "马尔代夫", enName: "Maldives", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "互免签证，入境前需提交 IMUGA 旅客申报表及酒店订单", aliases: ["马累", "海岛"] },
  { flag: "🇰🇿", name: "哈萨克斯坦", enName: "Kazakhstan", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "单次不超 30 天，每 180 天累计不超 90 天", aliases: ["阿拉木图", "阿斯塔纳"] },
  { flag: "🇺🇿", name: "乌兹别克斯坦", enName: "Uzbekistan", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "丝路中亚互免，单次不超 30 天", aliases: ["塔什干", "撒马尔罕"] },
  { flag: "🇬🇪", name: "格鲁吉亚", enName: "Georgia", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "高加索互免，每 180 天累计不超 90 天", aliases: ["第比利斯", "高加索"] },
  { flag: "🇦🇲", name: "亚美尼亚", enName: "Armenia", continent: "亚洲", policy: "互免签证", stayDays: "90 天", note: "每 180 天累计停留不超 90 天", aliases: ["埃里温", "高加索"] },
  { flag: "🇦🇿", name: "阿塞拜疆", enName: "Azerbaijan", continent: "亚洲", policy: "互免签证", stayDays: "30 天", note: "2025 年起正式互免，每 180 天累计不超 90 天", aliases: ["巴库", "高加索"] },

  // ========= 互免签证（欧洲） =========
  { flag: "🇷🇸", name: "塞尔维亚", enName: "Serbia", continent: "欧洲", policy: "互免签证", stayDays: "30 天", note: "欧洲首个对中国全面互免国家，停留 30 天内免签", aliases: ["贝尔格莱德", "巴尔干"] },
  { flag: "🇧🇦", name: "波黑", enName: "Bosnia & Herzegovina", continent: "欧洲", policy: "互免签证", stayDays: "90 天", note: "每 180 天累计停留不超 90 天", aliases: ["萨拉热窝", "巴尔干"] },
  { flag: "🇧🇾", name: "白俄罗斯", enName: "Belarus", continent: "欧洲", policy: "互免签证", stayDays: "30 天", note: "单次不超 30 天，全年累计不超 90 天", aliases: ["明斯克"] },
  { flag: "🇦🇱", name: "阿尔巴尼亚", enName: "Albania", continent: "欧洲", policy: "互免签证", stayDays: "90 天", note: "每 180 天累计停留不超 90 天", aliases: ["地拉那", "巴尔干"] },
  { flag: "🇸🇲", name: "圣马力诺", enName: "San Marino", continent: "欧洲", policy: "互免签证", stayDays: "90 天", note: "虽与中国互免，但无机场需经意大利入境（须持有效申根签）", aliases: ["意大利国中国"] },

  // ========= 互免签证（美洲 / 非洲 / 大洋洲） =========
  { flag: "🇧🇸", name: "巴哈马", enName: "Bahamas", continent: "美洲", policy: "互免签证", stayDays: "30 天", note: "加勒比海互免，注意转机国过境签要求", aliases: ["拿骚", "粉色沙滩"] },
  { flag: "🇧🇧", name: "巴巴多斯", enName: "Barbados", continent: "美洲", policy: "互免签证", stayDays: "30 天", note: "互免普通护照签证，停留不超 30 天", aliases: ["加勒比"] },
  { flag: "🇬🇩", name: "格林纳达", enName: "Grenada", continent: "美洲", policy: "互免签证", stayDays: "30 天", note: "全面互免，停留不超 30 天", aliases: ["加勒比"] },
  { flag: "🇩🇲", name: "多米尼克", enName: "Dominica", continent: "美洲", policy: "互免签证", stayDays: "30 天", note: "互免签证（注意与多米尼加共和国区分）", aliases: ["加勒比"] },
  { flag: "🇦🇬", name: "安提瓜和巴布达", enName: "Antigua & Barbuda", continent: "美洲", policy: "互免签证", stayDays: "30 天", note: "全面互免，每 180 天累计不超 90 天", aliases: ["加勒比"] },
  { flag: "🇸🇷", name: "苏里南", enName: "Suriname", continent: "美洲", policy: "互免签证", stayDays: "30 天", note: "全面互免，需在线支付小额入境费（按当地最新规定）", aliases: ["南美"] },
  { flag: "🇲🇺", name: "毛里求斯", enName: "Mauritius", continent: "非洲", policy: "互免签证", stayDays: "60 天", note: "印度洋热门海岛互免，需备往返机票及酒店订单", aliases: ["海岛", "非洲"] },
  { flag: "🇸🇨", name: "塞舌尔", enName: "Seychelles", continent: "非洲", policy: "互免签证", stayDays: "30 天", note: "互免签证，行前需申请旅行授权（TA）", aliases: ["海岛", "印度洋"] },
  { flag: "🇫🇯", name: "斐济", enName: "Fiji", continent: "大洋洲", policy: "互免签证", stayDays: "30 天", note: "南太平洋互免，需持有效返程机票及住宿证明", aliases: ["南迪", "海岛"] },
  { flag: "🇹🇴", name: "汤加", enName: "Tonga", continent: "大洋洲", policy: "互免签证", stayDays: "30 天", note: "南太平洋互免，观鲸胜地", aliases: ["观鲸"] },
  { flag: "🇼🇸", name: "萨摩亚", enName: "Samoa", continent: "大洋洲", policy: "互免签证", stayDays: "60 天", note: "互免签证，需持返程机票与住宿证明", aliases: ["南太平洋"] },
  { flag: "🇸🇧", name: "所罗门群岛", enName: "Solomon Islands", continent: "大洋洲", policy: "互免签证", stayDays: "30 天", note: "互免普通护照签证，每 180 天累计不超 90 天", aliases: ["大洋洲"] },

  // ========= 单方面免签 =========
  { flag: "🇹🇷", name: "土耳其", enName: "Turkey", continent: "亚洲", policy: "单方面免签", stayDays: "90 天", note: "2026 年起对中国普通护照实行单方面免签，每 180 天累计不超 90 天", aliases: ["伊斯坦布尔", "卡帕多奇亚", "热气球"] },
  { flag: "🇰🇷", name: "韩国（济州岛）", enName: "South Korea (Jeju)", continent: "亚洲", policy: "单方面免签", stayDays: "30 天", note: "仅限直飞或乘邮轮入境济州岛免签；赴首尔等本土需另办韩国签证（持美加澳新等签过境另有 30 天政策）", aliases: ["济州岛", "jeju"] },
  { flag: "🇴🇲", name: "阿曼", enName: "Oman", continent: "亚洲", policy: "单方面免签", stayDays: "14 天", note: "单方面免签 14 天，需备酒店订单、医疗保险与返程机票", aliases: ["马斯喀特", "中东"] },
  { flag: "🇧🇳", name: "文莱", enName: "Brunei", continent: "亚洲", policy: "单方面免签", stayDays: "14 天", note: "对中国普通护照实行 14 天免签入境", aliases: ["斯里巴加湾"] },
  { flag: "🇻🇳", name: "越南（富国岛）", enName: "Vietnam (Phu Quoc)", continent: "亚洲", policy: "单方面免签", stayDays: "30 天", note: "仅限直飞富国岛免签 30 天；前往越南本土需办理电子签或另纸签", aliases: ["富国岛"] },
  { flag: "🇮🇷", name: "伊朗", enName: "Iran", continent: "亚洲", policy: "单方面免签", stayDays: "21 天", note: "单方面免签 21 天；注意护照不可有以色列签章，入境前留意安全形势", aliases: ["德黑兰"] },
  { flag: "🇲🇦", name: "摩洛哥", enName: "Morocco", continent: "非洲", policy: "单方面免签", stayDays: "90 天", note: "单方面免签最长 90 天，护照有效期需 6 个月以上", aliases: ["卡萨布兰卡", "马拉喀什", "撒哈拉"] },
  { flag: "🇹🇳", name: "突尼斯", enName: "Tunisia", continent: "非洲", policy: "单方面免签", stayDays: "90 天", note: "单方面免签，需提供酒店预订单和往返机票", aliases: ["北非", "地中海"] },
  { flag: "🇿🇲", name: "赞比亚", enName: "Zambia", continent: "非洲", policy: "单方面免签", stayDays: "90 天", note: "旅游/商务免签，需持返程机票", aliases: ["维多利亚瀑布"] },
  { flag: "🇦🇴", name: "安哥拉", enName: "Angola", continent: "非洲", policy: "单方面免签", stayDays: "30 天", note: "旅游单次免签 30 天，全年不超 90 天", aliases: ["罗安达"] },
  { flag: "🇲🇿", name: "莫桑比克", enName: "Mozambique", continent: "非洲", policy: "单方面免签", stayDays: "30 天", note: "免签入境需在口岸缴纳少量登记费并备酒店机票订单", aliases: ["非洲"] },
  { flag: "🇨🇺", name: "古巴", enName: "Cuba", continent: "美洲", policy: "单方面免签", stayDays: "90 天", note: "对中国普通护照免签入境，需填报 D'Viajeros 电子申报单", aliases: ["哈瓦那", "加勒比"] },
  { flag: "🇧🇷", name: "巴西", enName: "Brazil", continent: "美洲", policy: "单方面免签", stayDays: "30 天", note: "短期旅游/商务试行免签政策，出发前请确认当期有效期", aliases: ["里约", "圣保罗", "南美"] },
  { flag: "🇲🇵", name: "美属塞班岛", enName: "Saipan (CNMI)", continent: "大洋洲", policy: "单方面免签", stayDays: "14 天", note: "有条件免签（EVS-TAP 电子预登记，直飞北马里亚纳群岛）", aliases: ["塞班", "天宁岛"] },
  { flag: "🇨🇰", name: "库克群岛", enName: "Cook Islands", continent: "大洋洲", policy: "单方面免签", stayDays: "31 天", note: "需备往返机票及住宿证明，经新西兰转机须留意过境签", aliases: ["南太平洋"] },
  { flag: "🇳🇺", name: "纽埃", enName: "Niue", continent: "大洋洲", policy: "单方面免签", stayDays: "30 天", note: "经奥克兰中转需确认新西兰过境政策", aliases: ["南太平洋"] },

  // ========= 落地签 =========
  { flag: "🇮🇩", name: "印度尼西亚（巴厘岛）", enName: "Indonesia", continent: "亚洲", policy: "落地签", stayDays: "30 天", note: "支持口岸落地签 (VOA) 或行前在线办 e-VOA（约 50 万印尼盾），可延期一次 30 天", aliases: ["巴厘岛", "雅加达", "印尼", "bali"] },
  { flag: "🇳🇵", name: "尼泊尔", enName: "Nepal", continent: "亚洲", policy: "落地签", stayDays: "15-90 天", note: "对中国公民免收落地签证费，支持加德满都机场口岸办理", aliases: ["加德满都", "博卡拉", "喜马拉雅"] },
  { flag: "🇰🇭", name: "柬埔寨", enName: "Cambodia", continent: "亚洲", policy: "落地签", stayDays: "30 天", note: "支持落地签（约 30 美元）或在线电子签，入境需填 e-Arrival", aliases: ["暹粒", "吴哥窟", "金边"] },
  { flag: "🇱🇦", name: "老挝", enName: "Laos", continent: "亚洲", policy: "落地签", stayDays: "30 天", note: "全境主要口岸及中老铁路磨丁口岸支持落地签（约 20 美元）", aliases: ["琅勃拉邦", "万象", "中老铁路"] },
  { flag: "🇯🇴", name: "约旦", enName: "Jordan", continent: "亚洲", policy: "落地签", stayDays: "30 天", note: "支持安曼机场落地签，提前购买 Jordan Pass 可免签证费", aliases: ["佩特拉", "死海", "安曼"] },
  { flag: "🇪🇬", name: "埃及", enName: "Egypt", continent: "非洲", policy: "落地签", stayDays: "30 天", note: "机场落地签（25 美元贴纸），建议携带往返机票、四星以上酒店单与现金", aliases: ["开罗", "金字塔", "红海"] },
  { flag: "🇹🇿", name: "坦桑尼亚", enName: "Tanzania", continent: "非洲", policy: "落地签", stayDays: "90 天", note: "支持落地签或电子签（约 50 美元），看动物大迁徙热门地", aliases: ["塞伦盖蒂", "桑给巴尔"] },
  { flag: "🇲🇬", name: "马达加斯加", enName: "Madagascar", continent: "非洲", policy: "落地签", stayDays: "30 天", note: "塔那那利佛机场支持落地签（需缴相应行政费）", aliases: ["猴面包树"] },
  { flag: "🇧🇩", name: "孟加拉国", enName: "Bangladesh", continent: "亚洲", policy: "落地签", stayDays: "30 天", note: "旅游/商务落地签（约 51 美元），建议备邀请函或酒店机票单", aliases: ["达卡"] },
  { flag: "🇵🇼", name: "帕劳", enName: "Palau", continent: "大洋洲", policy: "落地签", stayDays: "30 天", note: "免费落地签，离境可能收取环保税", aliases: ["潜水", "海岛"] },
  { flag: "🇹🇱", name: "东帝汶", enName: "Timor-Leste", continent: "亚洲", policy: "落地签", stayDays: "30 天", note: "帝力机场落地签（约 30 美元）", aliases: ["帝力"] },

  // ========= 高频电子签 / eTA =========
  { flag: "🇱🇰", name: "斯里兰卡", enName: "Sri Lanka", continent: "亚洲", policy: "电子签/eTA", stayDays: "30 天", note: "行前在线申请 ETA（近年常阶段性免签证费），出签快", aliases: ["科伦坡", "锡兰"] },
  { flag: "🇰🇪", name: "肯尼亚", enName: "Kenya", continent: "非洲", policy: "电子签/eTA", stayDays: "90 天", note: "全面实行行前在线 eTA 电子旅行授权（约 30 美元），不再现场落地签", aliases: ["内罗毕", "马赛马拉"] },
  { flag: "🇸🇦", name: "沙特阿拉伯", enName: "Saudi Arabia", continent: "亚洲", policy: "电子签/eTA", stayDays: "90 天", note: "支持快捷在线 eVisa（1 年多次有效）及指定口岸落地签", aliases: ["利雅得", "吉达", "埃尔奥拉"] },
  { flag: "🇻🇳", name: "越南（本土）", enName: "Vietnam", continent: "亚洲", policy: "电子签/eTA", stayDays: "90 天", note: "支持越南移民局官网在线申请 eVisa（约 25 美元，需提前 3-5 工作日）", aliases: ["河内", "胡志明", "芽庄", "岘港"] },
  { flag: "🇷🇺", name: "俄罗斯", enName: "Russia", continent: "欧洲", policy: "电子签/eTA", stayDays: "16 天", note: "个人自由行支持快捷在线统一电子签；团队游适用中俄互免", aliases: ["莫斯科", "圣彼得堡", "海参崴"] },
  { flag: "🇧🇭", name: "巴林", enName: "Bahrain", continent: "亚洲", policy: "电子签/eTA", stayDays: "14 天", note: "支持在线 eVisa 或抵达机场办理落地签", aliases: ["中东"] },
  { flag: "🇲🇽", name: "墨西哥（持有条件签）", enName: "Mexico", continent: "美洲", policy: "电子签/eTA", stayDays: "180 天", note: "持有效美/加/英/日/申根多次签证可免签直入；否则需提前办墨签", aliases: ["坎昆", "墨西哥城"] },
];

/**
 * 中国对外国普通护照单方面免签名单（30天，经商/旅游/探亲/交流/过境）
 */
export const INBOUND_UNILATERAL_30D: InboundVisaGroup[] = [
  {
    continent: "欧洲",
    countries: [
      "法国", "德国", "意大利", "荷兰", "西班牙", "瑞士", "爱尔兰", "匈牙利",
      "奥地利", "比利时", "卢森堡", "波兰", "斯洛文尼亚", "葡萄牙", "希腊",
      "塞浦路斯", "斯洛伐克", "挪威", "芬兰", "丹麦", "冰岛", "安道尔",
      "摩纳哥", "列支敦士登", "保加利亚", "罗马尼亚", "克罗地亚", "黑山",
      "北马其顿", "马耳他", "爱沙尼亚", "拉脱维亚", "俄罗斯", "瑞典", "英国",
    ],
  },
  {
    continent: "亚洲",
    countries: ["文莱", "韩国", "日本", "沙特阿拉伯", "阿曼", "科威特", "巴林"],
  },
  {
    continent: "美洲",
    countries: ["巴西", "阿根廷", "智利", "秘鲁", "乌拉圭", "加拿大"],
  },
  {
    continent: "大洋洲",
    countries: ["澳大利亚", "新西兰"],
  },
];

/**
 * 中国 240 小时（10 天）过境免签适用国家名单（57 国）
 */
export const INBOUND_TRANSIT_240H: InboundVisaGroup[] = [
  {
    continent: "欧洲",
    countries: [
      "奥地利", "比利时", "捷克", "丹麦", "爱沙尼亚", "芬兰", "法国", "德国",
      "希腊", "匈牙利", "冰岛", "意大利", "拉脱维亚", "立陶宛", "卢森堡",
      "马耳他", "荷兰", "波兰", "葡萄牙", "斯洛伐克", "斯洛文尼亚", "西班牙",
      "瑞典", "瑞士", "摩纳哥", "俄罗斯", "英国", "爱尔兰", "塞浦路斯",
      "保加利亚", "罗马尼亚", "乌克兰", "塞尔维亚", "克罗地亚", "波黑",
      "黑山", "北马其顿", "阿尔巴尼亚", "白俄罗斯", "挪威",
    ],
  },
  {
    continent: "亚洲",
    countries: [
      "韩国", "日本", "新加坡", "文莱", "阿联酋", "卡塔尔", "印度尼西亚",
      "越南", "吉尔吉斯斯坦",
    ],
  },
  {
    continent: "美洲",
    countries: ["美国", "加拿大", "巴西", "墨西哥", "阿根廷", "智利"],
  },
  {
    continent: "大洋洲",
    countries: ["澳大利亚", "新西兰"],
  },
];
