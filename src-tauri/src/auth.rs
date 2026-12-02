use directories::ProjectDirs;
use keyring::Entry;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

const KEYRING_SERVICE: &str = "mycode-ide";
const KEYRING_USER: &str = "github-oauth-token";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceFlowStart {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubProfile {
    pub login: String,
    pub name: Option<String>,
    pub avatar_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceFlowPollResult {
    pub status: String, // "pending" | "authorized" | "error"
    pub profile: Option<GitHubProfile>,
    pub error: Option<String>,
}

fn profile_file_path() -> Option<PathBuf> {
    let dirs = ProjectDirs::from("com", "MyCode", "MyCode")?;
    let config_dir = dirs.config_dir();
    let _ = fs::create_dir_all(config_dir);
    Some(config_dir.join("github_profile.json"))
}

fn get_client_id() -> Result<String, String> {
    if let Ok(val) = std::env::var("MYCODE_GITHUB_CLIENT_ID") {
        if !val.trim().is_empty() {
            return Ok(val.trim().to_string());
        }
    }
    if let Some(val) = option_env!("MYCODE_GITHUB_CLIENT_ID") {
        if !val.trim().is_empty() {
            return Ok(val.trim().to_string());
        }
    }
    Err("MYCODE_GITHUB_CLIENT_ID belum dikonfigurasi. Login GitHub bersifat opsional; set variabel lingkungan MYCODE_GITHUB_CLIENT_ID untuk mengaktifkannya.".to_string())
}

#[tauri::command]
pub async fn github_start_device_flow() -> Result<DeviceFlowStart, String> {
    let client_id = get_client_id()?;
    let client = reqwest::Client::new();
    let resp = client
        .post("https://github.com/login/device/code")
        .header("Accept", "application/json")
        .header("User-Agent", "MyCode-IDE")
        .form(&[("client_id", client_id.as_str()), ("scope", "repo read:user")])
        .send()
        .await
        .map_err(|e| format!("Gagal menghubungi GitHub OAuth: {}", e))?;

    let json: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("Respons GitHub OAuth tidak valid: {}", e))?;

    if let Some(err) = json.get("error_description").and_then(|v| v.as_str()) {
        return Err(err.to_string());
    }

    Ok(DeviceFlowStart {
        device_code: json["device_code"].as_str().unwrap_or_default().to_string(),
        user_code: json["user_code"].as_str().unwrap_or_default().to_string(),
        verification_uri: json["verification_uri"]
            .as_str()
            .unwrap_or("https://github.com/login/device")
            .to_string(),
        expires_in: json["expires_in"].as_u64().unwrap_or(900),
        interval: json["interval"].as_u64().unwrap_or(5),
    })
}

#[tauri::command]
pub async fn github_poll_device_flow(device_code: String) -> Result<DeviceFlowPollResult, String> {
    let client_id = get_client_id()?;
    let client = reqwest::Client::new();
    let resp = client
        .post("https://github.com/login/oauth/access_token")
        .header("Accept", "application/json")
        .header("User-Agent", "MyCode-IDE")
        .form(&[
            ("client_id", client_id.as_str()),
            ("device_code", device_code.as_str()),
            ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
        ])
        .send()
        .await
        .map_err(|e| format!("Gagal memverifikasi login GitHub: {}", e))?;

    let json: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("Respons token GitHub tidak valid: {}", e))?;

    if let Some(err) = json.get("error").and_then(|v| v.as_str()) {
        if err == "authorization_pending" || err == "slow_down" {
            return Ok(DeviceFlowPollResult {
                status: "pending".to_string(),
                profile: None,
                error: None,
            });
        }
        return Ok(DeviceFlowPollResult {
            status: "error".to_string(),
            profile: None,
            error: Some(
                json.get("error_description")
                    .and_then(|v| v.as_str())
                    .unwrap_or(err)
                    .to_string(),
            ),
        });
    }

    let Some(token) = json.get("access_token").and_then(|v| v.as_str()) else {
        return Ok(DeviceFlowPollResult {
            status: "pending".to_string(),
            profile: None,
            error: None,
        });
    };

    // Store token securely in Windows Credential Manager
    let entry = Entry::new(KEYRING_SERVICE, KEYRING_USER)
        .map_err(|e| format!("Gagal mengakses Windows Credential Manager: {}", e))?;
    entry
        .set_password(token)
        .map_err(|e| format!("Gagal menyimpan token GitHub: {}", e))?;

    // Fetch public GitHub user profile
    let user_resp = client
        .get("https://api.github.com/user")
        .header("Authorization", format!("Bearer {}", token))
        .header("Accept", "application/vnd.github+json")
        .header("User-Agent", "MyCode-IDE")
        .send()
        .await
        .map_err(|e| format!("Gagal mengambil profil GitHub: {}", e))?;

    let user_json: serde_json::Value = user_resp
        .json()
        .await
        .map_err(|e| format!("Profil GitHub tidak valid: {}", e))?;

    let profile = GitHubProfile {
        login: user_json["login"].as_str().unwrap_or("github-user").to_string(),
        name: user_json["name"].as_str().map(|s| s.to_string()),
        avatar_url: user_json["avatar_url"].as_str().unwrap_or_default().to_string(),
    };

    if let Some(path) = profile_file_path() {
        let _ = fs::write(path, serde_json::to_string_pretty(&profile).unwrap_or_default());
    }

    Ok(DeviceFlowPollResult {
        status: "authorized".to_string(),
        profile: Some(profile),
        error: None,
    })
}

#[tauri::command]
pub fn github_get_profile() -> Option<GitHubProfile> {
    let entry = Entry::new(KEYRING_SERVICE, KEYRING_USER).ok()?;
    if entry.get_password().is_err() {
        return None;
    }
    let path = profile_file_path()?;
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

#[tauri::command]
pub fn github_sign_out() -> Result<(), String> {
    if let Ok(entry) = Entry::new(KEYRING_SERVICE, KEYRING_USER) {
        let _ = entry.delete_credential();
    }
    if let Some(path) = profile_file_path() {
        let _ = fs::remove_file(path);
    }
    Ok(())
}
