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
    pub created_ms: u64,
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
    pub modified_ms: u64,
    pub created_ms: u64,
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

fn created_millis(meta: &fs::Metadata) -> u64 {
    meta.created()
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
            created_ms: created_millis(&meta),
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
    let modified_ms = modified_millis(&meta);
    let created_ms = created_millis(&meta);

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
                modified_ms,
                created_ms,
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
            modified_ms,
            created_ms,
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
        modified_ms,
        created_ms,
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

/// 粘贴操作结果（返回新建/移动后的目标路径列表及跳过/失败信息）
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PasteResult {
    pub pasted: Vec<String>,
    pub skipped: Vec<String>,
    pub mode: String,
}

/// 将一个或多个文件/目录路径作为真实文件对象写入系统剪贴板（可直接粘贴到 Finder / 微信 / 桌面等）
pub fn copy_files_to_clipboard(paths: &[String]) -> Result<(), String> {
    let resolved: Vec<String> = paths
        .iter()
        .map(|p| expand_path(Some(p)))
        .filter(|p| p.exists())
        .map(|p| {
            fs::canonicalize(&p)
                .unwrap_or(p)
                .to_string_lossy()
                .to_string()
        })
        .collect();

    if resolved.is_empty() {
        return Err("没有可复制的有效文件或目录".to_string());
    }

    #[cfg(target_os = "macos")]
    {
        let script = r#"
ObjC.import("AppKit");
function run(argv) {
  var pb = $.NSPasteboard.generalPasteboard;
  pb.clearContents;
  var objs = [];
  for (var i = 0; i < argv.length; i++) {
    objs.push($.NSURL.fileURLWithPath(argv[i]));
  }
  return pb.writeObjects($(objs)) ? "ok" : "err";
}
"#;
        let output = std::process::Command::new("osascript")
            .args(["-l", "JavaScript", "-e", script])
            .args(&resolved)
            .output()
            .map_err(|e| format!("写入系统剪贴板失败: {e}"))?;
        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr);
            return Err(format!("写入系统剪贴板失败: {}", err.trim()));
        }
        return Ok(());
    }

    #[cfg(target_os = "windows")]
    {
        let quoted: Vec<String> = resolved
            .iter()
            .map(|p| format!("'{}'", p.replace('\'', "''")))
            .collect();
        let ps = format!("Set-Clipboard -Path @({})", quoted.join(","));
        let output = std::process::Command::new("powershell")
            .args(["-NoProfile", "-Command", &ps])
            .output()
            .map_err(|e| format!("写入系统剪贴板失败: {e}"))?;
        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr);
            return Err(format!("写入系统剪贴板失败: {}", err.trim()));
        }
        return Ok(());
    }

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        let _ = resolved;
        Ok(())
    }
}

/// 读取系统剪贴板中当前复制的文件/目录路径列表（支持从 Finder 等直接复制过来粘贴）
pub fn get_clipboard_files() -> Vec<String> {
    #[cfg(target_os = "macos")]
    {
        let script = r#"
ObjC.import("AppKit");
var pb = $.NSPasteboard.generalPasteboard;
var urls = pb.readObjectsForClassesOptions($([$.NSURL]), $({NSPasteboardURLReadingFileURLsOnlyKey: true}));
if (!urls) { ""; } else {
  var list = [];
  var arr = urls.js;
  for (var i = 0; i < arr.length; i++) {
    var p = ObjC.unwrap(arr[i].path);
    if (p) list.push(p);
  }
  list.join("\n");
}
"#;
        let Ok(output) = std::process::Command::new("osascript")
            .args(["-l", "JavaScript", "-e", script])
            .output()
        else {
            return Vec::new();
        };
        if !output.status.success() {
            return Vec::new();
        }
        return String::from_utf8_lossy(&output.stdout)
            .lines()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect();
    }

    #[cfg(target_os = "windows")]
    {
        let Ok(output) = std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-Command",
                "Get-Clipboard -Format FileDropList | ForEach-Object { $_.FullName }",
            ])
            .output()
        else {
            return Vec::new();
        };
        if !output.status.success() {
            return Vec::new();
        }
        return String::from_utf8_lossy(&output.stdout)
            .lines()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect();
    }

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        Vec::new()
    }
}

/// 生成不冲突的目标路径（如 `报告.docx` -> `报告 副本.docx` -> `报告 副本 2.docx`）
fn unique_destination_path(target_dir: &Path, src: &Path) -> PathBuf {
    let file_name = src
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("copy");
    let direct = target_dir.join(file_name);
    if !direct.exists() {
        return direct;
    }

    let is_dir = src.is_dir();
    let (stem, ext) = if is_dir {
        (file_name.to_string(), String::new())
    } else if let Some(stripped) = file_name.strip_prefix('.') {
        // 类似 .env / .gitignore 这类隐藏文件保留完整前缀
        if let Some(dot_idx) = stripped.rfind('.') {
            (
                file_name[..dot_idx + 1].to_string(),
                file_name[dot_idx + 1..].to_string(),
            )
        } else {
            (file_name.to_string(), String::new())
        }
    } else if let Some(dot_idx) = file_name.rfind('.') {
        (
            file_name[..dot_idx].to_string(),
            file_name[dot_idx..].to_string(),
        )
    } else {
        (file_name.to_string(), String::new())
    };

    let first_copy = target_dir.join(format!("{stem} 副本{ext}"));
    if !first_copy.exists() {
        return first_copy;
    }

    for i in 2..=9999 {
        let candidate = target_dir.join(format!("{stem} 副本 {i}{ext}"));
        if !candidate.exists() {
            return candidate;
        }
    }
    target_dir.join(format!("{stem}_{}{ext}", uuid::Uuid::new_v4().simple()))
}

fn copy_entry_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    let meta = fs::symlink_metadata(src).map_err(|e| format!("读取源属性失败: {e}"))?;
    if meta.is_dir() {
        fs::create_dir_all(dst).map_err(|e| format!("创建目标目录失败: {e}"))?;
        let entries = fs::read_dir(src).map_err(|e| format!("读取源目录失败: {e}"))?;
        for item in entries {
            let entry = item.map_err(|e| format!("遍历目录失败: {e}"))?;
            let child_src = entry.path();
            let child_dst = dst.join(entry.file_name());
            copy_entry_recursive(&child_src, &child_dst)?;
        }
        Ok(())
    } else if meta.file_type().is_symlink() {
        let link_target = fs::read_link(src).map_err(|e| format!("读取软链接失败: {e}"))?;
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(&link_target, dst)
                .map_err(|e| format!("创建软链接失败: {e}"))?;
        }
        #[cfg(not(unix))]
        {
            fs::copy(src, dst).map_err(|e| format!("复制文件失败: {e}"))?;
        }
        Ok(())
    } else {
        fs::copy(src, dst).map_err(|e| format!("复制文件失败: {e}"))?;
        Ok(())
    }
}

fn is_same_or_descendant(src_dir: &Path, target_dir: &Path) -> bool {
    let Ok(src_canon) = fs::canonicalize(src_dir) else {
        return false;
    };
    let Ok(dst_canon) = fs::canonicalize(target_dir) else {
        return false;
    };
    dst_canon == src_canon || dst_canon.starts_with(&src_canon)
}

/// 将指定文件/目录（或系统剪贴板中的文件）复制或剪切移动至目标目录
pub fn paste_entries(
    target_dir_raw: &str,
    sources: Option<Vec<String>>,
    mode: &str,
) -> Result<PasteResult, String> {
    let target_dir = expand_path(Some(target_dir_raw));
    if !target_dir.exists() || !target_dir.is_dir() {
        return Err("目标目录不存在或不是文件夹".to_string());
    }
    let target_canon = fs::canonicalize(&target_dir).unwrap_or(target_dir);

    let effective_mode = if mode == "cut" { "cut" } else { "copy" };
    let source_list = match sources {
        Some(list) if !list.is_empty() => list,
        _ => get_clipboard_files(),
    };

    if source_list.is_empty() {
        return Err("剪贴板中没有可粘贴的文件或文件夹".to_string());
    }

    let mut pasted = Vec::new();
    let mut skipped = Vec::new();

    for raw in source_list {
        let src = expand_path(Some(&raw));
        if !src.exists() {
            skipped.push(format!("不存在: {}", src.to_string_lossy()));
            continue;
        }
        let src_canon = fs::canonicalize(&src).unwrap_or_else(|_| src.clone());
        let src_name = src_canon
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("item")
            .to_string();

        // 防止把文件夹复制/移动到自身或子目录造成无限递归
        if src_canon.is_dir() && is_same_or_descendant(&src_canon, &target_canon) {
            skipped.push(format!("不能粘贴到自身目录: {src_name}"));
            continue;
        }

        // 剪切到同一父目录时直接忽略，避免产生无意义副本
        if effective_mode == "cut" {
            if let Some(parent) = src_canon.parent() {
                if parent == target_canon {
                    skipped.push(format!("已在当前目录: {src_name}"));
                    continue;
                }
            }
        }

        let dst = unique_destination_path(&target_canon, &src_canon);

        if effective_mode == "cut" {
            // 同卷优先 rename 瞬移；跨卷（如外接盘 → 桌面）自动降级为复制 + 删除源
            if fs::rename(&src_canon, &dst).is_err() {
                copy_entry_recursive(&src_canon, &dst)?;
                if src_canon.is_dir() {
                    fs::remove_dir_all(&src_canon)
                        .map_err(|e| format!("移动后清理源目录失败: {e}"))?;
                } else {
                    fs::remove_file(&src_canon)
                        .map_err(|e| format!("移动后清理源文件失败: {e}"))?;
                }
            }
        } else {
            copy_entry_recursive(&src_canon, &dst)?;
        }

        pasted.push(dst.to_string_lossy().to_string());
    }

    if pasted.is_empty() && !skipped.is_empty() {
        return Err(skipped.join("；"));
    }

    Ok(PasteResult {
        pasted,
        skipped,
        mode: effective_mode.to_string(),
    })
}
