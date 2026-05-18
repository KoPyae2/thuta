use portable_pty::{CommandBuilder, PtySize};
use std::{
    collections::{HashMap, VecDeque},
    io::{Read, Write},
    sync::{Arc, Mutex},
};
use tauri::{AppHandle, Emitter, Manager};

// ─── How much scrollback to keep in Rust (bytes) ─────────────────────────────
// 256 KB is enough for ~2000 typical terminal lines and negligible in RAM.
const MAX_BUFFER_BYTES: usize = 256 * 1024;

// ─── Session record stored per terminal ID ────────────────────────────────────

pub struct PtySession {
    pub writer: Box<dyn Write + Send>,
    pub master: Box<dyn portable_pty::MasterPty + Send>,
    /// Rolling scrollback buffer — fed from the reader thread.
    /// Shared with the reader thread via Arc<Mutex<…>>.
    pub buffer: Arc<Mutex<VecDeque<u8>>>,
}

// ─── Managed state ────────────────────────────────────────────────────────────

pub struct PtyManager(pub Mutex<HashMap<String, PtySession>>);

impl PtyManager {
    pub fn new() -> Self {
        PtyManager(Mutex::new(HashMap::new()))
    }
}

// ─── Helper: pick the right shell ────────────────────────────────────────────

fn default_shell() -> CommandBuilder {
    #[cfg(target_os = "windows")]
    {
        let mut cmd = CommandBuilder::new("powershell.exe");
        cmd.arg("-NoLogo");
        cmd
    }
    #[cfg(target_os = "macos")]
    {
        CommandBuilder::new("/bin/zsh")
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        CommandBuilder::new("/bin/bash")
    }
}

// ─── Commands ────────────────────────────────────────────────────────────────

/// Spawn a shell starting at `cwd` (the workspace path).
/// The reader thread emits `terminal:data:<id>` events with PTY output
/// AND stores output into a rolling scrollback buffer so the frontend can
/// restore history when a terminal panel remounts after a workspace switch.
#[tauri::command]
pub fn spawn_terminal(
    id: String,
    cwd: Option<String>,
    cols: u16,
    rows: u16,
    app: AppHandle,
) -> Result<(), String> {
    let pair = portable_pty::native_pty_system()
        .openpty(PtySize {
            rows,
            cols,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("openpty failed: {e}"))?;

    let mut cmd = default_shell();
    if let Some(ref dir) = cwd {
        cmd.cwd(dir);
    }

    let mut child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("spawn failed: {e}"))?;

    drop(pair.slave);

    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("take_writer failed: {e}"))?;

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("clone_reader failed: {e}"))?;

    // Shared rolling scrollback buffer (reader thread writes, commands read)
    let buffer: Arc<Mutex<VecDeque<u8>>> = Arc::new(Mutex::new(VecDeque::new()));
    let reader_buf = Arc::clone(&buffer);

    let event_id   = id.clone();
    let app_handle = app.clone();

    // Background reader thread — emits Tauri events AND fills scrollback buffer.
    // This thread keeps running regardless of whether the frontend is currently
    // rendering this terminal (workspace switch just hides the UI, not the PTY).
    std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let data = String::from_utf8_lossy(&buf[..n]).to_string();

                    // 1. Emit to any active frontend listeners
                    let event = format!("terminal:data:{}", event_id);
                    let _ = app_handle.emit(&event, &data);

                    // 2. Append to the rolling scrollback buffer
                    if let Ok(mut rb) = reader_buf.lock() {
                        rb.extend(data.as_bytes());
                        // Trim front if we exceed the cap
                        while rb.len() > MAX_BUFFER_BYTES {
                            rb.pop_front();
                        }
                    }
                }
                Err(_) => break,
            }
        }
        let _ = child.wait();
    });

    let state = app.state::<PtyManager>();
    let mut map = state.0.lock().unwrap();
    map.insert(id, PtySession { writer, master: pair.master, buffer });

    Ok(())
}

/// Return the full scrollback buffer for a terminal as a UTF-8 string.
/// Returns an error if the PTY does not exist, so the frontend knows it needs to respawn it.
#[tauri::command]
pub fn get_pty_buffer(id: String, app: AppHandle) -> Result<String, String> {
    let state = app.state::<PtyManager>();
    let map   = state.0.lock().unwrap();
    if let Some(session) = map.get(&id) {
        let rb   = session.buffer.lock().unwrap();
        let bytes: Vec<u8> = rb.iter().copied().collect();
        Ok(String::from_utf8_lossy(&bytes).to_string())
    } else {
        Err("PTY_NOT_FOUND".to_string())
    }
}

/// Send user keystrokes / paste data to the PTY.
#[tauri::command]
pub fn write_to_pty(id: String, data: String, app: AppHandle) -> Result<(), String> {
    let state = app.state::<PtyManager>();
    let mut map = state.0.lock().unwrap();
    if let Some(session) = map.get_mut(&id) {
        session.writer.write_all(data.as_bytes())
            .map_err(|e| format!("write failed: {e}"))?;
        session.writer.flush()
            .map_err(|e| format!("flush failed: {e}"))?;
        Ok(())
    } else {
        Err(format!("no PTY session for id: {id}"))
    }
}

/// Resize the PTY — called only from xterm's onResize callback.
#[tauri::command]
pub fn resize_pty(id: String, cols: u16, rows: u16, app: AppHandle) -> Result<(), String> {
    if cols == 0 || rows == 0 {
        return Ok(());
    }
    let state = app.state::<PtyManager>();
    let mut map = state.0.lock().unwrap();
    if let Some(session) = map.get_mut(&id) {
        session.master.resize(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 })
            .map_err(|e| format!("resize failed: {e}"))?;
        Ok(())
    } else {
        Err(format!("no PTY session for id: {id}"))
    }
}

/// Kill and remove a PTY session.
/// Called ONLY when the user explicitly closes a terminal pane — NOT on
/// workspace switches (those just hide the panel, they don't kill the PTY).
#[tauri::command]
pub fn kill_terminal(id: String, app: AppHandle) -> Result<(), String> {
    let state = app.state::<PtyManager>();
    let mut map = state.0.lock().unwrap();
    map.remove(&id);
    Ok(())
}
