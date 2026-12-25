use std::io::{Read, Write};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;

use parking_lot::Mutex;
use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use tauri::ipc::Channel;

use super::{ActiveSession, CreateSessionConfig, SessionEvent, SessionInfo, SessionKind};

/// 跨平台本地 PTY 会话实现（macOS / Linux / Windows ConPTY）
pub struct LocalPtySession {
    master: Mutex<Box<dyn MasterPty + Send>>,
    writer: Mutex<Box<dyn Write + Send>>,
    child: Arc<Mutex<Box<dyn Child + Send + Sync>>>,
    pid: Option<u32>,
    initial_cwd: String,
    closed: Arc<AtomicBool>,
}

/// 探测当前操作系统的默认 Shell
pub fn detect_default_shell() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(comspec) = std::env::var("COMSPEC") {
            // 优先使用 PowerShell 7 或 Windows PowerShell
            for candidate in ["pwsh.exe", "powershell.exe"] {
                if std::process::Command::new("where")
                    .arg(candidate)
                    .output()
                    .map(|o| o.status.success())
                    .unwrap_or(false)
                {
                    return candidate.to_string();
                }
            }
            return comspec;
        }
        "powershell.exe".to_string()
    }

    #[cfg(not(target_os = "windows"))]
    {
        std::env::var("SHELL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| {
                if cfg!(target_os = "macos") {
                    "/bin/zsh".to_string()
                } else {
                    "/bin/bash".to_string()
                }
            })
    }
}

/// 解析默认工作目录（回退到用户主目录）
pub fn resolve_default_cwd(requested: Option<&str>) -> PathBuf {
    if let Some(raw) = requested {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            let expanded = if let Some(rest) = trimmed.strip_prefix("~/") {
                dirs::home_dir()
                    .map(|h| h.join(rest))
                    .unwrap_or_else(|| PathBuf::from(trimmed))
            } else if trimmed == "~" {
                dirs::home_dir().unwrap_or_else(|| PathBuf::from("."))
            } else {
                PathBuf::from(trimmed)
            };

            if expanded.is_dir() {
                return expanded;
            }
        }
    }

    dirs::home_dir()
        .or_else(|| std::env::current_dir().ok())
        .unwrap_or_else(|| PathBuf::from("."))
}

/// 从 Shell 路径提取简短显示名（例如 /bin/zsh -> zsh）
fn shell_display_name(shell: &str) -> String {
    std::path::Path::new(shell)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or(shell)
        .to_string()
}

impl LocalPtySession {
    pub fn spawn(
        id: String,
        config: CreateSessionConfig,
        channel: Channel<SessionEvent>,
    ) -> Result<(Self, SessionInfo), String> {
        let pty_system = native_pty_system();
        let cols = config.cols.max(20);
        let rows = config.rows.max(5);

        let pair = pty_system
            .openpty(PtySize {
                rows,
                cols,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| format!("创建 PTY 失败: {e}"))?;

        let shell = config
            .shell
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(detect_default_shell);
        let cwd = resolve_default_cwd(config.cwd.as_deref());

        let mut cmd = CommandBuilder::new(&shell);
        cmd.cwd(&cwd);

        // macOS / Linux 下以登录 Shell 启动，确保用户的 ~/.zshrc / ~/.bash_profile 及 PATH 正常加载
        #[cfg(not(target_os = "windows"))]
        {
            let name = shell_display_name(&shell);
            if matches!(name.as_str(), "zsh" | "bash" | "fish" | "sh") {
                cmd.arg("-l");
            }
        }

        // 注入标准现代终端能力环境变量
        cmd.env("TERM", "xterm-256color");
        cmd.env("COLORTERM", "truecolor");
        cmd.env("TERM_PROGRAM", "NexoTerm");
        cmd.env("TERM_PROGRAM_VERSION", env!("CARGO_PKG_VERSION"));
        #[cfg(target_os = "macos")]
        {
            if std::env::var("LANG").is_err() {
                cmd.env("LANG", "zh_CN.UTF-8");
            }
        }

        for (k, v) in config.env {
            cmd.env(k, v);
        }

        let child = pair
            .slave
            .spawn_command(cmd)
            .map_err(|e| format!("启动 Shell ({shell}) 失败: {e}"))?;

        // 及时释放 slave 句柄，确保子进程退出时 master 读取端能正确收到 EOF
        drop(pair.slave);

        let mut reader = pair
            .master
            .try_clone_reader()
            .map_err(|e| format!("获取 PTY 读取流失败: {e}"))?;
        let writer = pair
            .master
            .take_writer()
            .map_err(|e| format!("获取 PTY 写入流失败: {e}"))?;

        let pid = child.process_id();
        let child_arc: Arc<Mutex<Box<dyn Child + Send + Sync>>> = Arc::new(Mutex::new(child));
        let closed = Arc::new(AtomicBool::new(false));

        let child_for_thread = Arc::clone(&child_arc);
        let closed_for_thread = Arc::clone(&closed);

        // 后台流式读取 PTY 输出并通过 Tauri Channel 发送原始字节
        thread::spawn(move || {
            let mut buf = [0u8; 16 * 1024];
            loop {
                match reader.read(&mut buf) {
                    Ok(0) => break,
                    Ok(n) => {
                        if closed_for_thread.load(Ordering::Relaxed) {
                            break;
                        }
                        if channel
                            .send(SessionEvent::Output {
                                bytes: buf[..n].to_vec(),
                            })
                            .is_err()
                        {
                            break;
                        }
                    }
                    Err(err) => {
                        if !closed_for_thread.load(Ordering::Relaxed) {
                            let _ = channel.send(SessionEvent::Error {
                                message: format!("读取终端输出异常: {err}"),
                            });
                        }
                        break;
                    }
                }
            }

            // 等待子进程结束并回报退出码
            let exit_code = child_for_thread
                .lock()
                .wait()
                .ok()
                .map(|status| status.exit_code());

            if !closed_for_thread.load(Ordering::Relaxed) {
                let _ = channel.send(SessionEvent::Exit { code: exit_code });
            }
        });

        let initial_cwd = cwd.to_string_lossy().to_string();
        let info = SessionInfo {
            id,
            title: shell_display_name(&shell),
            shell,
            cwd: initial_cwd.clone(),
            kind: SessionKind::Local,
        };

        Ok((
            Self {
                master: Mutex::new(pair.master),
                writer: Mutex::new(writer),
                child: child_arc,
                pid,
                initial_cwd,
                closed,
            },
            info,
        ))
    }
}

impl ActiveSession for LocalPtySession {
    fn write(&self, data: &[u8]) -> Result<(), String> {
        if self.closed.load(Ordering::Relaxed) {
            return Err("会话已关闭".to_string());
        }
        let mut writer = self.writer.lock();
        writer
            .write_all(data)
            .and_then(|_| writer.flush())
            .map_err(|e| format!("写入 PTY 失败: {e}"))
    }

    fn resize(&self, cols: u16, rows: u16) -> Result<(), String> {
        if self.closed.load(Ordering::Relaxed) {
            return Ok(());
        }
        self.master
            .lock()
            .resize(PtySize {
                rows: rows.max(5),
                cols: cols.max(20),
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| format!("调整 PTY 尺寸失败: {e}"))
    }

    fn close(&self) {
        if !self.closed.swap(true, Ordering::SeqCst) {
            let _ = self.child.lock().kill();
        }
    }

    fn current_cwd(&self) -> Option<String> {
        if self.closed.load(Ordering::Relaxed) {
            return None;
        }
        let pid = self.pid?;

        #[cfg(target_os = "macos")]
        {
            if let Ok(output) = std::process::Command::new("lsof")
                .args(["-a", "-d", "cwd", "-Fn", "-p", &pid.to_string()])
                .output()
            {
                if output.status.success() {
                    let stdout = String::from_utf8_lossy(&output.stdout);
                    for line in stdout.lines() {
                        if let Some(path) = line.strip_prefix('n') {
                            if !path.is_empty() {
                                return Some(path.to_string());
                            }
                        }
                    }
                }
            }
        }

        #[cfg(target_os = "linux")]
        {
            if let Ok(path) = std::fs::read_link(format!("/proc/{pid}/cwd")) {
                return Some(path.to_string_lossy().to_string());
            }
        }

        Some(self.initial_cwd.clone())
    }
}
