use serde::Serialize;
use tauri::{ipc::Channel, AppHandle, State};

use crate::editor::{self, EditorDiskFile, EditorSessionState};
use crate::fs_manager::{
    self, DirectoryListing, FilePreviewResult, PasteResult, QuickLocation,
};
use crate::session::{
    local::detect_default_shell, CreateSessionConfig, SessionEvent, SessionInfo, SessionManager,
};
use crate::settings::{self, AppSettings};
use crate::tools::{
    self, BinLookupResult, DnsTlsReport, ExchangeRatesResult, ExitIpProbe, IpPurityReport,
    ListeningPortItem, WhoisLookupResult,
};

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

#[tauri::command]
pub async fn lookup_whois(domain: String) -> Result<WhoisLookupResult, String> {
    tools::lookup_whois(&domain).await
}

#[tauri::command]
pub async fn fetch_exchange_rates(
    base: Option<String>,
    force_refresh: Option<bool>,
) -> Result<ExchangeRatesResult, String> {
    tools::fetch_exchange_rates(base.as_deref(), force_refresh.unwrap_or(false)).await
}

#[tauri::command]
pub async fn list_listening_ports() -> Result<Vec<ListeningPortItem>, String> {
    tools::list_listening_ports().await
}

#[tauri::command]
pub async fn kill_local_process(pid: u32, force: Option<bool>) -> Result<String, String> {
    tools::kill_local_process(pid, force.unwrap_or(false)).await
}

#[tauri::command]
pub async fn inspect_dns_tls(domain: String) -> Result<DnsTlsReport, String> {
    tools::inspect_dns_tls(&domain).await
}

#[tauri::command]
pub fn get_session_cwd(state: State<'_, SessionManager>, session_id: String) -> Option<String> {
    state.current_cwd(&session_id)
}

#[tauri::command]
pub fn get_quick_locations() -> Vec<QuickLocation> {
    fs_manager::get_quick_locations()
}

#[tauri::command]
pub fn list_directory(path: Option<String>, show_hidden: bool) -> Result<DirectoryListing, String> {
    fs_manager::list_directory(path.as_deref(), show_hidden)
}

#[tauri::command]
pub fn read_file_preview(path: String) -> Result<FilePreviewResult, String> {
    fs_manager::read_file_preview(&path)
}

#[tauri::command]
pub fn create_directory(parent: String, name: String) -> Result<String, String> {
    fs_manager::create_directory(&parent, &name)
}

#[tauri::command]
pub fn rename_entry(path: String, new_name: String) -> Result<String, String> {
    fs_manager::rename_entry(&path, &new_name)
}

#[tauri::command]
pub fn trash_entry(path: String) -> Result<(), String> {
    fs_manager::trash_entry(&path)
}

#[tauri::command]
pub fn reveal_in_os(path: String) -> Result<(), String> {
    fs_manager::reveal_in_os(&path)
}

#[tauri::command]
pub fn open_with_default_app(path: String) -> Result<(), String> {
    fs_manager::open_with_default_app(&path)
}

#[tauri::command]
pub async fn copy_files_to_clipboard(paths: Vec<String>) -> Result<(), String> {
    tokio::task::spawn_blocking(move || fs_manager::copy_files_to_clipboard(&paths))
        .await
        .map_err(|e| format!("复制文件任务异常: {e}"))?
}

#[tauri::command]
pub async fn get_clipboard_files() -> Vec<String> {
    tokio::task::spawn_blocking(fs_manager::get_clipboard_files)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub async fn paste_entries(
    target_dir: String,
    sources: Option<Vec<String>>,
    mode: String,
) -> Result<PasteResult, String> {
    tokio::task::spawn_blocking(move || fs_manager::paste_entries(&target_dir, sources, &mode))
        .await
        .map_err(|e| format!("粘贴文件任务异常: {e}"))?
}

#[tauri::command]
pub fn load_editor_session(app: AppHandle) -> Result<EditorSessionState, String> {
    editor::load_session(&app)
}

#[tauri::command]
pub fn save_editor_session(app: AppHandle, state: EditorSessionState) -> Result<(), String> {
    editor::save_session(&app, &state)
}

#[tauri::command]
pub fn read_editor_file(path: String) -> Result<EditorDiskFile, String> {
    editor::read_disk_file(&path)
}

#[tauri::command]
pub fn write_editor_file(path: String, content: String) -> Result<String, String> {
    editor::write_disk_file(&path, &content)
}
