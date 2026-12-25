mod runtime;
mod version_admin;
mod version_admin;

use md5::{Digest, Md5};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf, process::Command};
use tauri::Manager;
use uuid::Uuid;

const MANIFEST_URL: &str = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
const MODRINTH_URL: &str = "https://api.modrinth.com/v2/search";

#[derive(Debug, Serialize, Deserialize, Clone)]
struct OfflineProfile {
    id: String,
    username: String,
    uuid: String,
    created_at: String,
    account_type: String,
}
#[derive(Debug, Deserialize)]
struct VersionManifest { versions: Vec<ManifestVersion> }
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ManifestVersion {
    id: String,
    #[serde(rename = "type")]
    version_type: String,
    url: String,
    release_time: String,
}
#[derive(Debug, Deserialize)]
struct ModrinthResponse { hits: Vec<ModrinthProject> }
#[derive(Debug, Serialize, Deserialize)]
struct ModrinthProject {
    project_id: String,
    slug: String,
    title: String,
    description: String,
    project_type: String,
    downloads: u64,
    icon_url: Option<String>,
    author: String,
    categories: Vec<String>,
}

fn profiles_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("profiles.json"))
}
fn read_profiles(path: &PathBuf) -> Result<Vec<OfflineProfile>, String> {
    if !path.exists() { return Ok(Vec::new()); }
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&raw).map_err(|e| format!("Invalid local profiles file: {e}"))
}
fn write_profiles(path: &PathBuf, profiles: &[OfflineProfile]) -> Result<(), String> {
    let data = serde_json::to_vec_pretty(profiles).map_err(|e| e.to_string())?;
    fs::write(path, data).map_err(|e| e.to_string())
}

#[tauri::command]
async fn get_game_versions() -> Result<Vec<ManifestVersion>, String> {
    let response = reqwest::get(MANIFEST_URL).await.map_err(|e| format!("Could not reach Mojang: {e}"))?;
    if !response.status().is_success() { return Err(format!("Mojang returned HTTP {}", response.status())); }
    let manifest: VersionManifest = response.json().await.map_err(|e| format!("Invalid Mojang manifest: {e}"))?;
    Ok(manifest.versions)
}

#[tauri::command]
fn get_runtime_profile(version: String, loader: String) -> Result<runtime::RuntimeProfile, String> {
    runtime::resolve_runtime_profile(&version, &loader)
}

#[tauri::command]
fn get_profiles(app: tauri::AppHandle) -> Result<Vec<OfflineProfile>, String> {
    read_profiles(&profiles_path(&app)?)
}

#[tauri::command]
fn create_profile(app: tauri::AppHandle, username: String) -> Result<OfflineProfile, String> {
    let pattern = Regex::new(r"^[A-Za-z0-9_]{3,16}$").map_err(|e| e.to_string())?;
    if !pattern.is_match(&username) {
        return Err("Username must be 3–16 characters using letters, numbers or underscores.".into());
    }
    let path = profiles_path(&app)?;
    let mut list = read_profiles(&path)?;
    if list.iter().any(|p| p.username.eq_ignore_ascii_case(&username)) {
        return Err("A local profile with that username already exists.".into());
    }
    let digest = Md5::digest(format!("OfflinePlayer:{username}").as_bytes());
    let mut uuid_bytes = [0u8; 16];
    uuid_bytes.copy_from_slice(&digest);
    uuid_bytes[6] = (uuid_bytes[6] & 0x0f) | 0x30;
    uuid_bytes[8] = (uuid_bytes[8] & 0x3f) | 0x80;
    let offline_uuid = Uuid::from_bytes(uuid_bytes);
    let profile = OfflineProfile {
        id: Uuid::new_v4().to_string(),
        username,
        uuid: offline_uuid.to_string(),
        created_at: format!("{:?}", std::time::SystemTime::now()),
        account_type: "offline".into(),
    };
    list.push(profile.clone());
    write_profiles(&path, &list)?;
    Ok(profile)
}

#[tauri::command]
fn delete_profile(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let path = profiles_path(&app)?;
    let mut list = read_profiles(&path)?;
    list.retain(|p| p.id != id);
    write_profiles(&path, &list)
}

#[tauri::command]
async fn search_modrinth(query: String, project_type: String) -> Result<Vec<ModrinthProject>, String> {
    if !["mod", "shader", "resourcepack", "modpack"].contains(&project_type.as_str()) {
        return Err("Unsupported Modrinth project type.".into());
    }
    let facets = serde_json::json!([[format!("project_type:{project_type}")]]).to_string();
    let response = reqwest::Client::new()
        .get(MODRINTH_URL)
        .query(&[("query", query.as_str()), ("limit", "24"), ("facets", facets.as_str())])
        .header("User-Agent", "AliClient/0.1.0")
        .send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() { return Err(format!("Modrinth returned HTTP {}", response.status())); }
    let result: ModrinthResponse = response.json().await.map_err(|e| e.to_string())?;
    Ok(result.hits)
}

#[tauri::command]
fn detect_java() -> Result<String, String> {
    let output = Command::new("java").arg("-version").output()
        .map_err(|_| "Java was not found on PATH. Install a compatible Java runtime.".to_string())?;
    let text = String::from_utf8_lossy(&output.stderr);
    Ok(text.lines().next().unwrap_or("Java detected").to_string())
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_game_versions, get_runtime_profile, get_profiles, create_profile, delete_profile, search_modrinth, detect_java,
            version_admin::get_version_admin_state, version_admin::setup_version_owner,
            version_admin::grant_version_manager, version_admin::save_custom_version, version_admin::delete_custom_version,
            version_admin::get_version_admin_state, version_admin::setup_version_owner,
            version_admin::grant_version_manager, version_admin::save_custom_version, version_admin::delete_custom_version
        ])
        .run(tauri::generate_context!())
        .expect("error while running Ali Client");
}
