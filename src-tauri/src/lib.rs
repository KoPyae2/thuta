mod fs;
mod pty;

use fs::{
    copy_item, create_directory, create_file, delete_item, get_file_tree,
    get_properties, open_workspace, read_file_content, rename_item,
    reveal_in_explorer, write_file_content,
};
use pty::{get_pty_buffer, kill_terminal, resize_pty, spawn_terminal, write_to_pty, PtyManager};

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        // Register the PTY session manager as Tauri managed state
        .manage(PtyManager::new())
        .invoke_handler(tauri::generate_handler![
            greet,
            // File system
            open_workspace,
            get_file_tree,
            create_file,
            create_directory,
            rename_item,
            delete_item,
            copy_item,
            get_properties,
            reveal_in_explorer,
            read_file_content,
            write_file_content,
            // PTY
            spawn_terminal,
            get_pty_buffer,
            write_to_pty,
            resize_pty,
            kill_terminal
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
