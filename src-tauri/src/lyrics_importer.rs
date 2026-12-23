use std::time::{SystemTime, UNIX_EPOCH};

use regex::Regex;
use reqwest::Client;
use serde_json::Value;

use crate::innertube::InnerTubeClient;
use crate::models::{LyricLine, LyricsResponse, YuriPlaylist, YuriTrack};

const USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

pub async fn get_synced_lyrics(
    ytm: &InnerTubeClient,
    title: &str,
    artist: &str,
    lyrics_browse_id: Option<String>,
) -> LyricsResponse {
    let bracket_re = Regex::new(r"\(.*?\)|\[.*?\]|【.*?】").unwrap();
    let clean_title = bracket_re.replace_all(title, "").trim().to_string();
    let clean_artist = artist
        .split([',', '•', '&'])
        .next()
        .unwrap_or(artist)
        .split("feat.")
        .next()
        .unwrap_or(artist)
        .trim()
        .to_string();

    // 1. Try exact LRCLIB /api/get first
    let enc_track = urlencoding::encode(&clean_title);
    let enc_artist = urlencoding::encode(&clean_artist);
    let get_url = format!("https://lrclib.net/api/get?track_name={enc_track}&artist_name={enc_artist}");
    if let Ok(resp) = ytm.http.get(&get_url).header("User-Agent", USER_AGENT).send().await {
        if resp.status().is_success() {
            if let Ok(item) = resp.json::<Value>().await {
                if let Some(res) = extract_lrclib_item(&item) {
                    return res;
                }
            }
        }
    }

    // 2. Try LRCLIB /api/search with full clean title + artist, then split dual titles
    let mut candidate_titles = vec![clean_title.clone()];
    for sep in [" - ", " / ", "｜", " | "] {
        if let Some((left, _)) = clean_title.split_once(sep) {
            let trimmed = left.trim().to_string();
            if !trimmed.is_empty() && !candidate_titles.contains(&trimmed) {
                candidate_titles.push(trimmed);
            }
        }
    }

    let mut plain_fallback: Option<String> = None;
    for cand in &candidate_titles {
        let raw_query = format!("{cand} {clean_artist}");
        let query = urlencoding::encode(&raw_query);
        let url = format!("https://lrclib.net/api/search?q={query}");
        if let Ok(resp) = ytm.http.get(&url).header("User-Agent", USER_AGENT).send().await {
            if resp.status().is_success() {
                if let Ok(arr) = resp.json::<Vec<Value>>().await {
                    for item in &arr {
                        if let Some(synced) = item.get("syncedLyrics").and_then(|v| v.as_str()) {
                            if !synced.trim().is_empty() {
                                let parsed = parse_lrc(synced);
                                if !parsed.is_empty() {
                                    return LyricsResponse {
                                        synced: parsed,
                                        plain: None,
                                    };
                                }
                            }
                        }
                    }
                    if plain_fallback.is_none() {
                        plain_fallback = arr
                            .first()
                            .and_then(|o| o.get("plainLyrics"))
                            .and_then(|v| v.as_str())
                            .filter(|s| !s.trim().is_empty())
                            .map(|s| s.to_string());
                    }
                }
            }
        }
    }

    if let Some(plain) = plain_fallback {
        return LyricsResponse {
            synced: vec![],
            plain: Some(plain),
        };
    }

    // 3. Fallback to YouTube Music lyrics browse endpoint
    let plain = if let Some(bid) = lyrics_browse_id {
        ytm.get_lyrics_ytm(&bid).await
    } else {
        None
    };

    LyricsResponse {
        synced: vec![],
        plain,
    }
}

fn extract_lrclib_item(item: &Value) -> Option<LyricsResponse> {
    if let Some(synced) = item.get("syncedLyrics").and_then(|v| v.as_str()) {
        if !synced.trim().is_empty() {
            let parsed = parse_lrc(synced);
            if !parsed.is_empty() {
                return Some(LyricsResponse {
                    synced: parsed,
                    plain: None,
                });
            }
        }
    }
    if let Some(plain) = item.get("plainLyrics").and_then(|v| v.as_str()) {
        if !plain.trim().is_empty() {
            return Some(LyricsResponse {
                synced: vec![],
                plain: Some(plain.to_string()),
            });
        }
    }
    None
}

pub fn parse_lrc(lrc: &str) -> Vec<LyricLine> {
    let re = Regex::new(r"\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)").unwrap();
    let mut lines = Vec::new();
    for line in lrc.lines() {
        if let Some(caps) = re.captures(line.trim()) {
            let min: u64 = caps.get(1).and_then(|m| m.as_str().parse().ok()).unwrap_or(0);
            let sec: u64 = caps.get(2).and_then(|m| m.as_str().parse().ok()).unwrap_or(0);
            let frac_raw = caps.get(3).map(|m| m.as_str()).unwrap_or("");
            let ms_part: u64 = match frac_raw.len() {
                1 => frac_raw.parse::<u64>().unwrap_or(0) * 100,
                2 => frac_raw.parse::<u64>().unwrap_or(0) * 10,
                3 => frac_raw.parse::<u64>().unwrap_or(0),
                _ => 0,
            };
            let text = caps.get(4).map(|m| m.as_str().trim()).unwrap_or("");
            if !text.is_empty() {
                lines.push(LyricLine {
                    time_ms: min * 60_000 + sec * 1_000 + ms_part,
                    text: text.to_string(),
                });
            }
        }
    }
    lines.sort_by_key(|l| l.time_ms);
    lines
}

pub async fn translate_or_romanize(
    http: &Client,
    lines: Vec<String>,
    mode: &str,
    target_lang: &str,
) -> Vec<String> {
    if lines.is_empty() || mode == "ORIGINAL" {
        return lines;
    }

    let romanize = mode == "ROMAJI";
    let tl = if romanize { "en" } else { target_lang };
    let url = if romanize {
        format!("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={tl}&dt=t&dt=rm")
    } else {
        format!("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={tl}&dt=t")
    };

    // Try batched request first
    let joined = lines.join("\n");
    if let Some(sentences) = fetch_gt_sentences(http, &url, &joined).await {
        if romanize {
            let mut sb = String::new();
            for item in &sentences {
                if let Some(arr) = item.as_array() {
                    if arr.first().map(|v| v.is_null()).unwrap_or(false) {
                        if let Some(src_translit) = arr.get(3).and_then(|v| v.as_str()) {
                            sb.push_str(src_translit);
                        }
                    }
                }
            }
            let split: Vec<String> = sb.lines().map(|s| s.trim().to_string()).collect();
            if split.len() == lines.len() {
                return split;
            }
        } else {
            let mut out = Vec::new();
            let mut current = String::new();
            for item in &sentences {
                let Some(arr) = item.as_array() else { continue };
                let Some(trans) = arr.first().and_then(|v| v.as_str()) else {
                    continue;
                };
                let orig = arr.get(1).and_then(|v| v.as_str()).unwrap_or("");
                current.push_str(&trans.replace('\n', " "));
                if orig.ends_with('\n') || trans.ends_with('\n') {
                    out.push(current.trim().to_string());
                    current.clear();
                }
            }
            if !current.trim().is_empty() {
                out.push(current.trim().to_string());
            }
            if out.len() == lines.len() {
                return out;
            }
        }
    }

    // Per-line parallel fallback when batch alignment differs
    let mut final_out = Vec::with_capacity(lines.len());
    for chunk in lines.chunks(6) {
        let futs = chunk.iter().map(|line| async {
            if line.trim().is_empty() {
                return line.clone();
            }
            let Some(sentences) = fetch_gt_sentences(http, &url, line).await else {
                return line.clone();
            };
            if romanize {
                let mut r = String::new();
                for item in &sentences {
                    if let Some(arr) = item.as_array() {
                        if arr.first().map(|v| v.is_null()).unwrap_or(false) {
                            if let Some(src_translit) = arr.get(3).and_then(|v| v.as_str()) {
                                r.push_str(src_translit);
                            }
                        }
                    }
                }
                if r.trim().is_empty() { line.clone() } else { r.trim().to_string() }
            } else {
                let mut t = String::new();
                for item in &sentences {
                    if let Some(s) = item.as_array().and_then(|a| a.first()).and_then(|v| v.as_str()) {
                        t.push_str(s);
                    }
                }
                if t.trim().is_empty() { line.clone() } else { t.trim().to_string() }
            }
        });
        let chunk_res = futures_util::future::join_all(futs).await;
        final_out.extend(chunk_res);
    }
    final_out
}

async fn fetch_gt_sentences(http: &Client, url: &str, text: &str) -> Option<Vec<Value>> {
    let resp = http
        .post(url)
        .header("User-Agent", "Mozilla/5.0")
        .form(&[("q", text)])
        .send()
        .await
        .ok()?;
    let raw = resp.text().await.ok()?;
    if !raw.starts_with('[') {
        return None;
    }
    let root = serde_json::from_str::<Value>(&raw).ok()?;
    root.get(0).and_then(|v| v.as_array()).cloned()
}

pub async fn import_playlist_from_url(ytm: &InnerTubeClient, raw_url: &str) -> Option<YuriPlaylist> {
    let mut url = raw_url.trim().to_string();
    if url.is_empty() {
        return None;
    }

    let lower = url.to_lowercase();
    if lower.contains("spotify.link") || lower.contains("deezer.page.link") || lower.contains("dzr.page.link") {
        if let Ok(resp) = ytm.http.get(&url).header("User-Agent", USER_AGENT).send().await {
            url = resp.url().to_string();
        }
    }

    let low = url.to_lowercase();
    if low.contains("youtube.com") || low.contains("youtu.be") {
        return import_youtube(ytm, &url).await;
    }
    if low.contains("deezer.com") {
        return import_deezer(ytm, &url).await;
    }
    if low.contains("spotify.com") {
        return import_spotify(ytm, &url).await;
    }

    if url.starts_with("PL")
        || url.starts_with("OLAK")
        || url.starts_with("RD")
        || url.starts_with("MPRE")
        || url.starts_with("VL")
    {
        return ytm.get_playlist_tracks(&url).await.map(|mut p| {
            p.is_local = true;
            p
        });
    }
    None
}

async fn import_youtube(ytm: &InnerTubeClient, url: &str) -> Option<YuriPlaylist> {
    let list_re = Regex::new(r"[?&]list=([a-zA-Z0-9_-]+)").ok()?;
    let browse_re = Regex::new(r"/browse/([a-zA-Z0-9_-]+)").ok()?;
    let target_id = list_re
        .captures(url)
        .and_then(|c| c.get(1))
        .or_else(|| browse_re.captures(url).and_then(|c| c.get(1)))?
        .as_str()
        .to_string();

    let mut remote = ytm.get_playlist_tracks(&target_id).await?;
    if remote.tracks.is_empty() {
        return None;
    }
    let now = now_ms();
    remote.id = format!("imp_yt_{now}");
    remote.subtitle = format!("Imported from YouTube • {} tracks", remote.tracks.len());
    remote.is_local = true;
    remote.updated_at = now;
    Some(remote)
}

async fn import_deezer(ytm: &InnerTubeClient, url: &str) -> Option<YuriPlaylist> {
    let pl_re = Regex::new(r"playlist/(\d+)").ok()?;
    let al_re = Regex::new(r"album/(\d+)").ok()?;
    let (endpoint, target_id) = if let Some(c) = pl_re.captures(url) {
        ("playlist", c.get(1)?.as_str())
    } else if let Some(c) = al_re.captures(url) {
        ("album", c.get(1)?.as_str())
    } else {
        return None;
    };

    let api_url = format!("https://api.deezer.com/{endpoint}/{target_id}");
    let json = ytm
        .http
        .get(&api_url)
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .ok()?
        .json::<Value>()
        .await
        .ok()?;

    if json.get("error").is_some() {
        return None;
    }

    let title = json
        .get("title")
        .and_then(|v| v.as_str())
        .unwrap_or("Deezer Playlist")
        .to_string();
    let cover = json
        .get("cover_big")
        .or_else(|| json.get("picture_big"))
        .or_else(|| json.get("cover_medium"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let album_artist = json
        .pointer("/artist/name")
        .and_then(|v| v.as_str())
        .unwrap_or("");

    let data = json.pointer("/tracks/data").and_then(|v| v.as_array())?;
    let mut queries = Vec::new();
    for item in data.iter().take(200) {
        let t_title = item.get("title").and_then(|v| v.as_str()).unwrap_or("");
        let t_artist = item
            .pointer("/artist/name")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(album_artist);
        if !t_title.is_empty() {
            queries.push(format!("{t_title} {t_artist}").trim().to_string());
        }
    }

    let matched = match_tracks_on_ytm(ytm, queries).await;
    let now = now_ms();
    Some(YuriPlaylist {
        id: format!("imp_dz_{now}"),
        browse_id: format!("imp_dz_{now}"),
        title,
        subtitle: format!("Imported from Deezer • {} tracks", matched.len()),
        thumbnail_url: if cover.is_empty() {
            matched.first().map(|t| t.high_res_thumbnail()).unwrap_or_default()
        } else {
            cover
        },
        tracks: matched,
        is_local: true,
        is_pinned: false,
        updated_at: now,
    })
}

async fn import_spotify(ytm: &InnerTubeClient, url: &str) -> Option<YuriPlaylist> {
    let pl_re = Regex::new(r"playlist/([a-zA-Z0-9]+)").ok()?;
    let al_re = Regex::new(r"album/([a-zA-Z0-9]+)").ok()?;
    let (kind, target_id) = if let Some(c) = pl_re.captures(url) {
        ("playlist", c.get(1)?.as_str())
    } else if let Some(c) = al_re.captures(url) {
        ("album", c.get(1)?.as_str())
    } else {
        return None;
    };

    let embed_url = format!("https://open.spotify.com/embed/{kind}/{target_id}");
    let html = ytm
        .http
        .get(&embed_url)
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .ok()?
        .text()
        .await
        .ok()?;

    let mut title = if kind == "album" {
        "Spotify Album".to_string()
    } else {
        "Spotify Playlist".to_string()
    };
    let mut cover = String::new();
    let mut queries = Vec::new();

    let next_re = Regex::new(r#"(?s)<script id="__NEXT_DATA__" type="application/json">(.*?)</script>"#).ok()?;
    if let Some(caps) = next_re.captures(&html) {
        if let Ok(root) = serde_json::from_str::<Value>(caps.get(1)?.as_str()) {
            if let Some(entity) = root.pointer("/props/pageProps/state/data/entity") {
                title = entity
                    .get("name")
                    .or_else(|| entity.get("title"))
                    .and_then(|v| v.as_str())
                    .unwrap_or(&title)
                    .to_string();
                cover = entity
                    .pointer("/coverArt/sources/0/url")
                    .or_else(|| entity.pointer("/visualIdentity/image/0/url"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                let album_artist = entity.get("subtitle").and_then(|v| v.as_str()).unwrap_or("");
                if let Some(track_list) = entity.get("trackList").and_then(|v| v.as_array()) {
                    for t in track_list.iter().take(200) {
                        let t_title = t
                            .get("title")
                            .or_else(|| t.get("name"))
                            .and_then(|v| v.as_str())
                            .unwrap_or("");
                        let t_artist = t
                            .get("subtitle")
                            .and_then(|v| v.as_str())
                            .filter(|s| !s.is_empty())
                            .unwrap_or(album_artist);
                        if !t_title.is_empty() {
                            queries.push(format!("{t_title} {t_artist}").trim().to_string());
                        }
                    }
                }
            }
        }
    }

    if queries.is_empty() {
        return None;
    }

    let matched = match_tracks_on_ytm(ytm, queries).await;
    let now = now_ms();
    Some(YuriPlaylist {
        id: format!("imp_sp_{now}"),
        browse_id: format!("imp_sp_{now}"),
        title,
        subtitle: format!("Imported from Spotify • {} tracks", matched.len()),
        thumbnail_url: if cover.is_empty() {
            matched.first().map(|t| t.high_res_thumbnail()).unwrap_or_default()
        } else {
            cover
        },
        tracks: matched,
        is_local: true,
        is_pinned: false,
        updated_at: now,
    })
}

async fn match_tracks_on_ytm(ytm: &InnerTubeClient, queries: Vec<String>) -> Vec<YuriTrack> {
    let mut matched = Vec::new();
    for chunk in queries.chunks(8) {
        let futs = chunk.iter().map(|q| ytm.search(q, "SONGS"));
        let results = futures_util::future::join_all(futs).await;
        for res in results {
            if let Some(first) = res.tracks.into_iter().next() {
                matched.push(first);
            }
        }
    }
    matched
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
