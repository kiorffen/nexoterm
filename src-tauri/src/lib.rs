mod commands;
mod editor;
mod fs_manager;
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
            commands::get_session_cwd,
            commands::load_settings,
            commands::save_settings,
            commands::lookup_bin,
            commands::probe_exit_ips,
            commands::inspect_ip_purity,
            commands::lookup_whois,
            commands::fetch_exchange_rates,
            commands::list_listening_ports,
            commands::kill_local_process,
            commands::inspect_dns_tls,
            commands::get_quick_locations,
            commands::list_directory,
            commands::read_file_preview,
            commands::create_directory,
            commands::rename_entry,
            commands::trash_entry,
            commands::reveal_in_os,
            commands::open_with_default_app,
            commands::copy_files_to_clipboard,
            commands::get_clipboard_files,
            commands::paste_entries,
            commands::load_editor_session,
            commands::save_editor_session,
            commands::read_editor_file,
            commands::write_editor_file,
        ])
        .run(tauri::generate_context!())
        .expect("启动 NexoTerm 应用时发生错误");
}
