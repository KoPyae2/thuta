mod fs;
mod watcher;

use fs::{
    copy_item, create_directory, create_file, delete_item, get_file_tree,
    get_properties, open_workspace, rename_item, reveal_in_explorer,
};
use watcher::{watch_directory, unwatch_directory, FsWatcher};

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
        .manage(FsWatcher(std::sync::Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            greet,
            open_workspace,
            get_file_tree,
            create_file,
            create_directory,
            rename_item,
            delete_item,
            copy_item,
            get_properties,
            reveal_in_explorer,
            watch_directory,
            unwatch_directory
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
