use serde::{Deserialize, Serialize};
use tokio::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitFileStatus {
    pub path: String,
    pub status: String, // "M" | "A" | "D" | "U" | "R"
    pub staged: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusSummary {
    pub is_repo: bool,
    pub branch: String,
    pub staged: Vec<GitFileStatus>,
    pub changes: Vec<GitFileStatus>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitDiffResult {
    pub file_path: String,
    pub diff: String,
}

async fn run_git(workspace_root: &str, args: &[&str]) -> Result<String, String> {
    let out = Command::new("git")
        .args(args)
        .current_dir(workspace_root)
        .output()
        .await
        .map_err(|e| format!("Git CLI tidak ditemukan atau gagal dijalankan: {}", e))?;

    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).to_string())
    } else {
        let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
        let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
        Err(if !stderr.is_empty() { stderr } else { stdout })
    }
}

#[tauri::command]
pub async fn git_status(workspace_root: String) -> Result<GitStatusSummary, String> {
    let check = Command::new("git")
        .args(["rev-parse", "--is-inside-work-tree"])
        .current_dir(&workspace_root)
        .output()
        .await;

    let Ok(out) = check else {
        return Ok(GitStatusSummary {
            is_repo: false,
            branch: String::new(),
            staged: vec![],
            changes: vec![],
        });
    };

    if !out.status.success() {
        return Ok(GitStatusSummary {
            is_repo: false,
            branch: String::new(),
            staged: vec![],
            changes: vec![],
        });
    }

    let raw = run_git(&workspace_root, &["status", "--porcelain=v1", "-b"]).await?;
    let mut branch = "main".to_string();
    let mut staged = Vec::new();
    let mut changes = Vec::new();

    for line in raw.lines() {
        if let Some(rest) = line.strip_prefix("## ") {
            let b = rest.split("...").next().unwrap_or(rest).trim();
            if let Some(stripped) = b.strip_prefix("No commits yet on ") {
                branch = stripped.to_string();
            } else if !b.is_empty() {
                branch = b.to_string();
            }
            continue;
        }
        if line.len() < 4 {
            continue;
        }
        let bytes = line.as_bytes();
        let x = bytes[0] as char;
        let y = bytes[1] as char;
        let path = line[3..].trim().trim_matches('"').to_string();

        if x == '?' && y == '?' {
            changes.push(GitFileStatus {
                path,
                status: "U".to_string(),
                staged: false,
            });
            continue;
        }

        if x != ' ' && x != '?' {
            staged.push(GitFileStatus {
                path: path.clone(),
                status: x.to_string(),
                staged: true,
            });
        }
        if y != ' ' && y != '?' {
            changes.push(GitFileStatus {
                path,
                status: y.to_string(),
                staged: false,
            });
        }
    }

    Ok(GitStatusSummary {
        is_repo: true,
        branch,
        staged,
        changes,
    })
}

#[tauri::command]
pub async fn git_init_repo(workspace_root: String) -> Result<String, String> {
    run_git(&workspace_root, &["init"]).await
}

#[tauri::command]
pub async fn git_stage_file(workspace_root: String, file_path: String) -> Result<(), String> {
    run_git(&workspace_root, &["add", "--", &file_path]).await?;
    Ok(())
}

#[tauri::command]
pub async fn git_unstage_file(workspace_root: String, file_path: String) -> Result<(), String> {
    let _ = run_git(&workspace_root, &["reset", "HEAD", "--", &file_path]).await;
    Ok(())
}

#[tauri::command]
pub async fn git_discard_file(workspace_root: String, file_path: String) -> Result<(), String> {
    let res = run_git(&workspace_root, &["checkout", "--", &file_path]).await;
    if res.is_err() {
        let _ = run_git(&workspace_root, &["clean", "-fd", "--", &file_path]).await;
    }
    Ok(())
}

#[tauri::command]
pub async fn git_commit(workspace_root: String, message: String) -> Result<String, String> {
    let trimmed = message.trim();
    if trimmed.is_empty() {
        return Err("Pesan commit tidak boleh kosong.".to_string());
    }
    run_git(&workspace_root, &["commit", "-m", trimmed]).await
}

#[tauri::command]
pub async fn git_diff_file(
    workspace_root: String,
    file_path: String,
    staged: bool,
) -> Result<GitDiffResult, String> {
    let args: Vec<&str> = if staged {
        vec!["diff", "--cached", "--", &file_path]
    } else {
        vec!["diff", "--", &file_path]
    };
    let diff = run_git(&workspace_root, &args).await.unwrap_or_default();
    Ok(GitDiffResult { file_path, diff })
}

#[tauri::command]
pub async fn git_list_branches(workspace_root: String) -> Result<Vec<String>, String> {
    let out = run_git(&workspace_root, &["branch", "--format=%(refname:short)"]).await?;
    Ok(out
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect())
}

#[tauri::command]
pub async fn git_checkout_branch(
    workspace_root: String,
    branch: String,
    create_new: bool,
) -> Result<String, String> {
    let trimmed = branch.trim();
    if trimmed.is_empty() {
        return Err("Nama branch tidak boleh kosong.".to_string());
    }
    if create_new {
        run_git(&workspace_root, &["checkout", "-b", trimmed]).await
    } else {
        run_git(&workspace_root, &["checkout", trimmed]).await
    }
}

#[tauri::command]
pub async fn git_pull(workspace_root: String) -> Result<String, String> {
    run_git(&workspace_root, &["pull"]).await
}

#[tauri::command]
pub async fn git_push(workspace_root: String) -> Result<String, String> {
    run_git(&workspace_root, &["push"]).await
}
