use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

/// 应用持久化配置结构（跨平台保存在系统应用配置目录）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub theme_id: String,
    pub font_family: String,
    pub font_size: u16,
    pub line_height: f32,
    pub cursor_style: String,
    pub cursor_blink: bool,
    pub scrollback: u32,
    pub default_shell: String,
    pub use_webgl: bool,
    pub opacity: f32,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme_id: "midnight-aurora".to_string(),
            font_family: "'JetBrains Mono', 'SF Mono', Menlo, Monaco, 'Cascadia Code', monospace"
                .to_string(),
            font_size: 13,
            line_height: 1.35,
            cursor_style: "bar".to_string(),
            cursor_blink: true,
            scrollback: 10000,
            default_shell: String::new(),
            use_webgl: true,
            opacity: 1.0,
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
