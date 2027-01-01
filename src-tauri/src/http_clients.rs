//! 共享 reqwest Client（进程级单例）
//!
//! 之前每个 command 都现场 `Client::builder().build()`：每次新建连接池、
//! 重新 TLS 握手、无法复用 HTTP/2 连接。OSS 批量上传/下载、代理转发等
//! 高频请求每次白白多付 100-300ms 握手成本。
//!
//! 用法约定：
//! - Client 级只配置 connect_timeout / 连接池 / keepalive，**不配置总超时**；
//!   各调用点用 `RequestBuilder::timeout(...)` 设置每请求超时（与原行为等价）。
//! - 需要上游代理 / http1_only / resolve 覆盖等特殊配置的请求，
//!   仍然现场 build（这些场景低频，不值得为组合配置开缓存）。

use std::net::SocketAddr;
use std::sync::OnceLock;
use std::time::Duration;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum HttpMode {
    #[default]
    #[serde(rename = "auto")]
    Auto,
    #[serde(rename = "http1.1")]
    Http11,
    #[serde(rename = "http1.0")]
    Http10,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OutboundProxyMode {
    #[default]
    System,
    Custom,
    Direct,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OutboundProxyConfig {
    #[serde(default)]
    pub mode: OutboundProxyMode,
    #[serde(default)]
    pub proxy_url: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum OutboundProxyDecision {
    SystemDefault,
    Proxy(String),
    Direct,
}

#[derive(Clone, Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OutboundProxyStatus {
    pub mode: OutboundProxyMode,
    pub proxy_url: String,
    pub system_proxy_enabled: bool,
    pub system_proxy_server: Option<String>,
    pub env_proxy_url: Option<String>,
    pub suggested_proxy_url: Option<String>,
    pub effective_proxy_url: Option<String>,
}

#[derive(Clone, Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleProxyTestResult {
    pub ok: bool,
    pub status: String,
    pub http_status: Option<u16>,
    pub latency_ms: u64,
    pub proxy_used: Option<String>,
    pub message: String,
}

static MODE: std::sync::RwLock<HttpMode> = std::sync::RwLock::new(HttpMode::Auto);
static OUTBOUND_PROXY: std::sync::RwLock<OutboundProxyConfig> = std::sync::RwLock::new(OutboundProxyConfig {
    mode: OutboundProxyMode::System,
    proxy_url: String::new(),
});

fn outbound_proxy_config_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    use tauri::Manager;
    app.path()
        .app_config_dir()
        .map(|p| p.join("outbound-proxy.json"))
        .map_err(|e| e.to_string())
}

pub fn load_outbound_proxy_config(app: &tauri::AppHandle) {
    let result = outbound_proxy_config_path(app).and_then(|path| match std::fs::read(path) {
        Ok(bytes) => serde_json::from_slice::<OutboundProxyConfig>(&bytes).map_err(|e| e.to_string()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(OutboundProxyConfig::default()),
        Err(e) => Err(e.to_string()),
    });
    match result {
        Ok(cfg) => *OUTBOUND_PROXY.write().unwrap() = cfg,
        Err(e) => log::warn!("无法读取出站代理配置，使用跟随系统代理: {e}"),
    }
}

pub fn current_outbound_proxy_config() -> OutboundProxyConfig {
    OUTBOUND_PROXY.read().unwrap().clone()
}

pub fn normalize_custom_proxy_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }
    let candidate = if trimmed.contains("://") {
        trimmed.to_string()
    } else {
        format!("http://{trimmed}")
    };
    let parsed = reqwest::Url::parse(&candidate)
        .map_err(|_| format!("代理地址格式无效：{trimmed}（示例：http://127.0.0.1:7890）"))?;
    let scheme = parsed.scheme().to_ascii_lowercase();
    if scheme != "http" && scheme != "https" {
        return Err(
            "桌面端出站代理暂仅支持 HTTP/HTTPS 代理地址（Clash / V2RayN 混合端口请直接填写 http://127.0.0.1:端口号）"
                .to_string(),
        );
    }
    if parsed.host_str().is_none() {
        return Err(format!("代理地址缺少主机名：{trimmed}"));
    }
    Ok(candidate)
}

pub fn is_loopback_target(url: &str) -> bool {
    let Some(host) = url_host(url) else {
        return false;
    };
    let clean = host.trim_matches(|c| c == '[' || c == ']');
    clean == "localhost" || clean == "127.0.0.1" || clean == "::1" || clean.ends_with(".localhost")
}

pub fn resolve_outbound_proxy_decision(
    cfg: &OutboundProxyConfig,
    target_url: &str,
) -> OutboundProxyDecision {
    if is_loopback_target(target_url) {
        return OutboundProxyDecision::Direct;
    }
    match cfg.mode {
        OutboundProxyMode::Direct => OutboundProxyDecision::Direct,
        OutboundProxyMode::Custom => {
            let trimmed = cfg.proxy_url.trim();
            if trimmed.is_empty() {
                OutboundProxyDecision::SystemDefault
            } else {
                OutboundProxyDecision::Proxy(trimmed.to_string())
            }
        }
        OutboundProxyMode::System => {
            if let Some(env_proxy) = crate::read_env_https_proxy() {
                return OutboundProxyDecision::Proxy(env_proxy);
            }
            if let Some(win_proxy) = crate::resolve_windows_system_proxy_url(target_url) {
                return OutboundProxyDecision::Proxy(win_proxy);
            }
            OutboundProxyDecision::SystemDefault
        }
    }
}

pub fn apply_outbound_proxy(
    builder: reqwest::ClientBuilder,
    decision: &OutboundProxyDecision,
) -> Result<reqwest::ClientBuilder, String> {
    match decision {
        OutboundProxyDecision::SystemDefault => Ok(builder),
        OutboundProxyDecision::Direct => Ok(builder.no_proxy()),
        OutboundProxyDecision::Proxy(url) => {
            let proxy = reqwest::Proxy::all(url)
                .map_err(|e| format!("代理地址无效 \"{url}\": {e}"))?;
            Ok(builder.no_proxy().proxy(proxy))
        }
    }
}

fn build_outbound_proxy_status(cfg: &OutboundProxyConfig) -> OutboundProxyStatus {
    let (system_proxy_enabled, system_proxy_server, _pac) = crate::read_windows_internet_proxy_settings();
    let env_proxy_url = crate::read_env_https_proxy();
    let suggested_proxy_url = system_proxy_server
        .as_deref()
        .and_then(|s| crate::pick_proxy_from_proxy_server_value_cross(s, "https://generativelanguage.googleapis.com"))
        .or_else(|| env_proxy_url.clone());
    let effective_proxy_url = match resolve_outbound_proxy_decision(
        cfg,
        "https://generativelanguage.googleapis.com/v1beta/models",
    ) {
        OutboundProxyDecision::Proxy(url) => Some(url),
        OutboundProxyDecision::SystemDefault | OutboundProxyDecision::Direct => None,
    };
    OutboundProxyStatus {
        mode: cfg.mode,
        proxy_url: cfg.proxy_url.clone(),
        system_proxy_enabled,
        system_proxy_server,
        env_proxy_url,
        suggested_proxy_url,
        effective_proxy_url,
    }
}

#[tauri::command]
pub fn get_outbound_proxy_config() -> OutboundProxyStatus {
    let cfg = current_outbound_proxy_config();
    build_outbound_proxy_status(&cfg)
}

#[tauri::command]
pub fn set_outbound_proxy_config(
    app: tauri::AppHandle,
    mode: OutboundProxyMode,
    proxy_url: String,
) -> Result<OutboundProxyStatus, String> {
    let normalized = normalize_custom_proxy_url(&proxy_url)?;
    if mode == OutboundProxyMode::Custom && normalized.is_empty() {
        return Err("请选择跟随系统代理，或填写有效的 HTTP 代理地址（如 http://127.0.0.1:7890）".to_string());
    }
    let next = OutboundProxyConfig {
        mode,
        proxy_url: normalized,
    };
    let bytes = serde_json::to_vec(&next).map_err(|e| e.to_string())?;
    crate::write_atomic_bytes(&outbound_proxy_config_path(&app)?, &bytes)?;
    *OUTBOUND_PROXY.write().unwrap() = next.clone();
    log::info!(
        "[http_clients] outbound proxy updated: mode={:?}, proxy_url={}",
        next.mode,
        if next.proxy_url.is_empty() { "(empty)" } else { &next.proxy_url }
    );
    Ok(build_outbound_proxy_status(&next))
}

#[tauri::command]
pub async fn test_google_outbound_proxy(
    mode: Option<OutboundProxyMode>,
    proxy_url: Option<String>,
    api_key: Option<String>,
) -> Result<GoogleProxyTestResult, String> {
    let mut cfg = current_outbound_proxy_config();
    if let Some(m) = mode {
        cfg.mode = m;
    }
    if let Some(raw) = proxy_url {
        cfg.proxy_url = normalize_custom_proxy_url(&raw)?;
    }
    let probe_url = "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1";
    let decision = resolve_outbound_proxy_decision(&cfg, probe_url);
    let proxy_used = match &decision {
        OutboundProxyDecision::Proxy(u) => Some(u.clone()),
        OutboundProxyDecision::SystemDefault => None,
        OutboundProxyDecision::Direct => None,
    };
    let builder = apply_outbound_proxy(
        reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(15))
            .use_native_tls()
            .http1_only(),
        &decision,
    )?;
    let client = HttpClient::build(builder).map_err(|e| format!("无法初始化测试客户端：{e}"))?;
    let started = std::time::Instant::now();
    let mut req = client.get(probe_url).header("Accept", "application/json");
    let has_key = api_key.as_deref().map(|s| !s.trim().is_empty()).unwrap_or(false);
    if let Some(k) = api_key.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        req = req.header("x-goog-api-key", k);
    }
    match req.send().await {
        Ok(resp) => {
            let latency_ms = started.elapsed().as_millis() as u64;
            let http_status = resp.status().as_u16();
            let body = resp.text().await.unwrap_or_default();
            if body.to_ascii_lowercase().contains("user location is not supported") {
                return Ok(GoogleProxyTestResult {
                    ok: false,
                    status: "region_blocked".to_string(),
                    http_status: Some(http_status),
                    latency_ms,
                    proxy_used,
                    message: format!(
                        "已连上 Google（{latency_ms}ms），但当前出口地区不受支持（最常见为香港节点），请将代理节点切到美国、日本、新加坡或台湾。"
                    ),
                });
            }
            if (200..300).contains(&http_status) {
                return Ok(GoogleProxyTestResult {
                    ok: true,
                    status: "ok".to_string(),
                    http_status: Some(http_status),
                    latency_ms,
                    proxy_used,
                    message: format!("Google 官方 API 连通且地区可用（{latency_ms}ms）。"),
                });
            }
            if !has_key && (http_status == 400 || http_status == 401 || http_status == 403) {
                return Ok(GoogleProxyTestResult {
                    ok: true,
                    status: "ok".to_string(),
                    http_status: Some(http_status),
                    latency_ms,
                    proxy_used,
                    message: format!("代理地区可正常访问 Google 官方 API（{latency_ms}ms）。"),
                });
            }
            Ok(GoogleProxyTestResult {
                ok: false,
                status: "auth_error".to_string(),
                http_status: Some(http_status),
                latency_ms,
                proxy_used,
                message: format!("网络与地区正常（{latency_ms}ms），但接口返回 HTTP {http_status}，请检查 Google API Key。"),
            })
        }
        Err(err) => {
            let latency_ms = started.elapsed().as_millis() as u64;
            let detail = transport_error(&err);
            let msg = if cfg.mode == OutboundProxyMode::Custom {
                format!("无法通过代理 {} 连接 Google（{latency_ms}ms）：请确认代理软件已启动且端口正确。({detail})", cfg.proxy_url)
            } else {
                format!("无法连接 Google 官方 API（{latency_ms}ms）：请开启系统代理或在上方指定本机代理端口（如 http://127.0.0.1:7890）。")
            };
            Ok(GoogleProxyTestResult {
                ok: false,
                status: "proxy_error".to_string(),
                http_status: None,
                latency_ms,
                proxy_used,
                message: msg,
            })
        }
    }
}

#[tauri::command]
pub fn get_http_mode() -> HttpMode {
    *MODE.read().unwrap()
}

#[tauri::command]
pub async fn diagnose_gateway_dns(host: String) -> Result<usize, String> {
    let addresses = tokio::time::timeout(Duration::from_secs(5), tokio::net::lookup_host((host.as_str(), 443)))
        .await.map_err(|_| "timeout".to_string())?.map_err(|_| "dns".to_string())?;
    Ok(addresses.collect::<std::collections::HashSet<_>>().len())
}

fn config_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    use tauri::Manager;
    app.path().app_config_dir().map(|p| p.join("http-mode.json")).map_err(|e| e.to_string())
}

pub fn load_http_mode(app: &tauri::AppHandle) {
    let result = config_path(app).and_then(|path| {
        match std::fs::read(path) {
            Ok(bytes) => serde_json::from_slice(&bytes).map_err(|e| e.to_string()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(HttpMode::Auto),
            Err(e) => Err(e.to_string()),
        }
    });
    match result {
        Ok(mode) => *MODE.write().unwrap() = mode,
        Err(e) => log::warn!("无法读取 HTTP 兼容模式，使用自动协商: {e}"),
    }
}

#[tauri::command]
pub fn set_http_mode(app: tauri::AppHandle, mode: HttpMode) -> Result<(), String> {
    let mut current = MODE.write().unwrap();
    let bytes = serde_json::to_vec(&mode).map_err(|e| e.to_string())?;
    crate::write_atomic_bytes(&config_path(&app)?, &bytes)?;
    *current = mode;
    Ok(())
}

// Keep TLS negotiation and the request-line version on the same snapshot,
// including when the user changes the preference during a transfer.
#[derive(Clone)]
pub struct HttpClient {
    inner: reqwest::Client,
    mode: HttpMode,
}

impl HttpClient {
    pub fn build(builder: reqwest::ClientBuilder) -> Result<Self, reqwest::Error> {
        Self::with_mode(builder, get_http_mode())
    }

    fn with_mode(builder: reqwest::ClientBuilder, mode: HttpMode) -> Result<Self, reqwest::Error> {
        let builder = match mode {
            HttpMode::Auto => builder,
            HttpMode::Http11 | HttpMode::Http10 => builder.http1_only(),
        };
        Ok(Self { inner: builder.build()?, mode })
    }

    pub fn request(&self, method: reqwest::Method, url: impl reqwest::IntoUrl) -> reqwest::RequestBuilder {
        let request = self.inner.request(method, url);
        match self.mode {
            HttpMode::Http10 => request.version(reqwest::Version::HTTP_10),
            _ => request,
        }
    }

    pub fn get(&self, url: impl reqwest::IntoUrl) -> reqwest::RequestBuilder {
        self.request(reqwest::Method::GET, url)
    }

    pub fn head(&self, url: impl reqwest::IntoUrl) -> reqwest::RequestBuilder {
        self.request(reqwest::Method::HEAD, url)
    }

    pub fn post(&self, url: impl reqwest::IntoUrl) -> reqwest::RequestBuilder {
        self.request(reqwest::Method::POST, url)
    }

    pub fn put(&self, url: impl reqwest::IntoUrl) -> reqwest::RequestBuilder {
        self.request(reqwest::Method::PUT, url)
    }

    pub fn patch(&self, url: impl reqwest::IntoUrl) -> reqwest::RequestBuilder {
        self.request(reqwest::Method::PATCH, url)
    }

    pub fn delete(&self, url: impl reqwest::IntoUrl) -> reqwest::RequestBuilder {
        self.request(reqwest::Method::DELETE, url)
    }
}

fn build_client(accept_invalid_certs: bool, mode: HttpMode) -> HttpClient {
    let builder = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(30))
        .pool_idle_timeout(Duration::from_secs(90))
        .pool_max_idle_per_host(10)
        .tcp_keepalive(Duration::from_secs(60))
        .use_native_tls()
        .danger_accept_invalid_certs(accept_invalid_certs);
    HttpClient::with_mode(builder, mode).unwrap_or_else(|e| {
        log::error!("[http_clients] shared client build failed, fallback to default: {}", e);
        HttpClient::with_mode(reqwest::Client::builder(), mode).expect("default HTTP client")
    })
}

fn url_host(url: &str) -> Option<String> {
    reqwest::Url::parse(url)
        .ok()
        .and_then(|u| u.host_str().map(|h| h.to_ascii_lowercase()))
}

pub fn host_is_soonstudio(url: &str) -> bool {
    url_host(url)
        .map(|h| h == "soonstudio.ai" || h.ends_with(".soonstudio.ai"))
        .unwrap_or(false)
}

/// Comfly / T8Star 共用同一 CDN。Windows 双栈下先连 IPv6，或 HTTP/2 ALPN 会把 TLS 握手当场掐掉。
pub fn host_is_comfly_or_t8(url: &str) -> bool {
    let Some(host) = url_host(url) else {
        return false;
    };
    ["t8star.org", "t8star.cn", "comfly.org", "comfly.chat"]
        .iter()
        .any(|domain| host == *domain || host.ends_with(&format!(".{domain}")))
}

/// 秘塔成片在 files.metaso.cn。Windows 上 HTTP/2 或系统代理会把 TLS 握手当场掐掉。
pub fn host_is_metaso(url: &str) -> bool {
    url_host(url)
        .map(|h| h == "metaso.cn" || h.ends_with(".metaso.cn"))
        .unwrap_or(false)
}

pub fn needs_http1_only(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    lower.contains("generativelanguage.googleapis.com")
        || host_is_soonstudio(url)
        || host_is_comfly_or_t8(url)
        || host_is_metaso(url)
}

pub async fn first_ipv4(host: &str, port: u16) -> Option<SocketAddr> {
    tokio::net::lookup_host((host, port))
        .await
        .ok()?
        .find(|addr| addr.is_ipv4())
}

/// Cloudflare 双栈下 Windows 常先连 IPv6，TLS 握手被对端掐掉（unexpected EOF during handshake）。
pub async fn soonstudio_ipv4_hint(url: &str) -> Option<(String, SocketAddr)> {
    if !host_is_soonstudio(url) && !host_is_comfly_or_t8(url) && !host_is_metaso(url) {
        return None;
    }
    let parsed = reqwest::Url::parse(url).ok()?;
    let host = parsed.host_str()?.to_string();
    let port = parsed.port_or_known_default().unwrap_or(443);
    let addr = first_ipv4(&host, port).await?;
    Some((host, addr))
}

pub fn should_insert_browser_ua<'a>(keys: impl Iterator<Item = &'a str>) -> bool {
    let mut has_ua = false;
    let mut has_auth = false;
    for key in keys {
        let lower = key.to_ascii_lowercase();
        if lower == "user-agent" {
            has_ua = true;
        }
        if matches!(
            lower.as_str(),
            "authorization" | "x-api-key" | "x-goog-api-key" | "api-key"
        ) {
            has_auth = true;
        }
    }
    !has_ua && !has_auth
}

// reqwest 0.12 exposes transport details via Error::source. The proxy retry
// rules need the actual TLS / tunnel cause as well as the outer request error.
pub fn transport_error(error: &reqwest::Error) -> String {
    use std::error::Error;
    use std::fmt::Write;
    let mut message = error.to_string();
    let mut source = error.source();
    while let Some(cause) = source {
        let _ = write!(message, ": {cause}");
        source = cause.source();
    }
    message
}

pub fn is_transient_handshake_error(message: &str) -> bool {
    let lower = message.to_ascii_lowercase();
    lower.contains("unexpected eof")
        || lower.contains("handshake")
        || lower.contains("connection reset")
        || lower.contains("(os error 10054)")
        || lower.contains("connection closed before message completed")
        || lower.contains("broken pipe")
        || lower.contains("http2")
}

/// 系统代理（Clash / V2Ray 等）把 HTTPS 隧道回了非 200，或连代理端口本身失败。
/// 这类错误发生在请求写到源站之前，可以再直连一次。
pub fn is_system_proxy_tunnel_error(message: &str) -> bool {
    let lower = message.to_ascii_lowercase();
    lower.contains("unsuccessful tunnel")
        || lower.contains("tunnel error:")
        || lower.contains("while tunneling")
        || lower.contains("proxy authentication required")
        || lower.contains("proxy connect")
        || lower.contains("proxy headers too long")
        || lower.contains("error trying to connect")
        || lower.contains("os error 10060")
        || lower.contains("os error 10061")
}

/// 本机 HTTP 代理开着且这次失败像是隧道/连代理失败时，改直连再试。
pub fn should_retry_direct_after_system_proxy(message: &str) -> bool {
    is_system_proxy_tunnel_error(message) && crate::localhost_system_proxy_in_use()
}

#[cfg(test)]
mod tests {
    use super::{
        host_is_comfly_or_t8, host_is_metaso, host_is_soonstudio, is_system_proxy_tunnel_error,
        needs_http1_only,
    };

    #[test]
    fn t8_and_comfly_use_http1_without_matching_lookalike_hosts() {
        assert!(needs_http1_only("https://ai.t8star.org/api/token/"));
        assert!(needs_http1_only("https://ai.t8star.cn/v1/chat/completions"));
        assert!(host_is_comfly_or_t8("https://ai.comfly.org/api/pricing"));
        assert!(host_is_comfly_or_t8("https://shop.comfly.chat/"));
        assert!(!host_is_comfly_or_t8(
            "https://ai.t8star.org.attacker.invalid/api/token/"
        ));
        assert!(!host_is_soonstudio("https://soonstudio.ai.attacker.invalid/"));
        assert!(needs_http1_only("https://soonstudio.ai/api/integrations"));
        assert!(host_is_metaso(
            "https://files.metaso.cn/api/minimax/v2/video_generation/1"
        ));
        assert!(needs_http1_only(
            "https://files.metaso.cn/api/minimax/v2/video_generation/1"
        ));
        assert!(!host_is_metaso("https://files.metaso.cn.attacker.invalid/v"));
    }

    #[tokio::test]
    async fn compatibility_mode_reaches_upstream_through_redirects() {
        use super::{HttpClient, HttpMode};
        use axum::{extract::Request, response::Redirect, routing::get, Router};
        let router = Router::new()
            .route("/start", get(|| async { Redirect::temporary("/version") }))
            .route("/version", get(|req: Request| async move { format!("{:?}", req.version()) }));
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}/start", listener.local_addr().unwrap());
        let server = tokio::spawn(async move { axum::serve(listener, router).await.unwrap() });
        for (mode, version) in [
            (HttpMode::Auto, "HTTP/1.1"),
            (HttpMode::Http11, "HTTP/1.1"),
            (HttpMode::Http10, "HTTP/1.0"),
        ] {
            let client = HttpClient::with_mode(reqwest::Client::builder().no_proxy(), mode).unwrap();
            assert_eq!(client.get(&url).send().await.unwrap().text().await.unwrap(), version);
        }
        server.abort();
    }

    #[test]
    fn recognizes_localized_windows_connection_resets() {
        let reset = "client error (Connect): 远程主机强迫关闭了一个现有的连接。 (os error 10054)";
        assert!(super::is_transient_handshake_error(reset));
        assert!(super::is_transient_handshake_error("connection reset by peer"));
        assert!(!super::is_transient_handshake_error("HTTP 401: task 10054"));
        assert!(!super::is_transient_handshake_error("client error (Connect): invalid certificate"));
    }

    #[test]
    fn proxy_tunnel_failures_are_safe_to_retry_direct() {
        assert!(is_system_proxy_tunnel_error(
            "error sending request for url (https://metaso.cn/api/minimax/v1/models): error trying to connect: unsuccessful tunnel"
        ));
        assert!(is_system_proxy_tunnel_error(
            "Request failed: unexpected eof while tunneling"
        ));
        assert!(is_system_proxy_tunnel_error(
            "由于目标计算机积极拒绝，无法连接。 (os error 10061)"
        ));
        assert!(is_system_proxy_tunnel_error("client error (Connect): tunnel error: unsuccessful"));
        assert!(!is_system_proxy_tunnel_error("HTTP 401: invalid api key"));
        assert!(!is_system_proxy_tunnel_error("Read body failed: connection reset"));
    }
}

// Separate pools prevent an old HTTP/2 connection being reused in compatibility mode.
fn shared_pool(pools: &'static [OnceLock<HttpClient>; 3], insecure: bool) -> &'static HttpClient {
    let mode = get_http_mode();
    pools[mode as usize].get_or_init(|| build_client(insecure, mode))
}

pub fn shared() -> &'static HttpClient {
    static POOLS: [OnceLock<HttpClient>; 3] = [OnceLock::new(), OnceLock::new(), OnceLock::new()];
    shared_pool(&POOLS, false)
}

pub fn shared_insecure() -> &'static HttpClient {
    static POOLS: [OnceLock<HttpClient>; 3] = [OnceLock::new(), OnceLock::new(), OnceLock::new()];
    shared_pool(&POOLS, true)
}
