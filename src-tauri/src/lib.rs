mod discord_rpc;
mod innertube;
mod lyrics_importer;
mod models;
mod storage;
mod stream_proxy;

use std::sync::atomic::{AtomicU16, Ordering};
use std::sync::Arc;

use serde_json::Value;
use tauri::{AppHandle, State};

use discord_rpc::DiscordRpcManager;
use innertube::InnerTubeClient;
use models::{
    DiscordRpcConfig, DiscordStatusResponse, DownloadedTrackEntry, HomeShelf, LyricsResponse,
    SearchResults, StreamResult, SubtitleCue, UpNextResult, YuriArtist, YuriPlaylist, YuriTrack,
};

pub struct AppState {
    pub ytm: Arc<InnerTubeClient>,
    pub discord: Arc<DiscordRpcManager>,
    pub proxy_port: Arc<AtomicU16>,
}

#[tauri::command]
fn get_stream_proxy_port(state: State<'_, AppState>) -> u16 {
    state.proxy_port.load(Ordering::Relaxed)
}

#[tauri::command]
async fn fetch_home(
    state: State<'_, AppState>,
    artists: Vec<String>,
    genres: Vec<String>,
) -> Result<Vec<HomeShelf>, String> {
    Ok(state.ytm.fetch_home(artists, genres).await)
}

#[tauri::command]
async fn fetch_video_home(
    state: State<'_, AppState>,
    query: String,
    is_mv: bool,
) -> Result<Vec<YuriTrack>, String> {
    Ok(state.ytm.fetch_video_home(&query, is_mv).await)
}

#[tauri::command]
async fn search_music(
    state: State<'_, AppState>,
    query: String,
    filter: String,
) -> Result<SearchResults, String> {
    Ok(state.ytm.search(&query, &filter).await)
}

#[tauri::command]
async fn get_search_suggestions(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<String>, String> {
    Ok(state.ytm.get_search_suggestions(&query).await)
}

#[tauri::command]
async fn get_artist_profile(
    state: State<'_, AppState>,
    artist_name: String,
    browse_id: Option<String>,
) -> Result<YuriArtist, String> {
    Ok(state.ytm.get_artist_profile(&artist_name, browse_id).await)
}

#[tauri::command]
async fn get_playlist_tracks(
    state: State<'_, AppState>,
    browse_id: String,
) -> Result<Option<YuriPlaylist>, String> {
    Ok(state.ytm.get_playlist_tracks(&browse_id).await)
}

#[tauri::command]
async fn get_up_next(
    state: State<'_, AppState>,
    video_id: String,
    playlist_id: Option<String>,
) -> Result<UpNextResult, String> {
    Ok(state.ytm.get_up_next(&video_id, playlist_id).await)
}

#[tauri::command]
async fn resolve_streams(
    state: State<'_, AppState>,
    video_id: String,
    audio_quality: String,
    video_quality: String,
) -> Result<Option<StreamResult>, String> {
    Ok(state
        .ytm
        .resolve_streams(&video_id, &audio_quality, &video_quality)
        .await)
}

#[tauri::command]
async fn fetch_video_subtitles(
    state: State<'_, AppState>,
    url: String,
) -> Result<Vec<SubtitleCue>, String> {
    Ok(state.ytm.fetch_video_subtitles(&url).await)
}

#[tauri::command]
async fn get_synced_lyrics(
    state: State<'_, AppState>,
    title: String,
    artist: String,
    lyrics_browse_id: Option<String>,
) -> Result<LyricsResponse, String> {
    Ok(lyrics_importer::get_synced_lyrics(&state.ytm, &title, &artist, lyrics_browse_id).await)
}

#[tauri::command]
async fn translate_lyrics(
    state: State<'_, AppState>,
    lines: Vec<String>,
    mode: String,
    target_lang: String,
) -> Result<Vec<String>, String> {
    Ok(lyrics_importer::translate_or_romanize(&state.ytm.http, lines, &mode, &target_lang).await)
}

#[tauri::command]
async fn import_playlist_url(
    state: State<'_, AppState>,
    url: String,
) -> Result<Option<YuriPlaylist>, String> {
    Ok(lyrics_importer::import_playlist_from_url(&state.ytm, &url).await)
}

#[tauri::command]
async fn verify_discord_token(
    state: State<'_, AppState>,
    token: String,
) -> Result<String, String> {
    state.discord.test_ipc_connection(&token).await
}

#[tauri::command]
async fn update_discord_presence(
    state: State<'_, AppState>,
    config: DiscordRpcConfig,
    track: Option<YuriTrack>,
    is_playing: bool,
    position_ms: u64,
    duration_ms: u64,
    player_mode: String,
) -> Result<(), String> {
    state
        .discord
        .update(config, track, is_playing, position_ms, duration_ms, player_mode)
        .await;
    Ok(())
}

#[tauri::command]
async fn get_discord_status(state: State<'_, AppState>) -> Result<DiscordStatusResponse, String> {
    Ok(state.discord.get_status().await)
}

#[tauri::command]
async fn disconnect_discord(state: State<'_, AppState>) -> Result<(), String> {
    state.discord.disconnect().await;
    Ok(())
}

#[tauri::command]
async fn read_local_store(app: AppHandle) -> Result<Value, String> {
    storage::read_store(&app)
}

#[tauri::command]
async fn write_local_store(app: AppHandle, data: Value) -> Result<(), String> {
    storage::write_store(&app, &data)
}

#[tauri::command]
async fn download_track(
    app: AppHandle,
    state: State<'_, AppState>,
    track: YuriTrack,
    quality: String,
) -> Result<DownloadedTrackEntry, String> {
    let stream = state
        .ytm
        .resolve_streams(&track.id, &quality, "P720")
        .await
        .ok_or_else(|| "Could not resolve audio stream".to_string())?;
    let url = stream
        .audio_url
        .ok_or_else(|| "No audio stream URL available".to_string())?;
    storage::download_track_file(&app, &state.ytm.http, track, url, quality).await
}

#[tauri::command]
async fn delete_downloaded_track(file_path: String) -> Result<(), String> {
    storage::remove_downloaded_file(&file_path)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let ytm = Arc::new(InnerTubeClient::new());
    let proxy_port = Arc::new(AtomicU16::new(0));
    let ytm_for_proxy = ytm.clone();
    let port_for_proxy = proxy_port.clone();

    let state = AppState {
        ytm,
        discord: Arc::new(DiscordRpcManager::new()),
        proxy_port,
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(move |_app| {
            tauri::async_runtime::spawn(async move {
                let port = stream_proxy::start_stream_proxy(ytm_for_proxy).await;
                port_for_proxy.store(port, Ordering::Relaxed);
            });
            Ok(())
        })
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            get_stream_proxy_port,
            fetch_home,
            fetch_video_home,
            search_music,
            get_search_suggestions,
            get_artist_profile,
            get_playlist_tracks,
            get_up_next,
            resolve_streams,
            fetch_video_subtitles,
            get_synced_lyrics,
            translate_lyrics,
            import_playlist_url,
            verify_discord_token,
            update_discord_presence,
            get_discord_status,
            disconnect_discord,
            read_local_store,
            write_local_store,
            download_track,
            delete_downloaded_track,
        ])
        .run(tauri::generate_context!())
        .expect("error while running YuriMusic Desktop");
}
