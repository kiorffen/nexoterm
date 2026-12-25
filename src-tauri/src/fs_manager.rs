use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use base64::Engine as _;
use serde::Serialize;

/// 单个文件或目录条目
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FsEntry {
    pub name: String,
    pub path: String,
    pub kind: String,
    pub size: u64,
    pub modified_ms: u64,
    pub is_hidden: bool,
    pub ext: String,
}

/// 目录列表响应
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryListing {
    pub path: String,
    pub parent_path: Option<String>,
    pub home_path: String,
    pub entries: Vec<FsEntry>,
}

/// 文件预览响应（支持文本、图片 base64 与二进制元信息）
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePreviewResult {
    pub path: String,
    pub name: String,
    pub kind: String,
    pub size: u64,
    pub truncated: bool,
    pub content: Option<String>,
    pub data_uri: Option<String>,
    pub ext: String,
}

/// 快捷系统目录入口（主目录 / 桌面 / 下载 / 文档 / 外接卷）
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickLocation {
    pub label: String,
    pub path: String,
}

fn expand_path(raw: Option<&str>) -> PathBuf {
    let home = dirs::home_dir()
        .or_else(|| std::env::current_dir().ok())
        .unwrap_or_else(|| PathBuf::from("/"));

    let Some(input) = raw else {
        return home;
    };
    let trimmed = input.trim();
    if trimmed.is_empty() || trimmed == "~" {
        return home;
    }
    if let Some(rest) = trimmed.strip_prefix("~/") {
        return home.join(rest);
    }
    PathBuf::from(trimmed)
}

fn modified_millis(meta: &fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn get_quick_locations() -> Vec<QuickLocation> {
    let mut list = Vec::new();
    if let Some(h) = dirs::home_dir() {
        list.push(QuickLocation {
            label: "主目录".to_string(),
            path: h.to_string_lossy().to_string(),
        });
    }
    if let Some(d) = dirs::desktop_dir() {
        if d.is_dir() {
            list.push(QuickLocation {
                label: "Desktop".to_string(),
                path: d.to_string_lossy().to_string(),
            });
        }
    }
    if let Some(d) = dirs::download_dir() {
        if d.is_dir() {
            list.push(QuickLocation {
                label: "Downloads".to_string(),
                path: d.to_string_lossy().to_string(),
            });
        }
    }
    if let Some(d) = dirs::document_dir() {
        if d.is_dir() {
            list.push(QuickLocation {
                label: "Documents".to_string(),
                path: d.to_string_lossy().to_string(),
            });
        }
    }
    #[cfg(target_os = "macos")]
    {
        let volumes = Path::new("/Volumes");
        if volumes.is_dir() {
            list.push(QuickLocation {
                label: "Volumes".to_string(),
                path: "/Volumes".to_string(),
            });
        }
    }
    list
}

pub fn list_directory(raw_path: Option<&str>, show_hidden: bool) -> Result<DirectoryListing, String> {
    let target = expand_path(raw_path);
    if !target.exists() {
        return Err(format!("路径不存在: {}", target.to_string_lossy()));
    }
    if !target.is_dir() {
        return Err(format!("目标不是文件夹: {}", target.to_string_lossy()));
    }

    let canonical = fs::canonicalize(&target).unwrap_or(target);
    let home_path = dirs::home_dir()
        .map(|h| h.to_string_lossy().to_string())
        .unwrap_or_else(|| "/".to_string());
    let parent_path = canonical
        .parent()
        .map(|p| p.to_string_lossy().to_string())
        .filter(|p| !p.is_empty());

    let read_dir = fs::read_dir(&canonical)
        .map_err(|e| format!("无法读取目录（可能缺少权限）: {e}"))?;

    let mut entries = Vec::new();
    for item in read_dir.flatten() {
        let name = item.file_name().to_string_lossy().to_string();
        let is_hidden = name.starts_with('.');
        if !show_hidden && is_hidden {
            continue;
        }

        let entry_path = item.path();
        let meta = match fs::metadata(&entry_path) {
            Ok(m) => m,
            Err(_) => match item.metadata() {
                Ok(m) => m,
                Err(_) => continue,
            },
        };

        let kind = if meta.is_dir() {
            "dir"
        } else if meta.file_type().is_symlink() {
            "symlink"
        } else {
            "file"
        };

        let ext = if kind == "dir" {
            String::new()
        } else {
            entry_path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase()
        };

        entries.push(FsEntry {
            name,
            path: entry_path.to_string_lossy().to_string(),
            kind: kind.to_string(),
            size: if kind == "dir" { 0 } else { meta.len() },
            modified_ms: modified_millis(&meta),
            is_hidden,
            ext,
        });
    }

    // 默认目录置顶，再按文件名忽略大小写排序
    entries.sort_by(|a, b| {
        let a_dir = a.kind == "dir";
        let b_dir = b.kind == "dir";
        b_dir
            .cmp(&a_dir)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });

    Ok(DirectoryListing {
        path: canonical.to_string_lossy().to_string(),
        parent_path,
        home_path,
        entries,
    })
}

pub fn read_file_preview(raw_path: &str) -> Result<FilePreviewResult, String> {
    let path = expand_path(Some(raw_path));
    let meta = fs::metadata(&path).map_err(|e| format!("无法读取文件信息: {e}"))?;
    if meta.is_dir() {
        return Err("不能预览文件夹".to_string());
    }

    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_string();
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    let size = meta.len();

    // 图片文件支持内联缩略预览（上限 4 MB）
    if matches!(ext.as_str(), "png" | "jpg" | "jpeg" | "gif" | "webp" | "svg") {
        if size <= 4 * 1024 * 1024 {
            let bytes = fs::read(&path).map_err(|e| format!("读取图片失败: {e}"))?;
            let mime = match ext.as_str() {
                "png" => "image/png",
                "jpg" | "jpeg" => "image/jpeg",
                "gif" => "image/gif",
                "webp" => "image/webp",
                "svg" => "image/svg+xml",
                _ => "application/octet-stream",
            };
            let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
            return Ok(FilePreviewResult {
                path: path.to_string_lossy().to_string(),
                name,
                kind: "image".to_string(),
                size,
                truncated: false,
                content: None,
                data_uri: Some(format!("data:{mime};base64,{encoded}")),
                ext,
            });
        }
    }

    // 文本预览最多读取前 128 KB，防止大日志或大文件阻塞界面
    const MAX_PREVIEW_BYTES: usize = 128 * 1024;
    let mut file = fs::File::open(&path).map_err(|e| format!("打开文件失败: {e}"))?;
    let mut buf = vec![0u8; MAX_PREVIEW_BYTES.min(size as usize)];
    let n = file.read(&mut buf).map_err(|e| format!("读取文件失败: {e}"))?;
    buf.truncate(n);

    // 简单检测二进制文件（前 8KB 包含 NUL 字节则视为二进制）
    let sample_len = n.min(8192);
    if buf[..sample_len].contains(&0) {
        return Ok(FilePreviewResult {
            path: path.to_string_lossy().to_string(),
            name,
            kind: "binary".to_string(),
            size,
            truncated: false,
            content: None,
            data_uri: None,
            ext,
        });
    }

    let text = String::from_utf8_lossy(&buf).to_string();
    Ok(FilePreviewResult {
        path: path.to_string_lossy().to_string(),
        name,
        kind: "text".to_string(),
        size,
        truncated: size as usize > MAX_PREVIEW_BYTES,
        content: Some(text),
        data_uri: None,
        ext,
    })
}

pub fn create_directory(parent: &str, name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.contains('/') || trimmed.contains('\\') {
        return Err("文件夹名称无效，不能包含路径分隔符".to_string());
    }
    let dir = expand_path(Some(parent)).join(trimmed);
    if dir.exists() {
        return Err("同名文件或文件夹已存在".to_string());
    }
    fs::create_dir(&dir).map_err(|e| format!("创建文件夹失败: {e}"))?;
    Ok(dir.to_string_lossy().to_string())
}

pub fn rename_entry(raw_path: &str, new_name: &str) -> Result<String, String> {
    let trimmed = new_name.trim();
    if trimmed.is_empty() || trimmed.contains('/') || trimmed.contains('\\') {
        return Err("新名称无效，不能包含路径分隔符".to_string());
    }
    let src = expand_path(Some(raw_path));
    let parent = src
        .parent()
        .ok_or_else(|| "无法重命名根目录".to_string())?;
    let dst = parent.join(trimmed);
    if dst.exists() {
        return Err("目标名称已存在".to_string());
    }
    fs::rename(&src, &dst).map_err(|e| format!("重命名失败: {e}"))?;
    Ok(dst.to_string_lossy().to_string())
}

/// 安全删除：优先移入系统废纸篓 / 回收站，防止误删不可恢复
pub fn trash_entry(raw_path: &str) -> Result<(), String> {
    let target = expand_path(Some(raw_path));
    if !target.exists() {
        return Err("目标文件或目录不存在".to_string());
    }
    trash::delete(&target).map_err(|e| format!("移至废纸篓失败: {e}"))
}

/// 在系统文件管理器（Finder / Explorer）中高亮显示目标
pub fn reveal_in_os(raw_path: &str) -> Result<(), String> {
    let target = expand_path(Some(raw_path));
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(&target)
            .spawn()
            .map_err(|e| format!("打开 Finder 失败: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(format!("/select,{}", target.to_string_lossy()))
            .spawn()
            .map_err(|e| format!("打开资源管理器失败: {e}"))?;
        return Ok(());
    }
    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        let dir = if target.is_dir() {
            target
        } else {
            target.parent().unwrap_or(Path::new("/")).to_path_buf()
        };
        std::process::Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| format!("打开文件管理器失败: {e}"))?;
        Ok(())
    }
}

/// 使用系统默认应用打开目标文件或目录
pub fn open_with_default_app(raw_path: &str) -> Result<(), String> {
    let target = expand_path(Some(raw_path));
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&target)
            .spawn()
            .map_err(|e| format!("打开失败: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &target.to_string_lossy()])
            .spawn()
            .map_err(|e| format!("打开失败: {e}"))?;
        return Ok(());
    }
    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&target)
            .spawn()
            .map_err(|e| format!("打开失败: {e}"))?;
        Ok(())
    }
}
