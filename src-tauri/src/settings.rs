use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

/// 自定义主题的 UI 外壳色配置
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomThemeUi {
    pub app_bg: String,
    pub titlebar_bg: String,
    pub surface_bg: String,
    pub elevated_bg: String,
    pub border: String,
    pub accent: String,
    pub accent_soft: String,
    pub text_primary: String,
    pub text_muted: String,
}

/// 自定义主题结构（与前端 TerminalTheme 保持一致，持久化到 settings.json）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomTheme {
    pub id: String,
    pub name: String,
    pub is_dark: bool,
    pub ui: CustomThemeUi,
    pub xterm: serde_json::Value,
}

fn default_theme_id() -> String {
    "midnight-aurora".to_string()
}
fn default_font_family() -> String {
    "'JetBrains Mono', 'SF Mono', Menlo, Monaco, 'Cascadia Code', monospace".to_string()
}
fn default_font_size() -> u16 {
    13
}
fn default_line_height() -> f32 {
    1.35
}
fn default_cursor_style() -> String {
    // 默认采用经典方块光标
    "block".to_string()
}
fn default_cursor_blink() -> bool {
    true
}
fn default_scrollback() -> u32 {
    10000
}
fn default_use_webgl() -> bool {
    true
}
fn default_opacity() -> f32 {
    1.0
}
fn default_pinned_tools() -> Vec<String> {
    vec![
        "json".to_string(),
        "ip".to_string(),
        "whois".to_string(),
        "bin".to_string(),
    ]
}
fn default_world_clock_cities() -> Vec<String> {
    vec![
        "Asia/Shanghai".to_string(),
        "Asia/Singapore".to_string(),
        "America/Los_Angeles".to_string(),
        "America/New_York".to_string(),
        "Europe/London".to_string(),
    ]
}

/// 应用持久化配置结构（跨平台保存在系统应用配置目录，兼容历史版本配置字段）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default = "default_theme_id")]
    pub theme_id: String,
    #[serde(default = "default_font_family")]
    pub font_family: String,
    #[serde(default = "default_font_size")]
    pub font_size: u16,
    #[serde(default = "default_line_height")]
    pub line_height: f32,
    #[serde(default = "default_cursor_style")]
    pub cursor_style: String,
    #[serde(default = "default_cursor_blink")]
    pub cursor_blink: bool,
    #[serde(default = "default_scrollback")]
    pub scrollback: u32,
    #[serde(default)]
    pub default_shell: String,
    #[serde(default = "default_use_webgl")]
    pub use_webgl: bool,
    #[serde(default = "default_opacity")]
    pub opacity: f32,
    #[serde(default)]
    pub custom_themes: Vec<CustomTheme>,
    #[serde(default)]
    pub pinned_dirs: Vec<String>,
    #[serde(default = "default_pinned_tools")]
    pub pinned_tools: Vec<String>,
    #[serde(default = "default_world_clock_cities")]
    pub world_clock_cities: Vec<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme_id: default_theme_id(),
            font_family: default_font_family(),
            font_size: default_font_size(),
            line_height: default_line_height(),
            cursor_style: default_cursor_style(),
            cursor_blink: default_cursor_blink(),
            scrollback: default_scrollback(),
            default_shell: String::new(),
            use_webgl: default_use_webgl(),
            opacity: default_opacity(),
            custom_themes: Vec::new(),
            pinned_dirs: Vec::new(),
            pinned_tools: default_pinned_tools(),
            world_clock_cities: default_world_clock_cities(),
        }
    }
}

fn settings_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取配置目录: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建配置目录: {e}"))?;
    Ok(dir.join("settings.json"))
}

pub fn load(app: &AppHandle) -> Result<AppSettings, String> {
    let path = settings_file_path(app)?;
    if !path.exists() {
        return Ok(AppSettings::default());
    }
    let content = fs::read_to_string(&path).map_err(|e| format!("读取配置文件失败: {e}"))?;
    match serde_json::from_str::<AppSettings>(&content) {
        Ok(parsed) => Ok(parsed),
        Err(_) => Ok(AppSettings::default()),
    }
}

pub fn save(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    let path = settings_file_path(app)?;
    let content =
        serde_json::to_string_pretty(settings).map_err(|e| format!("序列化配置失败: {e}"))?;
    fs::write(&path, content).map_err(|e| format!("写入配置文件失败: {e}"))
}
