use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha1::{Digest, Sha1};
use std::{fs, io::Write, path::{Component, Path, PathBuf}};
use tauri::Manager;

const MANIFEST_URL: &str = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallResult {
    pub version: String,
    pub game_directory: String,
    pub client_jar: String,
    pub libraries_downloaded: usize,
    pub assets_downloaded: usize,
    pub asset_index: String,
    pub status: String,
}

fn safe_relative(value: &str) -> Result<PathBuf, String> {
    let path = Path::new(value);
    if path.as_os_str().is_empty() || path.components().any(|part| !matches!(part, Component::Normal(_))) {
        return Err(format!("Unsafe path in Mojang metadata: {value}"));
    }
    Ok(path.to_path_buf())
}

async fn download_verified(client: &reqwest::Client, url: &str, destination: &Path, expected_sha1: Option<&str>) -> Result<(), String> {
    let parsed = reqwest::Url::parse(url).map_err(|e| format!("Invalid download URL: {e}"))?;
    if parsed.scheme() != "https" {
        return Err("Refusing a non-HTTPS game download URL.".into());
    }
    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Could not create download directory: {e}"))?;
    }
    if destination.is_file() {
        if let Some(expected) = expected_sha1 {
            let bytes = fs::read(destination).map_err(|e| e.to_string())?;
            let actual = format!("{:x}", Sha1::digest(&bytes));
            if actual.eq_ignore_ascii_case(expected) { return Ok(()); }
        } else {
            return Ok(());
        }
    }
    let response = client.get(parsed).send().await.map_err(|e| format!("Download failed: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("Download returned HTTP {}", response.status()));
    }
    let bytes = response.bytes().await.map_err(|e| format!("Could not read download: {e}"))?;
    if let Some(expected) = expected_sha1 {
        let actual = format!("{:x}", Sha1::digest(&bytes));
        if !actual.eq_ignore_ascii_case(expected) {
            return Err(format!("SHA-1 verification failed for {}", destination.display()));
        }
    }
    let temporary = destination.with_extension("ali-download");
    let mut file = fs::File::create(&temporary).map_err(|e| e.to_string())?;
    file.write_all(&bytes).map_err(|e| e.to_string())?;
    file.sync_all().map_err(|e| e.to_string())?;
    if destination.exists() { fs::remove_file(destination).map_err(|e| format!("Could not replace invalid cached file: {e}"))?; }
    fs::rename(&temporary, destination).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn install_vanilla_version(app: tauri::AppHandle, version: String) -> Result<InstallResult, String> {
    let version = version.trim().to_string();
    if version.is_empty() || version.len() > 64 || !version.chars().all(|c| c.is_ascii_alphanumeric() || "._+-".contains(c)) {
        return Err("Invalid Minecraft version identifier.".into());
    }
    let client = reqwest::Client::builder()
        .user_agent("AliClient/0.1.0 (Minecraft version installer)")
        .build().map_err(|e| e.to_string())?;

    let manifest_response = client.get(MANIFEST_URL).send().await.map_err(|e| format!("Could not reach Mojang: {e}"))?;
    if !manifest_response.status().is_success() { return Err(format!("Mojang manifest returned HTTP {}", manifest_response.status())); }
    let manifest: Value = manifest_response.json().await.map_err(|e| format!("Invalid Mojang manifest: {e}"))?;
    let entries = manifest.get("versions").and_then(Value::as_array).ok_or("Mojang manifest has no versions list.")?;
    let entry = entries.iter().find(|item| item.get("id").and_then(Value::as_str) == Some(version.as_str()))
        .ok_or_else(|| format!("Minecraft {version} was not found in Mojang's official manifest."))?;
    let metadata_url = entry.get("url").and_then(Value::as_str).ok_or("Version metadata URL is missing.")?;
    let metadata_response = client.get(metadata_url).send().await.map_err(|e| format!("Could not fetch version metadata: {e}"))?;
    if !metadata_response.status().is_success() { return Err(format!("Version metadata returned HTTP {}", metadata_response.status())); }
    let metadata: Value = metadata_response.json().await.map_err(|e| format!("Invalid version metadata: {e}"))?;

    let root = app.path().app_data_dir().map_err(|e| e.to_string())?.join("game");
    let version_dir = root.join("versions").join(&version);
    let libraries_dir = root.join("libraries");
    let assets_dir = root.join("assets");
    fs::create_dir_all(&version_dir).map_err(|e| e.to_string())?;

    let client_download = metadata.pointer("/downloads/client").ok_or("This Minecraft version has no downloadable client jar.")?;
    let client_url = client_download.get("url").and_then(Value::as_str).ok_or("Client jar URL is missing.")?;
    let client_sha1 = client_download.get("sha1").and_then(Value::as_str);
    let client_jar = version_dir.join(format!("{version}.jar"));
    download_verified(&client, client_url, &client_jar, client_sha1).await?;

    let mut libraries_downloaded = 0usize;
    if let Some(libraries) = metadata.get("libraries").and_then(Value::as_array) {
        for library in libraries {
            if let Some(artifact) = library.pointer("/downloads/artifact") {
                let url = artifact.get("url").and_then(Value::as_str).ok_or("A library artifact has no URL.")?;
                let relative = artifact.get("path").and_then(Value::as_str).ok_or("A library artifact has no path.")?;
                let relative = safe_relative(relative)?;
                let sha = artifact.get("sha1").and_then(Value::as_str);
                download_verified(&client, url, &libraries_dir.join(relative), sha).await?;
                libraries_downloaded += 1;
            }
        }
    }

    let asset_index = metadata.pointer("/assetIndex").ok_or("Asset index metadata is missing.")?;
    let index_id = asset_index.get("id").and_then(Value::as_str).ok_or("Asset index ID is missing.")?;
    let index_url = asset_index.get("url").and_then(Value::as_str).ok_or("Asset index URL is missing.")?;
    let index_sha = asset_index.get("sha1").and_then(Value::as_str);
    let index_path = assets_dir.join("indexes").join(format!("{index_id}.json"));
    download_verified(&client, index_url, &index_path, index_sha).await?;
    let index_bytes = fs::read(&index_path).map_err(|e| e.to_string())?;
    let index: Value = serde_json::from_slice(&index_bytes).map_err(|e| format!("Invalid asset index: {e}"))?;
    let objects = index.get("objects").and_then(Value::as_object).ok_or("Asset index has no objects map.")?;
    let mut assets_downloaded = 0usize;
    for object in objects.values() {
        let hash = object.get("hash").and_then(Value::as_str).ok_or("Asset object hash is missing.")?;
        if hash.len() != 40 || !hash.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err("Asset index contains an invalid SHA-1 hash.".into());
        }
        let object_path = format!("{}/{}", &hash[..2], hash);
        let destination = assets_dir.join("objects").join(object_path);
        let url = format!("https://resources.download.minecraft.net/{}/{}", &hash[..2], hash);
        download_verified(&client, &url, &destination, Some(hash)).await?;
        assets_downloaded += 1;
    }

    let result = InstallResult {
        version: version.clone(),
        game_directory: root.to_string_lossy().into_owned(),
        client_jar: client_jar.to_string_lossy().into_owned(),
        libraries_downloaded,
        assets_downloaded,
        asset_index: index_id.to_string(),
        status: "vanilla-files-downloaded".into(),
    };
    let marker = version_dir.join("ali-install.json");
    fs::write(marker, serde_json::to_vec_pretty(&result).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::safe_relative;
    #[test]
    fn accepts_mojang_relative_artifact_paths() { assert!(safe_relative("com/example/library/1.0/library-1.0.jar").is_ok()); }
    #[test]
    fn rejects_parent_and_absolute_paths() { assert!(safe_relative("../outside.jar").is_err()); assert!(safe_relative("/outside.jar").is_err()); }
}
