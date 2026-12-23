use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use regex::Regex;
use reqwest::Client;
use serde_json::{json, Value};
use tokio::sync::RwLock;

use crate::models::{
    HomeShelf, SearchResults, StreamResult, SubtitleCue, UpNextResult, VideoSubtitleTrack,
    YuriArtist, YuriPlaylist, YuriTrack,
};

const YTM_API_BASE: &str = "https://music.youtube.com/youtubei/v1";
const YT_API_BASE: &str = "https://www.youtube.com/youtubei/v1";
const WEB_REMIX_VERSION: &str = "1.20240724.01.00";
const WEB_VERSION: &str = "2.20240725.01.00";
const USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

#[derive(Clone)]
struct CachedStream {
    result: StreamResult,
    inserted_at: Instant,
}

pub struct InnerTubeClient {
    pub http: Client,
    stream_cache: Arc<RwLock<HashMap<String, CachedStream>>>,
}

impl InnerTubeClient {
    pub fn new() -> Self {
        let http = Client::builder()
            .timeout(Duration::from_secs(20))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            http,
            stream_cache: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    fn web_remix_context() -> Value {
        json!({
            "client": {
                "clientName": "WEB_REMIX",
                "clientVersion": WEB_REMIX_VERSION,
                "hl": "en",
                "gl": "US"
            }
        })
    }

    fn web_context() -> Value {
        json!({
            "client": {
                "clientName": "WEB",
                "clientVersion": WEB_VERSION,
                "hl": "en",
                "gl": "US"
            }
        })
    }

    async fn post_innertube(&self, endpoint: &str, body: Value) -> Option<Value> {
        let url = format!("{YTM_API_BASE}/{endpoint}?prettyPrint=false");
        let resp = self
            .http
            .post(&url)
            .header("User-Agent", USER_AGENT)
            .header("Origin", "https://music.youtube.com")
            .header("Referer", "https://music.youtube.com/")
            .header("X-YouTube-Client-Name", "67")
            .header("X-YouTube-Client-Version", WEB_REMIX_VERSION)
            .json(&body)
            .send()
            .await
            .ok()?;

        if !resp.status().is_success() {
            return None;
        }
        resp.json::<Value>().await.ok()
    }

    async fn post_youtube_web(&self, endpoint: &str, body: Value) -> Option<Value> {
        let url = format!("{YT_API_BASE}/{endpoint}?prettyPrint=false");
        let resp = self
            .http
            .post(&url)
            .header("User-Agent", USER_AGENT)
            .header("Origin", "https://www.youtube.com")
            .header("Referer", "https://www.youtube.com/")
            .header("X-YouTube-Client-Name", "1")
            .header("X-YouTube-Client-Version", WEB_VERSION)
            .json(&body)
            .send()
            .await
            .ok()?;

        if !resp.status().is_success() {
            return None;
        }
        resp.json::<Value>().await.ok()
    }

    pub async fn fetch_home(
        &self,
        favorite_artists: Vec<String>,
        favorite_genres: Vec<String>,
    ) -> Vec<HomeShelf> {
        let mut shelves = Vec::new();
        let mut seen_ids = std::collections::HashSet::new();

        let seed_one = favorite_artists
            .first()
            .cloned()
            .or_else(|| favorite_genres.first().cloned())
            .unwrap_or_else(|| "j-rock anime hits".to_string());
        let seed_two = favorite_artists
            .get(1)
            .cloned()
            .or_else(|| favorite_genres.get(1).cloned())
            .unwrap_or_else(|| "indie rock alternative".to_string());

        let (home_res, seed1_res, seed2_res) = tokio::join!(
            self.post_innertube(
                "browse",
                json!({
                    "context": Self::web_remix_context(),
                    "browseId": "FEmusic_home"
                })
            ),
            self.search(&seed_one, "SONGS"),
            self.search(&seed_two, "SONGS")
        );

        let dedup_items = |items: Vec<YuriTrack>, seen: &mut std::collections::HashSet<String>| -> Vec<YuriTrack> {
            items
                .into_iter()
                .filter(|t| !t.id.is_empty() && seen.insert(t.id.clone()))
                .collect()
        };

        let quick_items = dedup_items(seed1_res.tracks, &mut seen_ids);
        if !quick_items.is_empty() {
            shelves.push(HomeShelf {
                title: "Quick picks".to_string(),
                subtitle: format!("Inspired by {seed_one}"),
                badge: "FOR YOU".to_string(),
                items: quick_items.into_iter().take(12).collect(),
                playlists: vec![],
                artists: vec![],
            });
        }

        let mix_items = dedup_items(seed2_res.tracks, &mut seen_ids);
        if !mix_items.is_empty() {
            shelves.push(HomeShelf {
                title: format!("More like {seed_two}"),
                subtitle: "Personalized mix".to_string(),
                badge: "MIX".to_string(),
                items: mix_items.into_iter().take(12).collect(),
                playlists: vec![],
                artists: vec![],
            });
        }

        if let Some(json) = home_res {
            let parsed = parse_browse_shelves(&json, "YTM MIX");
            for mut s in parsed {
                s.items = dedup_items(s.items, &mut seen_ids);
                if !s.items.is_empty() || !s.playlists.is_empty() || !s.artists.is_empty() {
                    shelves.push(s);
                }
            }
        }

        shelves
    }

    pub async fn fetch_video_home(&self, query: &str, is_mv: bool) -> Vec<YuriTrack> {
        if is_mv {
            self.search(query, "VIDEOS").await.tracks
        } else {
            self.search_youtube_general(query).await
        }
    }

    pub async fn search(&self, query: &str, filter: &str) -> SearchResults {
        if query.trim().is_empty() {
            return SearchResults::default();
        }
        if filter == "YT_VIDEOS" {
            let tracks = self.search_youtube_general(query).await;
            return SearchResults {
                tracks,
                playlists: vec![],
                artists: vec![],
            };
        }

        let params = match filter {
            "PLAYLISTS" => Some("EgWKAQIoAWoKEAMQBBAJEAoQBQ%3D%3D"),
            "SONGS" => Some("EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D"),
            "VIDEOS" => Some("EgWKAQIQAWoKEAMQBBAJEAoQBQ%3D%3D"),
            "ARTISTS" => Some("EgWKAQIgAWoKEAMQBBAJEAoQBQ%3D%3D"),
            "ALBUMS" => Some("EgWKAQIYAWoKEAMQBBAJEAoQBQ%3D%3D"),
            _ => None,
        };

        let mut body = json!({
            "context": Self::web_remix_context(),
            "query": query
        });
        if let Some(p) = params {
            body["params"] = Value::String(p.to_string());
        }

        let Some(json) = self.post_innertube("search", body).await else {
            return SearchResults::default();
        };
        parse_search_results(&json, filter)
    }

    pub async fn search_youtube_general(&self, query: &str) -> Vec<YuriTrack> {
        let Some(json) = self
            .post_youtube_web(
                "search",
                json!({
                    "context": Self::web_context(),
                    "query": query
                }),
            )
            .await
        else {
            return vec![];
        };

        let mut tracks = Vec::new();
        let sections = json
            .pointer("/contents/twoColumnSearchResultsRenderer/primaryContents/sectionListRenderer/contents")
            .and_then(|v| v.as_array());

        if let Some(sections) = sections {
            for sec in sections {
                if let Some(items) = sec
                    .pointer("/itemSectionRenderer/contents")
                    .and_then(|v| v.as_array())
                {
                    for item in items {
                        if let Some(v) = item.get("videoRenderer") {
                            if let Some(track) = parse_web_video_renderer(v) {
                                tracks.push(track);
                            }
                        }
                    }
                }
            }
        }
        tracks
    }

    pub async fn get_search_suggestions(&self, query: &str) -> Vec<String> {
        if query.trim().is_empty() {
            return vec![];
        }
        let Some(json) = self
            .post_innertube(
                "music/get_search_suggestions",
                json!({
                    "context": Self::web_remix_context(),
                    "input": query
                }),
            )
            .await
        else {
            return vec![];
        };

        let mut out = Vec::new();
        if let Some(contents) = json.get("contents").and_then(|v| v.as_array()) {
            for section in contents {
                if let Some(items) = section
                    .pointer("/searchSuggestionsSectionRenderer/contents")
                    .and_then(|v| v.as_array())
                {
                    for item in items {
                        if let Some(sug) = item
                            .pointer("/searchSuggestionRenderer/suggestion")
                            .map(extract_runs_text)
                        {
                            if !sug.is_empty() {
                                out.push(sug);
                            }
                        }
                    }
                }
            }
        }
        out
    }

    pub async fn get_artist_profile(
        &self,
        artist_name: &str,
        browse_id: Option<String>,
    ) -> YuriArtist {
        let resolved_browse_id = match browse_id {
            Some(id) if !id.is_empty() => Some(id),
            _ => {
                let res = self.search(artist_name, "ARTISTS").await;
                res.artists.into_iter().next().and_then(|a| a.browse_id.or(Some(a.id)))
            }
        };

        let Some(bid) = resolved_browse_id else {
            let fallback = self.search(artist_name, "SONGS").await;
            return YuriArtist {
                id: artist_name.to_string(),
                name: artist_name.to_string(),
                subtitle: "Artist".to_string(),
                subscriber_count: String::new(),
                thumbnail_url: fallback
                    .tracks
                    .first()
                    .map(|t| t.high_res_thumbnail())
                    .unwrap_or_default(),
                backdrop_url: String::new(),
                browse_id: None,
                top_tracks: fallback.tracks,
                videos: vec![],
                albums: vec![],
            };
        };

        let Some(json) = self
            .post_innertube(
                "browse",
                json!({
                    "context": Self::web_remix_context(),
                    "browseId": bid
                }),
            )
            .await
        else {
            return YuriArtist {
                id: bid.clone(),
                name: artist_name.to_string(),
                subtitle: "Artist".to_string(),
                subscriber_count: String::new(),
                thumbnail_url: String::new(),
                backdrop_url: String::new(),
                browse_id: Some(bid),
                top_tracks: vec![],
                videos: vec![],
                albums: vec![],
            };
        };

        let header = json
            .pointer("/header/musicImmersiveHeaderRenderer")
            .or_else(|| json.pointer("/header/musicVisualHeaderRenderer"))
            .or_else(|| json.pointer("/header/musicDetailHeaderRenderer"));

        let name = header
            .and_then(|h| h.get("title"))
            .map(extract_runs_text)
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| artist_name.to_string());

        let subtitle = header
            .and_then(|h| h.get("description"))
            .map(extract_runs_text)
            .unwrap_or_else(|| "Artist".to_string());

        let subscriber_count = header
            .and_then(|h| h.pointer("/subscriptionButton/subscribeButtonRenderer/subscriberCountText"))
            .map(extract_runs_text)
            .unwrap_or_default();

        let thumbnail_url = header
            .and_then(|h| {
                h.pointer("/thumbnail/musicThumbnailRenderer/thumbnail")
                    .or_else(|| h.pointer("/foregroundThumbnail/musicThumbnailRenderer/thumbnail"))
            })
            .map(extract_thumbnail)
            .unwrap_or_default();

        let shelves = parse_browse_shelves(&json, "ARTIST");
        let mut top_tracks = Vec::new();
        let mut videos = Vec::new();
        let mut albums = Vec::new();

        for shelf in shelves {
            let lower = shelf.title.to_lowercase();
            if lower.contains("video") {
                videos.extend(shelf.items);
            } else if lower.contains("album") || lower.contains("single") || lower.contains("ep") {
                albums.extend(shelf.playlists);
            } else {
                top_tracks.extend(shelf.items);
                albums.extend(shelf.playlists);
            }
        }

        YuriArtist {
            id: bid.clone(),
            name,
            subtitle,
            subscriber_count,
            thumbnail_url: thumbnail_url.clone(),
            backdrop_url: thumbnail_url,
            browse_id: Some(bid),
            top_tracks,
            videos,
            albums,
        }
    }

    pub async fn get_playlist_tracks(&self, browse_id: &str) -> Option<YuriPlaylist> {
        let normalized = if browse_id.starts_with("PL") || browse_id.starts_with("OLAK") || browse_id.starts_with("RD") {
            format!("VL{browse_id}")
        } else {
            browse_id.to_string()
        };

        let json = self
            .post_innertube(
                "browse",
                json!({
                    "context": Self::web_remix_context(),
                    "browseId": normalized
                }),
            )
            .await?;

        let header = json
            .pointer("/header/musicDetailHeaderRenderer")
            .or_else(|| json.pointer("/header/musicResponsiveHeaderRenderer"))
            .or_else(|| {
                json.pointer("/contents/twoColumnBrowseResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents/0/musicResponsiveHeaderRenderer")
            });

        let title = header
            .and_then(|h| h.get("title"))
            .map(extract_runs_text)
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "Playlist".to_string());

        let subtitle = header
            .and_then(|h| h.get("subtitle"))
            .map(extract_runs_text)
            .unwrap_or_default();

        let thumbnail_url = header
            .and_then(|h| h.pointer("/thumbnail/musicThumbnailRenderer/thumbnail"))
            .map(extract_thumbnail)
            .unwrap_or_default();

        let mut tracks = Vec::new();
        let shelves = parse_browse_shelves(&json, "PLAYLIST");
        for shelf in shelves {
            tracks.extend(shelf.items);
        }

        Some(YuriPlaylist {
            id: browse_id.to_string(),
            browse_id: normalized,
            title,
            subtitle,
            thumbnail_url,
            tracks,
            is_local: false,
            is_pinned: false,
            updated_at: 0,
        })
    }

    pub async fn get_up_next(&self, video_id: &str, playlist_id: Option<String>) -> UpNextResult {
        let mut body = json!({
            "context": Self::web_remix_context(),
            "videoId": video_id,
            "isAudioOnly": true
        });
        if let Some(pid) = &playlist_id {
            if !pid.is_empty() {
                body["playlistId"] = Value::String(pid.clone());
            }
        }

        let Some(json) = self.post_innertube("next", body).await else {
            return UpNextResult {
                tracks: vec![],
                playlist_id,
                lyrics_browse_id: None,
                related_browse_id: None,
            };
        };

        let mut tracks = Vec::new();
        let mut resolved_playlist_id = playlist_id;
        let mut lyrics_browse_id = None;
        let mut related_browse_id = None;

        let tabs = json
            .pointer("/contents/singleColumnMusicWatchNextResultsRenderer/tabbedRenderer/watchNextTabbedResultsRenderer/tabs")
            .and_then(|v| v.as_array());

        if let Some(tabs) = tabs {
            for (idx, tab) in tabs.iter().enumerate() {
                let tr = tab.get("tabRenderer");
                if idx == 0 {
                    let queue_items = tr
                        .and_then(|t| t.pointer("/content/musicQueueRenderer/content/playlistPanelRenderer/contents"))
                        .and_then(|v| v.as_array());
                    if let Some(items) = queue_items {
                        for item in items {
                            if let Some(panel) = item.get("playlistPanelVideoRenderer") {
                                if let Some(track) = parse_playlist_panel_video(panel, resolved_playlist_id.clone()) {
                                    tracks.push(track);
                                }
                            }
                        }
                    }
                    if resolved_playlist_id.is_none() {
                        resolved_playlist_id = tr
                            .and_then(|t| t.pointer("/content/musicQueueRenderer/content/playlistPanelRenderer/playlistId"))
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string());
                    }
                } else {
                    let title = tr
                        .and_then(|t| t.get("title"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_lowercase();
                    let bid = tr
                        .and_then(|t| t.pointer("/endpoint/browseEndpoint/browseId"))
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string());
                    if title.contains("lyric") {
                        lyrics_browse_id = bid;
                    } else if title.contains("related") {
                        related_browse_id = bid;
                    }
                }
            }
        }

        UpNextResult {
            tracks,
            playlist_id: resolved_playlist_id,
            lyrics_browse_id,
            related_browse_id,
        }
    }

    pub async fn get_lyrics_ytm(&self, lyrics_browse_id: &str) -> Option<String> {
        let json = self
            .post_innertube(
                "browse",
                json!({
                    "context": Self::web_remix_context(),
                    "browseId": lyrics_browse_id
                }),
            )
            .await?;

        let desc = json.pointer("/contents/sectionListRenderer/contents/0/musicDescriptionShelfRenderer/description")?;
        let text = extract_runs_text(desc);
        if text.is_empty() {
            None
        } else {
            Some(text)
        }
    }

    pub async fn resolve_streams(
        &self,
        video_id: &str,
        audio_quality: &str,
        video_quality: &str,
    ) -> Option<StreamResult> {
        let cache_key = format!("{video_id}:{audio_quality}:{video_quality}");
        {
            let guard = self.stream_cache.read().await;
            if let Some(entry) = guard.get(&cache_key) {
                if entry.inserted_at.elapsed() < Duration::from_secs(45 * 60) {
                    return Some(entry.result.clone());
                }
            }
        }

        let json = match self.fetch_android_vr_player_json(video_id).await {
            Some(j) if j.get("streamingData").is_some() => j,
            _ => self.fetch_ios_player_json(video_id).await?,
        };
        let streaming_data = json.get("streamingData")?;
        let formats = streaming_data.get("formats").and_then(|v| v.as_array());
        let adaptive = streaming_data.get("adaptiveFormats").and_then(|v| v.as_array());

        let max_audio_bps: u64 = match audio_quality {
            "LOW" => 75_000,
            "MEDIUM" => 140_000,
            _ => 999_000,
        };
        let max_height: u64 = match video_quality {
            "P360" => 360,
            "P480" => 480,
            "P1080" => 1080,
            _ => 720,
        };

        let mut muxed_url: Option<String> = None;
        let mut muxed_height: u64 = 0;

        if let Some(fmts) = formats {
            for f in fmts {
                let url = f.get("url").and_then(|v| v.as_str()).unwrap_or("");
                let h = f.get("height").and_then(|v| v.as_u64()).unwrap_or(360);
                if !url.is_empty() && h <= max_height && h >= muxed_height {
                    muxed_height = h;
                    muxed_url = Some(url.to_string());
                } else if !url.is_empty() && muxed_url.is_none() {
                    muxed_url = Some(url.to_string());
                }
            }
        }

        let mut audio_mp4_url: Option<String> = None;
        let mut best_mp4_bitrate: u64 = 0;
        let mut audio_url: Option<String> = None;
        let mut best_audio_bitrate: u64 = 0;
        let mut fallback_audio_url: Option<String> = None;
        let mut fallback_audio_bitrate: u64 = 0;
        let mut video_only_url: Option<String> = None;
        let mut best_video_only_height: u64 = 0;

        if let Some(adp) = adaptive {
            for f in adp {
                let mime = f.get("mimeType").and_then(|v| v.as_str()).unwrap_or("");
                let url = f.get("url").and_then(|v| v.as_str()).unwrap_or("");
                let bitrate = f
                    .get("averageBitrate")
                    .and_then(|v| v.as_u64())
                    .or_else(|| f.get("bitrate").and_then(|v| v.as_u64()))
                    .unwrap_or(0);
                let h = f.get("height").and_then(|v| v.as_u64()).unwrap_or(0);

                if mime.starts_with("audio/") && !url.is_empty() {
                    if mime.starts_with("audio/mp4") && bitrate <= max_audio_bps && bitrate >= best_mp4_bitrate {
                        best_mp4_bitrate = bitrate;
                        audio_mp4_url = Some(url.to_string());
                    }
                    if bitrate <= max_audio_bps && bitrate >= best_audio_bitrate {
                        best_audio_bitrate = bitrate;
                        audio_url = Some(url.to_string());
                    }
                    if bitrate >= fallback_audio_bitrate {
                        fallback_audio_bitrate = bitrate;
                        fallback_audio_url = Some(url.to_string());
                    }
                } else if mime.starts_with("video/") && !url.is_empty() && h > 0 && h <= max_height && h >= best_video_only_height {
                    best_video_only_height = h;
                    video_only_url = Some(url.to_string());
                }
            }
        }

        let selected_audio = audio_mp4_url
            .or(audio_url)
            .or(fallback_audio_url)
            .or_else(|| muxed_url.clone());
        let video_details = json.get("videoDetails");
        let duration_ms = video_details
            .and_then(|v| v.get("lengthSeconds"))
            .and_then(|v| v.as_str())
            .and_then(|s| s.parse::<u64>().ok())
            .unwrap_or(0)
            * 1000;

        let result = StreamResult {
            audio_url: selected_audio,
            video_url: muxed_url.clone().or_else(|| video_only_url.clone()),
            has_video: muxed_url.is_some() || video_only_url.is_some(),
            video_only_url,
            duration_ms,
            title: video_details
                .and_then(|v| v.get("title"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
            artist: video_details
                .and_then(|v| v.get("author"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
            thumbnail_url: format!("https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"),
            subtitles: parse_caption_tracks(&json),
        };

        {
            let mut guard = self.stream_cache.write().await;
            guard.insert(
                cache_key,
                CachedStream {
                    result: result.clone(),
                    inserted_at: Instant::now(),
                },
            );
        }

        Some(result)
    }

    async fn fetch_android_vr_player_json(&self, video_id: &str) -> Option<Value> {
        let body = json!({
            "context": {
                "client": {
                    "clientName": "ANDROID_VR",
                    "clientVersion": "1.61.48",
                    "deviceMake": "Oculus",
                    "deviceModel": "Quest 3",
                    "osName": "Android",
                    "osVersion": "12L",
                    "androidSdkVersion": 32,
                    "hl": "en",
                    "gl": "US"
                }
            },
            "videoId": video_id,
            "contentCheckOk": true,
            "racyCheckOk": true
        });

        let resp = self
            .http
            .post("https://www.youtube.com/youtubei/v1/player?prettyPrint=false")
            .header(
                "User-Agent",
                "com.google.android.apps.youtube.vr.oculus/1.61.48 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip",
            )
            .json(&body)
            .send()
            .await
            .ok()?;

        if !resp.status().is_success() {
            return None;
        }
        resp.json::<Value>().await.ok()
    }

    async fn fetch_ios_player_json(&self, video_id: &str) -> Option<Value> {
        let body = json!({
            "context": {
                "client": {
                    "clientName": "IOS",
                    "clientVersion": "19.45.4",
                    "deviceMake": "Apple",
                    "deviceModel": "iPhone16,2",
                    "osName": "iPhone",
                    "osVersion": "18.1.0.22B83",
                    "hl": "en",
                    "gl": "US"
                }
            },
            "videoId": video_id,
            "contentCheckOk": true,
            "racyCheckOk": true
        });

        let resp = self
            .http
            .post("https://www.youtube.com/youtubei/v1/player?prettyPrint=false")
            .header(
                "User-Agent",
                "com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X)",
            )
            .json(&body)
            .send()
            .await
            .ok()?;

        if !resp.status().is_success() {
            return None;
        }
        resp.json::<Value>().await.ok()
    }

    pub async fn fetch_video_subtitles(&self, url: &str) -> Vec<SubtitleCue> {
        let Ok(resp) = self.http.get(url).header("User-Agent", USER_AGENT).send().await else {
            return vec![];
        };
        let Ok(raw) = resp.text().await else {
            return vec![];
        };
        if raw.contains("WEBVTT") {
            parse_vtt_subtitles(&raw)
        } else {
            vec![]
        }
    }
}

// ------------------------------------------------------------------ JSON Parsers

fn parse_caption_tracks(json: &Value) -> Vec<VideoSubtitleTrack> {
    let mut out = Vec::new();
    let Some(arr) = json
        .pointer("/captions/playerCaptionsTracklistRenderer/captionTracks")
        .and_then(|v| v.as_array())
    else {
        return out;
    };

    for item in arr {
        let Some(raw_url) = item.get("baseUrl").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) else {
            continue;
        };
        let base_url = if raw_url.starts_with('/') {
            format!("https://www.youtube.com{raw_url}")
        } else {
            raw_url.to_string()
        };
        let vtt_url = if base_url.contains("fmt=") {
            base_url
        } else if base_url.contains('?') {
            format!("{base_url}&fmt=vtt")
        } else {
            format!("{base_url}?fmt=vtt")
        };
        let lang = item
            .get("languageCode")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or("und")
            .to_string();
        let is_auto = item.get("kind").and_then(|v| v.as_str()) == Some("asr");
        let raw_name = item
            .get("name")
            .map(extract_runs_text)
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| lang.to_uppercase());
        let label = if is_auto && !raw_name.to_lowercase().contains("auto") {
            format!("{raw_name} (Auto)")
        } else {
            raw_name
        };

        out.push(VideoSubtitleTrack {
            language_code: lang,
            label,
            url: vtt_url,
            is_auto_generated: is_auto,
        });
    }
    out
}

fn parse_vtt_subtitles(raw: &str) -> Vec<SubtitleCue> {
    let re = Regex::new(r"(\d{1,2}:)?(\d{2}):(\d{2})\.(\d{3})\s+-->\s+(\d{1,2}:)?(\d{2}):(\d{2})\.(\d{3})").ok();
    let Some(re) = re else { return vec![] };
    let tag_re = Regex::new(r"<[^>]+>").unwrap();

    let mut cues = Vec::new();
    let lines: Vec<&str> = raw.lines().collect();
    let mut i = 0;
    while i < lines.len() {
        if let Some(caps) = re.captures(lines[i]) {
            let start_ms = parse_ts_caps(&caps, 1);
            let end_ms = parse_ts_caps(&caps, 5);
            i += 1;
            let mut text_lines = Vec::new();
            while i < lines.len() && !lines[i].trim().is_empty() {
                let cleaned = tag_re.replace_all(lines[i].trim(), "").to_string();
                if !cleaned.is_empty() {
                    text_lines.push(cleaned);
                }
                i += 1;
            }
            let text = text_lines.join(" ");
            if !text.is_empty() {
                cues.push(SubtitleCue {
                    start_ms,
                    end_ms,
                    text,
                });
            }
        } else {
            i += 1;
        }
    }
    cues
}

fn parse_ts_caps(caps: &regex::Captures, offset: usize) -> u64 {
    let hrs: u64 = caps
        .get(offset)
        .and_then(|m| m.as_str().trim_end_matches(':').parse().ok())
        .unwrap_or(0);
    let mins: u64 = caps
        .get(offset + 1)
        .and_then(|m| m.as_str().parse().ok())
        .unwrap_or(0);
    let secs: u64 = caps
        .get(offset + 2)
        .and_then(|m| m.as_str().parse().ok())
        .unwrap_or(0);
    let ms: u64 = caps
        .get(offset + 3)
        .and_then(|m| m.as_str().parse().ok())
        .unwrap_or(0);
    hrs * 3_600_000 + mins * 60_000 + secs * 1_000 + ms
}

fn parse_browse_shelves(json: &Value, default_badge: &str) -> Vec<HomeShelf> {
    let mut shelves = Vec::new();
    let sections = json
        .pointer("/contents/singleColumnBrowseResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents")
        .or_else(|| json.pointer("/contents/twoColumnBrowseResultsRenderer/secondaryContents/sectionListRenderer/contents"))
        .or_else(|| json.pointer("/contents/sectionListRenderer/contents"))
        .and_then(|v| v.as_array());

    let Some(sections) = sections else {
        return shelves;
    };

    for sec in sections {
        if let Some(carousel) = sec.get("musicCarouselShelfRenderer") {
            let title = carousel
                .pointer("/header/musicCarouselShelfBasicHeaderRenderer/title")
                .map(extract_runs_text)
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Recommended".to_string());
            let mut items = Vec::new();
            let mut playlists = Vec::new();
            let mut artists = Vec::new();

            if let Some(contents) = carousel.get("contents").and_then(|v| v.as_array()) {
                for c in contents {
                    if let Some(r) = c.get("musicResponsiveListItemRenderer") {
                        if let Some(t) = parse_responsive_list_item(r, false) {
                            items.push(t);
                        }
                    } else if let Some(two) = c.get("musicTwoRowItemRenderer") {
                        parse_two_row_item(two, &mut items, &mut playlists, &mut artists);
                    }
                }
            }

            if !items.is_empty() || !playlists.is_empty() || !artists.is_empty() {
                shelves.push(HomeShelf {
                    title,
                    subtitle: String::new(),
                    badge: default_badge.to_string(),
                    items,
                    playlists,
                    artists,
                });
            }
        } else if let Some(shelf) = sec.get("musicShelfRenderer") {
            let title = shelf
                .get("title")
                .map(extract_runs_text)
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Tracks".to_string());
            let mut items = Vec::new();
            if let Some(contents) = shelf.get("contents").and_then(|v| v.as_array()) {
                for c in contents {
                    if let Some(r) = c.get("musicResponsiveListItemRenderer") {
                        if let Some(t) = parse_responsive_list_item(r, false) {
                            items.push(t);
                        }
                    }
                }
            }
            if !items.is_empty() {
                shelves.push(HomeShelf {
                    title,
                    subtitle: String::new(),
                    badge: default_badge.to_string(),
                    items,
                    playlists: vec![],
                    artists: vec![],
                });
            }
        } else if let Some(ps) = sec.get("musicPlaylistShelfRenderer") {
            let mut items = Vec::new();
            if let Some(contents) = ps.get("contents").and_then(|v| v.as_array()) {
                for c in contents {
                    if let Some(r) = c.get("musicResponsiveListItemRenderer") {
                        if let Some(t) = parse_responsive_list_item(r, false) {
                            items.push(t);
                        }
                    }
                }
            }
            if !items.is_empty() {
                shelves.push(HomeShelf {
                    title: "Playlist Tracks".to_string(),
                    subtitle: String::new(),
                    badge: default_badge.to_string(),
                    items,
                    playlists: vec![],
                    artists: vec![],
                });
            }
        }
    }
    shelves
}

fn parse_two_row_item(
    two: &Value,
    items: &mut Vec<YuriTrack>,
    playlists: &mut Vec<YuriPlaylist>,
    artists: &mut Vec<YuriArtist>,
) {
    let title = two.get("title").map(extract_runs_text).unwrap_or_default();
    if title.is_empty() {
        return;
    }
    let subtitle = two.get("subtitle").map(extract_runs_text).unwrap_or_default();
    let thumb = two
        .pointer("/thumbnailRenderer/musicThumbnailRenderer/thumbnail")
        .map(extract_thumbnail)
        .unwrap_or_default();

    if let Some(vid) = two
        .pointer("/navigationEndpoint/watchEndpoint/videoId")
        .and_then(|v| v.as_str())
    {
        let pid = two
            .pointer("/navigationEndpoint/watchEndpoint/playlistId")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());
        items.push(YuriTrack {
            id: vid.to_string(),
            title,
            artist: artist_from_subtitle(&subtitle),
            artist_browse_id: None,
            album: String::new(),
            duration_text: String::new(),
            duration_seconds: 0,
            thumbnail_url: thumb,
            is_video: false,
            is_general_video: false,
            view_count_text: String::new(),
            playlist_id: pid,
            params: None,
        });
    } else if let Some(bid) = two
        .pointer("/navigationEndpoint/browseEndpoint/browseId")
        .and_then(|v| v.as_str())
    {
        if bid.starts_with("UC") {
            artists.push(YuriArtist {
                id: bid.to_string(),
                name: title,
                subtitle,
                subscriber_count: String::new(),
                thumbnail_url: thumb,
                backdrop_url: String::new(),
                browse_id: Some(bid.to_string()),
                top_tracks: vec![],
                videos: vec![],
                albums: vec![],
            });
        } else {
            playlists.push(YuriPlaylist {
                id: bid.to_string(),
                browse_id: bid.to_string(),
                title,
                subtitle,
                thumbnail_url: thumb,
                tracks: vec![],
                is_local: false,
                is_pinned: false,
                updated_at: 0,
            });
        }
    }
}

fn parse_search_results(json: &Value, filter: &str) -> SearchResults {
    let mut results = SearchResults::default();
    let sections = json
        .pointer("/contents/tabbedSearchResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents")
        .and_then(|v| v.as_array());

    let Some(sections) = sections else {
        return results;
    };

    for sec in sections {
        // Card shelf (Top result)
        if let Some(card) = sec.get("musicCardShelfRenderer") {
            let title = card.get("title").map(extract_runs_text).unwrap_or_default();
            let subtitle = card.get("subtitle").map(extract_runs_text).unwrap_or_default();
            let thumb = card
                .pointer("/thumbnail/musicThumbnailRenderer/thumbnail")
                .map(extract_thumbnail)
                .unwrap_or_default();
            if let Some(vid) = card
                .pointer("/onTap/watchEndpoint/videoId")
                .and_then(|v| v.as_str())
            {
                results.tracks.push(YuriTrack {
                    id: vid.to_string(),
                    title,
                    artist: artist_from_subtitle(&subtitle),
                    artist_browse_id: None,
                    album: String::new(),
                    duration_text: String::new(),
                    duration_seconds: 0,
                    thumbnail_url: thumb,
                    is_video: false,
                    is_general_video: false,
                    view_count_text: String::new(),
                    playlist_id: None,
                    params: None,
                });
            } else if let Some(bid) = card
                .pointer("/onTap/browseEndpoint/browseId")
                .and_then(|v| v.as_str())
            {
                if bid.starts_with("UC") {
                    results.artists.push(YuriArtist {
                        id: bid.to_string(),
                        name: title,
                        subtitle,
                        subscriber_count: String::new(),
                        thumbnail_url: thumb,
                        backdrop_url: String::new(),
                        browse_id: Some(bid.to_string()),
                        top_tracks: vec![],
                        videos: vec![],
                        albums: vec![],
                    });
                } else {
                    results.playlists.push(YuriPlaylist {
                        id: bid.to_string(),
                        browse_id: bid.to_string(),
                        title,
                        subtitle,
                        thumbnail_url: thumb,
                        tracks: vec![],
                        is_local: false,
                        is_pinned: false,
                        updated_at: 0,
                    });
                }
            }
        }

        if let Some(shelf) = sec.get("musicShelfRenderer") {
            let shelf_title = shelf
                .get("title")
                .map(extract_runs_text)
                .unwrap_or_default()
                .to_lowercase();
            let force_video = filter == "VIDEOS" || shelf_title.contains("video");
            if let Some(contents) = shelf.get("contents").and_then(|v| v.as_array()) {
                for c in contents {
                    let Some(r) = c.get("musicResponsiveListItemRenderer") else {
                        continue;
                    };
                    if filter == "ARTISTS" || shelf_title.contains("artist") {
                        if let Some(a) = parse_artist_from_responsive_item(r) {
                            results.artists.push(a);
                            continue;
                        }
                    }
                    if filter == "PLAYLISTS"
                        || filter == "ALBUMS"
                        || shelf_title.contains("playlist")
                        || shelf_title.contains("album")
                    {
                        if let Some(p) = parse_playlist_from_responsive_item(r) {
                            results.playlists.push(p);
                            continue;
                        }
                    }
                    if let Some(t) = parse_responsive_list_item(r, force_video) {
                        results.tracks.push(t);
                    } else if let Some(a) = parse_artist_from_responsive_item(r) {
                        results.artists.push(a);
                    } else if let Some(p) = parse_playlist_from_responsive_item(r) {
                        results.playlists.push(p);
                    }
                }
            }
        }
    }

    results
}

fn parse_artist_from_responsive_item(r: &Value) -> Option<YuriArtist> {
    let bid = r
        .pointer("/navigationEndpoint/browseEndpoint/browseId")
        .and_then(|v| v.as_str())?;
    if !bid.starts_with("UC") {
        return None;
    }
    let cols = r.get("flexColumns").and_then(|v| v.as_array())?;
    let name = cols
        .first()
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text"))
        .map(extract_runs_text)
        .unwrap_or_default();
    let subtitle = cols
        .get(1)
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text"))
        .map(extract_runs_text)
        .unwrap_or_default();
    let thumb = r
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail")
        .map(extract_thumbnail)
        .unwrap_or_default();

    Some(YuriArtist {
        id: bid.to_string(),
        name,
        subtitle,
        subscriber_count: String::new(),
        thumbnail_url: thumb,
        backdrop_url: String::new(),
        browse_id: Some(bid.to_string()),
        top_tracks: vec![],
        videos: vec![],
        albums: vec![],
    })
}

fn parse_playlist_from_responsive_item(r: &Value) -> Option<YuriPlaylist> {
    let bid = r
        .pointer("/navigationEndpoint/browseEndpoint/browseId")
        .and_then(|v| v.as_str())?;
    if bid.starts_with("UC") {
        return None;
    }
    let cols = r.get("flexColumns").and_then(|v| v.as_array())?;
    let title = cols
        .first()
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text"))
        .map(extract_runs_text)
        .unwrap_or_default();
    let subtitle = cols
        .get(1)
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text"))
        .map(extract_runs_text)
        .unwrap_or_default();
    let thumb = r
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail")
        .map(extract_thumbnail)
        .unwrap_or_default();

    Some(YuriPlaylist {
        id: bid.to_string(),
        browse_id: bid.to_string(),
        title,
        subtitle,
        thumbnail_url: thumb,
        tracks: vec![],
        is_local: false,
        is_pinned: false,
        updated_at: 0,
    })
}

fn parse_responsive_list_item(r: &Value, force_video: bool) -> Option<YuriTrack> {
    let watch_endpoint = r
        .pointer("/overlay/musicItemThumbnailOverlayRenderer/content/musicPlayButtonRenderer/playNavigationEndpoint/watchEndpoint")
        .or_else(|| r.pointer("/navigationEndpoint/watchEndpoint"))
        .or_else(|| r.pointer("/flexColumns/0/musicResponsiveListItemFlexColumnRenderer/text/runs/0/navigationEndpoint/watchEndpoint"));

    let vid = watch_endpoint
        .and_then(|w| w.get("videoId"))
        .and_then(|v| v.as_str())
        .or_else(|| r.pointer("/playlistItemData/videoId").and_then(|v| v.as_str()))?;

    let cols = r.get("flexColumns").and_then(|v| v.as_array())?;
    let title = cols
        .first()
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text"))
        .map(extract_runs_text)
        .filter(|s| !s.is_empty())?;

    let subtitle_val = cols
        .get(1)
        .and_then(|c| c.pointer("/musicResponsiveListItemFlexColumnRenderer/text"));
    let subtitle = subtitle_val.map(extract_runs_text).unwrap_or_default();

    let artist_browse_id = subtitle_val
        .and_then(|v| v.get("runs"))
        .and_then(|v| v.as_array())
        .and_then(|runs| {
            runs.iter().find_map(|run| {
                let bid = run.pointer("/navigationEndpoint/browseEndpoint/browseId").and_then(|s| s.as_str())?;
                if bid.starts_with("UC") {
                    Some(bid.to_string())
                } else {
                    None
                }
            })
        });

    let thumb = r
        .pointer("/thumbnail/musicThumbnailRenderer/thumbnail")
        .map(extract_thumbnail)
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{vid}/hqdefault.jpg"));

    let duration_text = subtitle
        .split(" • ")
        .last()
        .filter(|p| p.contains(':'))
        .unwrap_or("")
        .to_string();

    let pid = watch_endpoint
        .and_then(|w| w.get("playlistId"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    Some(YuriTrack {
        id: vid.to_string(),
        title,
        artist: artist_from_subtitle(&subtitle),
        artist_browse_id,
        album: String::new(),
        duration_seconds: parse_duration_seconds(&duration_text),
        duration_text,
        thumbnail_url: thumb,
        is_video: force_video || subtitle.to_lowercase().contains("video"),
        is_general_video: false,
        view_count_text: String::new(),
        playlist_id: pid,
        params: None,
    })
}

fn parse_web_video_renderer(v: &Value) -> Option<YuriTrack> {
    let vid = v.get("videoId").and_then(|s| s.as_str())?;
    let title = v.get("title").map(extract_runs_text).filter(|s| !s.is_empty())?;
    let artist = v
        .get("ownerText")
        .or_else(|| v.get("longBylineText"))
        .map(extract_runs_text)
        .unwrap_or_else(|| "YouTube".to_string());
    let artist_browse_id = v
        .pointer("/ownerText/runs/0/navigationEndpoint/browseEndpoint/browseId")
        .and_then(|s| s.as_str())
        .map(|s| s.to_string());
    let duration_text = v.get("lengthText").map(extract_runs_text).unwrap_or_default();
    let view_count_text = v
        .get("shortViewCountText")
        .or_else(|| v.get("viewCountText"))
        .map(extract_runs_text)
        .unwrap_or_default();
    let thumb = v
        .get("thumbnail")
        .map(extract_thumbnail)
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{vid}/hqdefault.jpg"));

    Some(YuriTrack {
        id: vid.to_string(),
        title,
        artist,
        artist_browse_id,
        album: String::new(),
        duration_seconds: parse_duration_seconds(&duration_text),
        duration_text,
        thumbnail_url: thumb,
        is_video: true,
        is_general_video: true,
        view_count_text,
        playlist_id: None,
        params: None,
    })
}

fn parse_playlist_panel_video(r: &Value, playlist_id: Option<String>) -> Option<YuriTrack> {
    let vid = r.get("videoId").and_then(|v| v.as_str())?;
    let title = r.get("title").map(extract_runs_text).filter(|s| !s.is_empty())?;
    let subtitle = r.get("longBylineText").map(extract_runs_text).unwrap_or_default();
    let duration_text = r.get("lengthText").map(extract_runs_text).unwrap_or_default();
    let thumb = r
        .get("thumbnail")
        .map(extract_thumbnail)
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{vid}/hqdefault.jpg"));

    Some(YuriTrack {
        id: vid.to_string(),
        title,
        artist: artist_from_subtitle(&subtitle),
        artist_browse_id: None,
        album: String::new(),
        duration_seconds: parse_duration_seconds(&duration_text),
        duration_text,
        thumbnail_url: thumb,
        is_video: false,
        is_general_video: false,
        view_count_text: String::new(),
        playlist_id,
        params: None,
    })
}

fn artist_from_subtitle(subtitle: &str) -> String {
    let parts: Vec<&str> = subtitle
        .split(" • ")
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .collect();
    if parts.is_empty() {
        return "YouTube Music".to_string();
    }
    let ignored = ["song", "video", "single", "ep", "album", "playlist"];
    for p in &parts {
        let low = p.to_lowercase();
        if !ignored.contains(&low.as_str()) && !p.contains(':') && !low.contains("views") {
            return (*p).to_string();
        }
    }
    parts[0].to_string()
}

fn extract_runs_text(obj: &Value) -> String {
    if let Some(simple) = obj.get("simpleText").and_then(|v| v.as_str()) {
        return simple.to_string();
    }
    if let Some(runs) = obj.get("runs").and_then(|v| v.as_array()) {
        return runs
            .iter()
            .filter_map(|r| r.get("text").and_then(|t| t.as_str()))
            .collect::<Vec<_>>()
            .join("");
    }
    String::new()
}

fn extract_thumbnail(obj: &Value) -> String {
    let Some(arr) = obj.get("thumbnails").and_then(|v| v.as_array()) else {
        return String::new();
    };
    arr.last()
        .and_then(|t| t.get("url"))
        .and_then(|u| u.as_str())
        .unwrap_or("")
        .to_string()
}

fn parse_duration_seconds(duration_text: &str) -> u64 {
    let parts: Vec<u64> = duration_text
        .split(':')
        .filter_map(|p| p.trim().parse::<u64>().ok())
        .collect();
    match parts.len() {
        2 => parts[0] * 60 + parts[1],
        3 => parts[0] * 3600 + parts[1] * 60 + parts[2],
        _ => 0,
    }
}
