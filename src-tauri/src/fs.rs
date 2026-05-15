use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::sync::mpsc;

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<FileEntry>>,
    pub loaded: bool,
    pub expanded: bool,
}

#[tauri::command]
pub async fn open_workspace(app: tauri::AppHandle) -> Result<String, String> {
    use tauri_plugin_dialog::DialogExt;

    let (tx, rx) = mpsc::channel();

    app.dialog()
        .file()
        .pick_folder(move |path| {
            let _ = tx.send(path);
        });

    rx.recv()
        .map_err(|_| "Dialog cancelled".to_string())?
        .map(|p| p.to_string())
        .ok_or_else(|| "No folder selected".to_string())
}

fn should_skip(name: &str) -> bool {
    name == "." || name == ".."
}

#[tauri::command]
pub fn get_file_tree(path: &str) -> Result<Vec<FileEntry>, String> {
    let entries =
        fs::read_dir(path).map_err(|e| format!("Failed to read directory: {}", e))?;

    let mut result = Vec::new();

    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
        let file_name = entry.file_name();
        let name = file_name.to_string_lossy().to_string();

        if should_skip(&name) {
            continue;
        }

        let file_type = entry
            .file_type()
            .map_err(|e| format!("Failed to get file type: {}", e))?;
        let path_str = entry.path().to_string_lossy().replace('\\', "/");

        result.push(FileEntry {
            name,
            path: path_str,
            is_dir: file_type.is_dir(),
            children: None,
            loaded: false,
            expanded: false,
        });
    }

    result.sort_by(|a, b| {
        if a.is_dir != b.is_dir {
            b.is_dir.cmp(&a.is_dir)
        } else {
            a.name.to_lowercase().cmp(&b.name.to_lowercase())
        }
    });

    Ok(result)
}

#[tauri::command]
pub fn create_file(path: &str) -> Result<(), String> {
    if Path::new(path).exists() {
        return Err(format!("File already exists: {}", path));
    }
    if let Some(parent) = Path::new(path).parent() {
        if !parent.exists() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent directories: {}", e))?;
        }
    }
    fs::File::create(path).map_err(|e| format!("Failed to create file: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn create_directory(path: &str) -> Result<(), String> {
    if Path::new(path).exists() {
        return Err(format!("Directory already exists: {}", path));
    }
    fs::create_dir_all(path).map_err(|e| format!("Failed to create directory: {}", e))?;
    Ok(())
}
