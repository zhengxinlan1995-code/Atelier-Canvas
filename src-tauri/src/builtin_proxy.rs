//! 内置 HTTP 代理 - 第一次需要代理请求时按需运行，供打包后前端 fetch 使用。
//! 监听 127.0.0.1:41600，路由 /proxy 接收与 proxy_fetch 相同的参数

use axum::{
    extract::{DefaultBodyLimit, Json},
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Router,
};
use base64::Engine;
use crate::http_clients::HttpClient;
use serde::Deserialize;
use std::sync::atomic::{AtomicBool, Ordering};

const PORT: u16 = 41600;
static STARTING_OR_RUNNING: AtomicBool = AtomicBool::new(false);

#[cfg(test)]
mod tests {
    use super::*;
    use futures_util::StreamExt;

    #[tokio::test]
    async fn coding_proxy_delivers_first_chunk_before_upstream_finishes() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let fixture = Router::new().route("/", get(|| async {
            let stream = futures_util::stream::unfold(0, |n| async move {
                if n > 1 { return None; }
                if n == 1 { tokio::time::sleep(std::time::Duration::from_secs(1)).await; }
                Some((Ok::<_, std::io::Error>(format!("data: {n}\n\n")), n + 1))
            });
            ([(axum::http::header::CONTENT_TYPE, "text/event-stream")], axum::body::Body::from_stream(stream))
        }));
        let server = tokio::spawn(async move { axum::serve(listener, fixture).await.unwrap(); });
        let request: ProxyRequest = serde_json::from_value(serde_json::json!({ "url": format!("http://{address}/"), "method": "GET", "streamResponse": true })).unwrap();
        let response = proxy_handler(Json(request)).await.into_response();
        assert_eq!(response.headers()[axum::http::header::CONTENT_TYPE], "text/event-stream");
        let mut body = response.into_body().into_data_stream();
        let first = tokio::time::timeout(std::time::Duration::from_millis(500), body.next()).await.unwrap().unwrap().unwrap();
        assert_eq!(first.as_ref(), b"data: 0\n\n");
        assert_eq!(body.next().await.unwrap().unwrap().as_ref(), b"data: 1\n\n");
        server.abort();
    }
}

/// 与 proxy_fetch 一致的请求体
#[derive(Debug, Deserialize)]
struct ProxyRequest {
    url: String,
    method: String,
    #[serde(default)]
    headers: std::collections::HashMap<String, String>,
    body: Option<String>,
    #[serde(default, alias = "formData")]
    form_data: Option<Vec<FormDataPart>>,
    #[serde(default, alias = "streamResponse")]
    stream_response: bool,
}

#[derive(Debug, Deserialize)]
struct FormDataPart {
    name: String,
    value: Option<String>,
    #[serde(alias = "blob_base64")]
    blob_base64: Option<String>,
    filename: Option<String>,
    #[serde(default, alias = "mimeType")]
    mime_type: Option<String>,
    /// 全局 OSS 公网参考图：由 Rust 下载原图（与 proxy_fetch_raw 一致）
    #[serde(default, alias = "sourceUrl")]
    source_url: Option<String>,
}

/// 在后台启动代理服务器
pub fn start_in_background() {
    if STARTING_OR_RUNNING.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        if let Err(e) = run_server().await {
            log::error!("[builtin_proxy] Server error: {}", e);
        }
        STARTING_OR_RUNNING.store(false, Ordering::Release);
    });
}

async fn run_server() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    // 发送到 Eagle 的 addFromURLs 可能含 data: URL（base64 图片），请求体易超 2MB 默认限制
    const BODY_LIMIT: usize = 50 * 1024 * 1024;
    let app = Router::new()
        .route("/terrain-resources/:commit/*path", get(crate::terrain_resources::serve))
        .route(
            "/proxy",
            post(proxy_handler)
                .layer(DefaultBodyLimit::max(BODY_LIMIT))
                .options(|| async {
                    (
                        StatusCode::NO_CONTENT,
                        [
                            (axum::http::header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
                            (
                                axum::http::header::ACCESS_CONTROL_ALLOW_METHODS,
                                "POST, OPTIONS",
                            ),
                            (
                                axum::http::header::ACCESS_CONTROL_ALLOW_HEADERS,
                                "Content-Type",
                            ),
                        ],
                        "",
                    )
                }),
        )
        .route(
            "/health",
            get(|| async {
                (
                    [(axum::http::header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")],
                    "ok",
                )
            }),
        );

    let listener = tokio::net::TcpListener::bind(format!("127.0.0.1:{}", PORT)).await?;
    log::info!("[builtin_proxy] Listening on http://127.0.0.1:{}", PORT);

    axum::serve(listener, app).await?;
    Ok(())
}

enum ForwardError {
    BadRequest(String),
    Transport(reqwest::Error),
}

fn plain_response(status: StatusCode, body: String) -> axum::response::Response {
    (
        status,
        [(axum::http::header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")],
        body,
    )
        .into_response()
}

fn direct_client(
    url: &str,
    soon_hint: &Option<(String, std::net::SocketAddr)>,
    timeout: u64,
) -> Result<HttpClient, String> {
    let mut builder = reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(8))
        .timeout(std::time::Duration::from_secs(timeout))
        .use_native_tls()
        .no_proxy();
    if crate::http_clients::needs_http1_only(url) {
        builder = builder.http1_only();
    }
    if let Some((host, addr)) = soon_hint {
        builder = builder.resolve(host, *addr);
    }
    HttpClient::build(builder)
        .map_err(|e| format!("Failed to build client: {}", e))
}

async fn forward(
    client: &HttpClient,
    req: &ProxyRequest,
    timeout: u64,
) -> Result<reqwest::Response, ForwardError> {
    let mut request = match req.method.to_uppercase().as_str() {
        "GET" => client.get(&req.url),
        "HEAD" => client.head(&req.url),
        "POST" => client.post(&req.url),
        "PUT" => client.put(&req.url),
        "DELETE" => client.delete(&req.url),
        "PATCH" => client.patch(&req.url),
        _ => {
            return Err(ForwardError::BadRequest(format!(
                "Unsupported method: {}",
                req.method
            )))
        }
    };
    request = request.timeout(std::time::Duration::from_secs(timeout));

    let mut headers = req.headers.clone();
    let use_form_data = req
        .form_data
        .as_ref()
        .map(|v| !v.is_empty())
        .unwrap_or(false);
    if use_form_data {
        headers.remove("content-type");
    }
    if req.url.starts_with("https://") {
        headers.retain(|k, _| k.to_lowercase() != "origin" && k.to_lowercase() != "referer");
        if crate::http_clients::should_insert_browser_ua(headers.keys().map(|k| k.as_str())) {
            headers.insert(
                "User-Agent".to_string(),
                "Mozilla/5.0 (Windows NT 10.0; rv:109.0) Gecko/20100101 Firefox/115.0".to_string(),
            );
        }
    }
    for (k, v) in headers {
        request = request.header(&k, &v);
    }

    if use_form_data {
        let parts = req.form_data.as_ref().map(|v| v.as_slice()).unwrap_or(&[]);
        let mut form = reqwest::multipart::Form::new();
        for p in parts {
            let source_url = p
                .source_url
                .as_deref()
                .map(str::trim)
                .filter(|s| s.starts_with("http://") || s.starts_with("https://"));
            if let Some(ref v) = p.value {
                form = form.text(p.name.clone(), v.clone());
            } else if let Some(url) = source_url {
                let (bytes, content_type) = crate::media_transfer::fetch(url, "image/*,*/*;q=0.8")
                    .await
                    .map_err(|e| {
                        ForwardError::BadRequest(format!(
                            "multipart 字段 \"{}\" 参考图下载失败: {}",
                            p.name, e
                        ))
                    })?;
                if bytes.is_empty() {
                    return Err(ForwardError::BadRequest(format!(
                        "multipart 字段 \"{}\" 参考图下载为空，拒绝发送以免网关报 NextPart: EOF",
                        p.name
                    )));
                }
                let mime = if content_type.to_ascii_lowercase().starts_with("image/") {
                    content_type
                } else {
                    p.mime_type
                        .as_deref()
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .unwrap_or("application/octet-stream")
                        .to_string()
                };
                let part = match reqwest::multipart::Part::bytes(bytes.clone()).mime_str(&mime) {
                    Ok(part) => part,
                    Err(_) => reqwest::multipart::Part::bytes(bytes)
                        .mime_str("application/octet-stream")
                        .expect("application/octet-stream must be a valid MIME"),
                };
                form = if let Some(ref fname) = p.filename {
                    form.part(p.name.clone(), part.file_name(fname.clone()))
                } else {
                    form.part(p.name.clone(), part)
                };
            } else if let Some(ref b64) = p.blob_base64 {
                if b64.is_empty() {
                    return Err(ForwardError::BadRequest(format!(
                        "multipart 字段 \"{}\" 的文件内容为空，拒绝发送以免网关报 NextPart: EOF",
                        p.name
                    )));
                }
                let bytes = match base64::engine::general_purpose::STANDARD.decode(b64) {
                    Ok(bytes) => bytes,
                    Err(e) => {
                        return Err(ForwardError::BadRequest(format!(
                            "Base64 decode failed: {}",
                            e
                        )))
                    }
                };
                if bytes.is_empty() {
                    return Err(ForwardError::BadRequest(format!(
                        "multipart 字段 \"{}\" 解码后为空文件，拒绝发送以免网关报 NextPart: EOF",
                        p.name
                    )));
                }
                let requested = p
                    .mime_type
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .unwrap_or("application/octet-stream");
                let part = match reqwest::multipart::Part::bytes(bytes.clone()).mime_str(requested)
                {
                    Ok(part) => part,
                    Err(_) => reqwest::multipart::Part::bytes(bytes)
                        .mime_str("application/octet-stream")
                        .expect("application/octet-stream must be a valid MIME"),
                };
                form = if let Some(ref fname) = p.filename {
                    form.part(p.name.clone(), part.file_name(fname.clone()))
                } else {
                    form.part(p.name.clone(), part)
                };
            }
        }
        request = request.multipart(form);
    } else if let Some(b) = req.body.clone() {
        request = request.body(b);
    }

    request
        .send()
        .await
        .map_err(ForwardError::Transport)
}

async fn proxy_handler(Json(req): Json<ProxyRequest>) -> impl IntoResponse {
    let timeout = if req.stream_response { 600u64 } else { 120u64 };
    let read_only = matches!(req.method.to_ascii_uppercase().as_str(), "GET" | "HEAD");
    let soon_hint = crate::http_clients::soonstudio_ipv4_hint(&req.url).await;
    let proxy_cfg = crate::http_clients::current_outbound_proxy_config();
    let outbound_decision = crate::http_clients::resolve_outbound_proxy_decision(&proxy_cfg, &req.url);
    let relay = crate::http_clients::host_is_comfly_or_t8(&req.url)
        || crate::http_clients::host_is_soonstudio(&req.url)
        || crate::http_clients::host_is_metaso(&req.url);
    if relay && proxy_cfg.mode != crate::http_clients::OutboundProxyMode::Custom {
        let direct = match direct_client(&req.url, &soon_hint, timeout) {
            Ok(client) => client,
            Err(e) => {
                return plain_response(StatusCode::INTERNAL_SERVER_ERROR, e);
            }
        };
        match forward(&direct, &req, timeout).await {
            Ok(resp) => return respond_upstream(resp, req.stream_response).await,
            Err(ForwardError::BadRequest(msg)) => return plain_response(StatusCode::BAD_REQUEST, msg),
            Err(ForwardError::Transport(error)) => {
                let msg = format!("Request failed: {}", crate::http_clients::transport_error(&error));
                if proxy_cfg.mode == crate::http_clients::OutboundProxyMode::Direct
                    || !(read_only || error.is_connect())
                    || !crate::localhost_system_proxy_in_use()
                    || !(crate::http_clients::is_transient_handshake_error(&msg)
                        || crate::http_clients::is_system_proxy_tunnel_error(&msg))
                {
                    return plain_response(StatusCode::BAD_GATEWAY, msg);
                }
                log::warn!("[builtin_proxy] 直连握手失败，改走本机代理: {}", msg);
            }
        }
    }
    let custom_client;
    let needs_custom = crate::http_clients::needs_http1_only(&req.url)
        || soon_hint.is_some()
        || !matches!(outbound_decision, crate::http_clients::OutboundProxyDecision::SystemDefault);
    let client: &HttpClient = if needs_custom {
        let mut b = reqwest::Client::builder()
            .connect_timeout(std::time::Duration::from_secs(30))
            .timeout(std::time::Duration::from_secs(timeout))
            .use_native_tls();
        if crate::http_clients::needs_http1_only(&req.url) {
            b = b.http1_only();
        }
        if let Some((ref host, addr)) = soon_hint {
            b = b.resolve(host, addr);
        }
        b = match crate::http_clients::apply_outbound_proxy(b, &outbound_decision) {
            Ok(builder) => builder,
            Err(e) => return plain_response(StatusCode::INTERNAL_SERVER_ERROR, e),
        };
        match HttpClient::build(b) {
            Ok(c) => {
                custom_client = c;
                &custom_client
            }
            Err(e) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    [(axum::http::header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")],
                    format!("Failed to build client: {}", e),
                )
                    .into_response();
            }
        }
    } else {
        crate::http_clients::shared()
    };

    let resp = match forward(client, &req, timeout).await {
        Ok(resp) => resp,
        Err(ForwardError::BadRequest(msg)) => return plain_response(StatusCode::BAD_REQUEST, msg),
        Err(ForwardError::Transport(error)) => {
            let msg = format!("Request failed: {}", crate::http_clients::transport_error(&error));
            if proxy_cfg.mode != crate::http_clients::OutboundProxyMode::System
                || !(read_only || error.is_connect())
                || !crate::http_clients::should_retry_direct_after_system_proxy(&msg)
            {
                return plain_response(StatusCode::BAD_GATEWAY, msg);
            }
            log::warn!("[builtin_proxy] 本机系统代理隧道失败，改为直连: {}", msg);
            let direct = match direct_client(&req.url, &soon_hint, timeout) {
                Ok(client) => client,
                Err(e) => return plain_response(StatusCode::BAD_GATEWAY, format!("{msg}; {e}")),
            };
            match forward(&direct, &req, timeout).await {
                Ok(resp) => resp,
                Err(ForwardError::BadRequest(msg)) => {
                    return plain_response(StatusCode::BAD_REQUEST, msg)
                }
                Err(ForwardError::Transport(error)) => {
                    log::warn!("[builtin_proxy] 直连重试失败: Request failed: {}", error);
                    return plain_response(StatusCode::BAD_GATEWAY, msg);
                }
            }
        }
    };

    respond_upstream(resp, req.stream_response).await
}

async fn respond_upstream(resp: reqwest::Response, stream_response: bool) -> axum::response::Response {
    let status = resp.status();
    if stream_response {
        let content_type = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("application/json")
            .to_owned();
        return (
            StatusCode::from_u16(status.as_u16()).unwrap_or(StatusCode::BAD_GATEWAY),
            [
                (axum::http::header::ACCESS_CONTROL_ALLOW_ORIGIN, "*".to_string()),
                (axum::http::header::CONTENT_TYPE, content_type),
                (axum::http::header::CACHE_CONTROL, "no-cache".to_string()),
            ],
            axum::body::Body::from_stream(resp.bytes_stream()),
        )
            .into_response();
    }
    match resp.text().await {
        Ok(text) => (
            StatusCode::from_u16(status.as_u16()).unwrap_or(StatusCode::OK),
            [
                (axum::http::header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
                (
                    axum::http::header::CONTENT_TYPE,
                    "application/json; charset=utf-8",
                ),
            ],
            text,
        )
            .into_response(),
        Err(e) => plain_response(
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("Read body failed: {}", e),
        ),
    }
}
