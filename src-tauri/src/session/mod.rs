pub mod local;

use std::collections::HashMap;

use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use tauri::ipc::Channel;
use uuid::Uuid;

/// 会话类型枚举（预留 SSH / Docker / 串口 等后续扩展）
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SessionKind {
    Local,
}

impl Default for SessionKind {
    fn default() -> Self {
        Self::Local
    }
}

/// 创建会话时的请求参数
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSessionConfig {
    #[serde(default)]
    pub kind: SessionKind,
    pub shell: Option<String>,
    pub cwd: Option<String>,
    pub cols: u16,
    pub rows: u16,
    #[serde(default)]
    pub env: HashMap<String, String>,
}

/// 创建成功后返回给前端的会话元信息
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionInfo {
    pub id: String,
    pub title: String,
    pub shell: String,
    pub cwd: String,
    pub kind: SessionKind,
}

/// 通过 Tauri Channel 实时推送给前端的会话流事件
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "event", content = "data", rename_all = "camelCase")]
pub enum SessionEvent {
    Output { bytes: Vec<u8> },
    Exit { code: Option<u32> },
    Error { message: String },
}

/// 统一的后端会话抽象接口（后续新增 SSH / Docker / 串口 只需实现此 Trait）
pub trait ActiveSession: Send + Sync {
    fn write(&self, data: &[u8]) -> Result<(), String>;
    fn resize(&self, cols: u16, rows: u16) -> Result<(), String>;
    fn close(&self);
    /// 获取当前会话的实时工作目录（用于与文件管理器双向同步）
    fn current_cwd(&self) -> Option<String> {
        None
    }
}

/// 全局线程安全会话管理器
pub struct SessionManager {
    sessions: Mutex<HashMap<String, Box<dyn ActiveSession>>>,
}

impl SessionManager {
    pub fn new() -> Self {
        Self {
            sessions: Mutex::new(HashMap::new()),
        }
    }

    pub fn create_session(
        &self,
        config: CreateSessionConfig,
        channel: Channel<SessionEvent>,
    ) -> Result<SessionInfo, String> {
        let id = Uuid::new_v4().to_string();

        let (session, info): (Box<dyn ActiveSession>, SessionInfo) = match config.kind {
            SessionKind::Local => {
                let (local_session, info) = local::LocalPtySession::spawn(id.clone(), config, channel)?;
                (Box::new(local_session), info)
            }
        };

        self.sessions.lock().insert(id, session);
        Ok(info)
    }

    pub fn write(&self, session_id: &str, data: &[u8]) -> Result<(), String> {
        let sessions = self.sessions.lock();
        let session = sessions
            .get(session_id)
            .ok_or_else(|| format!("未找到会话: {session_id}"))?;
        session.write(data)
    }

    pub fn resize(&self, session_id: &str, cols: u16, rows: u16) -> Result<(), String> {
        let sessions = self.sessions.lock();
        let session = sessions
            .get(session_id)
            .ok_or_else(|| format!("未找到会话: {session_id}"))?;
        session.resize(cols, rows)
    }

    pub fn close(&self, session_id: &str) {
        if let Some(session) = self.sessions.lock().remove(session_id) {
            session.close();
        }
    }

    pub fn current_cwd(&self, session_id: &str) -> Option<String> {
        let sessions = self.sessions.lock();
        sessions.get(session_id).and_then(|s| s.current_cwd())
    }
}

impl Drop for SessionManager {
    fn drop(&mut self) {
        let mut sessions = self.sessions.lock();
        for (_, session) in sessions.drain() {
            session.close();
        }
    }
}
