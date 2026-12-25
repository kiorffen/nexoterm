use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

const MAX_EDITOR_FILE_BYTES: u64 = 2 * 1024 * 1024; // 2 MiB 上限防止大二进制文件卡顿

fn default_height() -> u32 {
    280
}
fn default_word_wrap() -> bool {
    true
}
fn default_next_seq() -> u32 {
    2
}
fn default_language() -> String {
    "plain".to_string()
}

/// 单个编辑器标签页的热暂存快照（支持未绑定磁盘的纯草稿 + 关联磁盘文件的未保存改动）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorTabSnapshot {
    pub id: String,
    pub title: String,
    pub content: String,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default)]
    pub file_path: Option<String>,
    #[serde(default)]
    pub dirty: bool,
    #[serde(default)]
    pub cursor_pos: usize,
    #[serde(default)]
    pub updated_at: u64,
}

/// 已关闭的有内容草稿记录（用于「最近关闭」回收站与 ⌘⇧T 撤销恢复）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClosedEditorTab {
    pub id: String,
    pub title: String,
    pub content: String,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default)]
    pub file_path: Option<String>,
    #[serde(default)]
    pub dirty: bool,
    #[serde(default)]
    pub closed_at: u64,
}

/// 底部多标签编辑器完整 Hot Exit 会话状态
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorSessionState {
    #[serde(default)]
    pub is_open: bool,
    #[serde(default = "default_height")]
    pub height: u32,
    #[serde(default = "default_word_wrap")]
    pub word_wrap: bool,
    #[serde(default)]
    pub active_tab_id: String,
    #[serde(default = "default_next_seq")]
    pub next_untitled_seq: u32,
    #[serde(default)]
    pub tabs: Vec<EditorTabSnapshot>,
    #[serde(default)]
    pub closed_history: Vec<ClosedEditorTab>,
}

impl Default for EditorSessionState {
    fn default() -> Self {
        let initial_id = "draft-1".to_string();
        Self {
            is_open: false,
            height: default_height(),
            word_wrap: default_word_wrap(),
            active_tab_id: initial_id.clone(),
            next_untitled_seq: default_next_seq(),
            tabs: vec![EditorTabSnapshot {
                id: initial_id,
                title: "未命名-1".to_string(),
                content: String::new(),
                language: "plain".to_string(),
                file_path: None,
                dirty: false,
                cursor_pos: 0,
                updated_at: 0,
            }],
            closed_history: Vec::new(),
        }
    }
}

/// 读取本地磁盘文件用于编辑器打开
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorDiskFile {
    pub path: String,
    pub name: String,
    pub content: String,
    pub language: String,
}

fn session_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取应用配置目录: {e}"))?
        .join("scratchpad");
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建草稿目录: {e}"))?;
    Ok(dir.join("session.json"))
}

/// 启动时加载 Hot Exit 会话（如文件损坏则优雅回退，永不阻塞启动）
pub fn load_session(app: &AppHandle) -> Result<EditorSessionState, String> {
    let path = session_file_path(app)?;
    if !path.exists() {
        return Ok(EditorSessionState::default());
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("读取编辑器草稿会话失败: {e}"))?;
    match serde_json::from_str::<EditorSessionState>(&raw) {
        Ok(mut parsed) => {
            if parsed.tabs.is_empty() {
                return Ok(EditorSessionState::default());
            }
            if !parsed.tabs.iter().any(|t| t.id == parsed.active_tab_id) {
                parsed.active_tab_id = parsed.tabs[0].id.clone();
            }
            parsed.height = parsed.height.clamp(160, 760);
            Ok(parsed)
        }
        Err(_) => Ok(EditorSessionState::default()),
    }
}

/// 原子写入 Hot Exit 会话（先写 .tmp + sync_all 再 rename 覆盖，断电/崩溃零损坏）
pub fn save_session(app: &AppHandle, state: &EditorSessionState) -> Result<(), String> {
    let path = session_file_path(app)?;
    let tmp_path = path.with_extension("json.tmp");
    let serialized =
        serde_json::to_string_pretty(state).map_err(|e| format!("序列化编辑器会话失败: {e}"))?;

    let mut file =
        File::create(&tmp_path).map_err(|e| format!("创建临时会话文件失败: {e}"))?;
    file.write_all(serialized.as_bytes())
        .map_err(|e| format!("写入临时会话文件失败: {e}"))?;
    file.sync_all()
        .map_err(|e| format!("刷盘临时会话文件失败: {e}"))?;
    drop(file);

    fs::rename(&tmp_path, &path).map_err(|e| format!("原子替换会话文件失败: {e}"))?;
    Ok(())
}

fn expand_tilde(raw: &str) -> PathBuf {
    let trimmed = raw.trim();
    if trimmed == "~" {
        if let Some(home) = dirs::home_dir() {
            return home;
        }
    } else if let Some(rest) = trimmed.strip_prefix("~/") {
        if let Some(home) = dirs::home_dir() {
            return home.join(rest);
        }
    }
    PathBuf::from(trimmed)
}

fn infer_language(path: &Path) -> String {
    let name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();
    if name == ".zshrc" || name == ".bashrc" || name == ".bash_profile" || name == "dockerfile" {
        return "shell".to_string();
    }
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();
    match ext.as_str() {
        "json" | "jsonc" => "json",
        "js" | "mjs" | "cjs" | "jsx" => "javascript",
        "ts" | "mts" | "cts" | "tsx" => "typescript",
        "py" => "python",
        "sql" => "sql",
        "yml" | "yaml" => "yaml",
        "md" | "markdown" => "markdown",
        "html" | "htm" | "xml" | "svg" => "html",
        "css" | "scss" | "less" => "css",
        "sh" | "bash" | "zsh" | "env" | "conf" | "ini" | "toml" => "shell",
        _ => "plain",
    }
    .to_string()
}

pub fn read_disk_file(raw_path: &str) -> Result<EditorDiskFile, String> {
    let path = expand_tilde(raw_path);
    let meta = fs::metadata(&path).map_err(|e| format!("无法读取文件信息: {e}"))?;
    if !meta.is_file() {
        return Err("目标路径不是普通文件".to_string());
    }
    if meta.len() > MAX_EDITOR_FILE_BYTES {
        return Err("文件超过 2 MB，为保证终端轻快响应暂不支持在内置草稿编辑器打开".to_string());
    }
    let bytes = fs::read(&path).map_err(|e| format!("读取文件失败: {e}"))?;
    if bytes.iter().take(4096).any(|&b| b == 0) {
        return Err("检测到二进制文件，暂不支持文本编辑".to_string());
    }
    let content = String::from_utf8(bytes)
        .map_err(|_| "文件不是有效的 UTF-8 文本编码".to_string())?;
    let canonical = fs::canonicalize(&path).unwrap_or(path);
    let name = canonical
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("未命名")
        .to_string();
    let language = infer_language(&canonical);

    Ok(EditorDiskFile {
        path: canonical.to_string_lossy().to_string(),
        name,
        content,
        language,
    })
}

pub fn write_disk_file(raw_path: &str, content: &str) -> Result<String, String> {
    let path = expand_tilde(raw_path);
    if path.as_os_str().is_empty() {
        return Err("保存路径不能为空".to_string());
    }
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("无法创建父目录: {e}"))?;
        }
    }
    fs::write(&path, content.as_bytes()).map_err(|e| format!("写入文件失败: {e}"))?;
    let canonical = fs::canonicalize(&path).unwrap_or(path);
    Ok(canonical.to_string_lossy().to_string())
}
