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

#[tauri::command]
pub fn rename_item(old_path: &str, new_path: &str) -> Result<(), String> {
    if !Path::new(old_path).exists() {
        return Err(format!("Source does not exist: {}", old_path));
    }
    if Path::new(new_path).exists() {
        return Err(format!("Target already exists: {}", new_path));
    }
    fs::rename(old_path, new_path).map_err(|e| format!("Failed to rename: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn delete_item(path: &str, is_folder: bool) -> Result<(), String> {
    if !Path::new(path).exists() {
        return Err(format!("Path does not exist: {}", path));
    }
    if is_folder {
        fs::remove_dir_all(path)
            .map_err(|e| format!("Failed to delete directory: {}", e))?;
    } else {
        fs::remove_file(path).map_err(|e| format!("Failed to delete file: {}", e))?;
    }
    Ok(())
}

fn copy_dir_recursive(src: &Path, dest: &Path) -> Result<(), String> {
    fs::create_dir_all(dest)
        .map_err(|e| format!("Failed to create directory: {}", e))?;
    let entries =
        fs::read_dir(src).map_err(|e| format!("Failed to read directory: {}", e))?;
    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
        let src_path = entry.path();
        let dest_path = dest.join(entry.file_name());
        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dest_path)?;
        } else {
            fs::copy(&src_path, &dest_path)
                .map_err(|e| format!("Failed to copy file: {}", e))?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn copy_item(src: &str, dest: &str) -> Result<(), String> {
    let src_path = Path::new(src);
    let dest_path = Path::new(dest);
    if !src_path.exists() {
        return Err(format!("Source does not exist: {}", src));
    }
    if src_path.is_dir() {
        copy_dir_recursive(src_path, dest_path)?;
    } else {
        if let Some(parent) = dest_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent: {}", e))?;
        }
        fs::copy(src_path, dest_path).map_err(|e| format!("Failed to copy file: {}", e))?;
    }
    Ok(())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileProperties {
    pub size: u64,
    pub created: String,
    pub modified: String,
}

#[tauri::command]
pub fn get_properties(path: &str) -> Result<FileProperties, String> {
    let meta =
        fs::metadata(path).map_err(|e| format!("Failed to read metadata: {}", e))?;
    let created = meta
        .created()
        .ok()
        .and_then(|t| {
            t.duration_since(std::time::UNIX_EPOCH)
                .ok()
                .map(|d| d.as_secs())
        })
        .map(|s| format_timestamp(s))
        .unwrap_or_else(|| "Unknown".to_string());

    let modified = meta
        .modified()
        .ok()
        .and_then(|t| {
            t.duration_since(std::time::UNIX_EPOCH)
                .ok()
                .map(|d| d.as_secs())
        })
        .map(|s| format_timestamp(s))
        .unwrap_or_else(|| "Unknown".to_string());

    Ok(FileProperties {
        size: meta.len(),
        created,
        modified,
    })
}

fn format_timestamp(secs: u64) -> String {
    let datetime = chrono::DateTime::from_timestamp(secs as i64, 0);
    match datetime {
        Some(dt) => dt.format("%Y-%m-%d %H:%M:%S").to_string(),
        None => "Unknown".to_string(),
    }
}

#[tauri::command]
pub fn read_file_content(path: &str) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| format!("Failed to read file: {}", e))
}

#[tauri::command]
pub fn write_file_content(path: &str, content: &str) -> Result<(), String> {
    fs::write(path, content).map_err(|e| format!("Failed to write file: {}", e))
}

#[tauri::command]
pub fn reveal_in_explorer(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let win_path = path.replace('/', "\\");
        std::process::Command::new("explorer")
            .args(["/select,", &win_path])
            .spawn()
            .map_err(|e| format!("Failed to open explorer: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", path])
            .spawn()
            .map_err(|e| format!("Failed to open finder: {}", e))?;
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        if let Some(parent) = Path::new(path).parent() {
            std::process::Command::new("xdg-open")
                .arg(parent)
                .spawn()
                .map_err(|e| format!("Failed to open file manager: {}", e))?;
        }
    }
    Ok(())
}
