mod commands;
mod session;
mod settings;
mod tools;

use session::SessionManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(SessionManager::new())
        .invoke_handler(tauri::generate_handler![
            commands::get_system_info,
            commands::create_session,
            commands::write_session,
            commands::resize_session,
            commands::close_session,
            commands::load_settings,
            commands::save_settings,
            commands::lookup_bin,
            commands::probe_exit_ips,
            commands::inspect_ip_purity,
        ])
        .run(tauri::generate_context!())
        .expect("启动 NexoTerm 应用时发生错误");
}
