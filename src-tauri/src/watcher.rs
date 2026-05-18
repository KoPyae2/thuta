use notify::{Event, EventKind, RecursiveMode, Watcher};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter};

pub struct FsWatcher(pub Mutex<Option<notify::RecommendedWatcher>>);

#[tauri::command]
pub fn watch_directory(
    path: String,
    app: AppHandle,
    state: tauri::State<'_, FsWatcher>,
) -> Result<(), String> {
    // Drop the old watcher by replacing with None
    *state.0.lock().map_err(|e| e.to_string())? = None;

    let mut watcher = notify::recommended_watcher(
        move |res: Result<Event, notify::Error>| match res {
            Ok(event) => {
                let kind = event.kind;
                let is_relevant = matches!(
                    kind,
                    EventKind::Create(_)
                        | EventKind::Remove(_)
                        | EventKind::Modify(_)
                        | EventKind::Any
                );
                if is_relevant {
                    let _ = app.emit("fs-change", ());
                }
            }
            Err(_e) => {
                // Silently ignore watcher errors
            }
        },
    )
    .map_err(|e| format!("Failed to create watcher: {}", e))?;

    watcher
        .watch(std::path::Path::new(&path), RecursiveMode::Recursive)
        .map_err(|e| format!("Failed to watch directory: {}", e))?;

    *state.0.lock().map_err(|e| e.to_string())? = Some(watcher);

    Ok(())
}

#[tauri::command]
pub fn unwatch_directory(state: tauri::State<'_, FsWatcher>) -> Result<(), String> {
    *state.0.lock().map_err(|e| e.to_string())? = None;
    Ok(())
}
