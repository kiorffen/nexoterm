use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::OnceLock;
use std::time::{Duration, Instant};

use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// BIN 查询结果（仅处理前 6–8 位公开号段前缀，不接收或保存完整卡号）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BinLookupResult {
    pub bin: String,
    pub scheme: String,
    pub card_type: String,
    pub brand: String,
    pub prepaid: Option<bool>,
    pub bank: String,
    pub country: String,
    pub country_emoji: String,
    pub source: String,
    pub cached: bool,
}

/// 本机出口探测节点结果（类似 ip.coffee 多路出口对比）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExitIpProbe {
    pub label: String,
    pub ip: String,
    pub location: String,
    pub ok: bool,
    pub latency_ms: u128,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IpGeoInfo {
    pub country: String,
    pub country_code: String,
    pub region: String,
    pub city: String,
    pub timezone: String,
    pub isp: String,
    pub org: String,
    pub asn: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IpRiskFlags {
    pub is_datacenter: bool,
    pub is_proxy: bool,
    pub is_vpn: bool,
    pub is_tor: bool,
    pub is_abuser: bool,
    pub is_mobile: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IpRiskSummary {
    /// 风险分值（0~100，越高越危险）
    pub risk_score: u8,
    /// 纯净度分值（0~100，越高越纯净，= 100 - risk_score）
    pub purity_score: u8,
    pub level: String,
    pub level_text: String,
    pub conclusion: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IpPurityReport {
    pub ip: String,
    pub is_private: bool,
    pub source: String,
    pub network_type: String,
    pub geo: IpGeoInfo,
    pub risk: IpRiskSummary,
    pub flags: IpRiskFlags,
    pub cached: bool,
}

static HTTP_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
static BIN_CACHE: OnceLock<Mutex<HashMap<String, BinLookupResult>>> = OnceLock::new();
static IP_CACHE: OnceLock<Mutex<HashMap<String, (Instant, IpPurityReport)>>> = OnceLock::new();

fn http_client() -> &'static reqwest::Client {
    HTTP_CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(6))
            .user_agent(concat!("NexoTerm/", env!("CARGO_PKG_VERSION")))
            .build()
            .expect("初始化 HTTP 客户端失败")
    })
}

fn bin_cache() -> &'static Mutex<HashMap<String, BinLookupResult>> {
    BIN_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn ip_cache() -> &'static Mutex<HashMap<String, (Instant, IpPurityReport)>> {
    IP_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 规则识别常见卡组织
fn detect_scheme_locally(bin: &str) -> &'static str {
    if bin.starts_with('4') {
        return "Visa";
    }
    if bin.starts_with("62") {
        return "UnionPay";
    }
    if bin.starts_with("34") || bin.starts_with("37") {
        return "American Express";
    }
    if let Ok(p2) = bin.get(0..2).unwrap_or("0").parse::<u32>() {
        if (51..=55).contains(&p2) {
            return "Mastercard";
        }
    }
    if let Ok(p4) = bin.get(0..4).unwrap_or("0").parse::<u32>() {
        if (2221..=2720).contains(&p4) {
            return "Mastercard";
        }
        if (3528..=3589).contains(&p4) {
            return "JCB";
        }
        if p4 == 6011 {
            return "Discover";
        }
    }
    if bin.starts_with("65") {
        return "Discover";
    }
    if bin.starts_with("36") || bin.starts_with("38") {
        return "Diners Club";
    }
    ""
}

/// 内置国内外高频离线 BIN 表（按 6 位前缀即时命中，无需外网）
fn lookup_offline_bin(prefix6: &str) -> Option<(&'static str, &'static str, &'static str, &'static str, &'static str, &'static str)> {
    // (scheme, card_type, brand, bank, country, emoji)
    match prefix6 {
        "622202" => Some(("UnionPay", "debit", "牡丹灵通卡", "中国工商银行", "中国", "🇨🇳")),
        "622208" => Some(("UnionPay", "debit", "牡丹灵通卡 e 时代", "中国工商银行", "中国", "🇨🇳")),
        "621226" => Some(("UnionPay", "debit", "借记卡", "中国工商银行", "中国", "🇨🇳")),
        "622262" => Some(("UnionPay", "debit", "太平洋借记卡", "交通银行", "中国", "🇨🇳")),
        "621700" | "622700" => Some(("UnionPay", "debit", "龙卡通", "中国建设银行", "中国", "🇨🇳")),
        "622848" => Some(("UnionPay", "debit", "金穗借记卡", "中国农业银行", "中国", "🇨🇳")),
        "621661" => Some(("UnionPay", "debit", "长城电子借记卡", "中国银行", "中国", "🇨🇳")),
        "621483" | "622588" => Some(("UnionPay", "debit", "一卡通", "招商银行", "中国", "🇨🇳")),
        "622575" => Some(("UnionPay", "credit", "信用卡", "招商银行", "中国", "🇨🇳")),
        "622576" => Some(("UnionPay", "credit", "金卡信用卡", "招商银行", "中国", "🇨🇳")),
        "621799" => Some(("UnionPay", "debit", "借记卡", "中国邮政储蓄银行", "中国", "🇨🇳")),
        "622150" => Some(("UnionPay", "debit", "绿卡通", "中国邮政储蓄银行", "中国", "🇨🇳")),
        "622609" => Some(("UnionPay", "debit", "阳光卡", "中国光大银行", "中国", "🇨🇳")),
        "622622" => Some(("UnionPay", "debit", "民生卡", "中国民生银行", "中国", "🇨🇳")),
        "622521" => Some(("UnionPay", "debit", "东方卡", "浦发银行", "中国", "🇨🇳")),
        "621485" => Some(("UnionPay", "debit", "借记卡", "平安银行", "中国", "🇨🇳")),
        "622689" => Some(("UnionPay", "debit", "借记卡", "中信银行", "中国", "🇨🇳")),
        "622908" => Some(("UnionPay", "debit", "兴业卡", "兴业银行", "中国", "🇨🇳")),
        "622568" => Some(("UnionPay", "debit", "广发卡", "广发银行", "中国", "🇨🇳")),
        "457173" => Some(("Visa", "debit", "Visa/Dankort", "Jyske Bank", "Denmark", "🇩🇰")),
        "424242" => Some(("Visa", "credit", "Stripe Test", "测试卡号段（非真实发卡行）", "United States", "🇺🇸")),
        "400000" => Some(("Visa", "credit", "Visa Classic", "Visa 测试号段", "United States", "🇺🇸")),
        "414720" | "426684" => Some(("Visa", "credit", "Visa Signature", "JPMorgan Chase Bank", "United States", "🇺🇸")),
        "486520" => Some(("Visa", "debit", "Visa Debit", "Wise (TransferWise)", "United Kingdom", "🇬🇧")),
        "416598" => Some(("Visa", "debit", "Visa Debit", "Wise US / Community Federal Savings Bank", "United States", "🇺🇸")),
        "531188" => Some(("Mastercard", "debit", "Debit Mastercard", "Revolut", "United Kingdom", "🇬🇧")),
        "552433" | "542418" => Some(("Mastercard", "credit", "World Mastercard", "Citibank N.A.", "United States", "🇺🇸")),
        "510510" => Some(("Mastercard", "credit", "Standard", "Mastercard 测试号段", "United States", "🇺🇸")),
        "378282" | "371449" => Some(("American Express", "credit", "Amex", "American Express", "United States", "🇺🇸")),
        _ => None,
    }
}

pub async fn lookup_bin(raw_input: &str) -> Result<BinLookupResult, String> {
    let digits: String = raw_input.chars().filter(|c| c.is_ascii_digit()).collect();
    if digits.len() < 6 {
        return Err("请输入至少 6 位卡 BIN 数字前缀".to_string());
    }
    let bin: String = digits.chars().take(8).collect();

    if let Some(cached) = bin_cache().lock().get(&bin).cloned() {
        return Ok(BinLookupResult {
            cached: true,
            ..cached
        });
    }

    let prefix6 = &bin[..6];
    if let Some((scheme, card_type, brand, bank, country, emoji)) = lookup_offline_bin(prefix6) {
        return Ok(BinLookupResult {
            bin,
            scheme: scheme.to_string(),
            card_type: card_type.to_string(),
            brand: brand.to_string(),
            prepaid: Some(false),
            bank: bank.to_string(),
            country: country.to_string(),
            country_emoji: emoji.to_string(),
            source: "offline".to_string(),
            cached: false,
        });
    }

    let fallback_scheme = detect_scheme_locally(&bin).to_string();
    let lengths: &[usize] = if bin.len() >= 8 { &[8, 6] } else { &[6] };

    for &len in lengths {
        let query_bin = &bin[..len];
        let url = format!("https://lookup.binlist.net/{query_bin}");
        let resp = http_client()
            .get(&url)
            .header("Accept-Version", "3")
            .send()
            .await;

        if let Ok(r) = resp {
            if r.status().as_u16() == 404 {
                continue;
            }
            if r.status().as_u16() == 429 {
                break;
            }
            if r.status().is_success() {
                if let Ok(json) = r.json::<Value>().await {
                    let scheme = json
                        .get("scheme")
                        .and_then(Value::as_str)
                        .map(|s| {
                            let mut c = s.chars();
                            match c.next() {
                                None => String::new(),
                                Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
                            }
                        })
                        .filter(|s| !s.is_empty())
                        .unwrap_or_else(|| fallback_scheme.clone());

                    let result = BinLookupResult {
                        bin: bin.clone(),
                        scheme,
                        card_type: json
                            .get("type")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string(),
                        brand: json
                            .get("brand")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string(),
                        prepaid: json.get("prepaid").and_then(Value::as_bool),
                        bank: json
                            .pointer("/bank/name")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string(),
                        country: json
                            .pointer("/country/name")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string(),
                        country_emoji: json
                            .pointer("/country/emoji")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string(),
                        source: "binlist.net".to_string(),
                        cached: false,
                    };
                    bin_cache().lock().insert(bin, result.clone());
                    return Ok(result);
                }
            }
        }
    }

    Ok(BinLookupResult {
        bin,
        scheme: fallback_scheme,
        card_type: String::new(),
        brand: String::new(),
        prepaid: None,
        bank: String::new(),
        country: String::new(),
        country_emoji: String::new(),
        source: "local-rule".to_string(),
        cached: false,
    })
}

fn is_private_or_reserved(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            v4.is_private()
                || v4.is_loopback()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_unspecified()
                || (v4.octets()[0] == 100 && (64..=127).contains(&v4.octets()[1]))
        }
        IpAddr::V6(v6) => {
            v6.is_loopback()
                || v6.is_unspecified()
                || (v6.segments()[0] & 0xfe00) == 0xfc00
                || (v6.segments()[0] & 0xffc0) == 0xfe80
        }
    }
}

/// 多出口探测（类似 ip.coffee 对比当前网络直连出口与国际出口 IP）
pub async fn probe_exit_ips() -> Vec<ExitIpProbe> {
    let client = http_client();

    let intl_fut = async {
        let start = Instant::now();
        match client
            .get("https://api.ipify.org?format=json")
            .timeout(Duration::from_secs(4))
            .send()
            .await
        {
            Ok(resp) if resp.status().is_success() => {
                let ip = resp
                    .json::<Value>()
                    .await
                    .ok()
                    .and_then(|v| v.get("ip").and_then(Value::as_str).map(String::from))
                    .unwrap_or_default();
                ExitIpProbe {
                    label: "国际出口 (ipify)".to_string(),
                    ok: !ip.is_empty(),
                    ip,
                    location: "Global Route".to_string(),
                    latency_ms: start.elapsed().as_millis(),
                }
            }
            _ => ExitIpProbe {
                label: "国际出口 (ipify)".to_string(),
                ip: String::new(),
                location: "探测超时".to_string(),
                ok: false,
                latency_ms: start.elapsed().as_millis(),
            },
        }
    };

    let cf_fut = async {
        let start = Instant::now();
        match client
            .get("https://ipinfo.io/json")
            .timeout(Duration::from_secs(4))
            .send()
            .await
        {
            Ok(resp) if resp.status().is_success() => {
                if let Ok(v) = resp.json::<Value>().await {
                    let ip = v.get("ip").and_then(Value::as_str).unwrap_or("").to_string();
                    let country = v.get("country").and_then(Value::as_str).unwrap_or("");
                    let city = v.get("city").and_then(Value::as_str).unwrap_or("");
                    let loc = [country, city]
                        .into_iter()
                        .filter(|s| !s.is_empty())
                        .collect::<Vec<_>>()
                        .join(" · ");
                    return ExitIpProbe {
                        label: "主出口 (ipinfo)".to_string(),
                        ok: !ip.is_empty(),
                        ip,
                        location: if loc.is_empty() { "公网出口".to_string() } else { loc },
                        latency_ms: start.elapsed().as_millis(),
                    };
                }
                ExitIpProbe {
                    label: "主出口 (ipinfo)".to_string(),
                    ip: String::new(),
                    location: "解析失败".to_string(),
                    ok: false,
                    latency_ms: start.elapsed().as_millis(),
                }
            }
            _ => ExitIpProbe {
                label: "主出口 (ipinfo)".to_string(),
                ip: String::new(),
                location: "探测超时".to_string(),
                ok: false,
                latency_ms: start.elapsed().as_millis(),
            },
        }
    };

    let cn_fut = async {
        let start = Instant::now();
        match client
            .get("https://myip.ipip.net/json")
            .timeout(Duration::from_secs(4))
            .send()
            .await
        {
            Ok(resp) if resp.status().is_success() => {
                if let Ok(v) = resp.json::<Value>().await {
                    let ip = v
                        .pointer("/data/ip")
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string();
                    let loc = v
                        .pointer("/data/location")
                        .and_then(Value::as_array)
                        .map(|arr| {
                            arr.iter()
                                .filter_map(Value::as_str)
                                .filter(|s| !s.is_empty())
                                .take(3)
                                .collect::<Vec<_>>()
                                .join(" · ")
                        })
                        .unwrap_or_default();
                    return ExitIpProbe {
                        label: "国内参考 (ipip)".to_string(),
                        ok: !ip.is_empty(),
                        ip,
                        location: if loc.is_empty() { "直连出口".to_string() } else { loc },
                        latency_ms: start.elapsed().as_millis(),
                    };
                }
                ExitIpProbe {
                    label: "国内参考 (ipip)".to_string(),
                    ip: String::new(),
                    location: "解析失败".to_string(),
                    ok: false,
                    latency_ms: start.elapsed().as_millis(),
                }
            }
            _ => ExitIpProbe {
                label: "国内参考 (ipip)".to_string(),
                ip: String::new(),
                location: "探测超时".to_string(),
                ok: false,
                latency_ms: start.elapsed().as_millis(),
            },
        }
    };

    let (cf, intl, cn) = tokio::join!(cf_fut, intl_fut, cn_fut);
    vec![cf, intl, cn]
}

async fn resolve_target_ip(raw: Option<&str>) -> Result<String, String> {
    let trimmed = raw.unwrap_or("").trim();
    if !trimmed.is_empty() {
        trimmed
            .parse::<IpAddr>()
            .map_err(|_| "请输入有效的 IPv4 或 IPv6 地址".to_string())?;
        return Ok(trimmed.to_string());
    }

    // 留空时自动检测本机当前公网 IP
    for url in [
        "https://api.ipify.org?format=json",
        "https://ipinfo.io/json",
    ] {
        if let Ok(resp) = http_client().get(url).timeout(Duration::from_secs(4)).send().await {
            if resp.status().is_success() {
                if let Ok(v) = resp.json::<Value>().await {
                    if let Some(ip) = v.get("ip").and_then(Value::as_str) {
                        if !ip.trim().is_empty() {
                            return Ok(ip.trim().to_string());
                        }
                    }
                }
            }
        }
    }
    Err("未能自动获取本机公网 IP，请手动输入目标 IP 地址".to_string())
}

pub async fn inspect_ip_purity(raw_ip: Option<&str>) -> Result<IpPurityReport, String> {
    let target = resolve_target_ip(raw_ip).await?;
    let parsed: IpAddr = target
        .parse()
        .map_err(|_| "IP 地址格式无效".to_string())?;

    if is_private_or_reserved(parsed) {
        return Ok(IpPurityReport {
            ip: target,
            is_private: true,
            source: "local".to_string(),
            network_type: "局域网 / 保留地址".to_string(),
            geo: IpGeoInfo {
                country: "本地网络".to_string(),
                country_code: "LAN".to_string(),
                region: String::new(),
                city: String::new(),
                timezone: String::new(),
                isp: "Private Range".to_string(),
                org: String::new(),
                asn: String::new(),
            },
            risk: IpRiskSummary {
                risk_score: 0,
                purity_score: 100,
                level: "low".to_string(),
                level_text: "内网地址".to_string(),
                conclusion: "目标为本地或局域网保留 IP，无公网风控属性。请输入公网 IP 进行纯净度体检。".to_string(),
            },
            flags: IpRiskFlags {
                is_datacenter: false,
                is_proxy: false,
                is_vpn: false,
                is_tor: false,
                is_abuser: false,
                is_mobile: false,
            },
            cached: false,
        });
    }

    // 10 分钟内存缓存避免频繁重复点击触发限流
    if let Some((ts, report)) = ip_cache().lock().get(&target).cloned() {
        if ts.elapsed() < Duration::from_secs(600) {
            return Ok(IpPurityReport {
                cached: true,
                ..report
            });
        }
    }

    let client = http_client();
    let ip_api_url = format!(
        "http://ip-api.com/json/{target}?lang=zh-CN&fields=status,country,countryCode,regionName,city,timezone,isp,org,as,hosting,proxy,mobile,query"
    );
    let proxycheck_url = format!("https://proxycheck.io/v2/{target}?vpn=1&asn=1&risk=1");

    let (zh_res, pc_res) = tokio::join!(
        async {
            let r = client.get(&ip_api_url).timeout(Duration::from_secs(5)).send().await.ok()?;
            if !r.status().is_success() {
                return None;
            }
            let v = r.json::<Value>().await.ok()?;
            if v.get("status").and_then(Value::as_str) == Some("success") {
                Some(v)
            } else {
                None
            }
        },
        async {
            let r = client.get(&proxycheck_url).timeout(Duration::from_secs(5)).send().await.ok()?;
            if !r.status().is_success() {
                return None;
            }
            let v = r.json::<Value>().await.ok()?;
            if v.get("status").and_then(Value::as_str) == Some("ok") {
                v.get(&target).cloned()
            } else {
                None
            }
        }
    );

    if zh_res.is_none() && pc_res.is_none() {
        return Err("公开 IP 检测上游暂时不可用或超时，请稍后重试".to_string());
    }

    let zh = zh_res.as_ref();
    let pc = pc_res.as_ref();

    let pc_type = pc
        .and_then(|v| v.get("type").and_then(Value::as_str))
        .unwrap_or("")
        .to_lowercase();
    let pc_proxy = pc
        .and_then(|v| v.get("proxy").and_then(Value::as_str))
        .map(|s| s.eq_ignore_ascii_case("yes"))
        .unwrap_or(false);
    let pc_risk = pc
        .and_then(|v| v.get("risk"))
        .and_then(|v| {
            v.as_u64()
                .or_else(|| v.as_str().and_then(|s| s.parse::<u64>().ok()))
        })
        .map(|n| n.min(100) as u8);

    let flags = IpRiskFlags {
        is_datacenter: zh.and_then(|v| v.get("hosting").and_then(Value::as_bool)).unwrap_or(false)
            || pc_type.contains("hosting")
            || pc_type.contains("datacenter")
            || pc_type.contains("business"),
        is_proxy: zh.and_then(|v| v.get("proxy").and_then(Value::as_bool)).unwrap_or(false) || pc_proxy,
        is_vpn: pc_type.contains("vpn"),
        is_tor: pc_type.contains("tor"),
        is_abuser: pc_risk.unwrap_or(0) >= 67,
        is_mobile: zh.and_then(|v| v.get("mobile").and_then(Value::as_bool)).unwrap_or(false)
            || pc_type.contains("wireless")
            || pc_type.contains("mobile"),
    };

    let mut base_risk: u16 = 4;
    if flags.is_abuser {
        base_risk += 35;
    }
    if flags.is_tor {
        base_risk += 40;
    }
    if flags.is_proxy {
        base_risk += 25;
    }
    if flags.is_vpn {
        base_risk += 22;
    }
    if flags.is_datacenter {
        base_risk += 18;
    }
    let risk_score = pc_risk
        .map(|p| p.max(base_risk.min(100) as u8))
        .unwrap_or_else(|| base_risk.min(100) as u8);
    let purity_score = 100u8.saturating_sub(risk_score);

    let (level, level_text, conclusion) = if risk_score >= 60 {
        (
            "high",
            "高风险 · 异常特征较多",
            "该 IP 命中高风险特征（代理/VPN/历史滥用或共享机房出口），较易触发严格站点的风控验证。",
        )
    } else if risk_score >= 25 {
        (
            "medium",
            "中风险 · 需关注网络属性",
            "该 IP 属于数据中心机房或存在部分共享代理特征，部分高敏平台可能会提升安全校验等级。",
        )
    } else {
        (
            "low",
            "低风险 · 环境纯净",
            "未命中常见匿名中继与异常滥用标记，整体网络信誉健康，适合日常及高敏业务访问。",
        )
    };

    let network_type = if flags.is_mobile {
        "移动蜂窝网络"
    } else if flags.is_datacenter {
        "数据中心 / 机房 (IDC)"
    } else if pc_type.contains("business") {
        "企业专线 / 商宽"
    } else {
        "家庭宽带 / ISP"
    };

    let pick_str = |a: Option<&Value>, ka: &str, b: Option<&Value>, kb: &str| -> String {
        a.and_then(|v| v.get(ka).and_then(Value::as_str))
            .filter(|s| !s.is_empty())
            .or_else(|| {
                b.and_then(|v| v.get(kb).and_then(Value::as_str))
                    .filter(|s| !s.is_empty())
            })
            .unwrap_or("")
            .to_string()
    };

    let source = match (zh.is_some(), pc.is_some()) {
        (true, true) => "ip-api + proxycheck",
        (true, false) => "ip-api",
        (false, true) => "proxycheck",
        _ => "local",
    };

    let report = IpPurityReport {
        ip: target.clone(),
        is_private: false,
        source: source.to_string(),
        network_type: network_type.to_string(),
        geo: IpGeoInfo {
            country: pick_str(zh, "country", pc, "country"),
            country_code: pick_str(zh, "countryCode", pc, "isocode"),
            region: pick_str(zh, "regionName", pc, "region"),
            city: pick_str(zh, "city", pc, "city"),
            timezone: pick_str(zh, "timezone", pc, "timezone"),
            isp: pick_str(zh, "isp", pc, "provider"),
            org: pick_str(zh, "org", pc, "organisation"),
            asn: pick_str(pc, "asn", zh, "as"),
        },
        risk: IpRiskSummary {
            risk_score,
            purity_score,
            level: level.to_string(),
            level_text: level_text.to_string(),
            conclusion: conclusion.to_string(),
        },
        flags,
        cached: false,
    };

    ip_cache().lock().insert(target, (Instant::now(), report.clone()));
    Ok(report)
}
