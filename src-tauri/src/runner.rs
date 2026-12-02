use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use std::time::Instant;
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::Command;
use tokio::sync::Mutex;

pub struct RunnerState {
    pub active_pid: Arc<Mutex<Option<u32>>>,
}

impl Default for RunnerState {
    fn default() -> Self {
        Self {
            active_pid: Arc::new(Mutex::new(None)),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OutputLogEvent {
    pub stream: String, // "stdout" | "stderr" | "system"
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrettierResult {
    pub formatted: Option<String>,
    pub used_local: bool,
    pub ignored: bool,
    pub error: Option<String>,
}

fn resolve_command(file_path: &Path, workspace_root: &Path) -> Result<(String, Vec<String>, PathBuf), String> {
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    let file_str = file_path.to_string_lossy().to_string();

    match ext.as_str() {
        "py" => Ok(("python".to_string(), vec![file_str], workspace_root.to_path_buf())),
        "js" | "mjs" | "cjs" => Ok(("node".to_string(), vec![file_str], workspace_root.to_path_buf())),
        "ts" | "tsx" => Ok((
            "node".to_string(),
            vec!["--experimental-strip-types".to_string(), file_str],
            workspace_root.to_path_buf(),
        )),
        "ps1" => Ok((
            "powershell.exe".to_string(),
            vec!["-ExecutionPolicy".to_string(), "Bypass".to_string(), "-File".to_string(), file_str],
            workspace_root.to_path_buf(),
        )),
        "rs" => {
            if workspace_root.join("Cargo.toml").exists() {
                Ok(("cargo".to_string(), vec!["run".to_string()], workspace_root.to_path_buf()))
            } else if workspace_root.join("src-tauri").join("Cargo.toml").exists() {
                Ok((
                    "cargo".to_string(),
                    vec!["run".to_string()],
                    workspace_root.join("src-tauri"),
                ))
            } else {
                Err("File .rs membutuhkan Cargo.toml di workspace untuk dijalankan via cargo run.".to_string())
            }
        }
        _ => Err(format!(
            "Interpreter tidak tersedia untuk ekstensi '.{}'. Bahasa yang didukung: .py, .js, .ts, .rs, .ps1.",
            ext
        )),
    }
}

#[tauri::command]
pub async fn run_code_file(
    app: AppHandle,
    runner_state: State<'_, RunnerState>,
    file_path: String,
    workspace_root: String,
) -> Result<i32, String> {
    let path = PathBuf::from(&file_path);
    let root = PathBuf::from(&workspace_root);
    let (program, args, cwd) = resolve_command(&path, &root)?;

    let _ = app.emit(
        "output-log",
        OutputLogEvent {
            stream: "system".to_string(),
            text: format!("[Run] {} {}\n", program, args.join(" ")),
        },
    );

    let start = Instant::now();
    let mut child = Command::new(&program)
        .args(&args)
        .current_dir(&cwd)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| {
            format!(
                "Gagal menjalankan '{}': {}. Pastikan runtime terpasang dan tersedia di PATH.",
                program, e
            )
        })?;

    if let Some(pid) = child.id() {
        let mut guard = runner_state.active_pid.lock().await;
        *guard = Some(pid);
    }

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let app_out = app.clone();
    let out_task = tokio::spawn(async move {
        if let Some(out) = stdout {
            let mut lines = BufReader::new(out).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let _ = app_out.emit(
                    "output-log",
                    OutputLogEvent {
                        stream: "stdout".to_string(),
                        text: format!("{}\n", line),
                    },
                );
            }
        }
    });

    let app_err = app.clone();
    let err_task = tokio::spawn(async move {
        if let Some(err) = stderr {
            let mut lines = BufReader::new(err).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let _ = app_err.emit(
                    "output-log",
                    OutputLogEvent {
                        stream: "stderr".to_string(),
                        text: format!("{}\n", line),
                    },
                );
            }
        }
    });

    let status = child
        .wait()
        .await
        .map_err(|e| format!("Proses terhenti: {}", e))?;
    let _ = tokio::join!(out_task, err_task);

    {
        let mut guard = runner_state.active_pid.lock().await;
        *guard = None;
    }

    let code = status.code().unwrap_or(-1);
    let elapsed_ms = start.elapsed().as_millis();
    let _ = app.emit(
        "output-log",
        OutputLogEvent {
            stream: "system".to_string(),
            text: format!("[Done] Exit code: {} ({} ms)\n", code, elapsed_ms),
        },
    );

    Ok(code)
}

#[tauri::command]
pub async fn stop_code_file(runner_state: State<'_, RunnerState>) -> Result<(), String> {
    let pid_opt = {
        let mut guard = runner_state.active_pid.lock().await;
        guard.take()
    };
    if let Some(pid) = pid_opt {
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .output()
            .await;
    }
    Ok(())
}

#[tauri::command]
pub async fn format_with_local_prettier(
    file_path: String,
    content: String,
    workspace_root: String,
) -> Result<PrettierResult, String> {
    let root = PathBuf::from(&workspace_root);
    let local_bin = root.join("node_modules").join(".bin").join("prettier.cmd");
    if !local_bin.exists() {
        return Ok(PrettierResult {
            formatted: None,
            used_local: false,
            ignored: false,
            error: None,
        });
    }

    // Check .prettierignore via prettier --file-info
    let info_out = Command::new(&local_bin)
        .args(["--file-info", &file_path])
        .current_dir(&root)
        .output()
        .await;

    if let Ok(out) = info_out {
        if out.status.success() {
            if let Ok(json) = serde_json::from_slice::<serde_json::Value>(&out.stdout) {
                if json.get("ignored").and_then(|v| v.as_bool()).unwrap_or(false) {
                    return Ok(PrettierResult {
                        formatted: Some(content),
                        used_local: true,
                        ignored: true,
                        error: None,
                    });
                }
            }
        }
    }

    let mut child = Command::new(&local_bin)
        .args(["--stdin-filepath", &file_path])
        .current_dir(&root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Gagal menjalankan Prettier lokal: {}", e))?;

    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(content.as_bytes()).await;
    }

    let output = child
        .wait_with_output()
        .await
        .map_err(|e| format!("Prettier gagal: {}", e))?;

    if output.status.success() {
        Ok(PrettierResult {
            formatted: Some(String::from_utf8_lossy(&output.stdout).to_string()),
            used_local: true,
            ignored: false,
            error: None,
        })
    } else {
        Ok(PrettierResult {
            formatted: None,
            used_local: true,
            ignored: false,
            error: Some(String::from_utf8_lossy(&output.stderr).trim().to_string()),
        })
    }
}
