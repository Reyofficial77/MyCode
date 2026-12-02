use portable_pty::{native_pty_system, CommandBuilder, MasterPty, PtySize};
use std::io::{Read, Write};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};

pub struct PtySession {
    pub master: Box<dyn MasterPty + Send>,
    pub writer: Box<dyn Write + Send>,
    pub child: Box<dyn portable_pty::Child + Send>,
}

pub struct PtyState(pub Mutex<Option<PtySession>>);

fn spawn_powershell(
    app: AppHandle,
    cwd: Option<String>,
    cols: u16,
    rows: u16,
) -> Result<PtySession, String> {
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: rows.max(10),
            cols: cols.max(40),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Gagal membuka PTY: {}", e))?;

    let shell = if std::process::Command::new("pwsh.exe")
        .arg("--version")
        .output()
        .is_ok()
    {
        "pwsh.exe"
    } else {
        "powershell.exe"
    };

    let mut cmd = CommandBuilder::new(shell);
    cmd.arg("-NoLogo");
    if let Some(dir) = cwd {
        if !dir.is_empty() && std::path::Path::new(&dir).exists() {
            cmd.cwd(dir);
        }
    }

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Gagal menjalankan PowerShell: {}", e))?;

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Gagal membaca output PTY: {}", e))?;

    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("Gagal membuka input PTY: {}", e))?;

    std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let chunk = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app.emit("pty-output", chunk);
                }
                Err(_) => break,
            }
        }
    });

    Ok(PtySession {
        master: pair.master,
        writer,
        child,
    })
}

#[tauri::command]
pub fn start_terminal(
    app: AppHandle,
    pty_state: State<'_, PtyState>,
    cwd: Option<String>,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let mut guard = pty_state.0.lock().map_err(|_| "Lock error".to_string())?;
    if let Some(mut old) = guard.take() {
        let _ = old.child.kill();
    }
    let session = spawn_powershell(app, cwd, cols, rows)?;
    *guard = Some(session);
    Ok(())
}

#[tauri::command]
pub fn write_terminal(pty_state: State<'_, PtyState>, data: String) -> Result<(), String> {
    let mut guard = pty_state.0.lock().map_err(|_| "Lock error".to_string())?;
    if let Some(session) = guard.as_mut() {
        session
            .writer
            .write_all(data.as_bytes())
            .map_err(|e| format!("Gagal menulis ke terminal: {}", e))?;
        session
            .writer
            .flush()
            .map_err(|e| format!("Gagal flush terminal: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub fn resize_terminal(pty_state: State<'_, PtyState>, cols: u16, rows: u16) -> Result<(), String> {
    let guard = pty_state.0.lock().map_err(|_| "Lock error".to_string())?;
    if let Some(session) = guard.as_ref() {
        session
            .master
            .resize(PtySize {
                rows: rows.max(5),
                cols: cols.max(20),
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| format!("Gagal resize PTY: {}", e))?;
    }
    Ok(())
}
