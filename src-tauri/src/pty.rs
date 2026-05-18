use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use std::{
    collections::HashMap,
    io::{Read, Write},
    sync::Mutex,
};
use tauri::{AppHandle, Emitter, Manager};

// ─── Session record stored per terminal ID ────────────────────────────────────

pub struct PtySession {
    pub writer: Box<dyn Write + Send>,
    pub master: Box<dyn portable_pty::MasterPty + Send>,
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
/// The reader thread emits `terminal:data:<id>` events with PTY output.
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

    // Build shell command with optional working directory
    let mut cmd = default_shell();
    if let Some(ref dir) = cwd {
        cmd.cwd(dir);
    }



    let mut child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("spawn failed: {e}"))?;

    // Drop slave before reading master to avoid blocking on some platforms
    drop(pair.slave);

    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("take_writer failed: {e}"))?;

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("clone_reader failed: {e}"))?;

    let event_id = id.clone();
    let app_handle = app.clone();

    // Background reader thread → Tauri events
    std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let data = String::from_utf8_lossy(&buf[..n]).to_string();
                    let event = format!("terminal:data:{}", event_id);
                    let _ = app_handle.emit(&event, data);
                }
                Err(_) => break,
            }
        }
        let _ = child.wait();
    });

    let state = app.state::<PtyManager>();
    let mut map = state.0.lock().unwrap();
    map.insert(id, PtySession { writer, master: pair.master });

    Ok(())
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
    // Guard: a zero-dimension resize (from fitAddon firing before layout
    // commits) would corrupt the PTY line discipline on some platforms.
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

/// Kill and remove a PTY session (called when a terminal pane is closed).
#[tauri::command]
pub fn kill_terminal(id: String, app: AppHandle) -> Result<(), String> {
    let state = app.state::<PtyManager>();
    let mut map = state.0.lock().unwrap();
    map.remove(&id);
    Ok(())
}
