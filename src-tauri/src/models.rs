use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YuriTrack {
    pub id: String,
    pub title: String,
    pub artist: String,
    #[serde(default)]
    pub artist_browse_id: Option<String>,
    #[serde(default)]
    pub album: String,
    #[serde(default)]
    pub duration_text: String,
    #[serde(default)]
    pub duration_seconds: u64,
    #[serde(default)]
    pub thumbnail_url: String,
    #[serde(default)]
    pub is_video: bool,
    #[serde(default)]
    pub is_general_video: bool,
    #[serde(default)]
    pub view_count_text: String,
    #[serde(default)]
    pub playlist_id: Option<String>,
    #[serde(default)]
    pub params: Option<String>,
}

impl YuriTrack {
    pub fn high_res_thumbnail(&self) -> String {
        if !self.thumbnail_url.trim().is_empty() {
            self.thumbnail_url
                .replace("w120-h120", "w544-h544")
                .replace("w60-h60", "w544-h544")
                .replace("=w120", "=w544")
                .replace("hqdefault.jpg", "maxresdefault.jpg")
        } else {
            format!("https://i.ytimg.com/vi/{}/hqdefault.jpg", self.id)
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YuriArtist {
    pub id: String,
    pub name: String,
    #[serde(default = "default_artist_subtitle")]
    pub subtitle: String,
    #[serde(default)]
    pub subscriber_count: String,
    #[serde(default)]
    pub thumbnail_url: String,
    #[serde(default)]
    pub backdrop_url: String,
    #[serde(default)]
    pub browse_id: Option<String>,
    #[serde(default)]
    pub top_tracks: Vec<YuriTrack>,
    #[serde(default)]
    pub videos: Vec<YuriTrack>,
    #[serde(default)]
    pub albums: Vec<YuriPlaylist>,
}

fn default_artist_subtitle() -> String {
    "Artist".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YuriPlaylist {
    pub id: String,
    #[serde(default)]
    pub browse_id: String,
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default)]
    pub thumbnail_url: String,
    #[serde(default)]
    pub tracks: Vec<YuriTrack>,
    #[serde(default)]
    pub is_local: bool,
    #[serde(default)]
    pub is_pinned: bool,
    #[serde(default)]
    pub updated_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HomeShelf {
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default = "default_badge")]
    pub badge: String,
    #[serde(default)]
    pub items: Vec<YuriTrack>,
    #[serde(default)]
    pub playlists: Vec<YuriPlaylist>,
    #[serde(default)]
    pub artists: Vec<YuriArtist>,
}

fn default_badge() -> String {
    "YTM MIX".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchResults {
    pub tracks: Vec<YuriTrack>,
    pub playlists: Vec<YuriPlaylist>,
    pub artists: Vec<YuriArtist>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpNextResult {
    pub tracks: Vec<YuriTrack>,
    pub playlist_id: Option<String>,
    pub lyrics_browse_id: Option<String>,
    pub related_browse_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoSubtitleTrack {
    pub language_code: String,
    pub label: String,
    pub url: String,
    pub is_auto_generated: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubtitleCue {
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamResult {
    pub audio_url: Option<String>,
    pub video_url: Option<String>,
    pub has_video: bool,
    pub video_only_url: Option<String>,
    pub duration_ms: u64,
    pub title: String,
    pub artist: String,
    pub thumbnail_url: String,
    pub subtitles: Vec<VideoSubtitleTrack>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricLine {
    pub time_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricsResponse {
    pub synced: Vec<LyricLine>,
    pub plain: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadedTrackEntry {
    pub track: YuriTrack,
    pub file_path: String,
    pub file_size_bytes: u64,
    pub downloaded_at: u64,
    pub quality: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordRpcConfig {
    pub enabled: bool,
    pub token: String,
    pub online_status: String,
    pub app_name: String,
    pub application_id: String,
    pub show_timestamps: bool,
    pub hide_when_paused: bool,
    pub show_album_and_mode: bool,
    pub show_cover_and_icon: bool,
    pub show_get_yuri_button: bool,
}

impl Default for DiscordRpcConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            token: String::new(),
            online_status: "online".to_string(),
            app_name: "YuriMusic".to_string(),
            application_id: String::new(),
            show_timestamps: true,
            hide_when_paused: true,
            show_album_and_mode: true,
            show_cover_and_icon: true,
            show_get_yuri_button: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordStatusResponse {
    pub state: String, // "disconnected" | "connecting" | "connected" | "error"
    pub detail: Option<String>,
}
