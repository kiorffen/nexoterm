use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::OnceLock;
use std::time::{Duration, Instant};

use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;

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

/// 域名 WHOIS / RDAP 查询结果
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WhoisLookupResult {
    pub domain: String,
    pub registrar: String,
    pub created_at: String,
    pub updated_at: String,
    pub expires_at: String,
    pub statuses: Vec<String>,
    pub nameservers: Vec<String>,
    pub dnssec: String,
    pub protocol: String,
    pub raw_text: String,
    pub cached: bool,
}

/// 主要货币汇率查询结果（市场中间价）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExchangeRatesResult {
    pub base: String,
    pub rates: HashMap<String, f64>,
    pub updated_at: String,
    pub source: String,
    pub cached: bool,
}

/// 本机 TCP 监听端口项
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListeningPortItem {
    pub port: u16,
    pub protocol: String,
    pub bind_address: String,
    pub pid: u32,
    pub process_name: String,
    pub user: String,
    pub command: String,
}

/// DNS 单条解析记录
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DnsRecordItem {
    pub record_type: String,
    pub name: String,
    pub value: String,
    pub ttl: u32,
}

/// TLS/SSL 证书体检结果
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TlsCertInfo {
    pub ok: bool,
    pub host: String,
    pub port: u16,
    pub protocol: String,
    pub cipher: String,
    pub subject: String,
    pub issuer: String,
    pub valid_from: String,
    pub valid_to: String,
    pub days_remaining: Option<i64>,
    pub sans: Vec<String>,
    pub error: Option<String>,
}

/// DNS 解析 + SSL 证书联合报告
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DnsTlsReport {
    pub host: String,
    pub port: u16,
    pub dns_source: String,
    pub records: Vec<DnsRecordItem>,
    pub tls: TlsCertInfo,
    pub latency_ms: u128,
}

static HTTP_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
static BIN_CACHE: OnceLock<Mutex<HashMap<String, BinLookupResult>>> = OnceLock::new();
static IP_CACHE: OnceLock<Mutex<HashMap<String, (Instant, IpPurityReport)>>> = OnceLock::new();
static WHOIS_CACHE: OnceLock<Mutex<HashMap<String, (Instant, WhoisLookupResult)>>> = OnceLock::new();
static FX_CACHE: OnceLock<Mutex<HashMap<String, (Instant, ExchangeRatesResult)>>> = OnceLock::new();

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

fn whois_cache() -> &'static Mutex<HashMap<String, (Instant, WhoisLookupResult)>> {
    WHOIS_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 从任意 URL 或子域名中清洗提取可查询根域名（兼容 .com.cn / .co.uk 等常见二级后缀）
fn normalize_domain(raw: &str) -> Result<String, String> {
    let mut s = raw.trim().to_lowercase();
    if s.is_empty() {
        return Err("请输入要查询的域名（例如 github.com）".to_string());
    }
    if let Some(idx) = s.find("://") {
        s = s[idx + 3..].to_string();
    }
    if let Some(idx) = s.find('/') {
        s = s[..idx].to_string();
    }
    if let Some(idx) = s.find('?') {
        s = s[..idx].to_string();
    }
    if let Some(idx) = s.find('#') {
        s = s[..idx].to_string();
    }
    if let Some(idx) = s.find(':') {
        s = s[..idx].to_string();
    }
    s = s.trim_matches('.').to_string();
    if let Some(stripped) = s.strip_prefix("www.") {
        s = stripped.to_string();
    }

    let labels: Vec<&str> = s.split('.').filter(|p| !p.is_empty()).collect();
    if labels.len() < 2 {
        return Err("域名格式无效，请输入类似 example.com 的有效域名".to_string());
    }
    if !labels.iter().all(|l| {
        l.chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
            && !l.starts_with('-')
            && !l.ends_with('-')
    }) {
        return Err("域名包含不支持的字符".to_string());
    }

    let last2 = format!("{}.{}", labels[labels.len() - 2], labels[labels.len() - 1]);
    let multi_part_tlds = [
        "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn", "co.uk", "org.uk", "ac.uk",
        "co.jp", "ne.jp", "or.jp", "com.hk", "com.tw", "com.au", "com.sg", "com.br",
    ];
    let domain = if labels.len() >= 3 && multi_part_tlds.contains(&last2.as_str()) {
        format!(
            "{}.{}.{}",
            labels[labels.len() - 3],
            labels[labels.len() - 2],
            labels[labels.len() - 1]
        )
    } else {
        last2
    };

    Ok(domain)
}

/// 从 RDAP 实体列表中递归提取注册商名称
fn extract_rdap_registrar(json: &Value) -> String {
    let Some(entities) = json.get("entities").and_then(Value::as_array) else {
        return String::new();
    };
    for ent in entities {
        let is_registrar = ent
            .get("roles")
            .and_then(Value::as_array)
            .map(|roles| roles.iter().any(|r| r.as_str() == Some("registrar")))
            .unwrap_or(false);
        if !is_registrar {
            continue;
        }
        // 解析 jCard vcardArray 里的 fn 字段
        if let Some(vcard) = ent.get("vcardArray").and_then(Value::as_array) {
            if let Some(props) = vcard.get(1).and_then(Value::as_array) {
                for prop in props {
                    if let Some(arr) = prop.as_array() {
                        if arr.first().and_then(Value::as_str) == Some("fn") {
                            if let Some(name) = arr.get(3).and_then(Value::as_str) {
                                if !name.trim().is_empty() {
                                    return name.trim().to_string();
                                }
                            }
                        }
                    }
                }
            }
        }
        if let Some(handle) = ent.get("handle").and_then(Value::as_str) {
            if !handle.trim().is_empty() {
                return handle.trim().to_string();
            }
        }
    }
    String::new()
}

async fn query_rdap(domain: &str) -> Result<WhoisLookupResult, String> {
    let url = format!("https://rdap.org/domain/{domain}");
    let resp = http_client()
        .get(&url)
        .header("Accept", "application/rdap+json, application/json")
        .timeout(Duration::from_secs(7))
        .send()
        .await
        .map_err(|e| format!("RDAP 请求失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("RDAP 返回状态码 {}", resp.status()));
    }

    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("RDAP JSON 解析失败: {e}"))?;

    let mut created_at = String::new();
    let mut updated_at = String::new();
    let mut expires_at = String::new();

    if let Some(events) = json.get("events").and_then(Value::as_array) {
        for ev in events {
            let action = ev.get("eventAction").and_then(Value::as_str).unwrap_or("");
            let date = ev
                .get("eventDate")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            match action {
                "registration" => created_at = date,
                "last changed" | "last update of RDAP database" if updated_at.is_empty() => {
                    updated_at = date
                }
                "expiration" => expires_at = date,
                _ => {}
            }
        }
    }

    let statuses: Vec<String> = json
        .get("status")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(Value::as_str)
                .map(String::from)
                .collect()
        })
        .unwrap_or_default();

    let nameservers: Vec<String> = json
        .get("nameservers")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|ns| ns.get("ldhName").and_then(Value::as_str))
                .map(|s| s.to_lowercase())
                .collect()
        })
        .unwrap_or_default();

    let dnssec = match json.pointer("/secureDNS/delegationSigned").and_then(Value::as_bool) {
        Some(true) => "已启用 (Signed)".to_string(),
        Some(false) => "未启用 (Unsigned)".to_string(),
        None => "未知".to_string(),
    };

    let raw_text = serde_json::to_string_pretty(&json).unwrap_or_default();

    Ok(WhoisLookupResult {
        domain: json
            .get("ldhName")
            .and_then(Value::as_str)
            .map(|s| s.to_lowercase())
            .unwrap_or_else(|| domain.to_string()),
        registrar: extract_rdap_registrar(&json),
        created_at,
        updated_at,
        expires_at,
        statuses,
        nameservers,
        dnssec,
        protocol: "RDAP (HTTPS)".to_string(),
        raw_text,
        cached: false,
    })
}

async fn raw_tcp_whois(server: &str, query: &str) -> Result<String, String> {
    let addr = format!("{server}:43");
    let mut stream = tokio::time::timeout(Duration::from_secs(5), TcpStream::connect(&addr))
        .await
        .map_err(|_| format!("连接 {server}:43 超时"))?
        .map_err(|e| format!("连接 {server}:43 失败: {e}"))?;

    let payload = format!("{query}\r\n");
    tokio::time::timeout(Duration::from_secs(4), stream.write_all(payload.as_bytes()))
        .await
        .map_err(|_| "发送 WHOIS 查询超时".to_string())?
        .map_err(|e| format!("发送 WHOIS 查询失败: {e}"))?;

    let mut buf = Vec::with_capacity(8192);
    tokio::time::timeout(Duration::from_secs(6), stream.read_to_end(&mut buf))
        .await
        .map_err(|_| "读取 WHOIS 响应超时".to_string())?
        .map_err(|e| format!("读取 WHOIS 响应失败: {e}"))?;

    Ok(String::from_utf8_lossy(&buf).to_string())
}

fn known_whois_server(tld: &str) -> Option<&'static str> {
    match tld {
        "com" | "net" => Some("whois.verisign-grs.com"),
        "org" => Some("whois.pir.org"),
        "cn" => Some("whois.cnnic.cn"),
        "io" => Some("whois.nic.io"),
        "ai" => Some("whois.nic.ai"),
        "dev" | "app" => Some("whois.nic.google"),
        "me" => Some("whois.nic.me"),
        "hk" => Some("whois.hkirc.hk"),
        "co" => Some("whois.registry.co"),
        "xyz" => Some("whois.nic.xyz"),
        "top" => Some("whois.nic.top"),
        _ => None,
    }
}

async fn query_tcp_whois(domain: &str) -> Result<WhoisLookupResult, String> {
    let tld = domain.rsplit('.').next().unwrap_or("");
    let server = if let Some(s) = known_whois_server(tld) {
        s.to_string()
    } else {
        let iana_resp = raw_tcp_whois("whois.iana.org", domain).await?;
        iana_resp
            .lines()
            .find_map(|line| {
                let lower = line.to_lowercase();
                if lower.starts_with("refer:") || lower.starts_with("whois:") {
                    let val = line.split_once(':')?.1.trim();
                    if !val.is_empty() {
                        return Some(val.to_string());
                    }
                }
                None
            })
            .ok_or_else(|| format!("未找到 .{tld} 后缀对应的 WHOIS 服务器"))?
    };

    let raw_text = raw_tcp_whois(&server, domain).await?;
    let mut registrar = String::new();
    let mut created_at = String::new();
    let mut updated_at = String::new();
    let mut expires_at = String::new();
    let mut dnssec = String::new();
    let mut statuses = Vec::new();
    let mut nameservers = Vec::new();

    for line in raw_text.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('%') || trimmed.starts_with('#') {
            continue;
        }
        let Some((k, v)) = trimmed.split_once(':') else {
            continue;
        };
        let key = k.trim().to_lowercase();
        let val = v.trim();
        if val.is_empty() {
            continue;
        }

        if registrar.is_empty()
            && matches!(key.as_str(), "registrar" | "sponsoring registrar")
        {
            registrar = val.to_string();
        } else if created_at.is_empty()
            && matches!(
                key.as_str(),
                "creation date" | "registration time" | "created" | "registered on"
            )
        {
            created_at = val.to_string();
        } else if updated_at.is_empty()
            && matches!(
                key.as_str(),
                "updated date" | "last updated" | "changed" | "modified"
            )
        {
            updated_at = val.to_string();
        } else if expires_at.is_empty()
            && matches!(
                key.as_str(),
                "registry expiry date"
                    | "registrar registration expiration date"
                    | "expiration time"
                    | "expiry date"
                    | "expires"
                    | "paid-till"
            )
        {
            expires_at = val.to_string();
        } else if dnssec.is_empty() && key == "dnssec" {
            dnssec = val.to_string();
        } else if matches!(key.as_str(), "domain status" | "status") {
            let status_code = val.split_whitespace().next().unwrap_or(val).to_string();
            if !statuses.contains(&status_code) {
                statuses.push(status_code);
            }
        } else if matches!(key.as_str(), "name server" | "nserver") {
            let ns = val
                .split_whitespace()
                .next()
                .unwrap_or(val)
                .trim_end_matches('.')
                .to_lowercase();
            if !ns.is_empty() && !nameservers.contains(&ns) {
                nameservers.push(ns);
            }
        }
    }

    Ok(WhoisLookupResult {
        domain: domain.to_string(),
        registrar,
        created_at,
        updated_at,
        expires_at,
        statuses,
        nameservers,
        dnssec: if dnssec.is_empty() {
            "未知".to_string()
        } else {
            dnssec
        },
        protocol: format!("WHOIS TCP ({server})"),
        raw_text,
        cached: false,
    })
}

/// 域名 WHOIS 查询：优先 RDAP (HTTPS)，失败或不支持时自动降级原生 TCP 43 端口 WHOIS
pub async fn lookup_whois(raw_domain: &str) -> Result<WhoisLookupResult, String> {
    let domain = normalize_domain(raw_domain)?;

    if let Some((ts, cached)) = whois_cache().lock().get(&domain).cloned() {
        if ts.elapsed() < Duration::from_secs(600) {
            return Ok(WhoisLookupResult {
                cached: true,
                ..cached
            });
        }
    }

    let result = match query_rdap(&domain).await {
        Ok(res) => res,
        Err(rdap_err) => query_tcp_whois(&domain)
            .await
            .map_err(|tcp_err| format!("查询失败（{rdap_err}；TCP 兜底：{tcp_err}）"))?,
    };

    whois_cache()
        .lock()
        .insert(domain, (Instant::now(), result.clone()));
    Ok(result)
}

fn fx_cache() -> &'static Mutex<HashMap<String, (Instant, ExchangeRatesResult)>> {
    FX_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

async fn fetch_fx_open_er(base: &str) -> Result<ExchangeRatesResult, String> {
    let url = format!("https://open.er-api.com/v6/latest/{base}");
    let resp = http_client()
        .get(&url)
        .timeout(Duration::from_secs(7))
        .send()
        .await
        .map_err(|e| format!("open.er-api 请求失败: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("open.er-api 返回状态码 {}", resp.status()));
    }
    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("open.er-api 解析失败: {e}"))?;
    if json.get("result").and_then(Value::as_str) != Some("success") {
        return Err("open.er-api 返回异常状态".to_string());
    }
    let Some(obj) = json.get("rates").and_then(Value::as_object) else {
        return Err("open.er-api 缺少 rates 字段".to_string());
    };
    let mut rates = HashMap::with_capacity(obj.len());
    for (k, v) in obj {
        if let Some(num) = v.as_f64() {
            rates.insert(k.to_uppercase(), num);
        }
    }
    rates.insert(base.to_string(), 1.0);
    let updated_at = json
        .get("time_last_update_utc")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();

    Ok(ExchangeRatesResult {
        base: base.to_string(),
        rates,
        updated_at,
        source: "ExchangeRate-API (open.er-api)".to_string(),
        cached: false,
    })
}

async fn fetch_fx_frankfurter(base: &str) -> Result<ExchangeRatesResult, String> {
    let url = format!("https://api.frankfurter.app/latest?from={base}");
    let resp = http_client()
        .get(&url)
        .timeout(Duration::from_secs(7))
        .send()
        .await
        .map_err(|e| format!("frankfurter 请求失败: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("frankfurter 返回状态码 {}", resp.status()));
    }
    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("frankfurter 解析失败: {e}"))?;
    let Some(obj) = json.get("rates").and_then(Value::as_object) else {
        return Err("frankfurter 缺少 rates 字段".to_string());
    };
    let mut rates = HashMap::with_capacity(obj.len() + 1);
    for (k, v) in obj {
        if let Some(num) = v.as_f64() {
            rates.insert(k.to_uppercase(), num);
        }
    }
    rates.insert(base.to_string(), 1.0);
    let updated_at = json
        .get("date")
        .and_then(Value::as_str)
        .map(|d| format!("{d} (ECB)"))
        .unwrap_or_default();

    Ok(ExchangeRatesResult {
        base: base.to_string(),
        rates,
        updated_at,
        source: "European Central Bank (Frankfurter)".to_string(),
        cached: false,
    })
}

/// 获取主要货币汇率：优先 open.er-api.com，失败自动降级 Frankfurter (ECB)，带 30 分钟内存缓存
pub async fn fetch_exchange_rates(
    raw_base: Option<&str>,
    force_refresh: bool,
) -> Result<ExchangeRatesResult, String> {
    let base = raw_base
        .map(|s| s.trim().to_uppercase())
        .filter(|s| s.len() == 3 && s.chars().all(|c| c.is_ascii_alphabetic()))
        .unwrap_or_else(|| "USD".to_string());

    if !force_refresh {
        if let Some((ts, cached)) = fx_cache().lock().get(&base).cloned() {
            if ts.elapsed() < Duration::from_secs(1800) {
                return Ok(ExchangeRatesResult {
                    cached: true,
                    ..cached
                });
            }
        }
    }

    let result = match fetch_fx_open_er(&base).await {
        Ok(res) => res,
        Err(primary_err) => match fetch_fx_frankfurter(&base).await {
            Ok(res) => res,
            Err(backup_err) => {
                if let Some((_, stale)) = fx_cache().lock().get(&base).cloned() {
                    return Ok(ExchangeRatesResult {
                        cached: true,
                        source: format!("{} (离线缓存)", stale.source),
                        ..stale
                    });
                }
                return Err(format!("实时汇率拉取失败（{primary_err}；备源：{backup_err}）"));
            }
        },
    };

    fx_cache()
        .lock()
        .insert(base, (Instant::now(), result.clone()));
    Ok(result)
}

/// 枚举本机 TCP 监听端口及对应进程（macOS/Linux 使用 lsof + ps，Windows 使用 netstat）
pub async fn list_listening_ports() -> Result<Vec<ListeningPortItem>, String> {
    tokio::task::spawn_blocking(list_listening_ports_sync)
        .await
        .map_err(|e| format!("枚举监听端口任务失败: {e}"))?
}

#[cfg(not(target_os = "windows"))]
fn list_listening_ports_sync() -> Result<Vec<ListeningPortItem>, String> {
    use std::collections::HashSet;
    use std::process::Command;

    let output = Command::new("lsof")
        .args(["-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pcLn"])
        .output()
        .map_err(|e| format!("无法执行 lsof: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut items: Vec<ListeningPortItem> = Vec::new();
    let mut seen: HashSet<(u32, u16, String)> = HashSet::new();

    let mut cur_pid: u32 = 0;
    let mut cur_proc = String::new();
    let mut cur_user = String::new();

    for line in stdout.lines() {
        if line.is_empty() {
            continue;
        }
        let (tag, rest) = line.split_at(1);
        match tag {
            "p" => {
                cur_pid = rest.trim().parse::<u32>().unwrap_or(0);
                cur_proc.clear();
                cur_user.clear();
            }
            "c" => {
                cur_proc = rest.trim().to_string();
            }
            "L" => {
                cur_user = rest.trim().to_string();
            }
            "n" => {
                if cur_pid == 0 {
                    continue;
                }
                let endpoint = rest.trim();
                let Some((addr_raw, port_raw)) = endpoint.rsplit_once(':') else {
                    continue;
                };
                let Ok(port) = port_raw.parse::<u16>() else {
                    continue;
                };
                let bind_address = addr_raw.trim().to_string();
                let key = (cur_pid, port, bind_address.clone());
                if seen.insert(key) {
                    items.push(ListeningPortItem {
                        port,
                        protocol: "TCP".to_string(),
                        bind_address,
                        pid: cur_pid,
                        process_name: cur_proc.clone(),
                        user: cur_user.clone(),
                        command: String::new(),
                    });
                }
            }
            _ => {}
        }
    }

    // 一次性批量查询完整命令行参数
    let pids: Vec<String> = {
        let mut set: Vec<u32> = items.iter().map(|i| i.pid).collect();
        set.sort_unstable();
        set.dedup();
        set.into_iter().map(|p| p.to_string()).collect()
    };

    if !pids.is_empty() {
        if let Ok(ps_out) = Command::new("ps")
            .args(["-o", "pid=,args=", "-p", &pids.join(",")])
            .output()
        {
            let mut cmd_map: HashMap<u32, String> = HashMap::new();
            for line in String::from_utf8_lossy(&ps_out.stdout).lines() {
                let trimmed = line.trim();
                if let Some((pid_str, args)) = trimmed.split_once(char::is_whitespace) {
                    if let Ok(pid) = pid_str.trim().parse::<u32>() {
                        cmd_map.insert(pid, args.trim().to_string());
                    }
                }
            }
            for item in &mut items {
                if let Some(cmd) = cmd_map.get(&item.pid) {
                    item.command = cmd.clone();
                }
            }
        }
    }

    items.sort_by_key(|i| (i.port, i.pid));
    Ok(items)
}

#[cfg(target_os = "windows")]
fn list_listening_ports_sync() -> Result<Vec<ListeningPortItem>, String> {
    use std::collections::HashSet;
    use std::process::Command;

    let output = Command::new("netstat")
        .args(["-ano", "-p", "TCP"])
        .output()
        .map_err(|e| format!("无法执行 netstat: {e}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut items = Vec::new();
    let mut seen = HashSet::new();

    for line in stdout.lines() {
        let cols: Vec<&str> = line.split_whitespace().collect();
        if cols.len() < 5 || !cols[3].eq_ignore_ascii_case("LISTENING") {
            continue;
        }
        let Ok(pid) = cols[4].parse::<u32>() else {
            continue;
        };
        let Some((addr, port_str)) = cols[1].rsplit_once(':') else {
            continue;
        };
        let Ok(port) = port_str.parse::<u16>() else {
            continue;
        };
        if seen.insert((pid, port, addr.to_string())) {
            items.push(ListeningPortItem {
                port,
                protocol: "TCP".to_string(),
                bind_address: addr.to_string(),
                pid,
                process_name: format!("PID {pid}"),
                user: String::new(),
                command: String::new(),
            });
        }
    }
    items.sort_by_key(|i| (i.port, i.pid));
    Ok(items)
}

/// 终止本机指定 PID 进程（默认温和 SIGTERM，force=true 发送 SIGKILL）
pub async fn kill_local_process(pid: u32, force: bool) -> Result<String, String> {
    if pid <= 1 {
        return Err("拒绝终止系统关键进程".to_string());
    }
    if pid == std::process::id() {
        return Err("不能终止 NexoTerm 自身进程".to_string());
    }

    tokio::task::spawn_blocking(move || -> Result<String, String> {
        use std::process::Command;

        #[cfg(not(target_os = "windows"))]
        {
            let sig = if force { "-KILL" } else { "-TERM" };
            let out = Command::new("kill")
                .args([sig, &pid.to_string()])
                .output()
                .map_err(|e| format!("执行 kill 失败: {e}"))?;
            if out.status.success() {
                Ok(format!(
                    "已向 PID {pid} 发送 {} 信号",
                    if force { "SIGKILL" } else { "SIGTERM" }
                ))
            } else {
                let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                if err.to_lowercase().contains("operation not permitted") {
                    Err(format!("权限不足：PID {pid} 可能属于系统或其他用户进程"))
                } else if err.to_lowercase().contains("no such process") {
                    Err(format!("进程 PID {pid} 已不存在"))
                } else {
                    Err(format!("终止进程失败: {err}"))
                }
            }
        }

        #[cfg(target_os = "windows")]
        {
            let mut cmd = Command::new("taskkill");
            if force {
                cmd.arg("/F");
            }
            let out = cmd
                .args(["/PID", &pid.to_string()])
                .output()
                .map_err(|e| format!("执行 taskkill 失败: {e}"))?;
            if out.status.success() {
                Ok(format!("已终止进程 PID {pid}"))
            } else {
                Err(String::from_utf8_lossy(&out.stderr).trim().to_string())
            }
        }
    })
    .await
    .map_err(|e| format!("终止进程任务异常: {e}"))?
}

/// 清洗用户输入的主机名（保留子域名，并提取可选端口号）
fn normalize_host_and_port(raw: &str) -> Result<(String, u16), String> {
    let mut s = raw.trim().to_lowercase();
    if s.is_empty() {
        return Err("请输入域名或主机名（如 github.com 或 api.example.com:8443）".to_string());
    }
    if let Some(idx) = s.find("://") {
        s = s[idx + 3..].to_string();
    }
    if let Some(idx) = s.find('/') {
        s = s[..idx].to_string();
    }
    if let Some(idx) = s.find('?') {
        s = s[..idx].to_string();
    }
    let (host_part, port) = if let Some((h, p)) = s.rsplit_once(':') {
        if let Ok(port_num) = p.parse::<u16>() {
            (h.to_string(), port_num)
        } else {
            (s, 443)
        }
    } else {
        (s, 443)
    };

    let host = host_part.trim_matches('.').to_string();
    if host.is_empty()
        || !host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.')
    {
        return Err("域名格式无效，仅支持标准 ASCII 域名或 IP".to_string());
    }
    Ok((host, port))
}

async fn query_doh_type(
    host: String,
    rtype: &'static str,
    provider: &'static str,
) -> Result<Vec<DnsRecordItem>, String> {
    let url = if provider == "cloudflare" {
        format!("https://cloudflare-dns.com/dns-query?name={host}&type={rtype}")
    } else {
        format!("https://dns.alidns.com/resolve?name={host}&type={rtype}")
    };

    let resp = http_client()
        .get(&url)
        .header("Accept", "application/dns-json")
        .timeout(Duration::from_secs(5))
        .send()
        .await
        .map_err(|e| format!("{provider} DoH 失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("{provider} DoH 返回 {}", resp.status()));
    }
    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("{provider} DoH 解析失败: {e}"))?;

    let mut out = Vec::new();
    if let Some(answers) = json.get("Answer").and_then(Value::as_array) {
        for ans in answers {
            let data = ans
                .get("data")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string();
            if data.is_empty() {
                continue;
            }
            let type_num = ans.get("type").and_then(Value::as_u64).unwrap_or(0);
            let mapped_type = match type_num {
                1 => "A",
                2 => "NS",
                5 => "CNAME",
                15 => "MX",
                16 => "TXT",
                28 => "AAAA",
                _ => rtype,
            };
            out.push(DnsRecordItem {
                record_type: mapped_type.to_string(),
                name: ans
                    .get("name")
                    .and_then(Value::as_str)
                    .unwrap_or(&host)
                    .trim_end_matches('.')
                    .to_string(),
                value: data.trim_end_matches('.').to_string(),
                ttl: ans.get("TTL").and_then(Value::as_u64).unwrap_or(0) as u32,
            });
        }
    }
    Ok(out)
}

async fn query_all_dns(host: &str) -> (String, Vec<DnsRecordItem>) {
    let types = ["A", "AAAA", "CNAME", "MX", "TXT", "NS"];
    let mut records = Vec::new();

    // 优先使用阿里 DoH（国内延迟低），若全部失败自动切换 Cloudflare DoH
    let ali_futs = types
        .iter()
        .map(|&t| query_doh_type(host.to_string(), t, "alidns"));
    let ali_results = futures_join_vec(ali_futs).await;
    let ali_any_ok = ali_results.iter().any(Result::is_ok);
    if ali_any_ok {
        for r in ali_results.into_iter().flatten() {
            records.extend(r);
        }
        dedup_dns_records(&mut records);
        return ("AliDNS DoH".to_string(), records);
    }

    let cf_futs = types
        .iter()
        .map(|&t| query_doh_type(host.to_string(), t, "cloudflare"));
    let cf_results = futures_join_vec(cf_futs).await;
    for r in cf_results.into_iter().flatten() {
        records.extend(r);
    }
    dedup_dns_records(&mut records);
    ("Cloudflare DoH".to_string(), records)
}

async fn futures_join_vec<F, T>(iter: impl Iterator<Item = F>) -> Vec<T>
where
    F: std::future::Future<Output = T> + Send + 'static,
    T: Send + 'static,
{
    let handles: Vec<_> = iter.map(tokio::spawn).collect();
    let mut results = Vec::with_capacity(handles.len());
    for h in handles {
        if let Ok(v) = h.await {
            results.push(v);
        }
    }
    results
}

fn dedup_dns_records(records: &mut Vec<DnsRecordItem>) {
    let mut seen = std::collections::HashSet::new();
    records.retain(|r| seen.insert((r.record_type.clone(), r.name.clone(), r.value.clone())));
}

/// 将 openssl 的 "Mar 15 23:59:59 2027 GMT" 日期换算为距离今天的剩余天数
fn parse_openssl_days_remaining(date_str: &str) -> Option<i64> {
    let parts: Vec<&str> = date_str.split_whitespace().collect();
    if parts.len() < 4 {
        return None;
    }
    let month: i64 = match parts[0] {
        "Jan" => 1,
        "Feb" => 2,
        "Mar" => 3,
        "Apr" => 4,
        "May" => 5,
        "Jun" => 6,
        "Jul" => 7,
        "Aug" => 8,
        "Sep" => 9,
        "Oct" => 10,
        "Nov" => 11,
        "Dec" => 12,
        _ => return None,
    };
    let day: i64 = parts[1].parse().ok()?;
    let year: i64 = parts[3].parse().ok()?;

    // Howard Hinnant 算法：将公历年月日转换为距 1970-01-01 的天数
    fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
        let y = if m <= 2 { y - 1 } else { y };
        let era = if y >= 0 { y } else { y - 399 } / 400;
        let yoe = y - era * 400;
        let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
        let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        era * 146097 + doe - 719468
    }

    let target_days = days_from_civil(year, month, day);
    let now_secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .ok()?
        .as_secs() as i64;
    let now_days = now_secs / 86400;
    Some(target_days - now_days)
}

async fn inspect_tls_cert(host: &str, port: u16) -> TlsCertInfo {
    let host_owned = host.to_string();
    let res = tokio::time::timeout(
        Duration::from_secs(7),
        tokio::task::spawn_blocking(move || inspect_tls_cert_sync(&host_owned, port)),
    )
    .await;

    match res {
        Ok(Ok(info)) => info,
        Ok(Err(e)) => TlsCertInfo {
            ok: false,
            host: host.to_string(),
            port,
            protocol: String::new(),
            cipher: String::new(),
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            days_remaining: None,
            sans: Vec::new(),
            error: Some(format!("TLS 检测任务异常: {e}")),
        },
        Err(_) => TlsCertInfo {
            ok: false,
            host: host.to_string(),
            port,
            protocol: String::new(),
            cipher: String::new(),
            subject: String::new(),
            issuer: String::new(),
            valid_from: String::new(),
            valid_to: String::new(),
            days_remaining: None,
            sans: Vec::new(),
            error: Some(format!("连接 {host}:{port} TLS 握手超时")),
        },
    }
}

fn inspect_tls_cert_sync(host: &str, port: u16) -> TlsCertInfo {
    use std::io::Write;
    use std::process::{Command, Stdio};

    let empty_err = |msg: String| TlsCertInfo {
        ok: false,
        host: host.to_string(),
        port,
        protocol: String::new(),
        cipher: String::new(),
        subject: String::new(),
        issuer: String::new(),
        valid_from: String::new(),
        valid_to: String::new(),
        days_remaining: None,
        sans: Vec::new(),
        error: Some(msg),
    };

    let addr = format!("{host}:{port}");
    let mut child = match Command::new("openssl")
        .args(["s_client", "-servername", host, "-connect", &addr])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
    {
        Ok(c) => c,
        Err(e) => return empty_err(format!("本机未找到 openssl 工具: {e}")),
    };

    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(b"Q\n");
    }

    let output = match child.wait_with_output() {
        Ok(o) => o,
        Err(e) => return empty_err(format!("等待 TLS 握手结果失败: {e}")),
    };

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let mut protocol = String::new();
    let mut cipher = String::new();

    for line in stdout.lines() {
        let trimmed = line.trim();
        if protocol.is_empty() && trimmed.starts_with("Protocol") {
            if let Some((_, v)) = trimmed.split_once(':') {
                protocol = v.trim().to_string();
            }
        } else if cipher.is_empty() && trimmed.starts_with("Cipher") {
            if let Some((_, v)) = trimmed.split_once(':') {
                let c = v.trim();
                if c != "0000" && !c.is_empty() {
                    cipher = c.to_string();
                }
            }
        }
    }

    let begin_marker = "-----BEGIN CERTIFICATE-----";
    let end_marker = "-----END CERTIFICATE-----";
    let Some(start) = stdout.find(begin_marker) else {
        return empty_err(format!("未能从 {host}:{port} 获取到 SSL 证书"));
    };
    let Some(end_rel) = stdout[start..].find(end_marker) else {
        return empty_err("SSL 证书格式不完整".to_string());
    };
    let pem = &stdout[start..start + end_rel + end_marker.len()];

    let mut x509_child = match Command::new("openssl")
        .args(["x509", "-noout", "-text"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
    {
        Ok(c) => c,
        Err(e) => return empty_err(format!("解析 X509 证书失败: {e}")),
    };

    if let Some(mut stdin) = x509_child.stdin.take() {
        let _ = stdin.write_all(pem.as_bytes());
    }
    let x509_out = match x509_child.wait_with_output() {
        Ok(o) => o,
        Err(e) => return empty_err(format!("读取 X509 解析结果失败: {e}")),
    };

    let text = String::from_utf8_lossy(&x509_out.stdout);
    let mut subject = String::new();
    let mut issuer = String::new();
    let mut valid_from = String::new();
    let mut valid_to = String::new();
    let mut sans = Vec::new();
    let mut expect_san_line = false;

    for line in text.lines() {
        let trimmed = line.trim();
        if expect_san_line {
            expect_san_line = false;
            for entry in trimmed.split(',') {
                let item = entry.trim();
                if let Some(dns) = item.strip_prefix("DNS:") {
                    sans.push(dns.trim().to_string());
                } else if let Some(ip) = item.strip_prefix("IP Address:") {
                    sans.push(ip.trim().to_string());
                }
            }
            continue;
        }
        if subject.is_empty() && trimmed.starts_with("Subject:") {
            subject = trimmed.trim_start_matches("Subject:").trim().to_string();
        } else if issuer.is_empty() && trimmed.starts_with("Issuer:") {
            issuer = trimmed.trim_start_matches("Issuer:").trim().to_string();
        } else if valid_from.is_empty() && trimmed.starts_with("Not Before:") {
            valid_from = trimmed.trim_start_matches("Not Before:").trim().to_string();
        } else if valid_to.is_empty() && trimmed.starts_with("Not After :") {
            valid_to = trimmed.trim_start_matches("Not After :").trim().to_string();
        } else if valid_to.is_empty() && trimmed.starts_with("Not After:") {
            valid_to = trimmed.trim_start_matches("Not After:").trim().to_string();
        } else if trimmed.starts_with("X509v3 Subject Alternative Name:") {
            expect_san_line = true;
        }
    }

    let days_remaining = parse_openssl_days_remaining(&valid_to);

    TlsCertInfo {
        ok: !subject.is_empty() || !issuer.is_empty(),
        host: host.to_string(),
        port,
        protocol,
        cipher,
        subject,
        issuer,
        valid_from,
        valid_to,
        days_remaining,
        sans,
        error: None,
    }
}

/// DNS 解析 + SSL/TLS 证书联合体检
pub async fn inspect_dns_tls(raw_domain: &str) -> Result<DnsTlsReport, String> {
    let (host, port) = normalize_host_and_port(raw_domain)?;
    let started = Instant::now();

    let ((dns_source, records), tls) =
        tokio::join!(query_all_dns(&host), inspect_tls_cert(&host, port));

    Ok(DnsTlsReport {
        host,
        port,
        dns_source,
        records,
        tls,
        latency_ms: started.elapsed().as_millis(),
    })
}
