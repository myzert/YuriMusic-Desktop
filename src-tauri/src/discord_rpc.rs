use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use futures_util::{SinkExt, StreamExt};
use reqwest::Client;
use serde_json::{json, Value};
use tokio::sync::{mpsc, RwLock};
use tokio_tungstenite::{connect_async, tungstenite::Message};

use crate::models::{DiscordRpcConfig, DiscordStatusResponse, YuriTrack};

const GATEWAY_URL: &str = "wss://gateway.discord.gg/?v=10&encoding=json";
const API_BASE: &str = "https://discord.com/api/v9";
const FALLBACK_APP_ID: &str = "1576880641528569907";
const YURI_ICON_URL: &str =
    "https://raw.githubusercontent.com/myzert/YuriMusic/main/app/src/main/res/drawable-nodpi/ic_yuri_launcher.jpg";
const YURI_RELEASES_URL: &str = "https://github.com/myzert/YuriMusic-Desktop/releases";

enum RpcCommand {
    UpdatePresence {
        config: DiscordRpcConfig,
        track: Option<YuriTrack>,
        is_playing: bool,
        position_ms: u64,
        duration_ms: u64,
        player_mode: String,
    },
    Disconnect,
}

pub struct DiscordRpcManager {
    http: Client,
    status: Arc<RwLock<DiscordStatusResponse>>,
    tx: Arc<RwLock<Option<mpsc::UnboundedSender<RpcCommand>>>>,
    asset_cache: Arc<RwLock<HashMap<String, String>>>,
}

impl DiscordRpcManager {
    pub fn new() -> Self {
        Self {
            http: Client::builder()
                .timeout(Duration::from_secs(10))
                .build()
                .unwrap_or_else(|_| Client::new()),
            status: Arc::new(RwLock::new(DiscordStatusResponse {
                state: "disconnected".to_string(),
                detail: None,
            })),
            tx: Arc::new(RwLock::new(None)),
            asset_cache: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub async fn get_status(&self) -> DiscordStatusResponse {
        self.status.read().await.clone()
    }

    pub async fn verify_token(&self, token: &str) -> Result<String, String> {
        let trimmed = token.trim();
        if trimmed.is_empty() {
            return Err("Token is empty".to_string());
        }
        let resp = self
            .http
            .get(format!("{API_BASE}/users/@me"))
            .header("Authorization", trimmed)
            .send()
            .await
            .map_err(|e| format!("Network error: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!("Invalid token (HTTP {})", resp.status()));
        }
        let json: Value = resp.json().await.map_err(|e| format!("Parse error: {e}"))?;
        let username = json
            .get("username")
            .and_then(|v| v.as_str())
            .unwrap_or("Discord User");
        Ok(username.to_string())
    }

    pub async fn update(
        &self,
        config: DiscordRpcConfig,
        track: Option<YuriTrack>,
        is_playing: bool,
        position_ms: u64,
        duration_ms: u64,
        player_mode: String,
    ) {
        if !config.enabled || config.token.trim().is_empty() {
            self.disconnect().await;
            return;
        }

        let mut guard = self.tx.write().await;
        if guard.is_none() {
            let (tx, rx) = mpsc::unbounded_channel();
            *guard = Some(tx);
            let status = self.status.clone();
            let http = self.http.clone();
            let asset_cache = self.asset_cache.clone();
            let tx_holder = self.tx.clone();
            tokio::spawn(async move {
                run_gateway_loop(rx, status, http, asset_cache, tx_holder).await;
            });
        }

        if let Some(sender) = guard.as_ref() {
            let _ = sender.send(RpcCommand::UpdatePresence {
                config,
                track,
                is_playing,
                position_ms,
                duration_ms,
                player_mode,
            });
        }
    }

    pub async fn disconnect(&self) {
        let mut guard = self.tx.write().await;
        if let Some(sender) = guard.take() {
            let _ = sender.send(RpcCommand::Disconnect);
        }
        *self.status.write().await = DiscordStatusResponse {
            state: "disconnected".to_string(),
            detail: None,
        };
    }
}

async fn resolve_external_asset(
    http: &Client,
    cache: &Arc<RwLock<HashMap<String, String>>>,
    token: &str,
    app_id: &str,
    url: &str,
) -> Option<String> {
    if url.is_empty() {
        return None;
    }
    {
        let g = cache.read().await;
        if let Some(v) = g.get(url) {
            return Some(v.clone());
        }
    }

    let resp = http
        .post(format!("{API_BASE}/applications/{app_id}/external-assets"))
        .header("Authorization", token)
        .json(&json!({ "urls": [url] }))
        .send()
        .await
        .ok()?;

    if !resp.status().is_success() {
        return None;
    }
    let arr = resp.json::<Vec<Value>>().await.ok()?;
    let path = arr.first()?.get("external_asset_path")?.as_str()?;
    let mp = format!("mp:{path}");
    cache.write().await.insert(url.to_string(), mp.clone());
    Some(mp)
}

async fn run_gateway_loop(
    mut rx: mpsc::UnboundedReceiver<RpcCommand>,
    status: Arc<RwLock<DiscordStatusResponse>>,
    http: Client,
    asset_cache: Arc<RwLock<HashMap<String, String>>>,
    tx_holder: Arc<RwLock<Option<mpsc::UnboundedSender<RpcCommand>>>>,
) {
    *status.write().await = DiscordStatusResponse {
        state: "connecting".to_string(),
        detail: None,
    };

    let Ok((ws_stream, _)) = connect_async(GATEWAY_URL).await else {
        *status.write().await = DiscordStatusResponse {
            state: "error".to_string(),
            detail: Some("Failed to connect to Discord Gateway".to_string()),
        };
        *tx_holder.write().await = None;
        return;
    };

    let (mut write, mut read) = ws_stream.split();
    let mut identified = false;
    let mut heartbeat_ms: u64 = 41250;
    let mut last_seq: Option<u64> = None;
    let mut last_cmd: Option<RpcCommand> = None;

    let mut heartbeat_interval = tokio::time::interval(Duration::from_millis(heartbeat_ms));
    heartbeat_interval.tick().await;

    loop {
        tokio::select! {
            Some(cmd) = rx.recv() => {
                match cmd {
                    RpcCommand::Disconnect => {
                        let _ = write.close().await;
                        break;
                    }
                    RpcCommand::UpdatePresence { config, track, is_playing, position_ms, duration_ms, player_mode } => {
                        if !identified {
                            let identify = json!({
                                "op": 2,
                                "d": {
                                    "token": config.token.trim(),
                                    "capabilities": 0,
                                    "properties": {
                                        "os": std::env::consts::OS,
                                        "browser": "Discord Client",
                                        "device": "desktop"
                                    },
                                    "presence": {
                                        "status": config.online_status,
                                        "since": 0,
                                        "activities": [],
                                        "afk": false
                                    }
                                }
                            });
                            if write.send(Message::Text(identify.to_string())).await.is_ok() {
                                identified = true;
                            }
                        }

                        let presence = build_presence_payload(
                            &http,
                            &asset_cache,
                            &config,
                            track.as_ref(),
                            is_playing,
                            position_ms,
                            duration_ms,
                            &player_mode,
                        ).await;

                        let _ = write.send(Message::Text(presence.to_string())).await;
                        last_cmd = Some(RpcCommand::UpdatePresence {
                            config, track, is_playing, position_ms, duration_ms, player_mode
                        });
                    }
                }
            }
            _ = heartbeat_interval.tick() => {
                let hb = json!({ "op": 1, "d": last_seq });
                if write.send(Message::Text(hb.to_string())).await.is_err() {
                    break;
                }
            }
            msg = read.next() => {
                let Some(Ok(msg)) = msg else { break };
                if let Message::Text(txt) = msg {
                    if let Ok(val) = serde_json::from_str::<Value>(&txt) {
                        if let Some(s) = val.get("s").and_then(|v| v.as_u64()) {
                            last_seq = Some(s);
                        }
                        let op = val.get("op").and_then(|v| v.as_u64()).unwrap_or(99);
                        if op == 10 {
                            if let Some(hb) = val.pointer("/d/heartbeat_interval").and_then(|v| v.as_u64()) {
                                heartbeat_ms = hb.max(5000);
                                heartbeat_interval = tokio::time::interval(Duration::from_millis(heartbeat_ms));
                                heartbeat_interval.tick().await;
                            }
                        } else if op == 0 && val.get("t").and_then(|v| v.as_str()) == Some("READY") {
                            let uname = val.pointer("/d/user/username").and_then(|v| v.as_str()).unwrap_or("Connected").to_string();
                            *status.write().await = DiscordStatusResponse {
                                state: "connected".to_string(),
                                detail: Some(uname),
                            };
                            if let Some(RpcCommand::UpdatePresence { config, track, is_playing, position_ms, duration_ms, player_mode }) = last_cmd.take() {
                                let presence = build_presence_payload(
                                    &http, &asset_cache, &config, track.as_ref(), is_playing, position_ms, duration_ms, &player_mode
                                ).await;
                                let _ = write.send(Message::Text(presence.to_string())).await;
                            }
                        }
                    }
                } else if let Message::Close(_) = msg {
                    break;
                }
            }
        }
    }

    *tx_holder.write().await = None;
}

async fn build_presence_payload(
    http: &Client,
    asset_cache: &Arc<RwLock<HashMap<String, String>>>,
    config: &DiscordRpcConfig,
    track: Option<&YuriTrack>,
    is_playing: bool,
    position_ms: u64,
    duration_ms: u64,
    player_mode: &str,
) -> Value {
    let mut activities = Vec::new();
    let should_show = track.is_some() && (is_playing || !config.hide_when_paused);

    if should_show {
        if let Some(t) = track {
            let app_id = if config.application_id.trim().is_empty() {
                FALLBACK_APP_ID
            } else {
                config.application_id.trim()
            };

            let mut activity = json!({
                "name": if config.app_name.trim().is_empty() { "YuriMusic" } else { config.app_name.trim() },
                "type": 2,
                "application_id": app_id,
                "details": t.title,
                "state": format!("by {}", t.artist),
            });

            if config.show_timestamps && is_playing && duration_ms > 0 {
                let now_ms = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis() as u64;
                let start = now_ms.saturating_sub(position_ms);
                let end = start + duration_ms;
                activity["timestamps"] = json!({ "start": start, "end": end });
            }

            if config.show_cover_and_icon {
                let thumb_url = t.high_res_thumbnail();
                let large = resolve_external_asset(http, asset_cache, config.token.trim(), app_id, &thumb_url).await;
                let small = resolve_external_asset(http, asset_cache, config.token.trim(), app_id, YURI_ICON_URL).await;
                let mut assets = serde_json::Map::new();
                if let Some(l) = large {
                    assets.insert("large_image".to_string(), Value::String(l));
                    if config.show_album_and_mode {
                        let mode_str = if player_mode == "VIDEO" { "Video Mode" } else { "Audio Mode" };
                        let text = if t.album.is_empty() { mode_str.to_string() } else { format!("{} • {mode_str}", t.album) };
                        assets.insert("large_text".to_string(), Value::String(text));
                    }
                }
                if let Some(s) = small {
                    assets.insert("small_image".to_string(), Value::String(s));
                    assets.insert("small_text".to_string(), Value::String("YuriMusic Desktop".to_string()));
                }
                if !assets.is_empty() {
                    activity["assets"] = Value::Object(assets);
                }
            }

            if config.show_get_yuri_button {
                activity["buttons"] = json!(["Listen on YuriMusic", "Get YuriMusic"]);
                activity["metadata"] = json!({
                    "button_urls": [
                        format!("https://music.youtube.com/watch?v={}", t.id),
                        YURI_RELEASES_URL
                    ]
                });
            }

            activities.push(activity);
        }
    }

    json!({
        "op": 3,
        "d": {
            "since": 0,
            "activities": activities,
            "status": config.online_status,
            "afk": false
        }
    })
}
