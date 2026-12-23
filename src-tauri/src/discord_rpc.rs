use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::sync::{mpsc, RwLock};

use crate::models::{DiscordRpcConfig, DiscordStatusResponse, YuriTrack};

const FALLBACK_APP_ID: &str = "1576880641528569907";
const YURI_ICON_URL: &str =
    "https://raw.githubusercontent.com/myzert/YuriMusic/main/app/src/main/res/drawable-nodpi/ic_yuri_launcher.jpg";
const YURI_RELEASES_URL: &str = "https://github.com/myzert/YuriMusic-Desktop/releases";

const OP_HANDSHAKE: u32 = 0;
const OP_FRAME: u32 = 1;
const OP_CLOSE: u32 = 2;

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
    status: Arc<RwLock<DiscordStatusResponse>>,
    tx: Arc<RwLock<Option<mpsc::UnboundedSender<RpcCommand>>>>,
}

impl DiscordRpcManager {
    pub fn new() -> Self {
        Self {
            status: Arc::new(RwLock::new(DiscordStatusResponse {
                state: "disconnected".to_string(),
                detail: None,
            })),
            tx: Arc::new(RwLock::new(None)),
        }
    }

    pub async fn get_status(&self) -> DiscordStatusResponse {
        self.status.read().await.clone()
    }

    /// Probes the local Discord IPC socket/pipe without requiring any user token.
    pub async fn test_ipc_connection(&self, app_id: &str) -> Result<String, String> {
        let cid = if app_id.trim().is_empty() {
            FALLBACK_APP_ID
        } else {
            app_id.trim()
        };
        let mut conn = connect_discord_ipc().await?;
        send_ipc_frame(&mut conn, OP_HANDSHAKE, &json!({ "v": 1, "client_id": cid })).await?;
        let (_, resp) = read_ipc_frame(&mut conn).await?;
        let username = resp
            .pointer("/data/user/username")
            .and_then(|v| v.as_str())
            .unwrap_or("Discord Desktop")
            .to_string();
        let _ = send_ipc_frame(&mut conn, OP_CLOSE, &json!({})).await;
        Ok(username)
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
        if !config.enabled {
            self.disconnect().await;
            return;
        }

        let mut guard = self.tx.write().await;
        if guard.is_none() {
            let (tx, rx) = mpsc::unbounded_channel();
            *guard = Some(tx);
            let status = self.status.clone();
            let tx_holder = self.tx.clone();
            tokio::spawn(async move {
                run_ipc_loop(rx, status, tx_holder).await;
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

#[cfg(unix)]
type IpcStream = tokio::net::UnixStream;

#[cfg(windows)]
type IpcStream = tokio::net::windows::named_pipe::NamedPipeClient;

#[cfg(unix)]
async fn connect_discord_ipc() -> Result<IpcStream, String> {
    let mut dirs = Vec::new();
    if let Ok(xdg) = std::env::var("XDG_RUNTIME_DIR") {
        dirs.push(xdg.clone());
        dirs.push(format!("{xdg}/app/com.discordapp.Discord"));
        dirs.push(format!("{xdg}/snap.discord"));
    }
    dirs.push("/tmp".to_string());
    if let Ok(uid) = std::env::var("UID") {
        dirs.push(format!("/run/user/{uid}"));
    } else {
        dirs.push("/run/user/1000".to_string());
    }

    for dir in dirs {
        for i in 0..10 {
            let path = format!("{dir}/discord-ipc-{i}");
            if let Ok(stream) = tokio::net::UnixStream::connect(&path).await {
                return Ok(stream);
            }
        }
    }
    Err("Discord Desktop IPC socket not found (discord-ipc-0..9). Make sure Discord is running.".to_string())
}

#[cfg(windows)]
async fn connect_discord_ipc() -> Result<IpcStream, String> {
    use tokio::net::windows::named_pipe::ClientOptions;
    for i in 0..10 {
        let pipe = format!(r"\\.\pipe\discord-ipc-{i}");
        if let Ok(client) = ClientOptions::new().open(&pipe) {
            return Ok(client);
        }
    }
    Err("Discord Desktop IPC pipe not found (discord-ipc-0..9). Make sure Discord is running.".to_string())
}

async fn send_ipc_frame(stream: &mut IpcStream, opcode: u32, payload: &Value) -> Result<(), String> {
    let body = payload.to_string();
    let bytes = body.as_bytes();
    let mut buf = Vec::with_capacity(8 + bytes.len());
    buf.extend_from_slice(&opcode.to_le_bytes());
    buf.extend_from_slice(&(bytes.len() as u32).to_le_bytes());
    buf.extend_from_slice(bytes);
    stream
        .write_all(&buf)
        .await
        .map_err(|e| format!("IPC write failed: {e}"))?;
    stream.flush().await.map_err(|e| format!("IPC flush failed: {e}"))
}

async fn read_ipc_frame(stream: &mut IpcStream) -> Result<(u32, Value), String> {
    let mut header = [0u8; 8];
    stream
        .read_exact(&mut header)
        .await
        .map_err(|e| format!("IPC read header failed: {e}"))?;
    let opcode = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);
    let len = u32::from_le_bytes([header[4], header[5], header[6], header[7]]) as usize;
    if len > 1024 * 1024 {
        return Err("IPC frame too large".to_string());
    }
    let mut body = vec![0u8; len];
    stream
        .read_exact(&mut body)
        .await
        .map_err(|e| format!("IPC read body failed: {e}"))?;
    let val = serde_json::from_slice::<Value>(&body).unwrap_or(Value::Null);
    Ok((opcode, val))
}

async fn run_ipc_loop(
    mut rx: mpsc::UnboundedReceiver<RpcCommand>,
    status: Arc<RwLock<DiscordStatusResponse>>,
    tx_holder: Arc<RwLock<Option<mpsc::UnboundedSender<RpcCommand>>>>,
) {
    *status.write().await = DiscordStatusResponse {
        state: "connecting".to_string(),
        detail: None,
    };

    let mut conn: Option<IpcStream> = None;
    let mut handshaken_app_id = String::new();

    while let Some(cmd) = rx.recv().await {
        match cmd {
            RpcCommand::Disconnect => {
                if let Some(mut s) = conn.take() {
                    let _ = send_ipc_frame(&mut s, OP_CLOSE, &json!({})).await;
                }
                break;
            }
            RpcCommand::UpdatePresence {
                config,
                track,
                is_playing,
                position_ms,
                duration_ms,
                player_mode,
            } => {
                let app_id = if config.application_id.trim().is_empty() {
                    FALLBACK_APP_ID.to_string()
                } else {
                    config.application_id.trim().to_string()
                };

                if conn.is_none() || handshaken_app_id != app_id {
                    match connect_discord_ipc().await {
                        Ok(mut stream) => {
                            if let Err(e) = send_ipc_frame(
                                &mut stream,
                                OP_HANDSHAKE,
                                &json!({ "v": 1, "client_id": app_id }),
                            )
                            .await
                            {
                                *status.write().await = DiscordStatusResponse {
                                    state: "error".to_string(),
                                    detail: Some(e),
                                };
                                continue;
                            }
                            match read_ipc_frame(&mut stream).await {
                                Ok((_, ready)) => {
                                    let uname = ready
                                        .pointer("/data/user/username")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("Discord IPC")
                                        .to_string();
                                    *status.write().await = DiscordStatusResponse {
                                        state: "connected".to_string(),
                                        detail: Some(uname),
                                    };
                                    handshaken_app_id = app_id.clone();
                                    conn = Some(stream);
                                }
                                Err(e) => {
                                    *status.write().await = DiscordStatusResponse {
                                        state: "error".to_string(),
                                        detail: Some(e),
                                    };
                                    continue;
                                }
                            }
                        }
                        Err(e) => {
                            *status.write().await = DiscordStatusResponse {
                                state: "error".to_string(),
                                detail: Some(e),
                            };
                            continue;
                        }
                    }
                }

                if let Some(stream) = conn.as_mut() {
                    let payload = build_ipc_set_activity(
                        &config,
                        track.as_ref(),
                        is_playing,
                        position_ms,
                        duration_ms,
                        &player_mode,
                    );
                    if send_ipc_frame(stream, OP_FRAME, &payload).await.is_err() {
                        conn = None;
                        *status.write().await = DiscordStatusResponse {
                            state: "disconnected".to_string(),
                            detail: Some("IPC connection lost".to_string()),
                        };
                    } else {
                        let _ = read_ipc_frame(stream).await;
                    }
                }
            }
        }
    }

    *tx_holder.write().await = None;
}

fn build_ipc_set_activity(
    config: &DiscordRpcConfig,
    track: Option<&YuriTrack>,
    is_playing: bool,
    position_ms: u64,
    duration_ms: u64,
    player_mode: &str,
) -> Value {
    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64;
    let nonce = format!("yuri_{now_ms}");
    let pid = std::process::id();

    let should_show = track.is_some() && (is_playing || !config.hide_when_paused);
    if !should_show {
        return json!({
            "cmd": "SET_ACTIVITY",
            "args": { "pid": pid },
            "nonce": nonce
        });
    }

    let t = track.unwrap();
    let mut activity = json!({
        "type": 2,
        "details": t.title,
        "state": format!("by {}", t.artist),
    });

    if config.show_timestamps && is_playing && duration_ms > 0 {
        let start = now_ms.saturating_sub(position_ms) / 1000;
        let end = (now_ms.saturating_sub(position_ms) + duration_ms) / 1000;
        activity["timestamps"] = json!({ "start": start, "end": end });
    }

    if config.show_cover_and_icon {
        let mode_str = if player_mode == "VIDEO" { "Video Mode" } else { "Audio Mode" };
        let large_text = if t.album.is_empty() {
            mode_str.to_string()
        } else {
            format!("{} • {mode_str}", t.album)
        };
        activity["assets"] = json!({
            "large_image": t.high_res_thumbnail(),
            "large_text": large_text,
            "small_image": YURI_ICON_URL,
            "small_text": "YuriMusic Desktop"
        });
    }

    if config.show_get_yuri_button {
        activity["buttons"] = json!([
            { "label": "Listen on YuriMusic", "url": format!("https://music.youtube.com/watch?v={}", t.id) },
            { "label": "Get YuriMusic", "url": YURI_RELEASES_URL }
        ]);
    }

    json!({
        "cmd": "SET_ACTIVITY",
        "args": {
            "pid": pid,
            "activity": activity
        },
        "nonce": nonce
    })
}
