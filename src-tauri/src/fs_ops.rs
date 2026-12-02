use directories::ProjectDirs;
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Option<Vec<FileEntry>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub font_size: u32,
    pub tab_size: u32,
    pub word_wrap: bool,
    pub format_on_save: bool,
    pub shell_path: String,
    pub theme: String,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            font_size: 13,
            tab_size: 2,
            word_wrap: false,
            format_on_save: false,
            shell_path: "powershell.exe".to_string(),
            theme: "dark-modern".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceState {
    pub recent_folders: Vec<String>,
    pub last_opened_folder: Option<String>,
    pub sidebar_width: u32,
    pub bottom_panel_height: u32,
    pub settings: AppSettings,
}

impl Default for WorkspaceState {
    fn default() -> Self {
        Self {
            recent_folders: Vec::new(),
            last_opened_folder: None,
            sidebar_width: 240,
            bottom_panel_height: 220,
            settings: AppSettings::default(),
        }
    }
}

pub struct WatcherState(pub Mutex<Option<RecommendedWatcher>>);

fn config_file_path() -> Option<PathBuf> {
    let dirs = ProjectDirs::from("com", "MyCode", "MyCode")?;
    let config_dir = dirs.config_dir();
    let _ = fs::create_dir_all(config_dir);
    Some(config_dir.join("workspace_state.json"))
}

fn validate_within_workspace(workspace_root: &str, target: &str) -> Result<PathBuf, String> {
    let root = fs::canonicalize(workspace_root)
        .map_err(|e| format!("Folder workspace tidak valid: {}", e))?;
    let target_path = PathBuf::from(target);

    if target_path.exists() {
        let canon = fs::canonicalize(&target_path)
            .map_err(|e| format!("Path tidak dapat diakses: {}", e))?;
        if !canon.starts_with(&root) {
            return Err("Akses ditolak: path berada di luar folder workspace.".to_string());
        }
        Ok(canon)
    } else {
        let parent = target_path
            .parent()
            .ok_or_else(|| "Path induk tidak valid.".to_string())?;
        let canon_parent = fs::canonicalize(parent)
            .map_err(|e| format!("Folder induk tidak valid: {}", e))?;
        if !canon_parent.starts_with(&root) {
            return Err("Akses ditolak: target berada di luar folder workspace.".to_string());
        }
        let file_name = target_path
            .file_name()
            .ok_or_else(|| "Nama file tidak valid.".to_string())?;
        Ok(canon_parent.join(file_name))
    }
}

fn should_skip_dir(name: &str) -> bool {
    matches!(
        name,
        ".git" | "node_modules" | "target" | ".next" | "dist" | "__pycache__" | ".venv"
    )
}

fn read_dir_recursive(dir: &Path, depth: usize, max_depth: usize) -> Result<Vec<FileEntry>, String> {
    let mut entries = Vec::new();
    let read_dir = fs::read_dir(dir).map_err(|e| format!("Gagal membaca direktori: {}", e))?;

    for item in read_dir.flatten() {
        let path = item.path();
        let name = item.file_name().to_string_lossy().to_string();
        let is_dir = path.is_dir();

        if is_dir && should_skip_dir(&name) {
            continue;
        }

        let children = if is_dir && depth < max_depth {
            Some(read_dir_recursive(&path, depth + 1, max_depth).unwrap_or_default())
        } else {
            None
        };

        entries.push(FileEntry {
            name,
            path: path.to_string_lossy().to_string(),
            is_dir,
            children,
        });
    }

    entries.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(entries)
}

#[tauri::command]
pub async fn read_workspace_tree(workspace_root: String) -> Result<Vec<FileEntry>, String> {
    let root = fs::canonicalize(&workspace_root)
        .map_err(|e| format!("Folder workspace tidak ditemukan: {}", e))?;
    read_dir_recursive(&root, 0, 4)
}

#[tauri::command]
pub async fn read_file_content(
    workspace_root: String,
    file_path: String,
) -> Result<String, String> {
    let valid = validate_within_workspace(&workspace_root, &file_path)?;
    tokio::fs::read_to_string(&valid)
        .await
        .map_err(|e| format!("Gagal membaca file: {}", e))
}

#[tauri::command]
pub async fn write_file_content(
    workspace_root: String,
    file_path: String,
    content: String,
) -> Result<(), String> {
    let valid = validate_within_workspace(&workspace_root, &file_path)?;
    tokio::fs::write(&valid, content)
        .await
        .map_err(|e| format!("Gagal menyimpan file: {}", e))
}

#[tauri::command]
pub async fn create_fs_entry(
    workspace_root: String,
    parent_dir: String,
    name: String,
    is_dir: bool,
) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|']) {
        return Err("Nama file atau folder tidak valid.".to_string());
    }
    let target = PathBuf::from(&parent_dir).join(trimmed);
    let valid = validate_within_workspace(&workspace_root, &target.to_string_lossy())?;
    if valid.exists() {
        return Err("File atau folder dengan nama tersebut sudah ada.".to_string());
    }
    if is_dir {
        tokio::fs::create_dir_all(&valid)
            .await
            .map_err(|e| format!("Gagal membuat folder: {}", e))?;
    } else {
        tokio::fs::write(&valid, "")
            .await
            .map_err(|e| format!("Gagal membuat file: {}", e))?;
    }
    Ok(valid.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn rename_fs_entry(
    workspace_root: String,
    old_path: String,
    new_name: String,
) -> Result<String, String> {
    let trimmed = new_name.trim();
    if trimmed.is_empty() || trimmed.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|']) {
        return Err("Nama baru tidak valid.".to_string());
    }
    let valid_old = validate_within_workspace(&workspace_root, &old_path)?;
    let parent = valid_old
        .parent()
        .ok_or_else(|| "Folder induk tidak ditemukan.".to_string())?;
    let new_path = parent.join(trimmed);
    let valid_new = validate_within_workspace(&workspace_root, &new_path.to_string_lossy())?;
    if valid_new.exists() {
        return Err("Target dengan nama tersebut sudah ada.".to_string());
    }
    tokio::fs::rename(&valid_old, &valid_new)
        .await
        .map_err(|e| format!("Gagal mengubah nama: {}", e))?;
    Ok(valid_new.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn delete_fs_entry(workspace_root: String, target_path: String) -> Result<(), String> {
    let valid = validate_within_workspace(&workspace_root, &target_path)?;
    let root = fs::canonicalize(&workspace_root)
        .map_err(|e| format!("Folder workspace tidak valid: {}", e))?;
    if valid == root {
        return Err("Tidak dapat menghapus folder root workspace.".to_string());
    }
    if valid.is_dir() {
        tokio::fs::remove_dir_all(&valid)
            .await
            .map_err(|e| format!("Gagal menghapus folder: {}", e))?;
    } else {
        tokio::fs::remove_file(&valid)
            .await
            .map_err(|e| format!("Gagal menghapus file: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub fn start_workspace_watcher(
    app: AppHandle,
    watcher_state: State<'_, WatcherState>,
    workspace_root: String,
) -> Result<(), String> {
    let root = PathBuf::from(&workspace_root);
    if !root.exists() {
        return Err("Folder workspace tidak ditemukan.".to_string());
    }

    let app_handle = app.clone();
    let mut watcher = notify::recommended_watcher(move |res: Result<notify::Event, _>| {
        if let Ok(event) = res {
            let ignored = event.paths.iter().any(|p| {
                let s = p.to_string_lossy();
                s.contains("\\target\\") || s.contains("\\node_modules\\")
            });
            if !ignored {
                let _ = app_handle.emit("fs-changed", ());
            }
        }
    })
    .map_err(|e| format!("Gagal memulai file watcher: {}", e))?;

    watcher
        .watch(&root, RecursiveMode::Recursive)
        .map_err(|e| format!("Gagal memantau folder workspace: {}", e))?;

    let mut guard = watcher_state.0.lock().map_err(|_| "Lock error".to_string())?;
    *guard = Some(watcher);
    Ok(())
}

#[tauri::command]
pub fn load_workspace_state() -> WorkspaceState {
    let Some(path) = config_file_path() else {
        return WorkspaceState::default();
    };
    match fs::read_to_string(path) {
        Ok(raw) => serde_json::from_str(&raw).unwrap_or_default(),
        Err(_) => WorkspaceState::default(),
    }
}

#[tauri::command]
pub fn save_workspace_state(state: WorkspaceState) -> Result<(), String> {
    let path = config_file_path().ok_or_else(|| "Gagal menentukan direktori config.".to_string())?;
    let raw = serde_json::to_string_pretty(&state)
        .map_err(|e| format!("Gagal serialisasi state: {}", e))?;
    fs::write(path, raw).map_err(|e| format!("Gagal menyimpan state: {}", e))
}
