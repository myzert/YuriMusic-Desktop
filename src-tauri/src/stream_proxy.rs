use std::sync::Arc;

use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};

use crate::innertube::InnerTubeClient;

const VR_USER_AGENT: &str =
    "com.google.android.apps.youtube.vr.oculus/1.61.48 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip";

pub async fn start_stream_proxy(ytm: Arc<InnerTubeClient>) -> u16 {
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .expect("Failed to bind local stream proxy");
    let port = listener.local_addr().map(|a| a.port()).unwrap_or(0);

    tokio::spawn(async move {
        loop {
            if let Ok((stream, _)) = listener.accept().await {
                let ytm_clone = ytm.clone();
                tokio::spawn(async move {
                    let _ = handle_connection(stream, ytm_clone).await;
                });
            }
        }
    });

    port
}

async fn handle_connection(mut socket: TcpStream, ytm: Arc<InnerTubeClient>) -> Result<(), ()> {
    let (reader, mut writer) = socket.split();
    let mut buf_reader = BufReader::new(reader);

    let mut request_line = String::new();
    if buf_reader.read_line(&mut request_line).await.map_err(|_| ())? == 0 {
        return Ok(());
    }

    let mut range_header: Option<String> = None;
    loop {
        let mut line = String::new();
        let n = buf_reader.read_line(&mut line).await.map_err(|_| ())?;
        if n == 0 || line == "\r\n" || line == "\n" {
            break;
        }
        let lower = line.to_lowercase();
        if lower.starts_with("range:") {
            range_header = Some(line[6..].trim().to_string());
        }
    }

    let parts: Vec<&str> = request_line.split_whitespace().collect();
    if parts.len() < 2 {
        return Ok(());
    }
    let method = parts[0];
    let path = parts[1];

    if method == "OPTIONS" {
        let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, OPTIONS\r\nAccess-Control-Allow-Headers: Range\r\n\r\n";
        let _ = writer.write_all(resp.as_bytes()).await;
        return Ok(());
    }

    let query = path.split('?').nth(1).unwrap_or("");
    let mut video_id = String::new();
    let mut mode = "audio".to_string();
    let mut aq = "HIGH".to_string();
    let mut vq = "P720".to_string();

    for pair in query.split('&') {
        let mut kv = pair.splitn(2, '=');
        let k = kv.next().unwrap_or("");
        let v = kv.next().unwrap_or("");
        match k {
            "id" => video_id = v.to_string(),
            "mode" => mode = v.to_string(),
            "aq" => aq = v.to_string(),
            "vq" => vq = v.to_string(),
            _ => {}
        }
    }

    if video_id.is_empty() {
        let _ = writer
            .write_all(b"HTTP/1.1 400 Bad Request\r\nAccess-Control-Allow-Origin: *\r\n\r\n")
            .await;
        return Ok(());
    }

    let Some(resolved) = ytm.resolve_streams(&video_id, &aq, &vq).await else {
        let _ = writer
            .write_all(b"HTTP/1.1 502 Bad Gateway\r\nAccess-Control-Allow-Origin: *\r\n\r\n")
            .await;
        return Ok(());
    };

    let target_url = if mode == "video" {
        resolved.video_url.or(resolved.audio_url)
    } else {
        resolved.audio_url.or(resolved.video_url)
    };

    let Some(url) = target_url else {
        let _ = writer
            .write_all(b"HTTP/1.1 404 Not Found\r\nAccess-Control-Allow-Origin: *\r\n\r\n")
            .await;
        return Ok(());
    };

    let mut req = ytm.http.get(&url).header("User-Agent", VR_USER_AGENT);
    if let Some(r) = &range_header {
        req = req.header("Range", r);
    }

    let Ok(mut resp) = req.send().await else {
        let _ = writer
            .write_all(b"HTTP/1.1 502 Bad Gateway\r\nAccess-Control-Allow-Origin: *\r\n\r\n")
            .await;
        return Ok(());
    };

    let status_code = resp.status().as_u16();
    let status_text = resp.status().canonical_reason().unwrap_or("OK");
    let content_type = resp
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or(if mode == "video" { "video/mp4" } else { "audio/mp4" })
        .to_string();
    let content_length = resp
        .headers()
        .get("content-length")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());
    let content_range = resp
        .headers()
        .get("content-range")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    let mut head = format!(
        "HTTP/1.1 {status_code} {status_text}\r\nAccess-Control-Allow-Origin: *\r\nAccept-Ranges: bytes\r\nContent-Type: {content_type}\r\n"
    );
    if let Some(cl) = content_length {
        head.push_str(&format!("Content-Length: {cl}\r\n"));
    }
    if let Some(cr) = content_range {
        head.push_str(&format!("Content-Range: {cr}\r\n"));
    }
    head.push_str("Connection: close\r\n\r\n");

    if writer.write_all(head.as_bytes()).await.is_err() {
        return Ok(());
    }

    if method == "HEAD" {
        let _ = writer.flush().await;
        return Ok(());
    }

    while let Ok(Some(chunk)) = resp.chunk().await {
        if writer.write_all(&chunk).await.is_err() {
            break;
        }
    }
    let _ = writer.flush().await;
    Ok(())
}
