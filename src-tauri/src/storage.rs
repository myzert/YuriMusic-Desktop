use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::Value;
use tauri::{AppHandle, Manager};

use crate::models::{DownloadedTrackEntry, YuriTrack};

pub fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app_data_dir: {e}"))?;
    Ok(dir.join("yurimusic_store.json"))
}

pub fn downloads_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?
        .join("downloads");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create downloads dir: {e}"))?;
    Ok(dir)
}

pub fn read_store(app: &AppHandle) -> Result<Value, String> {
    let path = store_path(app)?;
    if !path.exists() {
        return Ok(Value::Object(serde_json::Map::new()));
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("Failed to read store: {e}"))?;
    serde_json::from_str(&raw).map_err(|e| format!("Invalid store JSON: {e}"))
}

pub fn write_store(app: &AppHandle, data: &Value) -> Result<(), String> {
    let path = store_path(app)?;
    let pretty = serde_json::to_string_pretty(data)
        .map_err(|e| format!("Failed to serialize store: {e}"))?;
    fs::write(&path, pretty).map_err(|e| format!("Failed to write store: {e}"))
}

pub async fn download_track_file(
    app: &AppHandle,
    client: &reqwest::Client,
    track: YuriTrack,
    stream_url: String,
    quality: String,
) -> Result<DownloadedTrackEntry, String> {
    let dir = downloads_dir(app)?;
    let safe_id: String = track
        .id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect();
    let file_path = dir.join(format!("{safe_id}.m4a"));

    let resp = client
        .get(&stream_url)
        .header(
            "User-Agent",
            "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12; Quest 3)",
        )
        .send()
        .await
        .map_err(|e| format!("Download request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Download HTTP error: {}", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Failed to read stream bytes: {e}"))?;

    fs::write(&file_path, &bytes).map_err(|e| format!("Failed to save audio file: {e}"))?;

    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64;

    Ok(DownloadedTrackEntry {
        track,
        file_path: file_path.to_string_lossy().to_string(),
        file_size_bytes: bytes.len() as u64,
        downloaded_at: now,
        quality,
    })
}

pub fn remove_downloaded_file(file_path: &str) -> Result<(), String> {
    let p = PathBuf::from(file_path);
    if p.exists() {
        fs::remove_file(p).map_err(|e| format!("Failed to remove file: {e}"))?;
    }
    Ok(())
}
