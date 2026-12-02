use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tokio::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticItem {
    pub file_path: String,
    pub line: usize,
    pub column: usize,
    pub severity: String, // "error" | "warning" | "info"
    pub message: String,
    pub source: String,
}

#[tauri::command]
pub async fn run_diagnostics(
    file_path: String,
    content: String,
    workspace_root: String,
) -> Result<Vec<DiagnosticItem>, String> {
    let path = PathBuf::from(&file_path);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    let mut results = Vec::new();

    match ext.as_str() {
        "json" => {
            if let Err(err) = serde_json::from_str::<serde_json::Value>(&content) {
                results.push(DiagnosticItem {
                    file_path,
                    line: err.line().max(1),
                    column: err.column().max(1),
                    severity: "error".to_string(),
                    message: format!("JSON syntax error: {}", err),
                    source: "json".to_string(),
                });
            }
        }
        "py" => {
            let script = "import sys, ast\ntry:\n ast.parse(sys.stdin.read())\nexcept SyntaxError as e:\n print(f'{e.lineno or 1}:{e.offset or 1}:{e.msg}')\n sys.exit(1)";
            let mut child = match Command::new("python")
                .args(["-c", script])
                .stdin(std::process::Stdio::piped())
                .stdout(std::process::Stdio::piped())
                .stderr(std::process::Stdio::piped())
                .spawn()
            {
                Ok(c) => c,
                Err(_) => return Ok(results),
            };
            if let Some(mut stdin) = child.stdin.take() {
                use tokio::io::AsyncWriteExt;
                let _ = stdin.write_all(content.as_bytes()).await;
            }
            if let Ok(out) = child.wait_with_output().await {
                if !out.status.success() {
                    let msg = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    let parts: Vec<&str> = msg.splitn(3, ':').collect();
                    if parts.len() == 3 {
                        results.push(DiagnosticItem {
                            file_path,
                            line: parts[0].parse().unwrap_or(1),
                            column: parts[1].parse().unwrap_or(1),
                            severity: "error".to_string(),
                            message: parts[2].trim().to_string(),
                            source: "python".to_string(),
                        });
                    }
                }
            }
        }
        "rs" => {
            let root = PathBuf::from(&workspace_root);
            let cargo_dir = if root.join("Cargo.toml").exists() {
                Some(root)
            } else if root.join("src-tauri").join("Cargo.toml").exists() {
                Some(root.join("src-tauri"))
            } else {
                None
            };

            if let Some(dir) = cargo_dir {
                if let Ok(out) = Command::new("cargo")
                    .args(["check", "--message-format=json", "--quiet"])
                    .current_dir(&dir)
                    .output()
                    .await
                {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    let target_name = path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("")
                        .to_lowercase();

                    for line in stdout.lines() {
                        if let Ok(val) = serde_json::from_str::<serde_json::Value>(line) {
                            if val.get("reason").and_then(|r| r.as_str()) != Some("compiler-message") {
                                continue;
                            }
                            let Some(msg) = val.get("message") else { continue };
                            let level = msg.get("level").and_then(|l| l.as_str()).unwrap_or("info");
                            if level != "error" && level != "warning" {
                                continue;
                            }
                            let text = msg
                                .get("message")
                                .and_then(|m| m.as_str())
                                .unwrap_or("Rust diagnostic");
                            if let Some(spans) = msg.get("spans").and_then(|s| s.as_array()) {
                                for span in spans {
                                    let is_primary = span
                                        .get("is_primary")
                                        .and_then(|p| p.as_bool())
                                        .unwrap_or(false);
                                    if !is_primary {
                                        continue;
                                    }
                                    let span_file = span
                                        .get("file_name")
                                        .and_then(|f| f.as_str())
                                        .unwrap_or("")
                                        .to_lowercase();
                                    if span_file.ends_with(&target_name) {
                                        let line_num = span
                                            .get("line_start")
                                            .and_then(|l| l.as_u64())
                                            .unwrap_or(1)
                                            as usize;
                                        let col_num = span
                                            .get("column_start")
                                            .and_then(|c| c.as_u64())
                                            .unwrap_or(1)
                                            as usize;
                                        results.push(DiagnosticItem {
                                            file_path: file_path.clone(),
                                            line: line_num,
                                            column: col_num,
                                            severity: level.to_string(),
                                            message: text.to_string(),
                                            source: "rustc".to_string(),
                                        });
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        _ => {}
    }

    Ok(results)
}
