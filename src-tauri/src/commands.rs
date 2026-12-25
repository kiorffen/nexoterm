use serde::Serialize;
use tauri::{ipc::Channel, AppHandle, State};

use crate::session::{
    local::detect_default_shell, CreateSessionConfig, SessionEvent, SessionInfo, SessionManager,
};
use crate::settings::{self, AppSettings};
use crate::tools::{self, BinLookupResult, ExitIpProbe, IpPurityReport};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub platform: String,
    pub arch: String,
    pub default_shell: String,
    pub app_version: String,
}

#[tauri::command]
pub fn get_system_info() -> SystemInfo {
    SystemInfo {
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        default_shell: detect_default_shell(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

#[tauri::command]
pub fn create_session(
    state: State<'_, SessionManager>,
    config: CreateSessionConfig,
    on_event: Channel<SessionEvent>,
) -> Result<SessionInfo, String> {
    state.create_session(config, on_event)
}

#[tauri::command]
pub fn write_session(
    state: State<'_, SessionManager>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    state.write(&session_id, data.as_bytes())
}

#[tauri::command]
pub fn resize_session(
    state: State<'_, SessionManager>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    state.resize(&session_id, cols, rows)
}

#[tauri::command]
pub fn close_session(state: State<'_, SessionManager>, session_id: String) -> Result<(), String> {
    state.close(&session_id);
    Ok(())
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<AppSettings, String> {
    settings::load(&app)
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: AppSettings) -> Result<(), String> {
    settings::save(&app, &settings)
}

#[tauri::command]
pub async fn lookup_bin(bin: String) -> Result<BinLookupResult, String> {
    tools::lookup_bin(&bin).await
}

#[tauri::command]
pub async fn probe_exit_ips() -> Vec<ExitIpProbe> {
    tools::probe_exit_ips().await
}

#[tauri::command]
pub async fn inspect_ip_purity(ip: Option<String>) -> Result<IpPurityReport, String> {
    tools::inspect_ip_purity(ip.as_deref()).await
}
