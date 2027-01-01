use base64::Engine;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::fs::File;
use std::io::{BufReader, Cursor, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::sync::{Arc, Mutex};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri::webview::ScrollBarStyle;
use tokio::time::sleep;

// 共享 HTTP 客户端（复用连接池/TLS 会话，避免每次 invoke 重新握手）
mod http_clients;
mod media_transfer;
mod openai_image_hosting;
mod openai_billing;
mod google_billing;
mod s3_path;
mod oss_disk_cache;

// 本地服务器模块
mod local_server;
use local_server::LocalServerState;

// 代理服务器模块
mod proxy_server;
use proxy_server::ProxyServerState;

// 内置 HTTP 代理（打包后自动启动，供前端 fetch 使用，绕过 invoke capability）
mod builtin_proxy;
mod terrain_resources;

// 内置 Seedance 方舟代理（127.0.0.1:9530），与 Electron 内置代理路由一致
mod seedance_ark_proxy;

// 内置本地接收器（127.0.0.1:9528），供「本地保存」节点使用
mod builtin_local_receiver;

// 火山 Visual OpenAPI 签名 + 即梦智能超清内置代理（127.0.0.1:9529）
mod jimeng_cli;
mod jimeng_canvas_upscale;
mod jimeng_canvas_generation;
mod jimeng_canvas_workbench;
mod jimeng_cli_proxy;
mod jimeng_super_res_proxy;
mod local_asset_download;
mod media_download;
mod file_convert;
mod psd_ui;
mod sketch_ui;
mod psd_workbench;
mod local_models;
mod material_search;
mod video_timeline_export;
mod volc_openapi_sign;

/// Chrome 扩展与 Tauri 画布联动（本机 HTTP，解决 WebView 无法被扩展注入）
mod extension_bridge;

/// Codex / 扩展本机桥 token 与操作日志
mod local_bridge;

/// qiaodoumay CLI 子进程执行（内置 Chat Agent → CLI）
mod qdm_cli;
mod photoshop_connector;
mod bridge_connector;
mod cli_connector;
mod figma_connector;
mod local_skill_command;
mod win_bash;
mod document_preview;
mod task_notification;
mod system_tray;
#[cfg(windows)]
mod window_drag_cursor;
mod codex_chat;

/// 生产历史 SQLite（全量元数据分页，本地/OSS 模式分栏）
mod history_db;

/// Chat 会话 SQLite（会话索引 + 消息按行，媒体不进库）
mod chat_db;

/// 项目/个人记忆 SQLite（状态快照 + Agent 实际使用记录）
mod project_memory_db;

/// 浏览器书签 SQLite（用户缓存目录 Browser/bookmarks.sqlite）
mod browser_bookmarks_db;

/// Production 状态 SQLite（Recipe / 触发器 / 队列 / 历史 / 运行断点）
mod production_state_db;

/// 本地缓存 manifest SQLite（assetId → 路径/元数据；媒体文件仍落盘）
mod manifest_db;

/// OSS 索引 SQLite（上传去重指纹 + 素材库路径→URL）
mod oss_index_db;
mod storage_management;
mod webview_cache_cleanup;

/// 文本预览截断（与前端 toHistoryPromptPreview 对齐的 UTF-16 码元口径）
mod text_preview;

/// Production Recipe 定时与文件夹触发：由桌面进程计时，窗口最小化后仍继续运行。
mod production_trigger_runtime;

/// 工作区内置浏览器（子 Webview）
mod workspace_browser;
mod xyq_account;

/// Rust 后端内存缓存：用于存储大内容，不占用 JavaScript 堆
pub struct BackendCache(pub Mutex<HashMap<String, String>>);

/// Codex 本地桥接共享状态（token + 操作日志）
pub struct LocalBridgeManaged(pub Arc<local_bridge::LocalBridgeState>);

/// 47328 扩展桥句柄（ensure / 热重载后可重试启动）
pub struct ExtensionBridgeManaged(pub extension_bridge::ExtensionBridgeHandle);

/// 明确退出整个桌面应用，而不是只销毁主窗口。
///
/// 所有内置 HTTP 服务都运行在 Tauri 进程的异步运行时中；退出进程后，Windows
/// 会立即回收 41600、47328、9528-9531 等监听端口，避免留下无窗口后台实例。
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    log::info!("[lifecycle] User confirmed exit; shutting down the Tauri process");
    // 先让 invoke 正常返回，避免前端把“进程已退出导致 IPC 断开”误判为命令失败。
    tauri::async_runtime::spawn(async move {
        sleep(std::time::Duration::from_millis(50)).await;
        app.exit(0);
    });
}

// 本地 HTTP 服务按功能懒启动：应用启动时不占端口，第一次实际使用时才监听。
#[tauri::command]
fn ensure_builtin_proxy() {
    builtin_proxy::start_in_background();
}

#[tauri::command]
fn ensure_seedance_ark_proxy() {
    seedance_ark_proxy::start_in_background();
}

#[tauri::command]
fn ensure_jimeng_super_res_proxy() {
    jimeng_super_res_proxy::start_in_background();
}

#[tauri::command]
fn ensure_jimeng_cli_proxy() {
    jimeng_cli_proxy::start_in_background();
}

#[tauri::command]
fn ensure_builtin_local_receiver() {
    builtin_local_receiver::start_in_background();
}

/// 确保 Chrome 扩展本机桥（127.0.0.1:47328）已监听；dev 热重载后可重试。
#[tauri::command]
fn ensure_extension_bridge(handle: tauri::State<'_, ExtensionBridgeManaged>) -> bool {
    handle.0.ensure_running();
    for _ in 0..25 {
        if extension_bridge::probe_extension_bridge_health_blocking() {
            return true;
        }
        std::thread::sleep(std::time::Duration::from_millis(40));
    }
    extension_bridge::probe_extension_bridge_health_blocking()
}

#[tauri::command]
fn get_local_bridge_info(
    bridge: tauri::State<'_, LocalBridgeManaged>,
) -> local_bridge::LocalBridgeInfo {
    let running = extension_bridge::probe_extension_bridge_health_blocking();
    local_bridge::build_local_bridge_info(&bridge.0, running, running)
}

#[tauri::command]
fn reset_local_bridge_token(
    app: tauri::AppHandle,
    bridge: tauri::State<'_, LocalBridgeManaged>,
) -> Result<String, String> {
    local_bridge::reset_local_bridge_token(&app, &bridge.0)
}

#[tauri::command]
fn production_api_gateway_configure(
    handle: tauri::State<'_, ExtensionBridgeManaged>,
    enabled: bool,
    scopes: Vec<String>,
) -> serde_json::Value {
    handle.0.ensure_running();
    handle.0.configure_production_api(enabled, scopes)
}

#[tauri::command]
fn canvas_external_reply(handle: tauri::State<'_, ExtensionBridgeManaged>, rpc_id: String, result: serde_json::Value) -> Result<(), String> {
    handle.0.canvas_external_reply(rpc_id, result)
}

#[tauri::command]
fn canvas_mcp_launch_info(app: tauri::AppHandle) -> Result<serde_json::Value, String> {
    let mut candidates = Vec::new();
    if let Ok(resources) = app.path().resource_dir() { candidates.push(resources.join("canvas-mcp/server.cjs")); }
    if cfg!(debug_assertions) {
        candidates.push(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../scripts/run-canvas-mcp.mjs"));
    }
    let script = candidates.into_iter().find(|path| path.is_file()).ok_or("MCP 运行文件缺失，请重新构建安装包")?;
    let mut launch = serde_json::json!({"command": canvas_mcp_node_path(&qdm_cli::resolve_node_path()), "args": [canvas_mcp_node_path(&script)]});
    // Lets the MCP server start Atelier when an Agent calls a tool while the app is closed (release builds only).
    if !cfg!(debug_assertions) {
        if let Ok(exe) = std::env::current_exe() { launch["env"] = serde_json::json!({"QDM_ATELIER_APP": canvas_mcp_node_path(&exe)}); }
    }
    Ok(launch)
}

// Tauri resource paths can be verbatim Windows paths; Node cannot load them as entry scripts.
fn canvas_mcp_node_path(path: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        let value = path.to_string_lossy();
        if let Some(unc) = value.strip_prefix(r"\\?\UNC\") { return PathBuf::from(format!(r"\\{unc}")); }
        if let Some(drive) = value.strip_prefix(r"\\?\") { return PathBuf::from(drive); }
    }
    path.to_path_buf()
}

#[tauri::command]
async fn canvas_mcp_client_setup(app: tauri::AppHandle, bridge: tauri::State<'_, LocalBridgeManaged>,
    client: String, operation: String) -> Result<serde_json::Value, String> {
    if !matches!(client.as_str(), "codex" | "workbuddy" | "cursor" | "trae" | "doubao" | "qwenwork" | "claude" | "grokbot" | "deepseek" | "antigravity") || !matches!(operation.as_str(), "status" | "install" | "probe" | "remove") {
        return Err("不支持的连接器操作".into());
    }
    let launch = canvas_mcp_launch_info(app.clone())?;
    let mut candidates = Vec::new();
    if let Ok(resources) = app.path().resource_dir() { candidates.push(resources.join("canvas-mcp/setup.cjs")); }
    if cfg!(debug_assertions) { candidates.push(Path::new(env!("CARGO_MANIFEST_DIR")).join("../scripts/run-canvas-mcp-setup.mjs")); }
    let script = candidates.into_iter().find(|p| p.is_file()).ok_or("连接安装程序缺失，请更新 Atelier")?;
    let request = serde_json::json!({ "client": client, "operation": operation, "launch": launch,
        "token": local_bridge::get_local_bridge_token(&bridge.0) });
    run_canvas_mcp_setup(&script, request).await
}

async fn run_canvas_mcp_setup(script: &Path, request: serde_json::Value) -> Result<serde_json::Value, String> {
    use tokio::io::AsyncWriteExt;
    use std::process::Stdio;
    let mut command = tokio::process::Command::new(qdm_cli::resolve_node_path());
    #[cfg(windows)]
    command.creation_flags(0x0800_0000);
    let mut child = command.arg(canvas_mcp_node_path(script)).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .kill_on_drop(true).spawn().map_err(|_| "无法启动连接安装程序，请检查 Node.js")?;
    let mut stdin = child.stdin.take().ok_or("连接安装程序输入不可用")?;
    stdin.write_all(request.to_string().as_bytes()).await.map_err(|_| "无法发送连接配置")?;
    drop(stdin);
    let output = tokio::time::timeout(std::time::Duration::from_secs(180), child.wait_with_output()).await
        .map_err(|_| "连接配置超时，请重试")?.map_err(|_| "无法读取连接配置结果")?;
    let result: serde_json::Value = serde_json::from_slice(&output.stdout).map_err(|_| {
        if output.status.success() { "连接安装程序返回了无效结果，请更新 Atelier" }
        else { "连接安装程序启动失败，请检查 Node.js 与 Atelier 运行文件" }
    })?;
    if let Some(error) = result["error"].as_str() { return Err(error.to_string()); }
    if !output.status.success() { return Err("连接配置失败，请重试".into()); }
    Ok(result)
}

#[cfg(all(test, windows))]
mod canvas_mcp_setup_tests {
    use super::*;

    #[test]
    fn node_paths_keep_chinese_spaces_and_unc_shares() {
        for (input, expected) in [
            (r"\\?\D:\中文 路径\setup.cjs", r"D:\中文 路径\setup.cjs"),
            (r"\\?\UNC\host\中文 共享\setup.cjs", r"\\host\中文 共享\setup.cjs"),
            (r"D:\中文 路径\setup.cjs", r"D:\中文 路径\setup.cjs"),
        ] {
            assert_eq!(canvas_mcp_node_path(Path::new(input)), PathBuf::from(expected));
        }
    }

    #[tokio::test]
    async fn starts_bundled_installer_from_verbatim_resource_path() {
        let script = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/canvas-mcp/setup.cjs").canonicalize().unwrap();
        assert!(script.to_string_lossy().starts_with(r"\\?\"));
        // An unsupported operation returns structured JSON before reading or writing client config.
        let error = run_canvas_mcp_setup(&script, serde_json::json!({"client": "test", "operation": "status"}))
            .await.unwrap_err();
        assert_eq!(error, "不支持的连接器操作。");
    }
}

#[tauri::command]
fn production_api_gateway_sync_state(
    handle: tauri::State<'_, ExtensionBridgeManaged>,
    snapshot: serde_json::Value,
) -> Result<(), String> {
    handle.0.sync_production_api_snapshot(snapshot)
}

#[tauri::command]
async fn production_webhook_deliver(
    url: String,
    payload: serde_json::Value,
    secret: String,
) -> Result<serde_json::Value, String> {
    let trimmed = url.trim();
    if trimmed.is_empty() || trimmed.len() > 2048 {
        return Err("Webhook 地址无效".to_string());
    }
    let parsed = reqwest::Url::parse(trimmed).map_err(|_| "Webhook 地址无效".to_string())?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("Webhook 仅支持 http/https".to_string());
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Webhook 地址不能包含账号密码".to_string());
    }
    let signing_secret = secret.trim();
    if signing_secret.is_empty() || signing_secret.len() > 4096 {
        return Err("Webhook 签名密钥不可用".to_string());
    }
    let body = serde_json::to_string(&payload).map_err(|_| "Webhook 数据序列化失败".to_string())?;
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|_| "系统时间不可用".to_string())?
        .as_secs()
        .to_string();
    let delivery_id = payload
        .get("deliveryId")
        .and_then(|value| value.as_str())
        .unwrap_or_default()
        .replace(['\r', '\n'], "")
        .chars()
        .take(256)
        .collect::<String>();
    let mut signer = <hmac::Hmac<Sha256> as hmac::Mac>::new_from_slice(signing_secret.as_bytes())
        .map_err(|_| "Webhook 签名密钥不可用".to_string())?;
    hmac::Mac::update(&mut signer, format!("{timestamp}.{body}").as_bytes());
    let signature = hex::encode(hmac::Mac::finalize(signer).into_bytes());
    let response = http_clients::shared()
        .post(parsed)
        .timeout(std::time::Duration::from_secs(12))
        .header("content-type", "application/json")
        .header("user-agent", "qiaodoumayi-production-webhook/1")
        .header("x-qdm-delivery", delivery_id)
        .header("x-qdm-timestamp", timestamp)
        .header("x-qdm-signature", format!("sha256={signature}"))
        .body(body)
        .send()
        .await
        .map_err(|error| format!("Webhook 发送失败: {error}"))?;
    let status = response.status();
    if !status.is_success() {
        return Err(format!("Webhook 返回 HTTP {}", status.as_u16()));
    }
    Ok(serde_json::json!({ "ok": true, "status": status.as_u16() }))
}

// ============================================
// Tauri 命令
// ============================================

/// 通过后端下载文件（绕过CORS限制）
///
/// 优化说明：
/// - 使用异步 reqwest 进行网络请求，不阻塞主线程
/// - 对于大文件的 bytes 转换，使用 spawn_blocking 避免在异步上下文中进行大量内存分配
/// - 添加了危险的证书接受选项作为最后的备用方案（仅用于调试）
#[tauri::command]
async fn download_file_bypass_cors(url: String) -> Result<tauri::ipc::Response, String> {
    log::info!("========== Download File Bypass CORS ==========");
    log::info!("URL: {}", url);

    if let Some(bytes) = local_asset_download::read_jimeng_cli_output_bytes(&url).await {
        return Ok(tauri::ipc::Response::new(bytes));
    }

    // 先测试 DNS 解析
    if let Some(host) = url.split("://").nth(1).and_then(|s| s.split('/').next()) {
        log::info!("Attempting to resolve host: {}", host);
    }

    // 尝试1: 使用标准的 native-tls 配置
    let result = try_download_with_config(&url, false).await;

    if let Ok(bytes) = result {
        // 二进制 IPC：原始字节直达前端 ArrayBuffer，避免 JSON 数字数组序列化
        return Ok(tauri::ipc::Response::new(bytes));
    }

    // 如果标准配置失败，记录错误并尝试宽松配置
    log::warn!("Standard TLS configuration failed, trying with relaxed settings...");
    let first_error = result.unwrap_err();
    log::warn!("First attempt error: {}", first_error);

    // 尝试2: 使用宽松的 TLS 配置（接受无效证书）
    // 注意：这仅用于调试和特殊网络环境，生产环境应该修复证书问题
    let result = try_download_with_config(&url, true).await;

    if let Ok(bytes) = result {
        log::warn!("Download succeeded with relaxed TLS settings (accepting invalid certificates)");
        log::warn!("This indicates a certificate validation issue in your environment");
        return Ok(tauri::ipc::Response::new(bytes));
    }

    // 两次尝试都失败，返回详细错误信息
    let second_error = result.unwrap_err();
    log::error!("Both download attempts failed");
    log::error!("Standard config error: {}", first_error);
    log::error!("Relaxed config error: {}", second_error);

    Err(format!(
        "Download failed with both configurations. Standard: {}. Relaxed: {}. Please check your network settings, firewall, or antivirus software.",
        first_error, second_error
    ))
}

/// 尝试使用指定的 TLS 配置下载文件
async fn try_download_with_config(
    url: &str,
    accept_invalid_certs: bool,
) -> Result<Vec<u8>, String> {
    // 共享客户端会走 Windows 系统代理。127.0.0.1 被全局模式转走后，即梦回传就是空的 502。
    let loopback = local_asset_download::is_loopback_download_url(url);
    let loopback_client;
    let client = if loopback {
        log::info!("Loopback URL, bypassing system proxy");
        let mut builder = reqwest::Client::builder()
            .connect_timeout(std::time::Duration::from_secs(20))
            .use_native_tls()
            .http1_only()
            .no_proxy();
        if accept_invalid_certs {
            builder = builder.danger_accept_invalid_certs(true);
        }
        loopback_client = http_clients::HttpClient::build(builder)
            .map_err(|e| format!("Failed to build loopback client: {}", e))?;
        &loopback_client
    } else if accept_invalid_certs {
        log::warn!("Accepting invalid certificates (danger mode)");
        http_clients::shared_insecure()
    } else {
        http_clients::shared()
    };

    log::info!(
        "Using HTTP client (native TLS, accept_invalid_certs: {}, loopback: {})",
        accept_invalid_certs,
        loopback
    );

    // 使用配置好的客户端下载文件
    log::info!("Sending GET request...");
    let response = client.get(url)
        .timeout(std::time::Duration::from_secs(120))
        .header(
            reqwest::header::USER_AGENT,
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        )
        .send()
        .await
        .map_err(|e| {
            log::error!("Request failed: {:?}", e);
            log::error!("Error details: {}", e);
            
            // 详细的错误类型分析
            if e.is_timeout() {
                log::error!("Error type: Timeout - The request took too long");
            } else if e.is_connect() {
                log::error!("Error type: Connection error - Failed to connect to server");
                log::error!("This could be due to: network issues, firewall, or DNS problems");
            } else if e.is_request() {
                log::error!("Error type: Request error - Problem with the request itself");
            } else if e.is_body() {
                log::error!("Error type: Body error - Problem reading response body");
            } else if e.is_decode() {
                log::error!("Error type: Decode error - Problem decoding response");
            }
            
            // 检查是否是 TLS 错误
            let error_string = format!("{:?}", e);
            if error_string.contains("tls") || error_string.contains("ssl") || error_string.contains("certificate") || error_string.contains("handshake") {
                log::error!("TLS/SSL issue detected!");
                log::error!("Possible causes:");
                log::error!("1. System TLS configuration issue");
                log::error!("2. Firewall or proxy interfering with TLS");
                log::error!("3. Certificate validation problem");
                log::error!("4. Network middleware (antivirus, corporate proxy) blocking connection");
            }
            
            format!("Failed to fetch: {}", e)
        })?;

    let status = response.status();
    log::info!("Response status: {}", status);
    log::info!("Response headers: {:?}", response.headers());

    if !status.is_success() {
        let error_body = response.text().await.unwrap_or_default();
        log::error!("HTTP error {}: {}", status, error_body);
        return Err(format!("HTTP error: {} - {}", status, error_body));
    }

    // 获取 Content-Length 以便显示进度
    if let Some(content_length) = response.headers().get("content-length") {
        if let Ok(length_str) = content_length.to_str() {
            if let Ok(length) = length_str.parse::<u64>() {
                log::info!(
                    "Content-Length: {} bytes ({:.2} MB)",
                    length,
                    length as f64 / 1024.0 / 1024.0
                );
            }
        }
    }

    // 获取响应体的字节数据
    log::info!("Reading response body...");
    let bytes = response.bytes().await.map_err(|e| {
        log::error!("Failed to read bytes: {}", e);
        format!("Failed to read bytes: {}", e)
    })?;

    let bytes_len = bytes.len();
    log::info!(
        "Downloaded {} bytes ({:.2} MB)",
        bytes_len,
        bytes_len as f64 / 1024.0 / 1024.0
    );

    // 对于大文件（>1MB），使用 spawn_blocking 进行 to_vec() 转换
    // 避免在异步上下文中进行大量内存分配阻塞事件循环
    let result = if bytes_len > 1024 * 1024 {
        log::info!("Large file detected, using spawn_blocking for conversion");
        tauri::async_runtime::spawn_blocking(move || bytes.to_vec())
            .await
            .map_err(|e| format!("Task join error: {}", e))?
    } else {
        bytes.to_vec()
    };

    log::info!(
        "Successfully converted to Vec<u8>, final size: {} bytes",
        result.len()
    );
    log::info!("========== Download Complete ==========");
    Ok(result)
}

/// 根据 URL 路径推断图片 MIME 类型
fn infer_image_mime_from_url(url: &str) -> &'static str {
    let path = url.split('?').next().unwrap_or("");
    let lower = path.to_lowercase();
    if lower.ends_with(".png") {
        return "image/png";
    }
    if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        return "image/jpeg";
    }
    if lower.ends_with(".webp") {
        return "image/webp";
    }
    if lower.ends_with(".gif") {
        return "image/gif";
    }
    if lower.ends_with(".bmp") {
        return "image/bmp";
    }
    "image/png" // 默认
}

/// 上传素材到用户配置的阿里云 OSS（公网读），返回 https 直链
#[derive(serde::Deserialize)]
struct OssPutObjectArgs {
    endpoint: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
    content_type: String,
    body_base64: String,
    /// 如 `public, max-age=31536000, immutable`（用于 thumbnails/ 等静态缩略图）
    #[serde(default)]
    cache_control: Option<String>,
}

#[derive(serde::Deserialize)]
struct OssPutObjectFromUrlArgs {
    endpoint: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
    source_url: String,
    #[serde(default)]
    content_type: Option<String>,
    #[serde(default)]
    cache_control: Option<String>,
}

/// OSS 查询参数百分号编码（空格用 %20，不用 form 的 +，与阿里云验签一致）
fn oss_percent_encode_query(s: &str) -> String {
    let mut out = String::with_capacity(s.len() * 3);
    for &b in s.as_bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char)
            }
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

/// 规范化 Endpoint：去掉协议、末尾斜杠、误填的 bucket 前缀
fn oss_normalize_endpoint(endpoint: &str, bucket: &str) -> String {
    let mut e = endpoint
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .trim_end_matches('/')
        .to_string();
    let host_with_bucket = format!("{}.", bucket.trim());
    if let Some(rest) = e.strip_prefix(&host_with_bucket) {
        e = rest.to_string();
    }
    e
}

/// GetBucket(ListObjects V1) Query（字典序；与当前 OSS V1 签名链路保持一致）
fn oss_build_list_objects_v2_query(
    prefix: &str,
    max_keys: u32,
    delimiter: &str,
    marker: &str,
) -> String {
    let mut pairs: Vec<(String, String)> = vec![("max-keys".to_string(), max_keys.to_string())];
    if !prefix.is_empty() {
        pairs.push(("prefix".to_string(), prefix.to_string()));
    }
    if !delimiter.is_empty() {
        pairs.push(("delimiter".to_string(), delimiter.to_string()));
    }
    if !marker.is_empty() {
        pairs.push(("marker".to_string(), marker.to_string()));
    }
    pairs.sort_by(|a, b| a.0.cmp(&b.0));
    pairs
        .into_iter()
        .map(|(k, v)| format!("{}={}", k, oss_percent_encode_query(&v)))
        .collect::<Vec<_>>()
        .join("&")
}

fn oss_xml_unescape(raw: &str) -> String {
    raw.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

fn oss_build_list_objects_v2_canonical_query(prefix: &str, max_keys: u32) -> String {
    let _ = (prefix, max_keys);
    // GetBucket(ListObjects V1) uses ordinary query filters only; they do not
    // participate in CanonicalizedResource for OSS V1 authentication.
    String::new()
}

fn oss_hmac_sha1_sign(secret: &str, string_to_sign: &str) -> Result<String, String> {
    use base64::Engine;
    use hmac::{Hmac, Mac};
    use sha1::Sha1;
    type HmacSha1 = Hmac<Sha1>;
    let mut mac =
        HmacSha1::new_from_slice(secret.as_bytes()).map_err(|e| format!("OSS 签名失败: {}", e))?;
    mac.update(string_to_sign.as_bytes());
    Ok(base64::engine::general_purpose::STANDARD.encode(mac.finalize().into_bytes()))
}

fn oss_v1_authorization(
    method: &str,
    content_type: &str,
    date: &str,
    bucket: &str,
    object_key: &str,
    access_key_secret: &str,
    access_key_id: &str,
) -> Result<String, String> {
    // 虚拟主机风格（bucket.endpoint）签名资源路径须为 /BucketName/ObjectName
    // 注：Cache-Control 等标准 HTTP 头不参与 V1 签名（仅 x-oss-* 进入 CanonicalizedOSSHeaders）
    let key = object_key.trim_start_matches('/');
    let resource = format!("/{}/{}", bucket.trim(), key);
    let string_to_sign = format!("{}\n\n{}\n{}\n{}", method, content_type, date, resource);
    let sig = oss_hmac_sha1_sign(access_key_secret.trim(), &string_to_sign)?;
    Ok(format!("OSS {}:{}", access_key_id.trim(), sig))
}

/// GET Bucket（ListObjectsV2）专用签名：CanonicalizedResource = /{bucket}/?{query}
fn oss_v1_authorization_list_bucket(
    date: &str,
    bucket: &str,
    query: &str,
    access_key_secret: &str,
    access_key_id: &str,
) -> Result<String, String> {
    let resource = if query.is_empty() {
        format!("/{}/", bucket.trim())
    } else {
        format!("/{}/?{}", bucket.trim(), query)
    };
    // GET + 空 Content-MD5 + 空 Content-Type + Date + Resource
    let string_to_sign = format!("GET\n\n\n{}\n{}", date, resource);
    let sig = oss_hmac_sha1_sign(access_key_secret.trim(), &string_to_sign)?;
    Ok(format!("OSS {}:{}", access_key_id.trim(), sig))
}

#[tauri::command]
async fn oss_put_object(args: OssPutObjectArgs) -> Result<String, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(args.body_base64.trim())
        .map_err(|e| format!("Base64 解码失败: {}", e))?;
    let meta = OssPutObjectMeta {
        endpoint: args.endpoint,
        bucket: args.bucket,
        object_key: args.object_key,
        access_key_id: args.access_key_id,
        access_key_secret: args.access_key_secret,
        content_type: args.content_type,
        cache_control: args.cache_control,
    };
    oss_put_object_inner(meta, bytes).await
}

/// [二进制 IPC] 与 oss_put_object 相同，但请求体是原始字节，不经 base64。
/// 4K 图走 base64 时 JS 侧要生成 20–40MB 字符串再 JSON 序列化过 IPC；这里前端
/// invoke 直接传 ArrayBuffer（InvokeBody::Raw），参数经 x-oss-args 请求头传 JSON
/// （encodeURIComponent 编码以支持中文 object_key）。
#[derive(serde::Deserialize)]
struct OssPutObjectMeta {
    endpoint: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
    content_type: String,
    #[serde(default)]
    cache_control: Option<String>,
}

#[tauri::command]
async fn oss_put_object_bytes(request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let raw_meta = request
        .headers()
        .get("x-oss-args")
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| "缺少 x-oss-args 请求头".to_string())?;
    let decoded = urlencoding::decode(raw_meta).map_err(|e| format!("x-oss-args 解码失败: {e}"))?;
    let meta: OssPutObjectMeta =
        serde_json::from_str(&decoded).map_err(|e| format!("x-oss-args 解析失败: {e}"))?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("期望二进制请求体".to_string());
    };
    oss_put_object_inner(meta, bytes.clone()).await
}

async fn oss_put_object_inner(args: OssPutObjectMeta, bytes: Vec<u8>) -> Result<String, String> {
    let endpoint = args
        .endpoint
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://");
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    if endpoint.is_empty() || bucket.is_empty() || object_key.is_empty() {
        return Err("OSS 配置不完整（endpoint / bucket / object_key）".to_string());
    }
    let content_type = if args.content_type.trim().is_empty() {
        "application/octet-stream".to_string()
    } else {
        args.content_type.trim().to_string()
    };
    let date = chrono::Utc::now()
        .format("%a, %d %b %Y %H:%M:%S GMT")
        .to_string();
    let cache_control = args
        .cache_control
        .as_ref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty());
    let auth = oss_v1_authorization(
        "PUT",
        &content_type,
        &date,
        bucket,
        object_key,
        &args.access_key_secret,
        &args.access_key_id,
    )?;
    let url = format!("https://{}.{}/{}", bucket, endpoint, object_key);
    let client = http_clients::shared();
    let mut req = client
        .put(&url)
        .timeout(std::time::Duration::from_secs(300))
        .header("Date", &date)
        .header("Content-Type", &content_type)
        .header("Authorization", auth);
    if let Some(cc) = cache_control {
        req = req.header("Cache-Control", cc);
    }
    let resp = req
        .body(bytes)
        .send()
        .await
        .map_err(|e| format!("OSS 上传请求失败: {}", e))?;
    let status = resp.status();
    let body = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format!(
            "OSS 上传 HTTP {}: {}",
            status,
            body.chars().take(400).collect::<String>()
        ));
    }
    Ok(url)
}

/// 图片转存：部分图床按 Accept 协商 WebP/AVIF。
const REMOTE_REHOST_ACCEPT_IMAGE: &str = "image/avif,image/webp,image/apng,image/*,*/*;q=0.8";
/// 视频转存：禁止优先 image/*，否则部分 CDN/API 会协商返回封面 JPEG，却被写成 videos/*.mp4。
const REMOTE_REHOST_ACCEPT_VIDEO: &str =
    "video/mp4,video/webm,video/quicktime,video/*,application/octet-stream,*/*;q=0.8";
const REMOTE_REHOST_ACCEPT_AUDIO: &str = "audio/*,application/octet-stream,*/*;q=0.8";

fn rehost_accept_for_object_key(object_key: &str) -> &'static str {
    let k = object_key.to_ascii_lowercase();
    if k.contains("/videos/") || k.contains("/video/") {
        return REMOTE_REHOST_ACCEPT_VIDEO;
    }
    if k.contains("/music/") || k.contains("/audio/") {
        return REMOTE_REHOST_ACCEPT_AUDIO;
    }
    REMOTE_REHOST_ACCEPT_IMAGE
}

fn looks_like_image_bytes(bytes: &[u8]) -> bool {
    if bytes.len() >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF {
        return true; // JPEG
    }
    if bytes.len() >= 8 && bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return true;
    }
    if bytes.len() >= 12 && bytes.starts_with(b"RIFF") && &bytes[8..12] == b"WEBP" {
        return true;
    }
    if bytes.len() >= 6 && (bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a")) {
        return true;
    }
    false
}

fn looks_like_video_bytes(bytes: &[u8]) -> bool {
    // ISO BMFF (mp4/mov/m4v): size + 'ftyp'
    if bytes.len() >= 8 && &bytes[4..8] == b"ftyp" {
        return true;
    }
    // WebM / Matroska EBML header
    if bytes.len() >= 4
        && bytes[0] == 0x1A
        && bytes[1] == 0x45
        && bytes[2] == 0xDF
        && bytes[3] == 0xA3
    {
        return true;
    }
    false
}

fn expect_video_rehost(object_key: &str, declared_content_type: Option<&str>) -> bool {
    let k = object_key.to_ascii_lowercase();
    if k.contains("/videos/") || k.contains("/video/") {
        return true;
    }
    if k.ends_with(".mp4") || k.ends_with(".webm") || k.ends_with(".mov") || k.ends_with(".m4v") {
        return true;
    }
    if let Some(ct) = declared_content_type {
        if ct.trim().to_ascii_lowercase().starts_with("video/") {
            return true;
        }
    }
    false
}

/// 视频转存闸门：拒绝把封面 JPEG/WebP 写成 videos/*.mp4（表现为节点只显示帧、时长 0.0s）。
fn validate_rehost_bytes_for_object(
    object_key: &str,
    bytes: &[u8],
    response_content_type: &str,
    declared_content_type: Option<&str>,
) -> Result<(), String> {
    if !expect_video_rehost(object_key, declared_content_type) {
        return Ok(());
    }
    let ct = response_content_type.trim().to_ascii_lowercase();
    if ct.starts_with("image/") || looks_like_image_bytes(bytes) {
        return Err(format!(
            "视频转存拒绝：源响应为图片而非视频（content-type={}, {} bytes, key={}）",
            response_content_type,
            bytes.len(),
            object_key
        ));
    }
    // 真实短片通常远大于封面；无 ftyp/EBML 且体积过小则判定为假视频
    const MIN_TRUSTED_VIDEO_BYTES: usize = 48 * 1024;
    if looks_like_video_bytes(bytes) {
        return Ok(());
    }
    if ct.starts_with("video/") && bytes.len() >= MIN_TRUSTED_VIDEO_BYTES {
        return Ok(());
    }
    Err(format!(
        "视频转存拒绝：源字节不是可识别的视频容器（content-type={}, {} bytes, key={}）",
        response_content_type,
        bytes.len(),
        object_key
    ))
}

/// API 公网回图由 Rust 直接下载并转存阿里云 OSS。
/// 原图字节不进入 WebView IPC，也不会在 JS 中再生成一份 Base64。
#[tauri::command]
async fn oss_put_object_from_url(args: OssPutObjectFromUrlArgs) -> Result<String, String> {
    let endpoint = args
        .endpoint
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://");
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    let source_url = args.source_url.trim();
    if endpoint.is_empty() || bucket.is_empty() || object_key.is_empty() || source_url.is_empty() {
        return Err(
            "OSS 远程转存配置不完整（endpoint / bucket / object_key / source_url）".to_string(),
        );
    }
    if !source_url.starts_with("http://") && !source_url.starts_with("https://") {
        return Err("OSS 远程转存仅支持 HTTP(S) URL".to_string());
    }

    let accept = rehost_accept_for_object_key(object_key);
    let (bytes, response_content_type) =
        media_transfer::fetch(source_url, accept).await?;
    validate_rehost_bytes_for_object(
        object_key,
        &bytes,
        &response_content_type,
        args.content_type.as_deref(),
    )?;
    // 视频：优先用真实响应 MIME；避免把 JPEG 体强制标成 video/mp4。
    let content_type = if expect_video_rehost(object_key, args.content_type.as_deref()) {
        if response_content_type
            .to_ascii_lowercase()
            .starts_with("video/")
        {
            response_content_type.clone()
        } else {
            args.content_type
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("video/mp4")
                .to_string()
        }
    } else {
        args.content_type
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&response_content_type)
            .to_string()
    };
    let date = chrono::Utc::now()
        .format("%a, %d %b %Y %H:%M:%S GMT")
        .to_string();
    let cache_control = args
        .cache_control
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let auth = oss_v1_authorization(
        "PUT",
        &content_type,
        &date,
        bucket,
        object_key,
        &args.access_key_secret,
        &args.access_key_id,
    )?;
    let url = format!("https://{}.{}/{}", bucket, endpoint, object_key);
    let client = http_clients::shared();
    let mut req = client
        .put(&url)
        .timeout(std::time::Duration::from_secs(300))
        .header("Date", &date)
        .header("Content-Type", &content_type)
        .header("Authorization", auth);
    if let Some(cc) = cache_control {
        req = req.header("Cache-Control", cc);
    }
    let resp = req
        .body(bytes)
        .send()
        .await
        .map_err(|e| format!("OSS 远程转存请求失败: {}", e))?;
    let status = resp.status();
    let body = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format!(
            "OSS 远程转存 HTTP {}: {}",
            status,
            body.chars().take(400).collect::<String>()
        ));
    }
    Ok(url)
}

fn cloudinary_multipart_filename(content_type: &str, public_id: Option<&str>) -> String {
    let ct = content_type.to_ascii_lowercase();
    if ct.contains("json") {
        return "upload.json".to_string();
    }
    if ct.contains("png") {
        return "upload.png".to_string();
    }
    if ct.contains("jpeg") || ct.contains("jpg") {
        return "upload.jpg".to_string();
    }
    if ct.contains("webp") {
        return "upload.webp".to_string();
    }
    if ct.contains("gif") {
        return "upload.gif".to_string();
    }
    if ct.contains("mp4") || ct.contains("video/mp4") {
        return "upload.mp4".to_string();
    }
    if ct.contains("webm") {
        return "upload.webm".to_string();
    }
    if ct.contains("mp3") || ct.contains("mpeg") || ct.contains("audio") {
        return "upload.mp3".to_string();
    }
    if let Some(pid) = public_id {
        if let Some((_, ext)) = pid.rsplit_once('.') {
            if !ext.is_empty() && ext.len() <= 12 && ext.chars().all(|c| c.is_ascii_alphanumeric())
            {
                return format!("upload.{}", ext);
            }
        }
    }
    "upload.dat".to_string()
}

#[derive(serde::Deserialize)]
struct CloudinaryUploadArgs {
    cloud_name: String,
    api_key: String,
    api_secret: String,
    content_type: String,
    body_base64: String,
    #[serde(default)]
    folder: Option<String>,
    #[serde(default)]
    public_id: Option<String>,
    #[serde(default)]
    resource_type: Option<String>,
    #[serde(default)]
    overwrite: Option<bool>,
}

#[derive(serde::Deserialize)]
struct CloudinaryAdminRequestArgs {
    cloud_name: String,
    api_key: String,
    api_secret: String,
    method: String,
    resource_path: String,
}

fn cloudinary_build_signature(params: &[(&str, &str)], api_secret: &str) -> String {
    let mut pairs: Vec<(&str, &str)> = params
        .iter()
        .copied()
        .filter(|(_, v)| !v.trim().is_empty())
        .collect();
    pairs.sort_by(|a, b| a.0.cmp(b.0));
    let to_sign = pairs
        .iter()
        .map(|(k, v)| format!("{}={}", k, v))
        .collect::<Vec<_>>()
        .join("&");
    use sha1::{Digest, Sha1};
    let mut hasher = Sha1::new();
    hasher.update(format!("{}{}", to_sign, api_secret.trim()).as_bytes());
    hex::encode(hasher.finalize())
}

#[tauri::command]
async fn cloudinary_upload(args: CloudinaryUploadArgs) -> Result<String, String> {
    let cloud_name = args.cloud_name.trim();
    let api_key = args.api_key.trim();
    let api_secret = args.api_secret.trim();
    if cloud_name.is_empty() || api_key.is_empty() || api_secret.is_empty() {
        return Err("Cloudinary 配置不完整（cloud_name / api_key / api_secret）".to_string());
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(args.body_base64.trim())
        .map_err(|e| format!("Base64 解码失败: {}", e))?;
    if bytes.is_empty() {
        return Err("Cloudinary 上传内容为空".to_string());
    }
    let timestamp = chrono::Utc::now().timestamp().to_string();
    let folder = args
        .folder
        .as_ref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    let public_id = args
        .public_id
        .as_ref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    let resource_type = args
        .resource_type
        .as_ref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(|| "auto".to_string());
    let overwrite = args.overwrite.unwrap_or(false);
    let mut sign_pairs: Vec<(&str, &str)> = vec![("timestamp", timestamp.as_str())];
    if overwrite {
        sign_pairs.push(("overwrite", "true"));
    }
    if let Some(ref pid) = public_id {
        sign_pairs.push(("public_id", pid.as_str()));
    } else if let Some(ref f) = folder {
        sign_pairs.push(("folder", f.as_str()));
    }
    let signature = cloudinary_build_signature(&sign_pairs, api_secret);
    let content_type = if args.content_type.trim().is_empty() {
        "application/octet-stream".to_string()
    } else {
        args.content_type.trim().to_string()
    };
    let part = reqwest::multipart::Part::bytes(bytes)
        .mime_str(&content_type)
        .map_err(|e| format!("Cloudinary MIME 无效: {}", e))?
        .file_name(cloudinary_multipart_filename(
            &content_type,
            public_id.as_deref(),
        ));
    let mut form = reqwest::multipart::Form::new()
        .part("file", part)
        .text("api_key", api_key.to_string())
        .text("timestamp", timestamp.clone())
        .text("signature", signature);
    if overwrite {
        form = form.text("overwrite", "true".to_string());
    }
    if let Some(ref pid) = public_id {
        form = form.text("public_id", pid.clone());
    } else if let Some(ref f) = folder {
        form = form.text("folder", f.clone());
    }
    let url = format!(
        "https://api.cloudinary.com/v1_1/{}/{}/upload",
        urlencoding::encode(cloud_name),
        urlencoding::encode(&resource_type)
    );
    let client = http_clients::shared();
    let resp = client
        .post(&url)
        .multipart(form)
        .timeout(std::time::Duration::from_secs(300))
        .send()
        .await
        .map_err(|e| format!("Cloudinary 上传请求失败: {}", e))?;
    let status = resp.status();
    let body = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format!(
            "Cloudinary 上传 HTTP {}: {}",
            status,
            body.chars().take(400).collect::<String>()
        ));
    }
    let parsed: serde_json::Value =
        serde_json::from_str(&body).map_err(|e| format!("Cloudinary 响应解析失败: {}", e))?;
    let secure_url = parsed
        .get("secure_url")
        .or_else(|| parsed.get("url"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    if !secure_url.starts_with("http://") && !secure_url.starts_with("https://") {
        return Err("Cloudinary 上传成功但未返回 secure_url".to_string());
    }
    Ok(secure_url)
}

#[tauri::command]
async fn cloudinary_admin_request(args: CloudinaryAdminRequestArgs) -> Result<String, String> {
    let cloud_name = args.cloud_name.trim();
    let api_key = args.api_key.trim();
    let api_secret = args.api_secret.trim();
    if cloud_name.is_empty() || api_key.is_empty() || api_secret.is_empty() {
        return Err("Cloudinary 配置不完整（cloud_name / api_key / api_secret）".to_string());
    }
    let method = args.method.trim().to_uppercase();
    if method != "GET" && method != "DELETE" {
        return Err(format!("不支持的 Cloudinary Admin 方法: {}", method));
    }
    let resource_path = args.resource_path.trim().trim_start_matches('/');
    if resource_path.is_empty() {
        return Err("Cloudinary Admin resource_path 为空".to_string());
    }
    let url = format!(
        "https://api.cloudinary.com/v1_1/{}/{}",
        urlencoding::encode(cloud_name),
        resource_path
    );
    let auth =
        base64::engine::general_purpose::STANDARD.encode(format!("{}:{}", api_key, api_secret));
    let client = http_clients::shared();
    let req = client
        .request(
            reqwest::Method::from_bytes(method.as_bytes())
                .map_err(|e| format!("HTTP 方法无效: {}", e))?,
            &url,
        )
        .timeout(std::time::Duration::from_secs(120))
        .header("Authorization", format!("Basic {}", auth));
    let resp = req
        .send()
        .await
        .map_err(|e| format!("Cloudinary Admin 请求失败: {}", e))?;
    let status = resp.status();
    let body = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format!(
            "Cloudinary Admin HTTP {}: {}",
            status,
            body.chars().take(400).collect::<String>()
        ));
    }
    Ok(body)
}

// ===== 七牛云 Kodo（图床 / 云端备份）=====

fn qiniu_urlsafe_base64_encode(data: &[u8]) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD
        .encode(data)
        .replace('+', "-")
        .replace('/', "_")
}

fn qiniu_hmac_sha1_sign_bytes(secret: &str, data: &str) -> Result<Vec<u8>, String> {
    use hmac::{Hmac, Mac};
    use sha1::Sha1;
    type HmacSha1 = Hmac<Sha1>;
    let mut mac = HmacSha1::new_from_slice(secret.as_bytes())
        .map_err(|e| format!("七牛云签名失败: {}", e))?;
    mac.update(data.as_bytes());
    Ok(mac.finalize().into_bytes().to_vec())
}

fn qiniu_rs_host(region: &str) -> &'static str {
    // 对象管理（删除/统计等）走 qiniuapi.com；上传仍用 up-*.qiniup.com
    match region.trim().to_ascii_lowercase().as_str() {
        "z1" => "https://rs-z1.qiniuapi.com",
        "z2" => "https://rs-z2.qiniuapi.com",
        "na0" => "https://rs-na0.qiniuapi.com",
        "as0" => "https://rs-as0.qiniuapi.com",
        "cn-east-2" => "https://rs-cn-east-2.qiniuapi.com",
        _ => "https://rs.qiniuapi.com",
    }
}

fn qiniu_rsf_host(region: &str) -> &'static str {
    match region.trim().to_ascii_lowercase().as_str() {
        "z1" => "https://rsf-z1.qiniuapi.com",
        "z2" => "https://rsf-z2.qiniuapi.com",
        "na0" => "https://rsf-na0.qiniuapi.com",
        "as0" => "https://rsf-as0.qiniuapi.com",
        "cn-east-2" => "https://rsf-cn-east-2.qiniuapi.com",
        _ => "https://rsf.qiniuapi.com",
    }
}

fn qiniu_build_upload_token(
    access_key: &str,
    secret_key: &str,
    bucket: &str,
    object_key: &str,
) -> Result<String, String> {
    let deadline = chrono::Utc::now().timestamp() + 3600;
    let scope = format!(
        "{}:{}",
        bucket.trim(),
        object_key.trim().trim_start_matches('/')
    );
    let put_policy = serde_json::json!({
        "scope": scope,
        "deadline": deadline
    });
    let encoded_policy = qiniu_urlsafe_base64_encode(put_policy.to_string().as_bytes());
    let sign = qiniu_hmac_sha1_sign_bytes(secret_key, &encoded_policy)?;
    let encoded_sign = qiniu_urlsafe_base64_encode(&sign);
    Ok(format!(
        "{}:{}:{}",
        access_key.trim(),
        encoded_sign,
        encoded_policy
    ))
}

fn qiniu_qbox_authorization(
    access_key: &str,
    secret_key: &str,
    path_with_query: &str,
    body: &str,
) -> Result<String, String> {
    let signing_data = if body.is_empty() {
        format!("{}\n", path_with_query)
    } else {
        format!("{}\n{}", path_with_query, body)
    };
    let sign = qiniu_hmac_sha1_sign_bytes(secret_key, &signing_data)?;
    let encoded_sign = qiniu_urlsafe_base64_encode(&sign);
    Ok(format!("QBox {}:{}", access_key.trim(), encoded_sign))
}

fn qiniu_normalize_domain(domain: &str) -> String {
    let mut v = domain.trim().to_string();
    let lower = v.to_ascii_lowercase();
    if lower.starts_with("http(s)://") {
        v = v[9..].to_string();
    } else if lower.starts_with("https://") {
        v = v[8..].to_string();
    } else if lower.starts_with("http://") {
        v = v[7..].to_string();
    }
    v = v.trim_start_matches('/').to_string();
    v.split(&['/', '?', '#'][..])
        .next()
        .unwrap_or("")
        .trim_end_matches('/')
        .to_string()
}

fn qiniu_public_url_scheme(host: &str) -> &'static str {
    let h = host.trim().to_ascii_lowercase();
    if h.ends_with(".clouddn.com") || h.ends_with(".qiniucdn.com") {
        "http"
    } else {
        "https"
    }
}

fn qiniu_public_url(domain: &str, object_key: &str) -> String {
    let host = qiniu_normalize_domain(domain);
    let key = object_key.trim().trim_start_matches('/');
    let encoded_key = key
        .split('/')
        .map(urlencoding::encode)
        .collect::<Vec<_>>()
        .join("/");
    let scheme = qiniu_public_url_scheme(&host);
    format!("{}://{}/{}", scheme, host, encoded_key)
}

fn qiniu_signed_download_url(
    domain: &str,
    object_key: &str,
    access_key: &str,
    secret_key: &str,
) -> Result<String, String> {
    let deadline = chrono::Utc::now().timestamp() + 3600;
    let base = qiniu_public_url(domain, object_key);
    // 下载凭证：对含 ?e= 的完整 URL 做 HMAC-SHA1，不加换行（与七牛官方 SDK 一致）
    let url_to_sign = format!("{}?e={}", base, deadline);
    let sign = qiniu_hmac_sha1_sign_bytes(secret_key, &url_to_sign)?;
    let encoded_sign = qiniu_urlsafe_base64_encode(&sign);
    Ok(format!(
        "{}&token={}:{}",
        url_to_sign,
        access_key.trim(),
        encoded_sign
    ))
}

fn qiniu_s3_region_id(region: &str) -> &'static str {
    match region.trim().to_ascii_lowercase().as_str() {
        "z1" => "cn-north-1",
        "z2" => "cn-south-1",
        "na0" => "us-north-1",
        "as0" => "ap-southeast-1",
        "cn-east-2" => "cn-east-2",
        _ => "cn-east-1",
    }
}

fn qiniu_aws_v2_signature(secret_key: &str, string_to_sign: &str) -> Result<String, String> {
    use base64::Engine;
    use hmac::{Hmac, Mac};
    use sha1::Sha1;
    type HmacSha1 = Hmac<Sha1>;
    let mut mac = HmacSha1::new_from_slice(secret_key.as_bytes())
        .map_err(|e| format!("七牛云 S3 签名失败: {}", e))?;
    mac.update(string_to_sign.as_bytes());
    Ok(base64::engine::general_purpose::STANDARD.encode(mac.finalize().into_bytes()))
}

async fn qiniu_upload_bytes(
    region: &str,
    bucket: &str,
    object_key: &str,
    access_key_id: &str,
    access_key_secret: &str,
    domain: &str,
    bytes: Vec<u8>,
    content_type: &str,
    cache_control: Option<&str>,
) -> Result<String, String> {
    let token = qiniu_build_upload_token(access_key_id, access_key_secret, bucket, object_key)?;
    media_transfer::upload_qiniu(
        &media_transfer::qiniu_upload_hosts(region),
        &token,
        object_key,
        bytes,
        content_type,
        cache_control,
    )
    .await?;
    Ok(qiniu_public_url(domain, object_key))
}

/// 从已下载的原图字节生成列表用 512px JPEG，返回 (jpeg, 原图宽, 原图高)。
fn encode_list_thumbnail_jpeg(bytes: &[u8], max_edge: u32) -> Result<(Vec<u8>, u32, u32), String> {
    let img = image::load_from_memory(bytes).map_err(|e| format!("缩略图解码失败: {}", e))?;
    let (w, h) = (img.width(), img.height());
    if w == 0 || h == 0 {
        return Err("原图尺寸无效".to_string());
    }
    let long = w.max(h).max(1);
    let (target_w, target_h) = if long > max_edge {
        let ratio = max_edge as f32 / long as f32;
        (
            (w as f32 * ratio).round().max(1.0) as u32,
            (h as f32 * ratio).round().max(1.0) as u32,
        )
    } else {
        (w, h)
    };
    let src_rgb = image::DynamicImage::ImageRgb8(img.to_rgb8());
    let resized: image::DynamicImage = if target_w == w && target_h == h {
        src_rgb
    } else {
        let mut dst = image::DynamicImage::new_rgb8(target_w, target_h);
        let mut resizer = fast_image_resize::Resizer::new();
        resizer
            .resize(
                &src_rgb,
                &mut dst,
                &fast_image_resize::ResizeOptions::new().resize_alg(
                    fast_image_resize::ResizeAlg::Convolution(
                        fast_image_resize::FilterType::Bilinear,
                    ),
                ),
            )
            .map_err(|e| format!("缩略图缩放失败: {}", e))?;
        dst
    };
    let mut out = Vec::new();
    {
        let mut cursor = Cursor::new(&mut out);
        let encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut cursor, 86);
        resized
            .write_with_encoder(encoder)
            .map_err(|e| format!("缩略图 JPEG 编码失败: {}", e))?;
    }
    Ok((out, w, h))
}

#[derive(serde::Deserialize)]
struct QiniuGetObjectBucketArgs {
    region: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
}

/// 七牛云 S3 兼容接口直读对象（备份 JSON 等，不依赖 CDN 外链域名）
#[tauri::command]
async fn qiniu_get_object_bucket(
    args: QiniuGetObjectBucketArgs,
) -> Result<QiniuGetObjectResult, String> {
    let region = args.region.trim();
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    if region.is_empty() || bucket.is_empty() || object_key.is_empty() {
        return Err("七牛云配置不完整（region / bucket / object_key）".to_string());
    }
    if args.access_key_id.trim().is_empty() || args.access_key_secret.trim().is_empty() {
        return Err("七牛云 Access Key / Secret Key 未填写".to_string());
    }
    let s3_region = qiniu_s3_region_id(region);
    let date = chrono::Utc::now()
        .format("%a, %d %b %Y %H:%M:%S GMT")
        .to_string();
    let canonical_resource = format!("/{}/{}", bucket, object_key);
    let string_to_sign = format!("GET\n\n\n{}\n{}", date, canonical_resource);
    let signature = qiniu_aws_v2_signature(&args.access_key_secret, &string_to_sign)?;
    let auth = format!("AWS {}:{}", args.access_key_id.trim(), signature);
    let encoded_key = object_key
        .split('/')
        .map(urlencoding::encode)
        .collect::<Vec<_>>()
        .join("/");
    let url = format!(
        "https://s3.{}.qiniucs.com/{}/{}",
        s3_region, bucket, encoded_key
    );
    let client = http_clients::shared();
    let resp = client
        .get(&url)
        .header("Date", &date)
        .header("Authorization", auth)
        .timeout(std::time::Duration::from_secs(120))
        .send()
        .await
        .map_err(|e| format!("七牛云 S3 下载请求失败: {}", e))?;
    let status = resp.status();
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_string();
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("七牛云 S3 读取 body 失败: {}", e))?;
    if !status.is_success() {
        let text = String::from_utf8_lossy(&bytes);
        return Err(format!(
            "七牛云 S3 下载 HTTP {}: {}",
            status,
            text.chars().take(400).collect::<String>()
        ));
    }
    Ok(QiniuGetObjectResult {
        body_base64: base64::engine::general_purpose::STANDARD.encode(&bytes),
        content_type,
    })
}

#[derive(serde::Deserialize)]
struct QiniuGetObjectAuthArgs {
    domain: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
}

/// 七牛云带签名下载（绕过 CDN 缓存，适用于备份 JSON 等需读最新内容的场景）
#[tauri::command]
async fn qiniu_get_object_auth(
    args: QiniuGetObjectAuthArgs,
) -> Result<QiniuGetObjectResult, String> {
    let object_key = args.object_key.trim().trim_start_matches('/');
    let domain = args.domain.trim();
    if domain.is_empty() || object_key.is_empty() {
        return Err("七牛云配置不完整（domain / object_key）".to_string());
    }
    if args.access_key_id.trim().is_empty() || args.access_key_secret.trim().is_empty() {
        return Err("七牛云 Access Key / Secret Key 未填写".to_string());
    }
    let url = qiniu_signed_download_url(
        domain,
        object_key,
        &args.access_key_id,
        &args.access_key_secret,
    )?;
    let client = http_clients::shared();
    let resp = client
        .get(&url)
        .header("Cache-Control", "no-cache")
        .timeout(std::time::Duration::from_secs(300))
        .send()
        .await
        .map_err(|e| format!("七牛云签名下载请求失败: {}", e))?;
    let status = resp.status();
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_string();
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("七牛云读取 body 失败: {}", e))?;
    if !status.is_success() {
        let text = String::from_utf8_lossy(&bytes);
        return Err(format!(
            "七牛云签名下载 HTTP {}: {}",
            status,
            text.chars().take(400).collect::<String>()
        ));
    }
    Ok(QiniuGetObjectResult {
        body_base64: base64::engine::general_purpose::STANDARD.encode(&bytes),
        content_type,
    })
}

#[derive(serde::Deserialize)]
struct QiniuPutObjectArgs {
    region: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
    domain: String,
    content_type: String,
    body_base64: String,
    #[serde(default)]
    cache_control: Option<String>,
}

#[derive(serde::Deserialize)]
struct QiniuPutObjectFromUrlArgs {
    region: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
    domain: String,
    source_url: String,
    #[serde(default)]
    content_type: Option<String>,
    #[serde(default)]
    cache_control: Option<String>,
    /// 图片转存时同步上传 512px 列表缩略图（thumbnails/），避免前端再下载 4K 原图。
    #[serde(default)]
    thumbnail_object_key: Option<String>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct QiniuPutObjectFromUrlResult {
    public_url: String,
    thumbnail_attempted: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    thumbnail_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    image_width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    image_height: Option<u32>,
}

#[tauri::command]
async fn qiniu_put_object(args: QiniuPutObjectArgs) -> Result<String, String> {
    let region = args.region.trim();
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    let domain = args.domain.trim();
    if region.is_empty() || bucket.is_empty() || object_key.is_empty() || domain.is_empty() {
        return Err("七牛云配置不完整（region / bucket / domain / object_key）".to_string());
    }
    if args.access_key_id.trim().is_empty() || args.access_key_secret.trim().is_empty() {
        return Err("七牛云 Access Key / Secret Key 未填写".to_string());
    }
    let content_type = if args.content_type.trim().is_empty() {
        "application/octet-stream".to_string()
    } else {
        args.content_type.trim().to_string()
    };
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(args.body_base64.trim())
        .map_err(|e| format!("Base64 解码失败: {}", e))?;
    qiniu_upload_bytes(
        region,
        bucket,
        object_key,
        &args.access_key_id,
        &args.access_key_secret,
        domain,
        bytes,
        &content_type,
        args.cache_control.as_deref(),
    )
    .await
}

/// API 生成结果由 Rust 直接下载并转存七牛，避免大图经过 Tauri IPC 进入 JS 后再转 Base64。
/// 图片可附带 thumbnail_object_key：用同一份原图像素生成 512px JPEG 并上传 thumbnails/。
#[derive(serde::Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct QiniuTransferThumbReadyEvent {
    object_key: String,
    thumbnail_url: String,
    image_width: u32,
    image_height: u32,
}

#[tauri::command]
async fn qiniu_put_object_from_url(
    app: tauri::AppHandle,
    args: QiniuPutObjectFromUrlArgs,
) -> Result<QiniuPutObjectFromUrlResult, String> {
    let region = args.region.trim();
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    let domain = args.domain.trim();
    let source_url = args.source_url.trim();
    if region.is_empty()
        || bucket.is_empty()
        || object_key.is_empty()
        || domain.is_empty()
        || source_url.is_empty()
    {
        return Err(
            "七牛云远程转存配置不完整（region / bucket / domain / object_key / source_url）"
                .to_string(),
        );
    }
    if !source_url.starts_with("http://") && !source_url.starts_with("https://") {
        return Err("七牛云远程转存仅支持 HTTP(S) URL".to_string());
    }
    if args.access_key_id.trim().is_empty() || args.access_key_secret.trim().is_empty() {
        return Err("七牛云 Access Key / Secret Key 未填写".to_string());
    }

    let accept = rehost_accept_for_object_key(object_key);
    let (bytes, response_content_type) = media_transfer::fetch(source_url, accept).await?;
    validate_rehost_bytes_for_object(
        object_key,
        &bytes,
        &response_content_type,
        args.content_type.as_deref(),
    )?;
    let is_video = expect_video_rehost(object_key, args.content_type.as_deref());
    let content_type = if is_video {
        if response_content_type
            .to_ascii_lowercase()
            .starts_with("video/")
        {
            response_content_type.clone()
        } else {
            args.content_type
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("video/mp4")
                .to_string()
        }
    } else {
        args.content_type
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&response_content_type)
            .to_string()
    };

    let thumb_key = args
        .thumbnail_object_key
        .as_deref()
        .map(str::trim)
        .map(|s| s.trim_start_matches('/'))
        .filter(|s| !s.is_empty());
    let thumbnail_attempted = thumb_key.is_some() && !is_video && looks_like_image_bytes(&bytes);
    let mut thumbnail_url = None;
    let mut image_width = None;
    let mut image_height = None;
    let thumbnail = if thumbnail_attempted {
        let thumb_src = bytes.clone();
        match tauri::async_runtime::spawn_blocking(move || {
            encode_list_thumbnail_jpeg(&thumb_src, 512)
        })
        .await
        {
            Ok(Ok((jpeg, w, h))) => {
                image_width = Some(w);
                image_height = Some(h);
                Some(jpeg)
            }
            Ok(Err(e)) => {
                log::warn!("[qiniu] 缩略图生成失败，继续保存原图: {}", e);
                None
            }
            Err(e) => {
                log::warn!("[qiniu] 缩略图任务失败，继续保存原图: {}", e);
                None
            }
        }
    } else {
        None
    };

    if let (Some(thumb_object_key), Some(jpeg)) = (thumb_key, thumbnail) {
        match tokio::time::timeout(
            std::time::Duration::from_secs(20),
            qiniu_upload_bytes(
                region,
                bucket,
                thumb_object_key,
                args.access_key_id.trim(),
                args.access_key_secret.trim(),
                domain,
                jpeg,
                "image/jpeg",
                Some("public, max-age=31536000, immutable"),
            ),
        )
        .await
        {
            Ok(Ok(url)) => {
                // 先上 512px 缩略图并通知前端上屏；原图（数 MB）随后上传，不再拖住画布 99%。
                if let (Some(w), Some(h)) = (image_width, image_height) {
                    let _ = app.emit(
                        "qiniu-transfer-thumb-ready",
                        QiniuTransferThumbReadyEvent {
                            object_key: object_key.to_string(),
                            thumbnail_url: url.clone(),
                            image_width: w,
                            image_height: h,
                        },
                    );
                }
                thumbnail_url = Some(url);
            }
            Ok(Err(e)) => log::warn!("[qiniu] 512px 缩略图上传失败，继续保存原图: {}", e),
            Err(_) => log::warn!("[qiniu] 512px 缩略图上传超时（20 秒），继续保存原图"),
        }
    }

    // 原图字节已在内存，缩略图上传失败不影响原图保存，也不会重新下载源文件。
    let public_url = qiniu_upload_bytes(
        region,
        bucket,
        object_key,
        args.access_key_id.trim(),
        args.access_key_secret.trim(),
        domain,
        bytes,
        &content_type,
        args.cache_control.as_deref(),
    )
    .await
    .map_err(|e| e.replace("七牛云上传", "七牛云远程转存"))?;

    Ok(QiniuPutObjectFromUrlResult {
        public_url,
        thumbnail_attempted,
        thumbnail_url,
        image_width,
        image_height,
    })
}

#[derive(serde::Deserialize)]
struct QiniuGetObjectArgs {
    domain: String,
    object_key: String,
}

#[derive(serde::Serialize)]
struct QiniuGetObjectResult {
    body_base64: String,
    content_type: String,
}

#[tauri::command]
async fn qiniu_get_object(args: QiniuGetObjectArgs) -> Result<QiniuGetObjectResult, String> {
    let object_key = args.object_key.trim().trim_start_matches('/');
    let domain = args.domain.trim();
    if domain.is_empty() || object_key.is_empty() {
        return Err("七牛云配置不完整（domain / object_key）".to_string());
    }
    let url = qiniu_public_url(domain, object_key);
    let client = http_clients::shared();
    let resp = client
        .get(&url)
        .timeout(std::time::Duration::from_secs(300))
        .send()
        .await
        .map_err(|e| format!("七牛云下载请求失败: {}", e))?;
    let status = resp.status();
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_string();
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("七牛云读取 body 失败: {}", e))?;
    if !status.is_success() {
        let text = String::from_utf8_lossy(&bytes);
        return Err(format!(
            "七牛云下载 HTTP {}: {}",
            status,
            text.chars().take(400).collect::<String>()
        ));
    }
    Ok(QiniuGetObjectResult {
        body_base64: base64::engine::general_purpose::STANDARD.encode(&bytes),
        content_type,
    })
}

#[derive(serde::Deserialize)]
struct QiniuDeleteObjectArgs {
    region: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
}

#[tauri::command]
async fn qiniu_delete_object(args: QiniuDeleteObjectArgs) -> Result<(), String> {
    let region = args.region.trim();
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    if region.is_empty() || bucket.is_empty() || object_key.is_empty() {
        return Err("七牛云配置不完整（region / bucket / object_key）".to_string());
    }
    let entry = format!("{}:{}", bucket, object_key);
    let encoded_entry = qiniu_urlsafe_base64_encode(entry.as_bytes());
    let path = format!("/delete/{}", encoded_entry);
    let auth = qiniu_qbox_authorization(&args.access_key_id, &args.access_key_secret, &path, "")?;
    let url = format!("{}{}", qiniu_rs_host(region), path);
    let client = http_clients::shared();
    let resp = client
        .post(&url)
        .timeout(std::time::Duration::from_secs(120))
        .header("Authorization", auth)
        .header("Content-Type", "application/x-www-form-urlencoded")
        .send()
        .await
        .map_err(|e| format!("七牛云删除请求失败: {}", e))?;
    let status = resp.status();
    if status.is_success() || status.as_u16() == 612 {
        return Ok(());
    }
    let body = resp.text().await.unwrap_or_default();
    Err(format!(
        "七牛云删除 HTTP {}: {}",
        status,
        body.chars().take(400).collect::<String>()
    ))
}

#[derive(serde::Deserialize)]
struct QiniuListObjectsArgs {
    region: String,
    bucket: String,
    prefix: String,
    access_key_id: String,
    access_key_secret: String,
    #[serde(default = "default_oss_max_keys")]
    max_keys: u32,
    #[serde(default)]
    delimiter: String,
}

#[tauri::command]
async fn qiniu_list_objects(args: QiniuListObjectsArgs) -> Result<OssListObjectsResult, String> {
    let region = args.region.trim();
    let bucket = args.bucket.trim();
    let prefix = args.prefix.trim().trim_start_matches('/');
    if region.is_empty() || bucket.is_empty() {
        return Err("七牛云配置不完整（region / bucket）".to_string());
    }
    let limit = args.max_keys.max(1).min(1000);
    let delimiter = args.delimiter.trim();
    let client = http_clients::shared();
    let mut keys = Vec::new();
    let mut prefixes = Vec::new();
    let mut marker = String::new();
    for _ in 0..40 {
        let mut path = format!(
            "/list?bucket={}&prefix={}&limit={}",
            urlencoding::encode(bucket),
            urlencoding::encode(prefix),
            limit
        );
        if !delimiter.is_empty() {
            path.push_str(&format!("&delimiter={}", urlencoding::encode(delimiter)));
        }
        if !marker.is_empty() {
            path.push_str(&format!("&marker={}", urlencoding::encode(&marker)));
        }
        let auth = qiniu_qbox_authorization(&args.access_key_id, &args.access_key_secret, &path, "")?;
        let url = format!("{}{}", qiniu_rsf_host(region), path);
        let resp = client
            .get(&url)
            .timeout(std::time::Duration::from_secs(120))
            .header("Authorization", auth)
            .send()
            .await
            .map_err(|e| format!("七牛云列表请求失败: {}", e))?;
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(format!(
                "七牛云列表 HTTP {}: {}",
                status,
                body.chars().take(400).collect::<String>()
            ));
        }
        let parsed: serde_json::Value =
            serde_json::from_str(&body).map_err(|e| format!("七牛云列表响应解析失败: {}", e))?;
        let mut page_count = 0usize;
        if let Some(items) = parsed.get("items").and_then(|v| v.as_array()) {
            for item in items {
                if let Some(key) = item.get("key").and_then(|v| v.as_str()) {
                    keys.push(key.to_string());
                    page_count += 1;
                }
            }
        }
        if let Some(common_prefixes) = parsed.get("commonPrefixes").and_then(|v| v.as_array()) {
            for p in common_prefixes {
                if let Some(s) = p.as_str() {
                    if s != prefix && s.len() > prefix.len() {
                        prefixes.push(s.to_string());
                        page_count += 1;
                    }
                }
            }
        }
        let next = parsed
            .get("marker")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if next.is_empty() || next == marker || page_count == 0 {
            break;
        }
        marker = next;
    }
    Ok(OssListObjectsResult { keys, prefixes })
}

#[derive(serde::Deserialize)]
struct OssDeleteObjectArgs {
    endpoint: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
}

/// 删除 OSS 单个对象（项目管理删除时同步清理云端文件）
#[tauri::command]
async fn oss_delete_object(args: OssDeleteObjectArgs) -> Result<(), String> {
    let endpoint = args
        .endpoint
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://");
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    if endpoint.is_empty() || bucket.is_empty() || object_key.is_empty() {
        return Err("OSS 配置不完整（endpoint / bucket / object_key）".to_string());
    }
    let date = chrono::Utc::now()
        .format("%a, %d %b %Y %H:%M:%S GMT")
        .to_string();
    let auth = oss_v1_authorization(
        "DELETE",
        "",
        &date,
        bucket,
        object_key,
        &args.access_key_secret,
        &args.access_key_id,
    )?;
    let url = format!(
        "https://{}.{}/{}",
        bucket,
        endpoint,
        object_key
            .split('/')
            .map(urlencoding::encode)
            .collect::<Vec<_>>()
            .join("/")
    );
    let client = http_clients::shared();
    let resp = client
        .delete(&url)
        .timeout(std::time::Duration::from_secs(120))
        .header("Date", &date)
        .header("Authorization", auth)
        .send()
        .await
        .map_err(|e| format!("OSS 删除请求失败: {}", e))?;
    let status = resp.status();
    if status.is_success() || status.as_u16() == 404 {
        return Ok(());
    }
    let body = resp.text().await.unwrap_or_default();
    Err(format!(
        "OSS 删除 HTTP {}: {}",
        status,
        body.chars().take(400).collect::<String>()
    ))
}

#[derive(serde::Deserialize)]
struct OssListObjectsArgs {
    endpoint: String,
    bucket: String,
    prefix: String,
    access_key_id: String,
    access_key_secret: String,
    #[serde(default = "default_oss_max_keys")]
    max_keys: u32,
    /// 非空时只返回该层公共前缀（项目扫描用 `/`，避免把每个素材对象都列出来）
    #[serde(default)]
    delimiter: String,
}

fn default_oss_max_keys() -> u32 {
    1000
}

#[derive(serde::Serialize)]
struct OssListObjectsResult {
    keys: Vec<String>,
    prefixes: Vec<String>,
}

/// 列出 OSS 对象（GetBucket/ListObjects V1；空 Bucket 返回空 keys，非 403）
#[tauri::command]
async fn oss_list_objects(args: OssListObjectsArgs) -> Result<OssListObjectsResult, String> {
    let bucket = args.bucket.trim();
    let endpoint = oss_normalize_endpoint(&args.endpoint, bucket);
    let prefix = args.prefix.trim().trim_start_matches('/');
    if endpoint.is_empty() || bucket.is_empty() {
        return Err("OSS 配置不完整（endpoint / bucket）".to_string());
    }
    let max_keys = args.max_keys.max(1).min(1000);
    let delimiter = args.delimiter.trim();
    let canonical_query = oss_build_list_objects_v2_canonical_query(prefix, max_keys);
    let client = http_clients::shared();
    let key_re = regex::Regex::new(r"<Key>([^<]+)</Key>").map_err(|e| e.to_string())?;
    let prefix_re = regex::Regex::new(r"<Prefix>([^<]+)</Prefix>").map_err(|e| e.to_string())?;
    let truncated_re =
        regex::Regex::new(r"<IsTruncated>\s*true\s*</IsTruncated>").map_err(|e| e.to_string())?;
    let marker_re = regex::Regex::new(r"<NextMarker>([^<]*)</NextMarker>").map_err(|e| e.to_string())?;
    let mut keys = Vec::new();
    let mut prefixes = Vec::new();
    let mut marker = String::new();

    for _ in 0..40 {
        let date = chrono::Utc::now()
            .format("%a, %d %b %Y %H:%M:%S GMT")
            .to_string();
        let query = oss_build_list_objects_v2_query(prefix, max_keys, delimiter, &marker);
        let auth = oss_v1_authorization_list_bucket(
            &date,
            bucket,
            &canonical_query,
            &args.access_key_secret,
            &args.access_key_id,
        )?;
        let url = format!("https://{}.{}/?{}", bucket, endpoint, query);
        let resp = client
            .get(&url)
            .timeout(std::time::Duration::from_secs(120))
            .header("Date", &date)
            .header("Authorization", auth)
            .send()
            .await;
        let body = match resp {
            Ok(r) => {
                let status = r.status();
                let text = r.text().await.unwrap_or_default();
                if !status.is_success() {
                    let last_err = format!(
                        "OSS 列表 HTTP {}: {}",
                        status,
                        text.chars().take(360).collect::<String>()
                    );
                    log::warn!(
                        "OSS list failed bucket={} url={} body={}",
                        bucket,
                        url,
                        text.chars().take(360).collect::<String>()
                    );
                    let hint = if last_err.contains("SignatureDoesNotMatch") {
                        "（签名不匹配：请检查 AccessKey Secret 与 Endpoint）"
                    } else {
                        ""
                    };
                    return Err(format!("{}{}", last_err, hint));
                }
                text
            }
            Err(e) => return Err(format!("OSS 列表请求失败: {}", e)),
        };
        let mut page_count = 0usize;
        for cap in key_re.captures_iter(&body) {
            if let Some(m) = cap.get(1) {
                keys.push(oss_xml_unescape(m.as_str()));
                page_count += 1;
            }
        }
        for cap in prefix_re.captures_iter(&body) {
            if let Some(m) = cap.get(1) {
                let p = oss_xml_unescape(m.as_str());
                if p != prefix && p.len() > prefix.len() {
                    prefixes.push(p);
                    page_count += 1;
                }
            }
        }
        if !truncated_re.is_match(&body) || page_count == 0 {
            break;
        }
        let next = marker_re
            .captures(&body)
            .and_then(|cap| cap.get(1))
            .map(|m| oss_xml_unescape(m.as_str()))
            .unwrap_or_default();
        if next.is_empty() || next == marker {
            break;
        }
        marker = next;
    }
    Ok(OssListObjectsResult { keys, prefixes })
}

#[derive(serde::Deserialize)]
struct OssGetObjectArgs {
    endpoint: String,
    bucket: String,
    object_key: String,
    access_key_id: String,
    access_key_secret: String,
}

#[derive(serde::Serialize)]
struct OssGetObjectResult {
    body_base64: String,
    content_type: String,
}

/// API 公网回图由 Rust 直接转存到 POS（S3 路径式）。原图字节不进 WebView。
#[tauri::command]
async fn s3_put_object_from_url(args: s3_path::S3PutFromUrlArgs) -> Result<String, String> {
    let object_key = args.object_key.trim().trim_start_matches('/').to_string();
    let source_url = args.source_url.trim().to_string();
    if object_key.is_empty() || source_url.is_empty() {
        return Err("POS 远程转存配置不完整（object_key / source_url）".to_string());
    }
    if !source_url.starts_with("http://") && !source_url.starts_with("https://") {
        return Err("POS 远程转存仅支持 HTTP(S) URL".to_string());
    }
    let accept = rehost_accept_for_object_key(&object_key);
    let (bytes, response_content_type) = media_transfer::fetch(&source_url, accept).await?;
    validate_rehost_bytes_for_object(
        &object_key,
        &bytes,
        &response_content_type,
        args.content_type.as_deref(),
    )?;
    let content_type = if expect_video_rehost(&object_key, args.content_type.as_deref()) {
        if response_content_type.to_ascii_lowercase().starts_with("video/") {
            response_content_type
        } else {
            args.content_type
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("video/mp4")
                .to_string()
        }
    } else {
        args.content_type
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&response_content_type)
            .to_string()
    };
    s3_path::put_bytes(
        &s3_path::S3ObjectArgs {
            endpoint: args.endpoint,
            bucket: args.bucket,
            object_key,
            access_key_id: args.access_key_id,
            access_key_secret: args.access_key_secret,
            region: args.region,
            content_type,
            body_base64: String::new(),
            cache_control: args.cache_control,
        },
        bytes,
    )
    .await
}

/// 下载 OSS 对象为 Base64（项目管理从云端拉回本地）
#[tauri::command]
async fn oss_get_object(args: OssGetObjectArgs) -> Result<OssGetObjectResult, String> {
    let endpoint = args
        .endpoint
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://");
    let bucket = args.bucket.trim();
    let object_key = args.object_key.trim().trim_start_matches('/');
    if endpoint.is_empty() || bucket.is_empty() || object_key.is_empty() {
        return Err("OSS 配置不完整（endpoint / bucket / object_key）".to_string());
    }
    let date = chrono::Utc::now()
        .format("%a, %d %b %Y %H:%M:%S GMT")
        .to_string();
    let auth = oss_v1_authorization(
        "GET",
        "",
        &date,
        bucket,
        object_key,
        &args.access_key_secret,
        &args.access_key_id,
    )?;
    let url = format!(
        "https://{}.{}/{}",
        bucket,
        endpoint,
        object_key
            .split('/')
            .map(urlencoding::encode)
            .collect::<Vec<_>>()
            .join("/")
    );
    let client = http_clients::shared();
    let resp = client
        .get(&url)
        .timeout(std::time::Duration::from_secs(300))
        .header("Date", &date)
        .header("Authorization", auth)
        .send()
        .await
        .map_err(|e| format!("OSS 下载请求失败: {}", e))?;
    let status = resp.status();
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_string();
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("OSS 读取 body 失败: {}", e))?;
    if !status.is_success() {
        let text = String::from_utf8_lossy(&bytes);
        return Err(format!(
            "OSS 下载 HTTP {}: {}",
            status,
            text.chars().take(400).collect::<String>()
        ));
    }
    Ok(OssGetObjectResult {
        body_base64: base64::engine::general_purpose::STANDARD.encode(&bytes),
        content_type,
    })
}

/// 导出用：带 Referer 的下载（部分图床如 osscdn 需同源 Referer 才返回 200）
async fn try_download_for_export(url: &str, accept_invalid_certs: bool) -> Result<Vec<u8>, String> {
    let client = if accept_invalid_certs {
        http_clients::shared_insecure()
    } else {
        http_clients::shared()
    };

    let mut req = client
        .get(url)
        .timeout(std::time::Duration::from_secs(180))
        .header(
            reqwest::header::USER_AGENT,
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        );
    if let Ok(parsed) = reqwest::Url::parse(url) {
        let origin = format!("{}://{}/", parsed.scheme(), parsed.host_str().unwrap_or(""));
        req = req.header("Referer", origin);
    }
    let response = req.send().await.map_err(|e| format!("fetch: {}", e))?;
    if !response.status().is_success() {
        return Err(format!(
            "HTTP {} - {}",
            response.status(),
            response.text().await.unwrap_or_default()
        ));
    }
    let bytes = response.bytes().await.map_err(|e| format!("body: {}", e))?;
    Ok(bytes.to_vec())
}

/// 通过后端下载远程图片并返回 data URL（绕过 CORS），供导出时嵌入预览节点大图
/// 先尝试带 Referer 的下载（兼容 osscdn 等图床），再回退到通用下载
#[tauri::command]
async fn fetch_remote_image_base64(url: String) -> Result<String, String> {
    let bytes = match try_download_for_export(&url, false).await {
        Ok(b) => b,
        Err(_) => match try_download_for_export(&url, true).await {
            Ok(b) => b,
            Err(_) => match try_download_with_config(&url, false).await {
                Ok(b) => b,
                Err(_) => try_download_with_config(&url, true)
                    .await
                    .map_err(|e| format!("下载失败: {}", e))?,
            },
        },
    };
    let mime = infer_image_mime_from_url(&url);
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{}", mime, b64))
}
#[derive(serde::Deserialize, Clone)]
struct FormDataPart {
    name: String,
    #[serde(default)]
    value: Option<String>,
    #[serde(default)]
    blob_base64: Option<String>,
    #[serde(default)]
    filename: Option<String>,
    /// 前端 FormData 中 Blob 的 MIME（如 image/jpeg、video/mp4 等，勿固定 octet-stream）
    #[serde(default, alias = "mimeType")]
    mime_type: Option<String>,
    /// 全局 OSS 公网参考图：由 Rust 直接下载后组 multipart，字节不经 WebView / FileReader / Base64 IPC
    #[serde(default, alias = "sourceUrl")]
    source_url: Option<String>,
}

/// 组装代理 multipart：value 文本、blob_base64（前端字节）或 source_url（Rust 并行下载公网原图）。
async fn build_proxy_multipart_form(
    parts: Vec<FormDataPart>,
) -> Result<reqwest::multipart::Form, String> {
    let downloads = parts.iter().map(|p| {
        let source = if p.value.is_none() {
            p.source_url
                .as_deref()
                .map(str::trim)
                .filter(|s| s.starts_with("http://") || s.starts_with("https://"))
                .map(str::to_string)
        } else {
            None
        };
        async move {
            match source {
                Some(url) => media_transfer::fetch(&url, "image/*,*/*;q=0.8").await.map(Some),
                None => Ok(None),
            }
        }
    });
    let downloaded = futures_util::future::join_all(downloads).await;

    let mut form = reqwest::multipart::Form::new();
    for (mut p, fetched) in parts.into_iter().zip(downloaded) {
        if let Some(ref v) = p.value {
            form = form.text(p.name, v.clone());
            continue;
        }
        let fetched = fetched
            .map_err(|e| format!("multipart 字段 \"{}\" 参考图下载失败: {}", p.name, e))?;
        if let Some((bytes, content_type)) = fetched {
            if bytes.is_empty() {
                return Err(format!(
                    "multipart 字段 \"{}\" 参考图下载为空，拒绝发送以免网关报 NextPart: EOF",
                    p.name
                ));
            }
            // 以源站真实 MIME 为准（前端只能按扩展名猜）
            if content_type.to_ascii_lowercase().starts_with("image/") {
                p.mime_type = Some(content_type);
            }
            let name = p.name.clone();
            let part = multipart_part_from_form_bytes(&p, bytes);
            form = form.part(name, part);
            continue;
        }
        if let Some(ref b64) = p.blob_base64 {
            if b64.is_empty() {
                return Err(format!(
                    "multipart 字段 \"{}\" 的文件内容为空（blob_base64 为空），拒绝发送以免网关报 NextPart: EOF",
                    p.name
                ));
            }
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(b64)
                .map_err(|e| format!("Base64 decode failed: {}", e))?;
            if bytes.is_empty() {
                return Err(format!(
                    "multipart 字段 \"{}\" 解码后为空文件，拒绝发送以免网关报 NextPart: EOF",
                    p.name
                ));
            }
            let name = p.name.clone();
            let part = multipart_part_from_form_bytes(&p, bytes);
            form = form.part(name, part);
        }
    }
    Ok(form)
}

fn multipart_part_from_form_bytes(p: &FormDataPart, bytes: Vec<u8>) -> reqwest::multipart::Part {
    // 非法 MIME 时回退 application/octet-stream，切勿改成空 body
    // （空 part 会让网关报 failed to parse … multipart: NextPart: EOF）
    let requested = p
        .mime_type
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("application/octet-stream");
    let part = match reqwest::multipart::Part::bytes(bytes.clone()).mime_str(requested) {
        Ok(part) => part,
        Err(_) => reqwest::multipart::Part::bytes(bytes)
            .mime_str("application/octet-stream")
            .expect("application/octet-stream must be a valid MIME"),
    };
    if let Some(ref fname) = p.filename {
        part.file_name(fname.clone())
    } else {
        part
    }
}

/// 本机 HTTP 代理（Clash 等）
fn is_localhost_proxy_url(url: &str) -> bool {
    let lower = url.trim().to_ascii_lowercase();
    lower.contains("127.0.0.1")
        || lower.contains("localhost")
        || lower.contains("[::1]")
        || lower.contains("::1")
}

/// 当前进程会把出站请求送进本机代理（环境变量或 Windows 系统代理）。
/// reqwest 0.11 会缓存这份配置，且不读 ProxyOverride，全局模式下国内站隧道经常 502。
pub(crate) fn localhost_system_proxy_in_use() -> bool {
    if read_env_https_proxy()
        .as_deref()
        .is_some_and(is_localhost_proxy_url)
    {
        return true;
    }
    resolve_windows_system_proxy_url("https://metaso.cn")
        .as_deref()
        .is_some_and(is_localhost_proxy_url)
}

#[tauri::command]
fn localhost_system_proxy_enabled() -> bool {
    localhost_system_proxy_in_use()
}

fn normalize_proxy_url(raw: &str) -> Option<String> {
    let v = raw.trim();
    if v.is_empty() {
        return None;
    }
    if v.contains("://") {
        return Some(v.to_string());
    }
    Some(format!("http://{}", v))
}

pub(crate) fn pick_proxy_from_proxy_server_value_cross(
    proxy_server: &str,
    target_url: &str,
) -> Option<String> {
    pick_proxy_from_proxy_server_value(proxy_server, target_url)
}

fn pick_proxy_from_proxy_server_value(proxy_server: &str, target_url: &str) -> Option<String> {
    let raw = proxy_server.trim();
    if raw.is_empty() {
        return None;
    }
    if !raw.contains('=') {
        return normalize_proxy_url(raw);
    }
    let is_https = target_url.to_ascii_lowercase().starts_with("https://");
    let preferred_key = if is_https { "https" } else { "http" };
    let mut fallback: Option<String> = None;
    for seg in raw.split(';') {
        let s = seg.trim();
        if s.is_empty() {
            continue;
        }
        let mut parts = s.splitn(2, '=');
        let key = parts.next().unwrap_or("").trim().to_ascii_lowercase();
        let value = parts.next().unwrap_or("").trim();
        if value.is_empty() {
            continue;
        }
        if key == preferred_key {
            return normalize_proxy_url(value);
        }
        if fallback.is_none() && (key == "http" || key == "https") {
            fallback = normalize_proxy_url(value);
        }
    }
    fallback
}

#[cfg(target_os = "windows")]
pub(crate) fn resolve_windows_system_proxy_url(target_url: &str) -> Option<String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let key = hkcu
        .open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings")
        .ok()?;
    let proxy_enable = key.get_value::<u32, _>("ProxyEnable").unwrap_or(0);
    if proxy_enable == 0 {
        return None;
    }
    let proxy_server = key.get_value::<String, _>("ProxyServer").ok()?;
    pick_proxy_from_proxy_server_value(&proxy_server, target_url)
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn resolve_windows_system_proxy_url(_target_url: &str) -> Option<String> {
    None
}

#[cfg(target_os = "windows")]
pub(crate) fn read_windows_internet_proxy_settings() -> (bool, Option<String>, Option<String>) {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(settings) =
        hkcu.open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings")
    else {
        return (false, None, None);
    };
    let proxy_enable = settings.get_value::<u32, _>("ProxyEnable").unwrap_or(0) != 0;
    let proxy_server = settings
        .get_value::<String, _>("ProxyServer")
        .ok()
        .filter(|s| !s.trim().is_empty());
    let auto_config_url = settings
        .get_value::<String, _>("AutoConfigURL")
        .ok()
        .filter(|s| !s.trim().is_empty());
    (proxy_enable, proxy_server, auto_config_url)
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn read_windows_internet_proxy_settings() -> (bool, Option<String>, Option<String>) {
    (false, None, None)
}

pub(crate) fn read_env_https_proxy() -> Option<String> {
    for key in [
        "HTTPS_PROXY",
        "https_proxy",
        "HTTP_PROXY",
        "http_proxy",
        "ALL_PROXY",
        "all_proxy",
    ] {
        if let Ok(v) = std::env::var(key) {
            let t = v.trim();
            if !t.is_empty() {
                return Some(t.to_string());
            }
        }
    }
    None
}

/// 通用 HTTP 代理请求（用于 Vidu 等非阿里云 API，开 VPN 时也可通过后端收发）
/// 参数：完整 URL、method、headers、body、timeoutSecs（可选，默认 60；Vidu 提交大图建议 300）
/// 当使用参考图时，前端传 form_data 而非 body，后端构建 multipart/form-data
#[derive(serde::Deserialize)]
struct ProxyFetchArgs {
    url: String,
    method: String,
    headers: HashMap<String, String>,
    body: Option<String>,
    /// Tauri 前端传 camelCase: formData，用于参考图等 FormData 请求
    #[serde(default, alias = "formData")]
    form_data: Option<Vec<FormDataPart>>,
    /// Tauri 前端传 camelCase: timeoutSecs
    #[serde(alias = "timeoutSecs")]
    timeout_secs: Option<u64>,
}

/// proxy_fetch_raw 响应：携带 status + headers + body，供前端需要读取响应头的场景（如 Gemini Files resumable upload）
#[derive(Serialize)]
struct ProxyFetchRawResponse {
    status: u16,
    #[serde(rename = "httpVersion")]
    http_version: String,
    #[serde(default)]
    headers: HashMap<String, String>,
    body: String,
    #[serde(rename = "finalURL", skip_serializing_if = "Option::is_none")]
    final_url: Option<String>,
}

/// 轮询专用 JSON 响应：在 Rust 侧完成解析，避免把完整 body 字符串送回 WebView 后再次构造 Response/解析。
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProxyFetchJsonResponse {
    status: u16,
    #[serde(default)]
    headers: HashMap<String, String>,
    data: serde_json::Value,
    parsed: bool,
    body_bytes: usize,
}

/// 检测 Eagle 应用是否可用（打包后更可靠：直接用 Rust 请求 127.0.0.1，避免 localhost 解析问题）
#[tauri::command]
async fn check_eagle_available() -> Result<bool, String> {
    const EAGLE_PORT: u16 = 41595;
    let urls = [
        format!("http://127.0.0.1:{}/api/folder/list", EAGLE_PORT),
        format!("http://localhost:{}/api/folder/list", EAGLE_PORT),
    ];
    let client = http_clients::shared();
    for url in &urls {
        match client
            .get(url)
            .timeout(std::time::Duration::from_secs(5))
            .send()
            .await
        {
            Ok(resp) if resp.status().is_success() => {
                if let Ok(text) = resp.text().await {
                    if let Ok(json) = serde_json::from_str::<serde_json::Value>(&text) {
                        if json.get("status").and_then(|v| v.as_str()) == Some("success") {
                            log::info!("[check_eagle_available] Eagle detected via {}", url);
                            return Ok(true);
                        }
                    }
                }
            }
            Ok(_) => {}
            Err(e) => {
                log::debug!("[check_eagle_available] {} failed: {}", url, e);
            }
        }
    }
    Ok(false)
}

#[tauri::command]
async fn proxy_fetch(args: ProxyFetchArgs) -> Result<String, String> {
    let timeout = args.timeout_secs.unwrap_or(60);
    log::info!(
        "[proxy_fetch] {} {} (timeout: {}s)",
        args.method,
        args.url,
        timeout
    );
    let global_proxy_cfg = http_clients::current_outbound_proxy_config();
    let global_proxy_decision =
        http_clients::resolve_outbound_proxy_decision(&global_proxy_cfg, &args.url);
    let (upstream_proxy, force_global_direct) = match &global_proxy_decision {
        http_clients::OutboundProxyDecision::Proxy(url) => (Some(url.clone()), false),
        http_clients::OutboundProxyDecision::Direct => (None, true),
        http_clients::OutboundProxyDecision::SystemDefault => (None, false),
    };
    // 无特殊配置（上游代理 / Gemini·Soon·T8 http1_only / IPv4）时复用共享客户端。
    // Comfy / T8 / Soon：非显式自定义代理模式下先直连，握手失败再走系统代理。
    let soon_hint = http_clients::soonstudio_ipv4_hint(&args.url).await;
    let retry_handshake = http_clients::host_is_soonstudio(&args.url)
        || http_clients::host_is_comfly_or_t8(&args.url)
        || args.url.contains("generativelanguage.googleapis.com");
    let relay_without_explicit_proxy =
        global_proxy_cfg.mode != http_clients::OutboundProxyMode::Custom
            && (http_clients::host_is_soonstudio(&args.url)
                || http_clients::host_is_comfly_or_t8(&args.url));
    let mut force_direct = force_global_direct || relay_without_explicit_proxy;
    let mut tried_direct = force_direct;
    let mut tried_system = false;
    let response = loop {
        let owned_client;
        let client: &http_clients::HttpClient = if force_direct
            || upstream_proxy.is_some()
            || http_clients::needs_http1_only(&args.url)
            || soon_hint.is_some()
        {
            let connect_secs = if force_direct { 8 } else { 30 };
            let mut client_builder = reqwest::Client::builder()
                .connect_timeout(std::time::Duration::from_secs(connect_secs))
                .timeout(std::time::Duration::from_secs(timeout))
                .use_native_tls();
            if force_direct {
                client_builder = client_builder.no_proxy();
            } else {
                client_builder =
                    http_clients::apply_outbound_proxy(client_builder, &global_proxy_decision)?;
            }
            if http_clients::needs_http1_only(&args.url) {
                client_builder = client_builder.http1_only();
            }
            if let Some((ref host, addr)) = soon_hint {
                client_builder = client_builder.resolve(host, addr);
            }
            owned_client = http_clients::HttpClient::build(client_builder)
                .map_err(|e| format!("Failed to build client: {}", e))?;
            &owned_client
        } else {
            http_clients::shared()
        };

        let mut request = match args.method.to_uppercase().as_str() {
            "GET" => client.get(&args.url),
            "POST" => client.post(&args.url),
            "PUT" => client.put(&args.url),
            "DELETE" => client.delete(&args.url),
            "PATCH" => client.patch(&args.url),
            _ => return Err(format!("Unsupported method: {}", args.method)),
        };
        request = request.timeout(std::time::Duration::from_secs(timeout));

        let mut headers = args.headers.clone();
        let use_form_data = args
            .form_data
            .as_ref()
            .map(|v| !v.is_empty())
            .unwrap_or(false);
        if use_form_data {
            headers.remove("content-type");
        }
        if args.url.starts_with("https://") {
            let mut to_remove = Vec::new();
            for k in headers.keys() {
                let lower = k.to_lowercase();
                if lower == "origin" || lower == "referer" {
                    to_remove.push(k.clone());
                }
            }
            for k in to_remove {
                headers.remove(&k);
            }
            if http_clients::should_insert_browser_ua(headers.keys().map(|k| k.as_str())) {
                headers.insert(
                    "User-Agent".to_string(),
                    "Mozilla/5.0 (Windows NT 10.0; rv:109.0) Gecko/20100101 Firefox/115.0"
                        .to_string(),
                );
            }
        }
        for (k, v) in headers {
            request = request.header(&k, &v);
        }

        if use_form_data {
            let parts = args.form_data.clone().unwrap_or_default();
            let form = build_proxy_multipart_form(parts).await?;
            request = request.multipart(form);
        } else if let Some(b) = args.body.clone() {
            request = request.body(b);
        }

        let read_only = args.method.eq_ignore_ascii_case("GET");
        let mut attempt = 0;
        let sent = loop {
            if !retry_handshake || attempt == 2 {
                break request.send().await;
            }
            let Some(next) = request.try_clone() else {
                break request.send().await;
            };
            match next.send().await {
                Err(e) if (read_only || e.is_connect())
                    && http_clients::is_transient_handshake_error(&http_clients::transport_error(&e)) => {
                    attempt += 1;
                    log::warn!("[proxy_fetch] handshake retry {attempt}/2: {e}");
                    sleep(std::time::Duration::from_millis(250 * attempt)).await;
                }
                result => break result,
            }
        };
        match sent {
            Ok(response) => break response,
            Err(e) => {
                let msg = format!("Request failed: {}", http_clients::transport_error(&e));
                if !read_only && !e.is_connect() {
                    return Err(msg);
                }
                let handshake_failed = http_clients::is_transient_handshake_error(&msg)
                    || http_clients::is_system_proxy_tunnel_error(&msg);
                if force_direct
                    && !force_global_direct
                    && !tried_system
                    && handshake_failed
                    && (upstream_proxy.is_some() || localhost_system_proxy_in_use())
                {
                    log::warn!("[proxy_fetch] 直连握手失败，改走本机代理: {}", msg);
                    force_direct = false;
                    tried_system = true;
                    continue;
                }
                if !force_direct
                    && global_proxy_cfg.mode == http_clients::OutboundProxyMode::System
                    && !tried_direct
                    && http_clients::should_retry_direct_after_system_proxy(&msg)
                {
                    log::warn!("[proxy_fetch] 本机系统代理隧道失败，改为直连: {}", msg);
                    force_direct = true;
                    tried_direct = true;
                    continue;
                }
                return Err(msg);
            }
        }
    };
    let status = response.status();
    let text = response
        .text()
        .await
        .map_err(|e| format!("Read body failed: {}", http_clients::transport_error(&e)))?;
    if !status.is_success() {
        return Err(format!("HTTP {}: {}", status, text));
    }
    Ok(text)
}

/// 通用 HTTP 代理请求（返回原始响应：status + headers + body）
/// 用于需要读取响应头的场景（例如 Gemini Files API 的 x-goog-upload-url）
#[tauri::command]
async fn proxy_fetch_raw(args: ProxyFetchArgs) -> Result<ProxyFetchRawResponse, String> {
    let timeout = args.timeout_secs.unwrap_or(60);
    let method = args.method.to_ascii_uppercase();
    let read_only = matches!(method.as_str(), "GET" | "HEAD");
    // Polling can call this dozens of times per second. Keep per-request output
    // below the production Info level; failures and retries remain visible.
    log::debug!(
        "[proxy_fetch_raw] {} {} (timeout: {}s)",
        args.method,
        args.url,
        timeout
    );
    // 对 Gemini 官方域名：强制 HTTP/1.1 + 断流重试（解决 “connection closed before message completed”）
    let is_gemini_official = args.url.contains("generativelanguage.googleapis.com");
    let is_soonstudio = http_clients::host_is_soonstudio(&args.url);
    let is_comfly_or_t8 = http_clients::host_is_comfly_or_t8(&args.url);
    let prefer_http1 = is_gemini_official || is_soonstudio || is_comfly_or_t8;

    let soon_hint = http_clients::soonstudio_ipv4_hint(&args.url).await;
    if is_soonstudio || is_comfly_or_t8 {
        match &soon_hint {
            Some((host, sa)) => log::info!(
                "[proxy_fetch_raw] {} -> reqwest resolve hint (IPv4): {:?}",
                host,
                sa
            ),
            None => log::warn!(
                "[proxy_fetch_raw] relay host: DNS 无 IPv4 结果，仍强制 HTTP/1.1（可能走 IPv6）"
            ),
        }
    }

    let global_proxy_cfg = http_clients::current_outbound_proxy_config();
    let global_proxy_decision =
        http_clients::resolve_outbound_proxy_decision(&global_proxy_cfg, &args.url);
    let (upstream_proxy, force_global_direct) = match &global_proxy_decision {
        http_clients::OutboundProxyDecision::Proxy(url) => (Some(url.clone()), false),
        http_clients::OutboundProxyDecision::Direct => (None, true),
        http_clients::OutboundProxyDecision::SystemDefault => (None, false),
    };
    // Comfy / T8 / Soon：非显式自定义代理模式下先直连，握手失败再走系统代理。
    let relay_without_explicit_proxy =
        global_proxy_cfg.mode != http_clients::OutboundProxyMode::Custom
            && (is_soonstudio || is_comfly_or_t8);
    let mut force_direct = force_global_direct || relay_without_explicit_proxy;
    let mut tried_direct = force_direct;
    let mut tried_system = false;

    let build_client = |timeout_secs: u64,
                        http1_only: bool,
                        direct: bool|
     -> Result<http_clients::HttpClient, String> {
        let connect_secs = if direct { 8 } else { 30 };
        let mut b = reqwest::Client::builder()
            .connect_timeout(std::time::Duration::from_secs(connect_secs))
            .timeout(std::time::Duration::from_secs(timeout_secs))
            .use_native_tls();
        if direct {
            b = b.no_proxy();
        } else {
            b = http_clients::apply_outbound_proxy(b, &global_proxy_decision)?;
        }
        if http1_only {
            b = b.http1_only();
        }
        if let Some((host, addr)) = soon_hint.as_ref() {
            b = b.resolve(host, *addr);
        }
        http_clients::HttpClient::build(b)
            .map_err(|e| format!("Failed to build client: {}", e))
    };

    // 无特殊配置（IPv4 resolve / 上游代理 / http1_only）时复用共享客户端
    let needs_custom_client = |direct: bool| {
        direct || upstream_proxy.is_some() || soon_hint.is_some() || prefer_http1
    };

    // 只读请求可重试断流；写请求只在建立连接失败时重试。
    let mut last_err: Option<String> = None;
    for attempt in 0..=2u8 {
        let custom_client;
        let client: &http_clients::HttpClient = if needs_custom_client(force_direct)
        {
            custom_client =
                build_client(timeout, prefer_http1, force_direct)?;
            &custom_client
        } else {
            http_clients::shared()
        };

        // 每次尝试都克隆一份，避免 loop 内消费导致 move
        let mut headers_in = args.headers.clone();
        let form_data_in = args.form_data.clone();
        let body_in = args.body.clone();

        let mut request = match method.as_str() {
            "GET" => client.get(&args.url),
            "HEAD" => client.head(&args.url),
            "POST" => client.post(&args.url),
            "PUT" => client.put(&args.url),
            "DELETE" => client.delete(&args.url),
            "PATCH" => client.patch(&args.url),
            _ => return Err(format!("Unsupported method: {}", args.method)),
        };
        // 共享客户端无 Client 级总超时，这里按每请求设置（与原行为等价）
        request = request.timeout(std::time::Duration::from_secs(timeout));

        let use_form_data = form_data_in
            .as_ref()
            .map(|v| !v.is_empty())
            .unwrap_or(false);
        if use_form_data {
            headers_in.remove("content-type");
        }
        if args.url.starts_with("https://") {
            let mut to_remove = Vec::new();
            for k in headers_in.keys() {
                let lower = k.to_lowercase();
                if lower == "origin" || lower == "referer" {
                    to_remove.push(k.clone());
                }
            }
            for k in to_remove {
                headers_in.remove(&k);
            }
            if crate::http_clients::should_insert_browser_ua(headers_in.keys().map(|k| k.as_str())) {
                headers_in.insert(
                    "User-Agent".to_string(),
                    "Mozilla/5.0 (Windows NT 10.0; rv:109.0) Gecko/20100101 Firefox/115.0"
                        .to_string(),
                );
            }
        }
        for (k, v) in headers_in {
            request = request.header(&k, &v);
        }

        if use_form_data {
            let parts = form_data_in.unwrap_or_default();
            let form = build_proxy_multipart_form(parts).await?;
            request = request.multipart(form);
        } else if let Some(b) = body_in {
            request = request.body(b);
        }

        let response = match request.send().await {
            Ok(r) => r,
            Err(e) => {
                let msg = format!("Request failed: {}", http_clients::transport_error(&e));
                if attempt == 2 || (!read_only && !e.is_connect()) {
                    return Err(msg);
                }
                let transient = http_clients::is_transient_handshake_error(&msg);
                // 首次断连先短暂退避，连续直连失败时把最后一次机会留给已开启的本机代理。
                if force_direct
                    && !force_global_direct
                    && !tried_system
                    && ((attempt > 0 && transient) || http_clients::is_system_proxy_tunnel_error(&msg))
                    && (upstream_proxy.is_some() || localhost_system_proxy_in_use())
                {
                    log::warn!("[proxy_fetch_raw] 直连握手失败，改走本机代理: {}", msg);
                    force_direct = false;
                    tried_system = true;
                    last_err = Some(msg);
                    continue;
                }
                if prefer_http1 && transient {
                    last_err = Some(msg);
                    sleep(std::time::Duration::from_millis(250 * (attempt as u64 + 1))).await;
                    continue;
                }
                if !force_direct
                    && global_proxy_cfg.mode == http_clients::OutboundProxyMode::System
                    && !tried_direct
                    && http_clients::should_retry_direct_after_system_proxy(&msg)
                {
                    log::warn!(
                        "[proxy_fetch_raw] 本机系统代理隧道失败，改为直连: {}",
                        msg
                    );
                    force_direct = true;
                    tried_direct = true;
                    last_err = Some(msg);
                    continue;
                }
                return Err(msg);
            }
        };

        let status = response.status().as_u16();
        let http_version = format!("{:?}", response.version());
        let final_url = Some(response.url().to_string());
        let mut header_map: HashMap<String, String> = HashMap::new();
        for (k, v) in response.headers().iter() {
            if let Ok(s) = v.to_str() {
                header_map.insert(k.as_str().to_lowercase(), s.to_string());
            }
        }
        let text = match response.text().await {
            Ok(t) => t,
            Err(e) => {
                let msg = format!("Read body failed: {}", http_clients::transport_error(&e));
                if read_only && prefer_http1 && attempt < 2 {
                    last_err = Some(msg);
                    sleep(std::time::Duration::from_millis(250 * (attempt as u64 + 1))).await;
                    continue;
                }
                return Err(msg);
            }
        };

        // 注意：不在这里把非 2xx 当 Err，交由前端按 status 处理（方便取到错误体与头部）
        return Ok(ProxyFetchRawResponse {
            status,
            http_version,
            headers: header_map,
            body: text,
            final_url,
        });
    }

    Err(last_err.unwrap_or_else(|| "Request failed".to_string()))
}

/// 通用 HTTP JSON 代理请求。网络与状态码语义完全复用 proxy_fetch_raw，
/// 仅把 JSON.parse 从 WebView 主线程移到 Rust 异步命令侧。
#[tauri::command]
async fn proxy_fetch_json(args: ProxyFetchArgs) -> Result<ProxyFetchJsonResponse, String> {
    let raw = proxy_fetch_raw(args).await?;
    let body_bytes = raw.body.len();
    let trimmed = raw.body.trim();
    let (data, parsed) = if trimmed.is_empty() {
        (serde_json::json!({}), true)
    } else {
        match serde_json::from_str::<serde_json::Value>(trimmed) {
            Ok(value) => (value, true),
            Err(_) => (serde_json::Value::Null, false),
        }
    };

    Ok(ProxyFetchJsonResponse {
        status: raw.status,
        headers: raw.headers,
        data,
        parsed,
        body_bytes,
    })
}

/// 代理阿里云 DashScope API 请求（绕过 CORS 限制）
///
/// 参数：
/// - path: API 路径（如 "/api/v1/services/aigc/video-generation/video-synthesis"）
/// - method: HTTP 方法（GET, POST 等）
/// - headers: 请求头（JSON 对象）
/// - body: 请求体（可选，JSON 字符串）
#[tauri::command]
async fn proxy_dashscope_request(
    path: String,
    method: String,
    headers: HashMap<String, String>,
    body: Option<String>,
) -> Result<String, String> {
    log::info!("========== DashScope Proxy Request ==========");
    log::info!("Method: {}", method);
    log::info!("Path: {}", path);
    log::info!("Headers: {:?}", headers);
    if let Some(ref b) = body {
        log::info!("Body length: {} bytes", b.len());
        log::info!("Body preview: {}", &b[..b.len().min(200)]);
    }

    let url = format!("https://dashscope.aliyuncs.com{}", path);
    log::info!("Full URL: {}", url);

    let client = http_clients::shared();

    // 构建请求
    let mut request = match method.to_uppercase().as_str() {
        "GET" => client.get(&url),
        "POST" => client.post(&url),
        "PUT" => client.put(&url),
        "DELETE" => client.delete(&url),
        "PATCH" => client.patch(&url),
        _ => {
            log::error!("Unsupported HTTP method: {}", method);
            return Err(format!("Unsupported HTTP method: {}", method));
        }
    };
    // 原实现为 Client::new()（无总超时），保持行为一致不设 timeout

    // 添加请求头
    for (key, value) in headers {
        request = request.header(&key, &value);
    }

    // 添加请求体
    if let Some(body_str) = body {
        request = request.body(body_str);
    }

    // 发送请求
    log::info!("Sending request to DashScope...");
    let response = request.send().await.map_err(|e| {
        log::error!("Request failed: {}", e);
        format!("Request failed: {}", e)
    })?;

    let status = response.status();
    log::info!("Response status: {}", status);

    let response_text = response.text().await.map_err(|e| {
        log::error!("Failed to read response: {}", e);
        format!("Failed to read response: {}", e)
    })?;

    if !status.is_success() {
        log::error!("DashScope API error: {} - {}", status, response_text);
        return Err(format!("API error {}: {}", status, response_text));
    }

    log::info!(
        "DashScope request successful: {} bytes",
        response_text.len()
    );
    log::info!(
        "Response preview: {}",
        &response_text[..response_text.len().min(200)]
    );
    log::info!("========== End DashScope Proxy Request ==========");

    Ok(response_text)
}

// ========== 新增：项目导入导出命令（兼容旧 JSON，适配容器格式） ==========

/// 导出选项：部分字段暂未接线（chunk_size/zstd_level/separate_assets/hash），保留以兼容前端 JSON 契约。
#[derive(Deserialize, Default)]
#[allow(dead_code)]
struct ExportOptions {
    chunk_size: Option<usize>,
    zstd_level: Option<i32>,
    separate_assets: Option<bool>,
    hash: Option<bool>,
}

/// 导入选项：lazy_assets/batch_size/max_memory_mb 暂未接线，保留以兼容前端 JSON 契约。
#[derive(Deserialize, Default)]
#[allow(dead_code)]
struct ImportOptions {
    lazy_assets: Option<bool>,
    batch_size: Option<usize>,
    max_memory_mb: Option<u64>,
}

#[derive(Serialize)]
struct ExportResult {
    meta: ProjectMeta,
    failures: Vec<String>,
}

#[derive(Serialize)]
struct ImportResult {
    project_json: serde_json::Value,
    failures: Vec<String>,
}

#[derive(Serialize, Deserialize)]
struct ProjectMeta {
    version: String,
    node_count: usize,
    connection_count: usize,
    group_count: usize,
    asset_count: usize, // 新增：资源文件数量
    created_at: String,
}

#[derive(Serialize, Clone)]
struct ProgressEvent {
    phase: String,
    percent: f32,
    message: String,
    failures: Option<Vec<String>>,
}

fn emit_progress(
    app: &tauri::AppHandle,
    phase: &str,
    percent: f32,
    message: &str,
    failures: Option<&Vec<String>>,
) {
    let _ = app.emit(
        "project-progress",
        ProgressEvent {
            phase: phase.to_string(),
            percent,
            message: message.to_string(),
            failures: failures.cloned(),
        },
    );
}

fn sha256_file(path: &Path) -> Result<String, String> {
    let file = File::open(path).map_err(|e| format!("无法打开文件进行校验: {e}"))?;
    let mut reader = BufReader::new(file);
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 1024 * 64];
    loop {
        let n = reader
            .read(&mut buf)
            .map_err(|e| format!("读取文件校验失败: {e}"))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}

fn sha256_bytes(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

// 提取 Base64 数据并存储到 assets/，返回引用信息
fn extract_and_store_asset(
    data_url: &str,
    assets_dir: &Path,
    asset_map: &mut HashMap<String, String>, // hash -> path
) -> Result<serde_json::Value, String> {
    // 解析 data URL: data:image/png;base64,xxx
    if !data_url.starts_with("data:") {
        return Err("不是有效的 data URL".to_string());
    }

    let comma_pos = data_url.find(',').ok_or("无效的 data URL 格式")?;
    let header = &data_url[5..comma_pos]; // 跳过 "data:"
    let base64_data = &data_url[comma_pos + 1..];

    // 解析 MIME 类型
    let mime = if let Some(semicolon_pos) = header.find(';') {
        &header[..semicolon_pos]
    } else {
        header
    };

    // 解码 Base64
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|e| format!("Base64 解码失败: {e}"))?;
    let size = bytes.len();

    // 计算 hash
    let hash = sha256_bytes(&bytes);

    // 检查是否已存在（去重）
    if let Some(existing_path) = asset_map.get(&hash) {
        return Ok(serde_json::json!({
            "_assetRef": hash,
            "_mime": mime,
            "_size": size,
            "_path": existing_path
        }));
    }

    // 确定文件扩展名
    let ext = match mime {
        m if m.starts_with("image/") => {
            let sub = m.split('/').nth(1).unwrap_or("png");
            if sub == "jpeg" {
                "jpg"
            } else {
                sub
            }
        }
        m if m.starts_with("video/") => m.split('/').nth(1).unwrap_or("mp4"),
        m if m.starts_with("audio/") => m.split('/').nth(1).unwrap_or("mp3"),
        _ => "bin",
    };

    // 存储文件
    let asset_path = assets_dir.join(format!("{}.{}", hash, ext));
    let mut file = File::create(&asset_path).map_err(|e| format!("创建资源文件失败: {e}"))?;
    file.write_all(&bytes)
        .map_err(|e| format!("写入资源文件失败: {e}"))?;

    let relative_path = format!("assets/{}.{}", hash, ext);
    asset_map.insert(hash.clone(), relative_path.clone());

    Ok(serde_json::json!({
        "_assetRef": hash,
        "_mime": mime,
        "_size": size,
        "_path": relative_path
    }))
}

// 递归替换 JSON 中的 Base64 data URL 为资源引用
fn replace_data_urls_in_json(
    value: &mut serde_json::Value,
    assets_dir: &Path,
    asset_map: &mut HashMap<String, String>,
    processed_count: &mut usize,
) -> Result<(), String> {
    match value {
        serde_json::Value::String(s) => {
            if s.starts_with("data:image/")
                || s.starts_with("data:video/")
                || s.starts_with("data:audio/")
            {
                *processed_count += 1;
                *value = extract_and_store_asset(s, assets_dir, asset_map)?;
            }
        }
        serde_json::Value::Object(map) => {
            for v in map.values_mut() {
                replace_data_urls_in_json(v, assets_dir, asset_map, processed_count)?;
            }
        }
        serde_json::Value::Array(arr) => {
            for v in arr.iter_mut() {
                replace_data_urls_in_json(v, assets_dir, asset_map, processed_count)?;
            }
        }
        _ => {}
    }
    Ok(())
}

// 从 assets/ 读取资源并返回本地绝对路径（用于避免导入时 Base64 膨胀导致 OOM）
fn load_asset_as_file_path(
    asset_ref: &serde_json::Value,
    assets_dir: &Path,
) -> Result<String, String> {
    let path = asset_ref
        .get("_path")
        .and_then(|v| v.as_str())
        .ok_or("缺少 _path 字段")?;

    let asset_path = assets_dir.join(path.strip_prefix("assets/").unwrap_or(path));
    // 不做 exists 校验：允许前端容错（也便于记录 failures）
    Ok(asset_path.to_string_lossy().to_string())
}

// 递归替换 JSON 中的资源引用为 Base64 data URL
fn replace_asset_refs_in_json(
    value: &mut serde_json::Value,
    assets_dir: &Path,
    processed_count: &mut usize,
) -> Result<(), String> {
    match value {
        serde_json::Value::Object(map) => {
            // 检查是否是资源引用对象
            if map.contains_key("_assetRef") {
                *processed_count += 1;
                // 方案1：导入时不回填 Base64，改为本地绝对路径，前端用 Tauri convertFileSrc 打开
                *value = serde_json::Value::String(load_asset_as_file_path(value, assets_dir)?);
            } else {
                // 递归处理所有值
                for v in map.values_mut() {
                    replace_asset_refs_in_json(v, assets_dir, processed_count)?;
                }
            }
        }
        serde_json::Value::Array(arr) => {
            for v in arr.iter_mut() {
                replace_asset_refs_in_json(v, assets_dir, processed_count)?;
            }
        }
        _ => {}
    }
    Ok(())
}

// 简化版容器写入：在不改前端 JSON 的前提下，将 JSON 写入 project.data.json，并生成 meta 与 checksums 占位
#[tauri::command]
async fn export_project(
    app: tauri::AppHandle,
    path: String,
    payload_json: String,
    _options: Option<ExportOptions>,
) -> Result<ExportResult, String> {
    let target = PathBuf::from(path);
    let tmp_dir = target.join(".tmp_export");

    emit_progress(&app, "scan", 2.0, "准备导出目录", None);
    // 准备目录
    fs::create_dir_all(&tmp_dir).map_err(|e| format!("创建临时目录失败: {e}"))?;

    emit_progress(&app, "assets", 20.0, "提取资源文件", None);
    // 创建 assets 目录
    let assets_dir = tmp_dir.join("assets");
    fs::create_dir_all(&assets_dir).map_err(|e| format!("创建资源目录失败: {e}"))?;

    // 解析 JSON 并提取资源
    let mut json_value: serde_json::Value =
        serde_json::from_str(&payload_json).map_err(|e| format!("JSON 解析失败: {e}"))?;

    let mut asset_map = HashMap::new();
    let mut processed_count = 0;
    replace_data_urls_in_json(
        &mut json_value,
        &assets_dir,
        &mut asset_map,
        &mut processed_count,
    )
    .map_err(|e| format!("资源提取失败: {e}"))?;

    // 生成 meta（在 asset_map 创建之后）
    let nodes = json_value
        .get("nodes")
        .and_then(|v| v.as_array())
        .map(|v| v.len())
        .unwrap_or(0);
    let connections = json_value
        .get("connections")
        .and_then(|v| v.as_array())
        .map(|v| v.len())
        .unwrap_or(0);
    let groups = json_value
        .get("groups")
        .and_then(|v| v.as_array())
        .map(|v| v.len())
        .unwrap_or(0);
    let created_at = chrono::Local::now().to_rfc3339();
    let asset_count = asset_map.len();

    let meta = ProjectMeta {
        version: "3.0-container".to_string(),
        node_count: nodes,
        connection_count: connections,
        group_count: groups,
        asset_count,
        created_at,
    };

    if processed_count > 0 {
        emit_progress(
            &app,
            "assets",
            30.0,
            &format!("已提取 {} 个资源文件", processed_count),
            None,
        );
    }

    emit_progress(&app, "structure", 35.0, "写入结构数据", None);
    // 写 data（已替换为引用）
    let data_path = tmp_dir.join("project.data.json");
    let updated_json =
        serde_json::to_string(&json_value).map_err(|e| format!("JSON 序列化失败: {e}"))?;
    fs::write(&data_path, updated_json).map_err(|e| format!("写入数据文件失败: {e}"))?;

    emit_progress(&app, "structure", 50.0, "写入元数据", None);
    // 写 meta
    let meta_path = tmp_dir.join("project.meta.json");
    let meta_json = serde_json::to_string_pretty(&meta).map_err(|e| e.to_string())?;
    fs::write(&meta_path, meta_json).map_err(|e| format!("写入 meta 失败: {e}"))?;

    // checksum
    emit_progress(&app, "checksum", 70.0, "计算校验信息", None);
    let data_hash = sha256_file(&data_path)?;
    let meta_hash = sha256_file(&meta_path)?;
    let mut checksum_content = format!(
        "project.data.json {}\nproject.meta.json {}\n",
        data_hash, meta_hash
    );

    // 校验 assets 目录中的文件
    if assets_dir.exists() {
        let mut asset_entries = Vec::new();
        if let Ok(entries) = fs::read_dir(&assets_dir) {
            for entry in entries.flatten() {
                if let Ok(file_type) = entry.file_type() {
                    if file_type.is_file() {
                        let file_name = entry.file_name().to_string_lossy().to_string();
                        let file_path = entry.path();
                        if let Ok(hash) = sha256_file(&file_path) {
                            asset_entries.push(format!("assets/{} {}", file_name, hash));
                        }
                    }
                }
            }
        }
        if !asset_entries.is_empty() {
            checksum_content.push_str(&asset_entries.join("\n"));
            checksum_content.push('\n');
        }
    }

    let checksum_path = tmp_dir.join("checksums.txt");
    fs::write(&checksum_path, checksum_content).map_err(|e| format!("写入校验失败: {e}"))?;

    // 原子替换：删除旧目录，重命名 tmp
    if target.exists() {
        fs::remove_dir_all(&target).map_err(|e| format!("清理旧目录失败: {e}"))?;
    }
    fs::rename(&tmp_dir, &target).map_err(|e| format!("重命名目录失败: {e}"))?;

    emit_progress(&app, "finalize", 100.0, "导出完成", None);
    Ok(ExportResult {
        meta,
        failures: vec![],
    })
}

// 兼容导入：如果是容器目录则读取 project.data.json，否则当作旧 JSON 文件
#[tauri::command]
async fn import_project(
    app: tauri::AppHandle,
    path: String,
    _options: Option<ImportOptions>,
) -> Result<ImportResult, String> {
    let mut target = PathBuf::from(&path);
    let mut failures = Vec::new();

    emit_progress(&app, "scan", 5.0, "检测文件类型", None);

    // 检查是否是 JSON 文件
    let is_json_file = target.is_file() && target.extension().map_or(false, |ext| ext == "json");

    if is_json_file {
        // 直接读取 JSON 文件
        emit_progress(&app, "structure", 35.0, "读取项目数据", None);
        let content = fs::read_to_string(&target).map_err(|e| format!("读取文件失败: {e}"))?;
        let project_json = serde_json::from_str::<serde_json::Value>(&content)
            .map_err(|e| format!("JSON 解析失败: {e}"))?;

        emit_progress(&app, "finalize", 100.0, "导入完成", None);

        return Ok(ImportResult {
            project_json,
            failures,
        });
    }

    // 如果是文件但不是 JSON，使用其父目录
    if target.is_file() {
        if let Some(parent) = target.parent() {
            target = parent.to_path_buf();
        }
    }

    // 检查是否需要进入子文件夹（如果当前文件夹不包含 project.data.json）
    let data_path = target.join("project.data.json");
    if !data_path.exists() {
        // 尝试在子文件夹中查找
        if let Ok(entries) = fs::read_dir(&target) {
            for entry in entries.flatten() {
                if let Ok(file_type) = entry.file_type() {
                    if file_type.is_dir() {
                        let potential_data_path = entry.path().join("project.data.json");
                        if potential_data_path.exists() {
                            target = entry.path();
                            log::info!("Found project in subdirectory: {}", target.display());
                            break;
                        }
                    }
                }
            }
        }
    }

    let project_json = if target.is_dir() {
        let data_path = target.join("project.data.json");
        let meta_path = target.join("project.meta.json");
        let checksum_path = target.join("checksums.txt");

        emit_progress(&app, "checksum", 15.0, "校验文件完整性", None);
        if checksum_path.exists() {
            let content =
                fs::read_to_string(&checksum_path).map_err(|e| format!("读取校验文件失败: {e}"))?;
            let mut checked_count = 0;
            for line in content.lines() {
                let mut parts = line.split_whitespace();
                if let (Some(name), Some(hash)) = (parts.next(), parts.next()) {
                    let real_path = target.join(name);
                    if real_path.exists() {
                        match sha256_file(&real_path) {
                            Ok(calc) => {
                                if calc != hash {
                                    failures.push(format!("校验失败: {name}"));
                                } else {
                                    checked_count += 1;
                                }
                            }
                            Err(e) => {
                                failures.push(format!("校验错误 {}: {}", name, e));
                            }
                        }
                    } else {
                        failures.push(format!("缺失文件: {name}"));
                    }
                }
            }
            if checked_count > 0 {
                emit_progress(
                    &app,
                    "checksum",
                    25.0,
                    &format!("已校验 {} 个文件", checked_count),
                    None,
                );
            }
        }

        emit_progress(&app, "structure", 35.0, "读取项目数据", None);
        let content =
            fs::read_to_string(&data_path).map_err(|e| format!("读取数据文件失败: {e}"))?;
        let mut project_json = serde_json::from_str::<serde_json::Value>(&content)
            .map_err(|e| format!("解析数据文件失败: {e}"))?;

        // meta 可选读取，仅用于日志
        if meta_path.exists() {
            if let Ok(meta_str) = fs::read_to_string(&meta_path) {
                if let Ok(meta_val) = serde_json::from_str::<serde_json::Value>(&meta_str) {
                    log::info!("Loaded project meta: {}", meta_val);
                }
            }
        }

        // 回填资源引用（方案1：回填为本地文件路径，避免 Base64 导致 OOM）
        let assets_dir = target.join("assets");
        if assets_dir.exists() {
            emit_progress(&app, "assets", 50.0, "加载资源文件", None);
            let mut processed_count = 0;
            if let Err(e) =
                replace_asset_refs_in_json(&mut project_json, &assets_dir, &mut processed_count)
            {
                failures.push(format!("资源回填失败: {}", e));
            } else if processed_count > 0 {
                emit_progress(
                    &app,
                    "assets",
                    80.0,
                    &format!("已回填 {} 个资源", processed_count),
                    None,
                );
            }
        }

        project_json
    } else {
        emit_progress(&app, "structure", 15.0, "读取旧版 JSON", None);
        let content = fs::read_to_string(&target).map_err(|e| format!("读取 JSON 失败: {e}"))?;
        serde_json::from_str::<serde_json::Value>(&content)
            .map_err(|e| format!("解析 JSON 失败: {e}"))?
    };

    emit_progress(&app, "finalize", 100.0, "导入完成", Some(&failures));

    Ok(ImportResult {
        project_json,
        failures,
    })
}

#[tauri::command]
async fn import_legacy_json(path: String) -> Result<ImportResult, String> {
    let content = fs::read_to_string(&path).map_err(|e| format!("读取 JSON 失败: {e}"))?;
    let project_json: serde_json::Value =
        serde_json::from_str(&content).map_err(|e| format!("解析 JSON 失败: {e}"))?;
    Ok(ImportResult {
        project_json,
        failures: vec![],
    })
}

// ========== 分类导出/导入命令（新增） ==========

#[derive(Deserialize)]
struct AssetData {
    id: String,
    data: String,
    #[serde(rename = "assetType")]
    asset_type: String,
    /// 前端传入的文件名，暂未在导出命名中消费；保留以兼容 JSON 契约。
    #[allow(dead_code)]
    filename: String,
}

/// 资源文件引用（用于流式导出：前端先写临时文件，Rust 从路径读取，避免一次性传大 base64）
#[derive(Deserialize)]
struct AssetFileRef {
    id: String,
    path: String,
    #[serde(rename = "assetType")]
    asset_type: String,
    /// 前端传入的文件名，暂未在导出命名中消费；保留以兼容 JSON 契约。
    #[allow(dead_code)]
    filename: String,
    /// 仅前端生成的兼容 data URL 临时文件应在复制成功后删除。
    #[serde(rename = "deleteAfterCopy", default)]
    delete_after_copy: bool,
}

/// 读取本地文件并转换为 Base64
#[tauri::command]
async fn read_file_as_base64(file_path: String) -> Result<String, String> {
    let path = PathBuf::from(&file_path);
    let bytes = fs::read(&path).map_err(|e| format!("读取文件失败: {e}"))?;
    let base64_data = base64::engine::general_purpose::STANDARD.encode(&bytes);

    // 检测 MIME 类型（扩展名大小写不敏感，如 .JPG）
    let file_path = file_path.to_ascii_lowercase();
    let mime = if file_path.ends_with(".jpg") || file_path.ends_with(".jpeg") {
        "image/jpeg"
    } else if file_path.ends_with(".png") {
        "image/png"
    } else if file_path.ends_with(".gif") {
        "image/gif"
    } else if file_path.ends_with(".webp") {
        "image/webp"
    } else if file_path.ends_with(".mp4") {
        "video/mp4"
    } else if file_path.ends_with(".webm") {
        "video/webm"
    } else if file_path.ends_with(".mov") {
        "video/quicktime"
    } else {
        "application/octet-stream"
    };

    Ok(format!("data:{};base64,{}", mime, base64_data))
}

/// [二进制 IPC] 读取本地文件，原始字节直接返回（不经 base64 / JSON 序列化）
/// 对比 read_file_as_base64：省去 base64 编码（+33% 体积）、IPC 字符串拷贝、
/// 前端 fetch(dataUrl) 二次解码，大文件内存峰值约降 4 倍。
/// MIME 由前端按扩展名自行推断（与 Rust 检测逻辑一致）。
#[tauri::command]
async fn read_file_bytes(file_path: String) -> Result<tauri::ipc::Response, String> {
    let bytes = tauri::async_runtime::spawn_blocking(move || {
        fs::read(PathBuf::from(&file_path)).map_err(|e| format!("读取文件失败: {e}"))
    })
    .await
    .map_err(|e| format!("读取任务失败: {e}"))??;
    Ok(tauri::ipc::Response::new(bytes))
}

/// [二进制 IPC] 下载远程图片，原始字节直接返回（替代 fetch_remote_image_base64 的大字符串路径）
/// 下载策略与 fetch_remote_image_base64 完全一致（Referer 优先 + 宽松 TLS 兜底）
#[tauri::command]
async fn fetch_remote_image_bytes(url: String) -> Result<tauri::ipc::Response, String> {
    let bytes = match try_download_for_export(&url, false).await {
        Ok(b) => b,
        Err(_) => match try_download_for_export(&url, true).await {
            Ok(b) => b,
            Err(_) => match try_download_with_config(&url, false).await {
                Ok(b) => b,
                Err(_) => try_download_with_config(&url, true)
                    .await
                    .map_err(|e| format!("下载失败: {}", e))?,
            },
        },
    };
    Ok(tauri::ipc::Response::new(bytes))
}

/// [二进制 IPC] 原始字节写入文件（替代 write_base64_to_file 的 base64 解码路径）
/// 前端 invoke 直接传 ArrayBuffer/Uint8Array 作为请求体，路径经 x-file-path 请求头传递
/// （header 值经 encodeURIComponent 编码以支持中文路径）
#[tauri::command]
async fn write_bytes_to_file(request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let file_path = request
        .headers()
        .get("x-file-path")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string())
        .ok_or_else(|| "缺少 x-file-path 请求头".to_string())?;
    let file_path = urlencoding::decode(&file_path)
        .map(|s| s.into_owned())
        .unwrap_or(file_path);
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("期望二进制请求体".to_string());
    };
    let owned_bytes = bytes.to_vec();
    tauri::async_runtime::spawn_blocking(move || {
        let path = std::path::Path::new(&file_path);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {e}"))?;
        }
        fs::write(path, &owned_bytes).map_err(|e| format!("写入文件失败: {e}"))?;
        Ok(())
    })
    .await
    .map_err(|e| format!("写入任务调度失败: {e}"))?
}

/// [导出链路下沉] 远程 URL 直接下载并写盘（不经 base64 / JS 堆）
/// 替代「Rust 下载 → base64 回传 JS → JS 再 invoke 写盘」的两次 IPC 往返
/// 复用本地缓存的流式下载与重试，完整写入临时文件后才发布到目标路径。
#[derive(Deserialize)]
struct DownloadUrlToFileItem {
    url: String,
    /// 目标文件路径
    path: String,
}
#[derive(Deserialize)]
struct DownloadUrlToFileBatchArgs {
    items: Vec<DownloadUrlToFileItem>,
    /// 并发数（默认 6）
    #[serde(default)]
    concurrency: Option<usize>,
}
#[derive(Serialize)]
struct DownloadUrlToFileResult {
    /// 成功的 url -> 实际写入路径
    succeeded: Vec<DownloadUrlToFileSuccess>,
    /// 失败的 url -> 错误信息
    failed: Vec<DownloadUrlToFileFailure>,
}
#[derive(Serialize)]
struct DownloadUrlToFileSuccess {
    url: String,
    path: String,
    bytes: usize,
}
#[derive(Serialize)]
struct DownloadUrlToFileFailure {
    url: String,
    error: String,
}

#[tauri::command]
async fn download_url_to_file_batch(
    args: DownloadUrlToFileBatchArgs,
) -> Result<DownloadUrlToFileResult, String> {
    let concurrency = args.concurrency.unwrap_or(6).max(1).min(16);
    let mut succeeded = Vec::new();
    let mut failed = Vec::new();
    for chunk in args.items.chunks(concurrency) {
        let mut tasks = Vec::with_capacity(chunk.len());
        for item in chunk {
            let url = item.url.clone();
            let path = item.path.clone();
            tasks.push(tokio::spawn(async move {
                match local_asset_download::stream_download_to_path(&url, Path::new(&path)).await {
                    Ok(size) => (url, Ok((path, size as usize))),
                    Err(error) => (url, Err(error)),
                }
            }));
        }
        for t in tasks {
            match t.await {
                Ok((url, Ok((path, n)))) => succeeded.push(DownloadUrlToFileSuccess {
                    url,
                    path,
                    bytes: n,
                }),
                Ok((url, Err(error))) => failed.push(DownloadUrlToFileFailure { url, error }),
                Err(e) => failed.push(DownloadUrlToFileFailure {
                    url: String::new(),
                    error: format!("任务失败: {}", e),
                }),
            }
        }
    }
    Ok(DownloadUrlToFileResult { succeeded, failed })
}

/// [导出链路下沉] 批量复制本地文件到目标路径（不经 base64 / JS 堆）
/// 替代「Rust read_file_as_base64 → JS 持有大 dataUrl → JS 再 invoke 写盘」的两次 IPC 往返
fn atomic_replace_file(temp: &Path, target: &Path) -> Result<(), String> {
    if let Err(first) = fs::rename(temp, target) {
        let _ = fs::remove_file(target);
        fs::rename(temp, target).map_err(|second| format!("替换文件失败: {first}; {second}"))?;
    }
    Ok(())
}

fn write_atomic_bytes_opts(
    target: &Path,
    bytes: &[u8],
    skip_sync: bool,
    skip_backup: bool,
) -> Result<(), String> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {e}"))?;
    }
    if !skip_backup && target.exists() {
        let backup = PathBuf::from(format!("{}.bak", target.to_string_lossy()));
        let _ = fs::copy(target, &backup);
    }
    let temp = PathBuf::from(format!("{}.tmp", target.to_string_lossy()));
    {
        let mut file = File::create(&temp).map_err(|e| format!("创建临时文件失败: {e}"))?;
        file.write_all(bytes)
            .map_err(|e| format!("写入失败: {e}"))?;
        if !skip_sync {
            file.sync_all().map_err(|e| format!("同步失败: {e}"))?;
        }
    }
    atomic_replace_file(&temp, target)
}

fn write_atomic_bytes(target: &Path, bytes: &[u8]) -> Result<(), String> {
    write_atomic_bytes_opts(target, bytes, false, false)
}

#[derive(Deserialize)]
struct CopyLocalFileItem {
    src: String,
    dest: String,
}
#[derive(Serialize)]
struct CopyLocalFileResult {
    succeeded: usize,
    failures: Vec<String>,
}
#[tauri::command]
async fn copy_local_files_batch(
    items: Vec<CopyLocalFileItem>,
) -> Result<CopyLocalFileResult, String> {
    let result = tauri::async_runtime::spawn_blocking(move || {
        let mut succeeded = 0usize;
        let mut failures = Vec::new();
        for item in items {
            let dest_path = std::path::Path::new(&item.dest);
            if let Some(parent) = dest_path.parent() {
                if let Err(e) = fs::create_dir_all(parent) {
                    failures.push(format!("创建目录失败 {}: {}", item.dest, e));
                    continue;
                }
            }
            let temp = PathBuf::from(format!("{}.tmp", dest_path.to_string_lossy()));
            match fs::copy(&item.src, &temp) {
                Ok(_) => {
                    if let Err(e) = atomic_replace_file(&temp, dest_path) {
                        let _ = fs::remove_file(&temp);
                        failures.push(format!("替换失败 {} -> {}: {}", item.src, item.dest, e));
                        continue;
                    }
                    succeeded += 1;
                }
                Err(e) => failures.push(format!("复制失败 {} -> {}: {}", item.src, item.dest, e)),
            }
        }
        CopyLocalFileResult {
            succeeded,
            failures,
        }
    })
    .await
    .map_err(|e| format!("复制任务失败: {}", e))?;
    Ok(result)
}

/// 将字符串块按顺序写入文件（避免前端 JSON.stringify 超大对象时 RangeError）
#[tauri::command]
fn write_file_chunked(path: String, chunks: Vec<String>) -> Result<(), String> {
    use std::io::Write;
    let mut f = fs::File::create(&path).map_err(|e| format!("创建文件失败: {e}"))?;
    for chunk in chunks {
        f.write_all(chunk.as_bytes())
            .map_err(|e| format!("写入失败: {e}"))?;
    }
    f.flush().map_err(|e| format!("刷新失败: {e}"))?;
    Ok(())
}

/// 返回一个用于导出 payload 的临时文件路径（供前端分块写入后传给 export_categorized_project）
#[tauri::command]
fn get_export_temp_file_path() -> Result<String, String> {
    let temp_dir = std::env::temp_dir();
    let name = format!("qdm_export_{}.json", chrono::Utc::now().timestamp_millis());
    let path = temp_dir.join(name);
    Ok(path.to_string_lossy().to_string())
}

/// 返回导出用临时目录路径（用于流式导出时按资源逐条写文件，避免前端一次性传大 base64）
#[tauri::command]
fn get_export_temp_dir() -> Result<String, String> {
    let temp_dir = std::env::temp_dir();
    let name = format!(
        "qdm_export_assets_{}",
        chrono::Utc::now().timestamp_millis()
    );
    let path = temp_dir.join(name);
    fs::create_dir_all(&path).map_err(|e| format!("创建临时目录失败: {e}"))?;
    Ok(path.to_string_lossy().to_string())
}

/// PNG 序列 → H.264 MP4（导演台导出）
/// 同步命令在主线程执行，编码期间窗口会卡住、其它 invoke 排队；放到阻塞线程池跑。
#[tauri::command]
async fn ffmpeg_encode_png_sequence_to_mp4(
    frames_dir: String,
    fps: f32,
    output_path: String,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        ffmpeg_encode_png_sequence_to_mp4_blocking(&frames_dir, fps, &output_path)
    })
    .await
    .map_err(|e| format!("FFmpeg 导出任务失败: {e}"))?
}

fn ffmpeg_encode_png_sequence_to_mp4_blocking(
    frames_dir: &str,
    fps: f32,
    output_path: &str,
) -> Result<(), String> {
    let ffmpeg = local_asset_download::find_ffmpeg_executable().ok_or_else(|| {
        "未找到 FFmpeg，无法导出 MP4。请安装到 C:\\ffmpeg 或加入 PATH。".to_string()
    })?;
    let pattern = std::path::Path::new(frames_dir).join("frame_%04d.png");
    let pattern_str = pattern.to_string_lossy().replace('\\', "/");
    let output = std::process::Command::new(&ffmpeg)
        .args([
            "-y",
            "-framerate",
            &format!("{fps}"),
            "-i",
            &pattern_str,
            "-vf",
            "scale=trunc(iw/2)*2:trunc(ih/2)*2",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            output_path,
        ])
        .output()
        .map_err(|e| format!("启动 FFmpeg 失败: {e}"))?;
    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!(
            "FFmpeg 导出失败: {}",
            err.chars().take(400).collect::<String>()
        ));
    }
    Ok(())
}

/// 将 Base64 数据写入文件（用于流式导出：前端每条资源调用一次，避免大字符串）
#[derive(Deserialize)]
struct WriteBase64Params {
    path: String,
    #[serde(rename = "base64Data")]
    base64_data: String,
}
#[tauri::command]
fn write_base64_to_file(params: WriteBase64Params) -> Result<(), String> {
    let comma_pos = params.base64_data.find(',');
    let base64_only = comma_pos
        .map(|p| params.base64_data.as_str()[p + 1..].trim())
        .unwrap_or(params.base64_data.as_str());
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_only)
        .map_err(|e| format!("Base64 解码失败: {e}"))?;
    let path = std::path::Path::new(&params.path);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {e}"))?;
    }
    fs::write(&params.path, &bytes).map_err(|e| format!("写入文件失败: {e}"))?;
    Ok(())
}

/// 批量将 Base64 写入多个文件（减少前端 invoke 次数，避免 Tauri 测试环境下 callback id 丢失）
#[derive(Deserialize)]
struct WriteBase64BatchItem {
    path: String,
    #[serde(rename = "base64Data")]
    base64_data: String,
}
#[tauri::command]
fn write_base64_to_files_batch(items: Vec<WriteBase64BatchItem>) -> Result<(), String> {
    for item in items {
        let comma_pos = item.base64_data.find(',');
        let base64_only = comma_pos
            .map(|p| item.base64_data.as_str()[p + 1..].trim())
            .unwrap_or(item.base64_data.as_str());
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(base64_only)
            .map_err(|e| format!("Base64 解码失败 {}: {e}", item.path))?;
        let path = std::path::Path::new(&item.path);
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        fs::write(&item.path, &bytes).map_err(|e| format!("写入文件失败 {}: {e}", item.path))?;
    }
    Ok(())
}

/// 导出分类项目到文件夹结构
///
/// 参数：
/// - path: 导出目标文件夹路径
/// - payload_json: 包含分类数据的 JSON 字符串（与 payload_json_path 二选一）
/// - payload_json_path: 若 payload 过大，前端可先分块写入该路径，此处传此路径
/// - assets: 资源文件数组（Base64，与 asset_file_refs 二选一，小项目用）
/// - asset_file_refs: 资源临时文件路径（流式导出时前端先写好的文件路径，大项目用，避免一次性传大字符串）
#[tauri::command]
/// `skip_checksum=true` 时跳过 assets 全量 SHA-256（交互导出加速；导入端无有效 checksum 行则跳过校验）
async fn export_categorized_project(
    app: tauri::AppHandle,
    path: String,
    payload_json: Option<String>,
    payload_json_path: Option<String>,
    assets: Vec<AssetData>,
    asset_file_refs: Option<Vec<AssetFileRef>>,
    skip_checksum: Option<bool>,
) -> Result<ExportResult, String> {
    let target = PathBuf::from(&path);
    let mut failures = Vec::new();

    // 解析 payload：优先从路径读取（大项目时前端分块写入的文件）
    let payload_json = match (&payload_json, &payload_json_path) {
        (Some(s), _) if !s.is_empty() => s.clone(),
        (_, Some(p)) => {
            let content =
                fs::read_to_string(p).map_err(|e| format!("读取 payload 文件失败: {e}"))?;
            let _ = fs::remove_file(p); // 用后删除临时文件
            content
        }
        _ => return Err("缺少 payload_json 或 payload_json_path".to_string()),
    };

    emit_progress(&app, "scan", 5.0, "准备导出目录", None);

    // 创建目标目录
    fs::create_dir_all(&target).map_err(|e| format!("创建导出目录失败: {e}"))?;

    // 创建 assets 目录
    let assets_dir = target.join("assets");
    fs::create_dir_all(&assets_dir).map_err(|e| format!("创建资源目录失败: {e}"))?;

    emit_progress(&app, "assets", 20.0, "提取资源文件", None);

    let mut asset_count = 0;

    // 流式导出：从临时文件复制到 assets 目录（避免前端一次性传大 base64）
    if let Some(ref refs) = asset_file_refs {
        for asset_ref in refs {
            let src = PathBuf::from(&asset_ref.path);
            if !src.exists() {
                failures.push(format!("临时资源文件不存在: {}", asset_ref.id));
                continue;
            }
            // 本地缓存直拷贝必须保留源扩展名，否则 PNG/WebP/视频会被误标为 jpg/mp4。
            // 前端生成的临时 .bin 文件继续按既有资源类型推断扩展名。
            let source_ext = src
                .extension()
                .and_then(|ext| ext.to_str())
                .map(|ext| ext.to_ascii_lowercase())
                .filter(|ext| {
                    matches!(
                        ext.as_str(),
                        "jpg"
                            | "jpeg"
                            | "png"
                            | "gif"
                            | "webp"
                            | "mp4"
                            | "webm"
                            | "mov"
                            | "avi"
                            | "mkv"
                            | "mp3"
                            | "wav"
                            | "ogg"
                    )
                });
            let ext = source_ext.unwrap_or_else(|| match asset_ref.asset_type.as_str() {
                "thumbnail" | "poster" | "frame" | "keyframe" | "preview" => "jpg".to_string(),
                "video" => "mp4".to_string(),
                "audio" => "mp3".to_string(),
                _ => "jpg".to_string(),
            });
            let dest = assets_dir.join(format!("{}.{}", asset_ref.id, ext));
            if let Err(e) = fs::copy(&src, &dest) {
                failures.push(format!("复制资源失败 {}: {}", asset_ref.id, e));
            } else {
                asset_count += 1;
            }
            if asset_ref.delete_after_copy {
                let _ = fs::remove_file(&src);
            }
        }
    } else {
        // 传统方式：从 Base64 解码并写入
        for asset in assets {
            if !asset.data.starts_with("data:") {
                failures.push(format!("无效的资源数据: {}", asset.id));
                continue;
            }

            let comma_pos = match asset.data.find(',') {
                Some(pos) => pos,
                None => {
                    failures.push(format!("无效的 data URL 格式: {}", asset.id));
                    continue;
                }
            };

            let base64_data = &asset.data[comma_pos + 1..];

            let bytes = match base64::engine::general_purpose::STANDARD.decode(base64_data) {
                Ok(b) => b,
                Err(e) => {
                    failures.push(format!("Base64 解码失败 {}: {}", asset.id, e));
                    continue;
                }
            };

            let mime_type = &asset.data[5..comma_pos];
            let mime_type = mime_type
                .split(';')
                .next()
                .unwrap_or("application/octet-stream");

            let ext = match (asset.asset_type.as_str(), mime_type) {
                ("thumbnail", _) => "jpg",
                ("poster", _) => "jpg",
                ("frame", _) => "jpg",
                ("keyframe", _) => "jpg",
                ("preview", _) => "jpg",
                (_, "image/jpeg") => "jpg",
                (_, "image/png") => "png",
                (_, "image/gif") => "gif",
                (_, "image/webp") => "webp",
                (_, "video/mp4") => "mp4",
                (_, "video/webm") => "webm",
                (_, "video/quicktime") => "mov",
                (_, "video/x-msvideo") => "avi",
                (_, "video/x-matroska") => "mkv",
                (t, _) if t.starts_with("image") => "jpg",
                (t, _) if t.starts_with("video") => "mp4",
                _ => "bin",
            };

            let file_path = assets_dir.join(format!("{}.{}", asset.id, ext));
            match fs::write(&file_path, &bytes) {
                Ok(_) => asset_count += 1,
                Err(e) => failures.push(format!("保存资源文件失败 {}: {}", asset.id, e)),
            }
        }
    }

    emit_progress(
        &app,
        "assets",
        40.0,
        &format!("已保存 {} 个资源文件", asset_count),
        None,
    );

    emit_progress(&app, "structure", 50.0, "写入项目数据", None);

    // 解析 JSON 仅用于 meta 计数；落盘直接使用前端已序列化内容，避免 pretty 二次膨胀
    let project_json: serde_json::Value = match serde_json::from_str(&payload_json) {
        Ok(j) => j,
        Err(e) => {
            return Err(format!("JSON 解析失败: {e}"));
        }
    };

    let data_path = target.join("project.data.json");
    fs::write(&data_path, &payload_json).map_err(|e| format!("写入数据文件失败: {e}"))?;

    emit_progress(&app, "structure", 70.0, "写入元数据", None);

    // 生成并保存 meta
    let nodes = project_json
        .get("nodes")
        .and_then(|v| v.as_array())
        .map(|v| v.len())
        .unwrap_or(0);
    let connections = project_json
        .get("connections")
        .and_then(|v| v.as_array())
        .map(|v| v.len())
        .unwrap_or(0);
    let groups = project_json
        .get("groups")
        .and_then(|v| v.as_array())
        .map(|v| v.len())
        .unwrap_or(0);

    let meta = ProjectMeta {
        version: "3.0-container".to_string(),
        node_count: nodes,
        connection_count: connections,
        group_count: groups,
        asset_count,
        created_at: chrono::Local::now().to_rfc3339(),
    };

    let meta_path = target.join("project.meta.json");
    let meta_json = serde_json::to_string(&meta).map_err(|e| e.to_string())?;
    fs::write(&meta_path, meta_json).map_err(|e| format!("写入 meta 失败: {e}"))?;

    let checksum_path = target.join("checksums.txt");
    let skip_checksum = skip_checksum.unwrap_or(false);
    if skip_checksum {
        emit_progress(&app, "checksum", 90.0, "跳过资源校验（加速导出）", None);
        // 无有效 name+hash 行时，导入端会跳过校验循环
        fs::write(&checksum_path, "# checksum skipped for export speed\n")
            .map_err(|e| format!("写入校验失败: {e}"))?;
    } else {
        emit_progress(&app, "checksum", 85.0, "计算校验信息", None);

        let data_hash = sha256_file(&data_path)?;
        let meta_hash = sha256_file(&meta_path)?;
        let mut checksum_content = format!(
            "project.data.json {}\nproject.meta.json {}\n",
            data_hash, meta_hash
        );

        if assets_dir.exists() {
            let mut asset_entries = Vec::new();
            if let Ok(entries) = fs::read_dir(&assets_dir) {
                for entry in entries.flatten() {
                    if let Ok(file_type) = entry.file_type() {
                        if file_type.is_file() {
                            let file_name = entry.file_name().to_string_lossy().to_string();
                            let file_path = entry.path();
                            if let Ok(hash) = sha256_file(&file_path) {
                                asset_entries.push(format!("assets/{} {}", file_name, hash));
                            }
                        }
                    }
                }
            }
            if !asset_entries.is_empty() {
                checksum_content.push_str(&asset_entries.join("\n"));
                checksum_content.push('\n');
            }
        }

        fs::write(&checksum_path, checksum_content).map_err(|e| format!("写入校验失败: {e}"))?;
    }

    emit_progress(&app, "finalize", 100.0, "导出完成", Some(&failures));

    Ok(ExportResult { meta, failures })
}

/// 解析图片处理选项（JSON）
fn parse_image_options(options: Option<&str>) -> (u32, u32, f32) {
    let mut max_dimension = 2048u32;
    let mut quality = 0.85f32;
    let mut thumbnail_size = 0u32;
    if let Some(s) = options {
        if let Ok(v) = serde_json::from_str::<HashMap<String, serde_json::Value>>(s) {
            if let Some(n) = v.get("maxDimension").and_then(|x| x.as_u64()) {
                max_dimension = n as u32;
            }
            if let Some(n) = v.get("maxSize").and_then(|x| x.as_u64()) {
                if n > 0 && n <= 4096 {
                    max_dimension = n as u32;
                }
            }
            if let Some(q) = v.get("quality").and_then(|x| x.as_f64()) {
                quality = (q as f32).clamp(0.1, 1.0);
            }
            if let Some(sz) = v
                .get("size")
                .or(v.get("thumbnailSize"))
                .and_then(|x| x.as_u64())
            {
                thumbnail_size = sz as u32;
            }
        }
    }
    (max_dimension, thumbnail_size, quality)
}

/// Rust 端图片处理：缩放 + JPEG 压缩（不占用 JS 堆）
/// 缩放使用 fast_image_resize（SIMD），比 image::resize_exact 的标量实现快数倍；
/// Bilinear 卷积与原 Triangle 滤波算法等价，视觉结果一致
fn process_image_rust(
    data: &str,
    options: Option<&str>,
) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
    let (max_dimension, thumbnail_size, quality) = parse_image_options(options);
    let raw = data.trim();
    let bytes = if raw.contains(',') {
        base64::engine::general_purpose::STANDARD.decode(raw.split(',').nth(1).unwrap_or(raw))
    } else {
        base64::engine::general_purpose::STANDARD.decode(raw)
    }
    .map_err(|e| format!("Base64 解码失败: {}", e))?;

    let img = image::load_from_memory(&bytes).map_err(|e| format!("图片解码失败: {}", e))?;
    let (w, h) = (img.width(), img.height());
    let (target_w, target_h) = if thumbnail_size > 0 {
        let s = thumbnail_size as u32;
        if w > h {
            (s, (h * s / w).max(1))
        } else {
            ((w * s / h).max(1), s)
        }
    } else if w > max_dimension || h > max_dimension {
        let ratio = (max_dimension as f32 / w.max(h) as f32).min(1.0);
        ((w as f32 * ratio) as u32, (h as f32 * ratio) as u32)
    } else {
        (w, h)
    };
    let (target_w, target_h) = (target_w.max(1), target_h.max(1));

    // JPEG 不支持 alpha：统一转 RGB8 再缩放/编码（带 alpha 的 PNG 之前会编码失败）
    let src_rgb = image::DynamicImage::ImageRgb8(img.to_rgb8());
    let resized: image::DynamicImage = if target_w == w && target_h == h {
        src_rgb
    } else {
        let mut dst = image::DynamicImage::new_rgb8(target_w, target_h);
        let mut resizer = fast_image_resize::Resizer::new();
        resizer
            .resize(
                &src_rgb,
                &mut dst,
                &fast_image_resize::ResizeOptions::new().resize_alg(
                    fast_image_resize::ResizeAlg::Convolution(
                        fast_image_resize::FilterType::Bilinear,
                    ),
                ),
            )
            .map_err(|e| format!("图片缩放失败: {}", e))?;
        dst
    };
    let mut out = Vec::new();
    {
        let mut cursor = Cursor::new(&mut out);
        let q = (quality * 100.0).clamp(10.0, 100.0) as u8;
        let encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut cursor, q);
        resized
            .write_with_encoder(encoder)
            .map_err(|e| format!("JPEG 编码失败: {}", e))?;
    }
    let base64_out = base64::engine::general_purpose::STANDARD.encode(&out);
    Ok(base64_out)
}

/// [突破4GB限制方案] 在 Rust 后端处理大数据
/// 不受 JavaScript 堆内存限制，可以使用系统全部内存（64GB）
///
/// 参数：
/// - operation: 操作类型 ("process_image", "process_video", "process_file", "compress_data")
/// - data: 数据（Base64 字符串或文件路径）
/// - options: 选项（JSON 字符串）
///
/// 返回：
/// - result: 处理结果（Base64 字符串或文件路径）
#[tauri::command]
async fn process_large_data_rust(
    operation: String,
    data: String,
    options: Option<String>,
) -> Result<String, String> {
    log::info!(
        "[Rust大数据处理] 操作: {}, 数据大小: {} bytes",
        operation,
        data.len()
    );

    match operation.as_str() {
        "process_image" => {
            // 图像处理：解码 base64 -> 缩放/压缩 -> 返回 base64
            // CPU 密集型同步计算放入 spawn_blocking，避免阻塞 tokio 运行时
            // （同进程的内置代理 builtin_proxy/seedance/jimeng 共用该运行时）
            tauri::async_runtime::spawn_blocking(move || {
                process_image_rust(&data, options.as_deref()).map_err(|e| e.to_string())
            })
            .await
            .map_err(|e| format!("图片处理任务失败: {}", e))?
        }
        "process_video" => {
            // 视频处理
            log::info!("[Rust大数据处理] 视频处理（当前为占位实现）");
            Ok(data) // 占位实现
        }
        "process_file" => {
            // 文件处理（读取大文件）
            let path = PathBuf::from(&data);
            if !path.exists() {
                return Err(format!("文件不存在: {}", data));
            }

            // 使用流式读取，避免一次性加载到内存
            let file = File::open(&path).map_err(|e| format!("无法打开文件: {}", e))?;
            let mut reader = BufReader::new(file);
            let mut buffer = Vec::new();

            reader
                .read_to_end(&mut buffer)
                .map_err(|e| format!("读取文件失败: {}", e))?;

            // 转换为 Base64
            let base64_data = base64::engine::general_purpose::STANDARD.encode(&buffer);
            log::info!(
                "[Rust大数据处理] 文件处理完成，大小: {} bytes",
                buffer.len()
            );
            Ok(base64_data)
        }
        "compress_data" => {
            // 数据压缩
            base64::engine::general_purpose::STANDARD
                .decode(&data)
                .map_err(|e| format!("Base64 解码失败: {}", e))?;

            // 这里可以添加压缩逻辑（如使用 flate2 库）
            // 目前返回原数据
            log::info!("[Rust大数据处理] 数据压缩（当前为占位实现）");
            Ok(data) // 占位实现
        }
        _ => Err(format!("不支持的操作类型: {}", operation)),
    }
}

static PROJECT_INDEX_WRITE_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

#[tauri::command]
async fn write_project_index_atomic(
    path: String,
    body: String,
    deleted_ids: Vec<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let lock = PROJECT_INDEX_WRITE_LOCK.get_or_init(|| Mutex::new(()));
        let _guard = lock.lock().map_err(|e| e.to_string())?;
        let target = PathBuf::from(path);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("创建项目索引目录失败: {e}"))?;
        }
        let incoming: serde_json::Value =
            serde_json::from_str(&body).map_err(|e| format!("项目索引无效: {e}"))?;
        let mut projects = HashMap::<String, serde_json::Value>::new();
        if let Ok(existing_text) = fs::read_to_string(&target) {
            if let Ok(existing) = serde_json::from_str::<serde_json::Value>(&existing_text) {
                if let Some(items) = existing.get("projects").and_then(|v| v.as_array()) {
                    for item in items {
                        if let Some(id) = item.get("id").and_then(|v| v.as_str()) {
                            projects.insert(id.to_string(), item.clone());
                        }
                    }
                }
            }
        }
        if let Some(items) = incoming.get("projects").and_then(|v| v.as_array()) {
            for item in items {
                if let Some(id) = item.get("id").and_then(|v| v.as_str()) {
                    projects.insert(id.to_string(), item.clone());
                }
            }
        }
        for id in deleted_ids {
            projects.remove(&id);
        }
        let mut list = projects.into_values().collect::<Vec<_>>();
        list.sort_by(|a, b| {
            b.get("updatedAt")
                .and_then(|v| v.as_u64())
                .unwrap_or(0)
                .cmp(&a.get("updatedAt").and_then(|v| v.as_u64()).unwrap_or(0))
        });
        let serialized = serde_json::to_string(&serde_json::json!({ "version": 1, "projects": list }))
            .map_err(|e| e.to_string())?;
        let temp = PathBuf::from(format!("{}.tmp", target.to_string_lossy()));
        {
            let mut file = File::create(&temp).map_err(|e| e.to_string())?;
            file.write_all(serialized.as_bytes())
                .map_err(|e| e.to_string())?;
        }
        if let Err(first) = fs::rename(&temp, &target) {
            let _ = fs::remove_file(&target);
            fs::rename(&temp, &target)
                .map_err(|second| format!("替换项目索引失败: {first}; {second}"))?;
        }
        Ok(serialized)
    })
    .await
    .map_err(|e| format!("写入项目索引任务失败: {e}"))?
}

static LOCAL_MANIFEST_WRITE_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

#[tauri::command]
async fn write_local_manifest_atomic(path: String, body: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let lock = LOCAL_MANIFEST_WRITE_LOCK.get_or_init(|| Mutex::new(()));
        let _guard = lock.lock().map_err(|e| e.to_string())?;
        let target = PathBuf::from(path);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("创建 manifest 目录失败: {e}"))?;
        }

        let mut incoming: serde_json::Value =
            serde_json::from_str(&body).map_err(|e| format!("待写 manifest 无效: {e}"))?;
        if target.exists() {
            if let Ok(existing_text) = fs::read_to_string(&target) {
                if let Ok(existing) = serde_json::from_str::<serde_json::Value>(&existing_text) {
                    let existing_revision = existing
                        .get("revision")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0);
                    let incoming_revision = incoming
                        .get("revision")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0);
                    if existing_revision >= incoming_revision {
                        let mut merged = existing
                            .get("assets")
                            .and_then(|v| v.as_object())
                            .cloned()
                            .unwrap_or_default();
                        if let Some(next_assets) = incoming.get("assets").and_then(|v| v.as_object()) {
                            for (key, value) in next_assets {
                                merged.insert(key.clone(), value.clone());
                            }
                        }
                        let mut deleted = std::collections::HashSet::new();
                        for source in [&existing, &incoming] {
                            if let Some(ids) = source.get("deletedAssetIds").and_then(|v| v.as_array())
                            {
                                for id in ids.iter().filter_map(|v| v.as_str()) {
                                    deleted.insert(id.to_string());
                                }
                            }
                        }
                        for id in &deleted {
                            merged.remove(id);
                        }
                        incoming["assets"] = serde_json::Value::Object(merged);
                        incoming["deletedAssetIds"] =
                            serde_json::json!(deleted.into_iter().collect::<Vec<_>>());
                        incoming["revision"] = serde_json::json!(existing_revision + 1);
                    }
                    let backup = PathBuf::from(format!("{}.bak", target.to_string_lossy()));
                    let _ = fs::write(backup, existing_text);
                }
            }
        }

        let serialized = serde_json::to_string(&incoming).map_err(|e| e.to_string())?;
        let temp = PathBuf::from(format!("{}.tmp", target.to_string_lossy()));
        {
            let mut file = File::create(&temp).map_err(|e| format!("创建临时 manifest 失败: {e}"))?;
            file.write_all(serialized.as_bytes())
                .map_err(|e| format!("写 manifest 失败: {e}"))?;
            file.sync_all()
                .map_err(|e| format!("同步 manifest 失败: {e}"))?;
        }
        if let Err(first) = fs::rename(&temp, &target) {
            let _ = fs::remove_file(&target);
            fs::rename(&temp, &target)
                .map_err(|second| format!("替换 manifest 失败: {first}; {second}"))?;
        }
        Ok(serialized)
    })
    .await
    .map_err(|e| format!("写入 manifest 任务失败: {e}"))?
}

#[tauri::command]
async fn write_text_file_atomic(
    path: String,
    body: String,
    skip_sync: Option<bool>,
    skip_backup: Option<bool>,
) -> Result<(), String> {
    let skip_sync = skip_sync.unwrap_or(false);
    let skip_backup = skip_backup.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        write_atomic_bytes_opts(Path::new(&path), body.as_bytes(), skip_sync, skip_backup)
    })
    .await
    .map_err(|e| format!("原子写文本任务失败: {e}"))?
}

#[tauri::command]
async fn write_bytes_file_atomic(request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let file_path = request
        .headers()
        .get("x-file-path")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string())
        .ok_or_else(|| "缺少 x-file-path 请求头".to_string())?;
    let file_path = urlencoding::decode(&file_path)
        .map(|s| s.into_owned())
        .unwrap_or(file_path);
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("期望二进制请求体".to_string());
    };
    let owned_bytes = bytes.to_vec();
    tauri::async_runtime::spawn_blocking(move || {
        write_atomic_bytes(Path::new(&file_path), &owned_bytes)
    })
    .await
    .map_err(|e| format!("原子写二进制任务失败: {e}"))?
}

#[tauri::command]
async fn sha256_local_file(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || sha256_file(Path::new(&path)))
        .await
        .map_err(|e| format!("计算文件哈希任务失败: {e}"))?
}

fn normalize_cache_path_for_compare(path: &Path) -> String {
    path.to_string_lossy()
        .replace('/', "\\")
        .trim_end_matches(['\\', '/'])
        .to_lowercase()
}

fn is_drive_root_path(path: &Path) -> bool {
    match path.parent() {
        None => true,
        Some(parent) => parent == path || parent.as_os_str().is_empty(),
    }
}

fn cache_paths_overlap(a: &Path, b: &Path) -> bool {
    let na = normalize_cache_path_for_compare(a);
    let nb = normalize_cache_path_for_compare(b);
    if na.is_empty() || nb.is_empty() {
        return false;
    }
    na == nb || na.starts_with(&(nb.clone() + "\\")) || nb.starts_with(&(na + "\\"))
}

fn is_protected_cache_dir(path: &Path) -> bool {
    let protected: Vec<PathBuf> = if cfg!(windows) {
        [
            std::env::var_os("SystemRoot"),
            std::env::var_os("ProgramFiles"),
            std::env::var_os("ProgramFiles(x86)"),
            std::env::var_os("ProgramData"),
        ]
        .into_iter()
        .flatten()
        .map(PathBuf::from)
        .collect()
    } else {
        ["/System", "/usr", "/bin", "/etc", "/var"]
            .into_iter()
            .map(PathBuf::from)
            .collect()
    };
    protected.iter().any(|root| cache_paths_overlap(path, root))
}

fn looks_like_cache_root(path: &Path) -> bool {
    path.join(".initialized").is_file()
        || path.join("manifest.sqlite").is_file()
        || path.join("images").is_dir()
        || path.join("history").is_dir()
}

fn dir_is_empty(path: &Path) -> bool {
    let Ok(mut entries) = fs::read_dir(path) else {
        return true;
    };
    entries.next().is_none()
}

fn probe_cache_directory_writable(path: &Path) -> Result<(), String> {
    fs::create_dir_all(path).map_err(|e| format!("not_writable:{e}"))?;
    let probe = path.join(format!(
        ".qiaodoumayi-write-probe-{}-{}",
        std::process::id(),
        chrono::Utc::now().timestamp_millis()
    ));
    fs::write(&probe, b"ok").map_err(|e| format!("not_writable:{e}"))?;
    let renamed = probe.with_extension("renamed");
    let rename_ok = fs::rename(&probe, &renamed);
    let _ = fs::remove_file(&probe);
    let _ = fs::remove_file(&renamed);
    rename_ok.map_err(|e| format!("not_writable:{e}"))?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ValidateCacheDirectoryResult {
    ok: bool,
    error: Option<String>,
    exists: bool,
    empty: bool,
    looks_initialized: bool,
}

#[tauri::command]
async fn validate_cache_directory(
    path: String,
    current_path: Option<String>,
) -> Result<ValidateCacheDirectoryResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let trimmed = path.trim();
        let target = PathBuf::from(trimmed);
        let fail = |error: &str, exists: bool, empty: bool, looks: bool| ValidateCacheDirectoryResult {
            ok: false,
            error: Some(error.to_string()),
            exists,
            empty,
            looks_initialized: looks,
        };
        if trimmed.is_empty() || !(target.is_absolute()) {
            return Ok(fail("invalid_path", false, true, false));
        }
        if is_drive_root_path(&target) {
            return Ok(fail("drive_root", target.exists(), false, false));
        }
        if is_protected_cache_dir(&target) {
            return Ok(fail("protected_dir", target.exists(), false, false));
        }
        if let Ok(exe) = std::env::current_exe() {
            if let Some(install) = exe.parent() {
                if cache_paths_overlap(&target, install) {
                    return Ok(fail("app_install_dir", target.exists(), false, false));
                }
            }
        }
        if let Some(current) = current_path.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            if cache_paths_overlap(&target, Path::new(current)) {
                return Ok(fail("path_overlap", target.exists(), false, false));
            }
        }
        if cfg!(windows) && trimmed.len() > 259 {
            return Ok(fail("path_too_long", target.exists(), false, false));
        }
        if let Err(e) = probe_cache_directory_writable(&target) {
            let _ = e;
            return Ok(fail("not_writable", target.exists(), dir_is_empty(&target), looks_like_cache_root(&target)));
        }
        let exists = target.exists();
        let empty = dir_is_empty(&target);
        let looks = looks_like_cache_root(&target);
        if exists && !empty && !looks {
            return Ok(fail("destination_not_empty", true, false, false));
        }
        Ok(ValidateCacheDirectoryResult {
            ok: true,
            error: None,
            exists,
            empty,
            looks_initialized: looks,
        })
    })
    .await
    .map_err(|e| format!("校验任务失败: {e}"))?
}

/// 已在使用的缓存目录只探测能否写入，不套用「新目录不能非空」规则。
#[tauri::command]
async fn probe_cache_writable(path: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let trimmed = path.trim();
        let target = PathBuf::from(trimmed);
        if trimmed.is_empty() || !target.is_absolute() {
            return Ok(false);
        }
        Ok(probe_cache_directory_writable(&target).is_ok())
    })
    .await
    .map_err(|e| format!("写入探测失败: {e}"))?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MigrateCacheDirectoryResult {
    copied: u64,
    skipped: u64,
    conflicts: u64,
    source_preserved: bool,
}

fn copy_cache_tree(source: &Path, target: &Path, rel: &Path, stats: &mut (u64, u64, u64)) -> Result<(), String> {
    let from = source.join(rel);
    let to = target.join(rel);
    let meta = fs::metadata(&from).map_err(|e| format!("migration_failed:{e}"))?;
    if meta.is_dir() {
        fs::create_dir_all(&to).map_err(|e| format!("migration_failed:{e}"))?;
        let entries = fs::read_dir(&from).map_err(|e| format!("migration_failed:{e}"))?;
        let mut n = 0u32;
        for entry in entries.flatten() {
            let name = entry.file_name();
            if name.to_string_lossy().starts_with(".qiaodoumayi-write-probe") {
                continue;
            }
            copy_cache_tree(source, target, &rel.join(name), stats)?;
            n += 1;
            if n % 256 == 0 {
                std::thread::yield_now();
            }
        }
        return Ok(());
    }
    if to.exists() {
        let dest_len = fs::metadata(&to).map(|m| m.len()).unwrap_or(0);
        if dest_len == meta.len() {
            stats.1 += 1;
        } else {
            stats.2 += 1;
        }
        return Ok(());
    }
    if let Some(parent) = to.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("migration_failed:{e}"))?;
    }
    match fs::copy(&from, &to) {
        Ok(_) => stats.0 += 1,
        Err(e) if matches!(e.raw_os_error(), Some(28) | Some(112))
            || e.to_string().to_lowercase().contains("no space") =>
        {
            return Err("insufficient_space".to_string());
        }
        Err(e) => return Err(format!("migration_failed:{e}")),
    }
    Ok(())
}

#[tauri::command]
async fn migrate_cache_directory(
    source: String,
    target: String,
) -> Result<MigrateCacheDirectoryResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let source = PathBuf::from(source.trim());
        let target = PathBuf::from(target.trim());
        if !source.exists() {
            return Err("configured_location_unavailable".to_string());
        }
        probe_cache_directory_writable(&target).map_err(|_| "not_writable".to_string())?;
        let mut stats = (0u64, 0u64, 0u64);
        copy_cache_tree(&source, &target, Path::new(""), &mut stats)?;
        let marker = target.join(".initialized");
        if !marker.exists() {
            let body = serde_json::json!({
                "version": 1,
                "createdAt": chrono::Utc::now().to_rfc3339(),
                "migratedFrom": source.to_string_lossy(),
            });
            let _ = fs::write(marker, body.to_string());
        }
        Ok(MigrateCacheDirectoryResult {
            copied: stats.0,
            skipped: stats.1,
            conflicts: stats.2,
            source_preserved: true,
        })
    })
    .await
    .map_err(|e| format!("迁移任务失败: {e}"))?
}

fn directory_size_and_count(path: &Path) -> (u64, u64) {
    let mut total = 0u64;
    let mut count = 0u64;
    let Ok(entries) = fs::read_dir(path) else {
        return (0, 0);
    };
    for entry in entries.flatten() {
        let child = entry.path();
        match entry.metadata() {
            Ok(meta) if meta.is_dir() => {
                let (size, files) = directory_size_and_count(&child);
                total = total.saturating_add(size);
                count = count.saturating_add(files);
            }
            Ok(meta) if meta.is_file() => {
                total = total.saturating_add(meta.len());
                count = count.saturating_add(1);
            }
            _ => {}
        }
    }
    (total, count)
}

#[tauri::command]
async fn get_cache_disk_usage(path: String) -> Result<serde_json::Value, String> {
    let root = PathBuf::from(path);
    tauri::async_runtime::spawn_blocking(move || {
        if !root.exists() {
            return Err("缓存目录不存在".to_string());
        }
        let (total_size, file_count) = directory_size_and_count(&root);
        let disks = sysinfo::Disks::new_with_refreshed_list();
        let canonical = root.canonicalize().unwrap_or(root.clone());
        let mut free_bytes = 0u64;
        let mut disk_total_bytes = 0u64;
        let mut best_mount_len = 0usize;
        for disk in disks.list() {
            let mount = disk.mount_point();
            if canonical.starts_with(mount) {
                let len = mount.as_os_str().len();
                if len >= best_mount_len {
                    best_mount_len = len;
                    free_bytes = disk.available_space();
                    disk_total_bytes = disk.total_space();
                }
            }
        }
        let reserve_bytes = 10u64 * 1024 * 1024 * 1024;
        Ok(serde_json::json!({
            "totalSize": total_size,
            "fileCount": file_count,
            "freeBytes": free_bytes,
            "diskTotalBytes": disk_total_bytes,
            "reserveBytes": reserve_bytes,
            "lowSpace": free_bytes > 0 && free_bytes < reserve_bytes,
        }))
    })
    .await
    .map_err(|e| format!("缓存统计任务失败: {e}"))?
}

/// [突破4GB限制方案] 获取系统内存信息
/// 返回系统总内存和可用内存，不受 JavaScript 堆限制
#[tauri::command]
async fn get_system_memory_info() -> Result<serde_json::Value, String> {
    use sysinfo::System;

    let mut sys = System::new_all();
    sys.refresh_memory();

    let total_memory_kb = sys.total_memory();
    if total_memory_kb == 0 {
        return Ok(serde_json::json!({
            "total_memory_gb": 0.0,
            "available_memory_mb": 0.0,
            "platform": std::env::consts::OS,
            "message": "无法获取内存信息"
        }));
    }

    // sysinfo 0.30 返回字节；变量名沿用旧字段以免破坏前端。
    let total_memory_gb = total_memory_kb as f64 / 1024.0 / 1024.0 / 1024.0;
    let available_memory_mb = sys.available_memory() as f64 / 1024.0 / 1024.0;

    Ok(serde_json::json!({
        "total_memory_gb": total_memory_gb,
        "available_memory_mb": available_memory_mb,
        "platform": std::env::consts::OS,
        "message": format!("系统总内存: {:.2} GB", total_memory_gb)
    }))
}

/// [多节点素材优化] Rust 后端缓存：存储大内容，不占用 JavaScript 堆
#[tauri::command]
fn rust_cache_set(
    state: tauri::State<'_, BackendCache>,
    id: String,
    value: String,
) -> Result<(), String> {
    let mut cache = state.0.lock().map_err(|e| e.to_string())?;
    cache.insert(id, value);
    Ok(())
}

/// [多节点素材优化] Rust 后端缓存：获取
#[tauri::command]
fn rust_cache_get(
    state: tauri::State<'_, BackendCache>,
    id: String,
) -> Result<Option<String>, String> {
    let cache = state.0.lock().map_err(|e| e.to_string())?;
    Ok(cache.get(&id).cloned())
}

/// [多节点素材优化] Rust 后端缓存：是否存在
#[tauri::command]
fn rust_cache_has(state: tauri::State<'_, BackendCache>, id: String) -> Result<bool, String> {
    let cache = state.0.lock().map_err(|e| e.to_string())?;
    Ok(cache.contains_key(&id))
}

/// [多节点素材优化] Rust 后端缓存：删除
#[tauri::command]
fn rust_cache_remove(state: tauri::State<'_, BackendCache>, id: String) -> Result<bool, String> {
    let mut cache = state.0.lock().map_err(|e| e.to_string())?;
    Ok(cache.remove(&id).is_some())
}

/// 在系统文件管理器中打开指定路径：目录直接打开；文件则定位选中（Windows `/select`、macOS `open -R`）。
#[tauri::command]
fn open_folder_in_explorer(path: String) -> Result<(), String> {
    use std::process::Command;
    let path = path.trim();
    if path.is_empty() {
        return Err("路径不能为空".to_string());
    }
    let path_buf = PathBuf::from(path);
    if !path_buf.exists() {
        return Err(format!("路径不存在: {}", path));
    }
    let is_file = path_buf.is_file();
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let mut cmd = Command::new("explorer");
        if is_file {
            cmd.raw_arg(format!("/select,{}", path.replace('/', "\\")));
        } else {
            cmd.arg(path.replace('/', "\\"));
        }
        cmd.spawn().map_err(|e| format!("无法打开文件夹: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        let mut cmd = Command::new("open");
        if is_file {
            cmd.args(["-R", path]);
        } else {
            cmd.arg(path);
        }
        cmd.spawn().map_err(|e| format!("无法打开文件夹: {}", e))?;
    }
    #[cfg(target_os = "linux")]
    {
        let target = if is_file {
            path_buf
                .parent()
                .map(|p| p.to_string_lossy().into_owned())
                .unwrap_or_else(|| path.to_string())
        } else {
            path.to_string()
        };
        Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map_err(|e| format!("无法打开文件夹: {}", e))?;
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        return Err("当前系统不支持打开文件夹".to_string());
    }
    Ok(())
}

/// [多节点素材优化] Rust 后端缓存：清空
#[tauri::command]
fn rust_cache_clear(state: tauri::State<'_, BackendCache>) -> Result<(), String> {
    let mut cache = state.0.lock().map_err(|e| e.to_string())?;
    cache.clear();
    Ok(())
}

/// 导入分类项目从文件夹结构
///
/// 参数：
/// - path: 导入源文件夹路径
/// - stream_assets: 为 true 时不把资源内联进 JSON，返回 asset_files 列表由前端按需写入缓存（避免大字符串 RangeError）
///
/// 返回：
/// - data: 项目 JSON（stream_assets 为 true 时仍为 @asset:id 引用）
/// - asset_files: 仅当 stream_assets 为 true 时有值，[{ id, fileName }]
/// - failures: 错误列表
#[tauri::command]
/// `skip_checksum=true` 时跳过 checksums.txt 全量校验（交互导入加速）
async fn import_categorized_project(
    app: tauri::AppHandle,
    path: String,
    stream_assets: Option<bool>,
    skip_checksum: Option<bool>,
) -> Result<serde_json::Value, String> {
    let target = PathBuf::from(&path);
    let mut failures = Vec::new();

    emit_progress(&app, "scan", 5.0, "检测项目文件", None);

    // 检查必要文件
    let data_path = target.join("project.data.json");
    if !data_path.exists() {
        return Err("缺少 project.data.json 文件".to_string());
    }

    emit_progress(&app, "structure", 20.0, "读取项目数据", None);

    // 读取项目数据
    let content = fs::read_to_string(&data_path).map_err(|e| format!("读取数据文件失败: {e}"))?;
    let mut project_json: serde_json::Value =
        serde_json::from_str(&content).map_err(|e| format!("解析数据文件失败: {e}"))?;

    // 读取 meta（可选）
    let meta_path = target.join("project.meta.json");
    if meta_path.exists() {
        emit_progress(&app, "checksum", 30.0, "校验文件完整性", None);
        if let Ok(meta_str) = fs::read_to_string(&meta_path) {
            if let Ok(_meta_val) = serde_json::from_str::<serde_json::Value>(&meta_str) {
                log::info!("Loaded project meta from {}", meta_path.display());
            }
        }
    }

    // 校验文件（可选）；交互导入默认可跳过以对齐项目管理打开速度
    let checksum_path = target.join("checksums.txt");
    let skip_checksum = skip_checksum.unwrap_or(false);
    if !skip_checksum && checksum_path.exists() {
        if let Ok(checksum_content) = fs::read_to_string(&checksum_path) {
            let mut checked_count = 0;
            for line in checksum_content.lines() {
                let mut parts = line.split_whitespace();
                if let (Some(name), Some(hash)) = (parts.next(), parts.next()) {
                    let real_path = target.join(name);
                    if real_path.exists() {
                        match sha256_file(&real_path) {
                            Ok(calc) => {
                                if calc != hash {
                                    failures.push(format!("校验失败: {}", name));
                                } else {
                                    checked_count += 1;
                                }
                            }
                            Err(e) => {
                                failures.push(format!("校验错误 {}: {}", name, e));
                            }
                        }
                    } else {
                        failures.push(format!("缺失文件: {}", name));
                    }
                }
            }
            if checked_count > 0 {
                emit_progress(
                    &app,
                    "checksum",
                    40.0,
                    &format!("已校验 {} 个文件", checked_count),
                    None,
                );
            }
        }
    } else if skip_checksum {
        emit_progress(&app, "checksum", 35.0, "跳过校验（加速导入）", None);
    }

    // 加载资源文件（stream_assets 为 true 时只收集列表，不内联 base64）
    let stream = stream_assets.unwrap_or(false);
    emit_progress(
        &app,
        "assets",
        50.0,
        if stream {
            "扫描资源文件"
        } else {
            "加载资源文件"
        },
        None,
    );
    let assets_dir = target.join("assets");
    let mut asset_count = 0;
    let mut asset_files: Vec<serde_json::Value> = Vec::new();

    if assets_dir.exists() {
        if let Ok(entries) = fs::read_dir(&assets_dir) {
            for entry in entries.flatten() {
                if let Ok(file_type) = entry.file_type() {
                    if file_type.is_file() {
                        let file_path = entry.path();
                        let file_name = entry.file_name().to_string_lossy().to_string();
                        // 必须用「最后一个点」分割扩展名；split('.').next() 会把含点的 assetId（如 a.b_c）截断错配 @asset: 引用
                        let asset_id = file_name
                            .rsplit_once('.')
                            .map(|(stem, _)| stem.to_string())
                            .unwrap_or_else(|| file_name.clone());

                        if stream {
                            asset_files
                                .push(serde_json::json!({ "id": asset_id, "fileName": file_name }));
                            asset_count += 1;
                            continue;
                        }

                        match fs::read(&file_path) {
                            Ok(bytes) => {
                                let base64_data =
                                    base64::engine::general_purpose::STANDARD.encode(&bytes);
                                let lower_name = file_name.to_ascii_lowercase();
                                let mime = if lower_name.ends_with(".jpg")
                                    || lower_name.ends_with(".jpeg")
                                {
                                    "image/jpeg"
                                } else if lower_name.ends_with(".png") {
                                    "image/png"
                                } else if lower_name.ends_with(".gif") {
                                    "image/gif"
                                } else if lower_name.ends_with(".webp") {
                                    "image/webp"
                                } else if lower_name.ends_with(".mp4") {
                                    "video/mp4"
                                } else if lower_name.ends_with(".webm") {
                                    "video/webm"
                                } else if lower_name.ends_with(".mov") {
                                    "video/quicktime"
                                } else if lower_name.ends_with(".avi") {
                                    "video/x-msvideo"
                                } else if lower_name.ends_with(".mkv") {
                                    "video/x-matroska"
                                } else {
                                    "application/octet-stream"
                                };

                                let data_url = format!("data:{};base64,{}", mime, base64_data);
                                replace_asset_reference(&mut project_json, &asset_id, &data_url);
                                asset_count += 1;
                            }
                            Err(e) => {
                                failures.push(format!("读取资源文件失败 {}: {}", file_name, e));
                            }
                        }
                    }
                }
            }
        }
    }

    emit_progress(
        &app,
        "assets",
        80.0,
        &format!(
            "{} {} 个资源文件",
            if stream { "已扫描" } else { "已加载" },
            asset_count
        ),
        None,
    );

    emit_progress(&app, "finalize", 100.0, "导入完成", Some(&failures));

    let mut out = serde_json::json!({
        "data": project_json,
        "assets": {},
        "failures": failures
    });
    if stream {
        out["asset_files"] = serde_json::json!(asset_files);
    }
    Ok(out)
}

/// 递归查找并替换 @asset: 引用为 Base64 data URL
fn replace_asset_reference(value: &mut serde_json::Value, asset_id: &str, data_url: &str) {
    match value {
        serde_json::Value::String(s) => {
            if s.starts_with("@asset:") {
                let ref_id = s.strip_prefix("@asset:").unwrap_or("");
                if ref_id == asset_id {
                    *s = data_url.to_string();
                }
            }
        }
        serde_json::Value::Object(map) => {
            for v in map.values_mut() {
                replace_asset_reference(v, asset_id, data_url);
            }
        }
        serde_json::Value::Array(arr) => {
            for v in arr.iter_mut() {
                replace_asset_reference(v, asset_id, data_url);
            }
        }
        _ => {}
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // [CRITICAL] WebView2/WebKit 启动参数已在 src/main.rs（Windows）按"低端机不崩"策略设置：
    //   --max-old-space-size=4096 + 默认并发 GC + --expose-gc + --max-decoded-image-size-mb=512
    // 此处只为非 Windows 平台补充必要的 V8 标志，不再覆盖 Windows 设置。
    //
    // 历史教训：之前在此处覆盖 Windows 的 WEBVIEW2_ADDITIONAL_BROWSER_ARGS 时附带了
    //   --single-threaded-gc / --no-concurrent-marking / --no-concurrent-sweeping /
    //   --no-incremental-marking / --gc-interval=100 / --max-semi-space-size=1024
    // 这些标志在低端 CPU（4 核及以下）上会把每次 GC 暂停推到 1-3 秒，
    // 用户表现为"画布瞬间白屏/黑屏"。V8 默认的并发增量 GC 才是低端机的正解。

    #[cfg(target_os = "macos")]
    {
        // Mac 走 WKWebView (JavaScriptCore)，无对应 WebView2 启动参数：
        //  - WEBKIT_ADDITIONAL_BROWSER_ARGS 是 WebKitGTK / Linux 的接口，WKWebView 不读
        //  - JSC 自管堆，没有用户可调的 --max-old-space-size 之类 flag
        //  - JSC 的 GC 默认就是并发的，不存在 Windows 上 single-threaded-gc 卡死问题
        //  - Mac 是 unified memory，CPU/GPU 共享物理内存，不需要 --max-decoded-image-size-mb
        // 所以这里什么都不做，所有自适应优化交给前端 deviceTier 判断。
        log::info!("[Memory] macOS: using WKWebView/JSC defaults (no V8 flags applicable)");
    }

    #[cfg(target_os = "linux")]
    {
        // Linux 通常用 WebKitGTK，参数支持有限；保守只设上限与 expose-gc
        std::env::set_var(
      "WEBVIEW2_ADDITIONAL_BROWSER_ARGS",
      "--js-flags=\"--max-old-space-size=4096 --max-semi-space-size=64 --expose-gc\" --max-decoded-image-size-mb=512"
    );
        log::info!(
            "[Memory] Linux WebView: max-old-space-size=4096MB with concurrent GC (default)"
        );
    }

    // Windows：不在此处覆盖 main.rs 的设置，让其保持"低端机友好"配置
    #[cfg(target_os = "windows")]
    {
        log::info!("[Memory] Windows WebView2 args set in main.rs: max-old-space-size=4096MB, concurrent GC enabled");
    }

    let builder = tauri::Builder::default();
    // 单实例检查必须先于其他插件、窗口和后台服务；重复启动只恢复已有窗口。
    #[cfg(windows)]
    let builder = builder.plugin(system_tray::single_instance_plugin());
    builder
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_notification::init())
    .plugin(tauri_plugin_opener::Builder::new().open_js_links_on_click(false).build())
    .plugin(tauri_plugin_http::init())
    .plugin(
      tauri_plugin_log::Builder::default()
        .level(log::LevelFilter::Info)
        .build(),
    )
    .manage(LocalServerState::new())
    .manage(ProxyServerState::new())
    .manage(BackendCache(Mutex::new(HashMap::new())))
    .manage(history_db::HistoryDbState(Mutex::new(None)))
    .manage(chat_db::ChatDbState(Mutex::new(None)))
    .manage(project_memory_db::ProjectMemoryDbState(Mutex::new(None)))
    .manage(browser_bookmarks_db::BrowserBookmarksDbState(Mutex::new(None)))
    .manage(production_state_db::ProductionStateDbState(Mutex::new(None)))
    .manage(manifest_db::ManifestDbState(std::sync::Arc::new(Mutex::new(None))))
    .manage(oss_index_db::OssIndexDbState(Mutex::new(None)))
    .manage(workspace_browser::WorkspaceBrowserState::default())
    .manage(local_models::LocalModelsState::default())
    .manage(material_search::MaterialSearchState::default())
    .invoke_handler(tauri::generate_handler![
      material_search::material_search_status,
      material_search::install::material_search_install,
      material_search::install::material_search_install_status,
      material_search::install::material_search_install_cancel,
      material_search::material_search_index,
      material_search::material_search_prune,
      material_search::material_search_query,
      material_search::material_search_release,
      local_models::local_models_status,
      local_models::image_upscale_install::image_upscale_install,
      local_models::image_upscale_install::image_upscale_install_status,
      local_models::image_upscale_install::image_upscale_install_cancel,
      local_models::see_through_install::see_through_install,
      local_models::see_through_install::see_through_install_status,
      local_models::see_through_install::see_through_install_cancel,
      local_models::image_wash_install::image_wash_install,
      local_models::image_wash_install::image_wash_install_status,
      local_models::image_wash_install::image_wash_install_cancel,
      local_models::llm::local_llm_status,
      local_models::llm::local_llm_configure,
      local_models::llm::local_llm_start,
      local_models::llm::local_llm_stop,
      local_models::local_models_configure,
      local_models::image_models::local_models_configure_images,
      local_models::local_models_start,
      local_models::local_models_stop,
      local_models::local_models_generate,
      local_models::local_models_cancel,
      task_notification::show_task_completion_notification,
      download_file_bypass_cors,
      media_transfer::probe_remote_media_prefix,
      media_download::media_download_health,
      media_download::media_download_parse,
      media_download::media_download_create,
      media_download::media_download_cancel,
      file_convert::file_convert_request,
      file_convert::file_convert_status,
      file_convert::file_convert_cancel,
      psd_ui::psd_ui_run,
      psd_ui::psd_ui_read_state,
      psd_ui::psd_ui_save_config,
      psd_ui::psd_ui_export,
      sketch_ui::sketch_ui_job,
      sketch_ui::sketch_ui_agent,
      sketch_ui::sketch_ui_cancel,
      psd_workbench::psd_workbench,
      localhost_system_proxy_enabled,
      local_asset_download::download_url_to_local_asset,
      local_asset_download::register_local_cache_asset_scope,
      local_asset_download::allow_asset_protocol_directory,
      local_asset_download::write_data_url_to_local_asset,
      local_asset_download::write_local_asset_image_preview,
      local_asset_download::split_local_asset_image_2x2,
      local_asset_download::crop_local_asset_image_regions,
      local_asset_download::crop_image_regions_temp,
      local_asset_download::cleanup_crop_work_dir,
      local_asset_download::write_local_asset_video_preview,
      local_asset_download::extract_remote_video_poster_jpeg,
      video_timeline_export::export_video_timeline,
      video_timeline_export::cancel_video_timeline_export,
      video_timeline_export::cleanup_video_timeline_export_temp_dir,
      video_timeline_export::ffmpeg_crop_video,
      video_timeline_export::ffmpeg_trim_video,
      video_timeline_export::ffmpeg_reverse_video,
      video_timeline_export::ffmpeg_extract_audio,
      video_timeline_export::ffmpeg_compress_video,
      video_timeline_export::ffmpeg_lut_video,
      fetch_remote_image_base64,
      check_eagle_available,
      proxy_fetch,
      proxy_fetch_raw,
      http_clients::get_http_mode,
      http_clients::diagnose_gateway_dns,
      http_clients::set_http_mode,
      http_clients::get_outbound_proxy_config,
      http_clients::set_outbound_proxy_config,
      http_clients::test_google_outbound_proxy,
      proxy_fetch_json,
      openai_image_hosting::proxy_openai_image_to_host,
      oss_put_object,
      oss_put_object_bytes,
      oss_put_object_from_url,
      cloudinary_upload,
      cloudinary_admin_request,
      qiniu_put_object,
      qiniu_put_object_from_url,
      qiniu_get_object,
      qiniu_get_object_auth,
      qiniu_get_object_bucket,
      qiniu_delete_object,
      qiniu_list_objects,
      oss_list_objects,
      oss_get_object,
      oss_delete_object,
      s3_path::s3_put_object,
      s3_path::s3_put_object_bytes,
      s3_put_object_from_url,
      s3_path::s3_get_object,
      s3_path::s3_delete_object,
      s3_path::s3_list_objects,
      proxy_dashscope_request,
      export_project,
      import_project,
      import_legacy_json,
      write_file_chunked,
      get_export_temp_file_path,
      get_export_temp_dir,
      ffmpeg_encode_png_sequence_to_mp4,
      write_base64_to_file,
      write_base64_to_files_batch,
      export_categorized_project,
      import_categorized_project,
      read_file_as_base64,
      read_file_bytes,
      fetch_remote_image_bytes,
      write_bytes_to_file,
      download_url_to_file_batch,
      copy_local_files_batch,
      process_large_data_rust,
      get_system_memory_info,
      get_cache_disk_usage,
      webview_cache_cleanup::webview_cache_status,
      webview_cache_cleanup::webview_cache_schedule_cleanup,
      storage_management::storage_scan_local,
      storage_management::storage_delete_local,
      storage_management::storage_cloud_page,
      storage_management::storage_cloud_preview,
      storage_management::storage_local_preview,
      storage_management::storage_delete_cloud,
      validate_cache_directory,
      probe_cache_writable,
      migrate_cache_directory,
      write_local_manifest_atomic,
      write_project_index_atomic,
      write_text_file_atomic,
      write_bytes_file_atomic,
      sha256_local_file,
      oss_disk_cache::oss_l2_cache_lookup,
      oss_disk_cache::oss_l2_cache_lookup_batch,
      oss_disk_cache::oss_l2_cache_invalidate,
      oss_disk_cache::oss_l2_cache_put_bytes,
      oss_disk_cache::oss_l2_cache_fetch_to_disk,
      open_folder_in_explorer,
      rust_cache_set,
      rust_cache_get,
      rust_cache_has,
      rust_cache_remove,
      rust_cache_clear,
      local_server::start_local_server,
      local_server::stop_local_server,
      local_server::check_local_server_status,
      local_server::ping_local_server,
      proxy_server::start_proxy_server,
      proxy_server::stop_proxy_server,
      proxy_server::get_proxy_server_status,
      proxy_server::proxy_api_request,
      quit_app,
      system_tray::system_tray_available,
      system_tray::hide_to_system_tray,
      system_tray::sync_system_tray,
      system_tray::system_tray_snapshot,
      system_tray::system_tray_action,
      system_tray::dismiss_system_tray,
      ensure_builtin_proxy,
      ensure_seedance_ark_proxy,
      ensure_jimeng_super_res_proxy,
      ensure_jimeng_cli_proxy,
      ensure_builtin_local_receiver,
      ensure_extension_bridge,
      get_local_bridge_info,
      reset_local_bridge_token,
      production_api_gateway_configure,
      canvas_external_reply,
      canvas_mcp_launch_info,
      canvas_mcp_client_setup,
      production_api_gateway_sync_state,
      production_webhook_deliver,
      qdm_cli::run_qiaodoumay_cli,
      photoshop_connector::photoshop_connector,
      photoshop_connector::illustrator_connector,
      photoshop_connector::indesign_connector,
      cli_connector::aftereffects_connector,
      bridge_connector::blender_connector,
      cli_connector::houdini_connector,
      bridge_connector::maya_connector,
      bridge_connector::unity_connector,
      bridge_connector::unreal_connector,
      figma_connector::figma_connector,
      local_skill_command::run_local_skill_command,
      document_preview::convert_document_preview,
      local_skill_command::cancel_local_skill_command,
      win_bash::run_win_bash,
      win_bash::cancel_win_bash,
      win_bash::close_win_bash,
      qdm_cli::run_codex_image_generation,
      codex_chat::run_codex_chat,
      codex_chat::cancel_codex_chat,
      codex_chat::respond_codex_chat_tool,
      history_db::history_db_open,
      history_db::history_db_status,
      history_db::history_db_get_meta,
      history_db::history_db_set_meta,
      history_db::history_db_upsert,
      history_db::history_db_query_page,
      history_db::history_db_register_sketch_source,
      history_db::history_db_sketch_page,
      history_db::history_db_clear_sketch_images,
      history_db::history_db_get_by_id,
      history_db::history_db_get_prompt,
      history_db::history_db_delete_ids,
      history_db::history_db_add_deleted_ids,
      history_db::history_db_add_deleted_urls,
      history_db::history_db_remove_deleted_ids,
      history_db::history_db_remove_deleted_urls,
      history_db::history_db_list_deleted_ids,
      history_db::history_db_list_deleted_urls,
      history_db::history_db_upsert_prompts,
      history_db::history_db_is_deleted_id,
      history_db::history_db_reconcile_live_tombstones,
      history_db::history_db_clear_storage_mode,
      history_db::history_db_delete_failed_by_mode,
      history_db::history_db_path_exists,
      chat_db::chat_db_open,
      chat_db::chat_db_status,
      chat_db::chat_db_get_meta,
      chat_db::chat_db_set_meta,
      chat_db::chat_db_upsert_sessions,
      chat_db::chat_db_replace_all_sessions,
      chat_db::chat_db_list_sessions,
      chat_db::chat_db_get_session_messages,
      chat_db::chat_db_load_session_context,
      chat_db::chat_db_load_all_sessions,
      chat_db::chat_db_delete_sessions,
      chat_db::chat_db_sync_session_ids,
      chat_db::chat_db_path_exists,
      project_memory_db::project_memory_db_open,
      project_memory_db::project_memory_db_get_state,
      project_memory_db::project_memory_db_set_state,
      project_memory_db::project_memory_db_record_usage,
      browser_bookmarks_db::browser_bookmarks_db_open,
      browser_bookmarks_db::browser_bookmarks_db_get,
      browser_bookmarks_db::browser_bookmarks_db_set,
      production_state_db::production_state_db_open,
      production_state_db::production_state_db_get,
      production_state_db::production_state_db_get_all,
      production_state_db::production_state_db_set,
      manifest_db::manifest_db_open,
      manifest_db::manifest_db_status,
      manifest_db::manifest_db_get_meta,
      manifest_db::manifest_db_set_meta,
      manifest_db::manifest_db_upsert_assets,
      manifest_db::manifest_db_delete_ids,
      manifest_db::manifest_db_apply_snapshot,
      manifest_db::manifest_db_load_snapshot,
      manifest_db::manifest_db_get_asset,
      manifest_db::manifest_db_find_by_content_hash,
      manifest_db::manifest_db_path_exists,
      manifest_db::manifest_db_paths_exist,
      oss_index_db::oss_index_db_open,
      oss_index_db::oss_index_db_status,
      oss_index_db::oss_index_db_get_meta,
      oss_index_db::oss_index_db_set_meta,
      oss_index_db::oss_index_db_dedup_upsert,
      oss_index_db::oss_index_db_dedup_get,
      oss_index_db::oss_index_db_dedup_lookup_by_display,
      oss_index_db::oss_index_db_dedup_load_scope,
      oss_index_db::oss_index_db_dedup_delete,
      oss_index_db::oss_index_db_material_upsert,
      oss_index_db::oss_index_db_material_get,
      oss_index_db::oss_index_db_material_lookup_by_display,
      oss_index_db::oss_index_db_material_load_kind,
      oss_index_db::oss_index_db_path_exists,
      production_trigger_runtime::production_trigger_runtime_sync,
      production_trigger_runtime::production_trigger_runtime_take_pending,
      production_trigger_runtime::production_trigger_runtime_renew,
      production_trigger_runtime::production_trigger_runtime_ack,
      production_trigger_runtime::production_trigger_runtime_run_now,
      xyq_account::xyq_account_login,
      openai_billing::openai_billing_login,
      openai_billing::openai_billing_status,
      openai_billing::openai_billing_extension_setup,
      openai_billing::openai_billing_logout,
      openai_billing::openai_billing_sync,
      google_billing::google_billing_login,
      google_billing::google_billing_status,
      google_billing::google_billing_extension_setup,
      google_billing::google_billing_logout,
      google_billing::google_billing_sync,
      xyq_account::xyq_account_status,
      xyq_account::xyq_account_logout,
      workspace_browser::workspace_browser_owned_tabs,
            workspace_browser::workspace_browser_create,
      workspace_browser::workspace_browser_navigate,
      workspace_browser::workspace_browser_set_bounds,
      workspace_browser::workspace_browser_show,
      workspace_browser::workspace_browser_hide,
      workspace_browser::workspace_browser_destroy,
      workspace_browser::workspace_browser_reload,
      workspace_browser::workspace_browser_back,
      workspace_browser::workspace_browser_forward,
      workspace_browser::workspace_browser_set_zoom,
      workspace_browser::workspace_browser_eval,
      workspace_browser::workspace_browser_evaluate,
      workspace_browser::workspace_browser_flow_download,
      workspace_browser::workspace_browser_flow_download_bytes,
      workspace_browser::workspace_browser_gemini_music_download,
      workspace_browser::workspace_browser_gemini_image_download,
      workspace_browser::workspace_browser_gemini_video_download,
      workspace_browser::workspace_browser_press,
      workspace_browser::workspace_browser_screenshot,
      workspace_browser::workspace_browser_import_chrome_bookmarks,
      workspace_browser::workspace_browser_clear_data,
      workspace_browser::workspace_browser_clear_cache,
      workspace_browser::workspace_browser_set_occlusion,
      force_devtools_gc
    ])
    .setup(|app| {
      http_clients::load_http_mode(app.handle());
      http_clients::load_outbound_proxy_config(app.handle());
      // 上次在设置里请求的 WebView2 缓存清理：必须在主窗口（WebView2）创建前执行。
      webview_cache_cleanup::run_pending(app.handle());

      // 本地 HTTP 服务均按功能懒启动；未使用对应功能时不监听 41600 / 9528-9531。
      // 47328：Chrome 扩展「发送到画布 / 拉 Skill」依赖本机桥（无法注入 WebView），启动时拉起。
      let local_bridge = match local_bridge::init_local_bridge(app.handle()) {
        Ok(state) => Arc::new(state),
        Err(e) => {
          log::warn!("[local_bridge] 初始化失败: {e}");
          Arc::new(local_bridge::LocalBridgeState {
            token: Arc::new(Mutex::new(String::new())),
            meta: Arc::new(Mutex::new(local_bridge::LocalBridgeMeta::default())),
          })
        }
      };
      app.manage(LocalBridgeManaged(Arc::clone(&local_bridge)));
      let extension_bridge_handle =
        extension_bridge::ExtensionBridgeHandle::new(app.handle().clone(), Arc::clone(&local_bridge));
      app.manage(ExtensionBridgeManaged(extension_bridge_handle));

      let production_trigger_state =
        production_trigger_runtime::ProductionTriggerRuntimeState::new(app.handle());
      app.manage(production_trigger_state.clone());
      production_trigger_runtime::start(app.handle().clone(), production_trigger_state);

      // Eagle 素材库：打包后使用独立代理（5.Eagle素材库代理），类似 Seedance 方舟代理，用户需先启动该代理
      // 开发环境仍用 Vite 代理 /api/eagle-proxy

      // 检查窗口是否已存在（热重载保护）
      if app.get_webview_window("main").is_none() {
        let builder = WebviewWindowBuilder::new(
          app, 
          "main", 
          WebviewUrl::App("index.html".into())
        );

        #[cfg(not(debug_assertions))]
        let builder = builder.initialization_script(
          r#"(function(){
  // Release 包仍屏蔽普通页面的原生菜单；仅放行带 data-native-context-menu="media" 的灯箱媒体
  //（另存为 / 复制图像等）。用 composedPath 兜底，避免 target 落在文本节点或变换子节点上误拦。
  function isNativeMediaContextMenu(e){
    try{
      var path=e.composedPath&&e.composedPath();
      if(path&&path.length){
        for(var i=0;i<path.length;i++){
          var n=path[i];
          if(n&&n.nodeType===1&&n.getAttribute&&n.getAttribute('data-native-context-menu')==='media'){
            return true;
          }
        }
      }
      var t=e.target;
      var el=t&&t.nodeType===1?t:(t&&t.parentElement);
      return !!(el&&el.closest&&el.closest('[data-native-context-menu="media"]'));
    }catch(_){
      return false;
    }
  }
  document.addEventListener('contextmenu',function(e){
    if(isNativeMediaContextMenu(e))return;
    e.preventDefault();
  },true);
  document.addEventListener('keydown',function(e){
    if(e.key==='F12'){e.preventDefault();return;}
    if(e.ctrlKey&&e.shiftKey&&['I','J','C'].indexOf(e.key)>=0){e.preventDefault();}
  },true);
})();"#,
        );
        
        // Windows 托盘创建成功后接管关闭为隐藏；托盘不可用的平台保留原关闭流程。
        // 前端关闭监听挂在 StudioRoot，首页尚未加载画布时也能处理明确退出。
        builder
          .title("Atelier 1.4")
          .inner_size(1280.0, 720.0)
          .min_inner_size(800.0, 600.0)  // 最小窗口尺寸
          .resizable(true)
          .fullscreen(false)
          .maximized(false)  // 启动时不最大化
          .decorations(false)  // 自绘标题栏，颜色与侧栏 .sketch-toolbar 对齐
          .theme(Some(tauri::Theme::Dark))  // 启动先用深色标题栏，前端再按应用主题同步
          .transparent(false)  // 窗口不透明
          .always_on_top(false)  // 不置顶
          .skip_taskbar(false)  // 在任务栏显示
          // [关键] 禁用 Tauri 处理程序，让 React 接管文件拖放
          .disable_drag_drop_handler()
          .scroll_bar_style(ScrollBarStyle::FluentOverlay)
          .build()?;
      }

      // tao 建窗时会把任务栏用的大图标清掉，只留标题栏小图标。Windows 10 任务栏
      // 读大图标，所以启动后按钮是空的，只剩底下那条运行标记。
      #[cfg(windows)]
      if let Some(window) = app.get_webview_window("main") {
        apply_taskbar_icon(&window);
        if let Ok(hwnd) = window.hwnd() {
          if let Err(error) = window_drag_cursor::install(hwnd) {
            log::warn!("[window_drag_cursor] 初始化失败: {error}");
          }
        }
      }

      #[cfg(target_os = "windows")]
      if let Err(error) = system_tray::setup(app) {
        log::warn!("[system_tray] 初始化失败: {error}");
      }

      // 窗口先创建，再探活/绑定 47328：避免 TCP probe 挡住 WebView 启动。
      // 端口被其他程序占用时只记日志。
      extension_bridge::start_in_background(&app.state::<ExtensionBridgeManaged>().0);
      
      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app, event| {
      if matches!(event, tauri::RunEvent::Exit) {
        local_models::shutdown(&app.state::<local_models::LocalModelsState>());
        win_bash::shutdown();
      }
    });
}

/// 从 tauri-build 写入的图标资源（32512 = icons/icon.ico）装上任务栏大图标和小图标。
#[cfg(windows)]
fn apply_taskbar_icon(window: &tauri::WebviewWindow) {
  use std::ffi::c_void;

  #[link(name = "user32")]
  extern "system" {
    fn GetSystemMetrics(index: i32) -> i32;
    fn LoadImageW(
      instance: *mut c_void,
      name: *const u16,
      kind: u32,
      width: i32,
      height: i32,
      flags: u32,
    ) -> *mut c_void;
    fn SendMessageW(hwnd: *mut c_void, msg: u32, wparam: usize, lparam: isize) -> isize;
  }
  #[link(name = "kernel32")]
  extern "system" {
    fn GetModuleHandleW(name: *const u16) -> *mut c_void;
  }

  const SM_CXICON: i32 = 11;
  const SM_CYICON: i32 = 12;
  const SM_CXSMICON: i32 = 49;
  const SM_CYSMICON: i32 = 50;
  const IMAGE_ICON: u32 = 1;
  const WM_SETICON: u32 = 0x0080;
  const ICON_SMALL: usize = 0;
  const ICON_BIG: usize = 1;
  const ICON_RESOURCE: usize = 32512;

  let Ok(hwnd) = window.hwnd() else {
    log::warn!("[window_icon] 主窗口句柄不可用");
    return;
  };
  unsafe {
    let module = GetModuleHandleW(std::ptr::null());
    if module.is_null() {
      log::warn!("[window_icon] 读不到程序模块");
      return;
    }
    let load = |width: i32, height: i32| {
      LoadImageW(module, ICON_RESOURCE as *const u16, IMAGE_ICON, width, height, 0)
    };
    let big = load(GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON));
    let small = load(GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON));
    if big.is_null() && small.is_null() {
      log::warn!("[window_icon] 图标资源 32512 加载失败");
      return;
    }
    let hwnd = hwnd.0 as *mut c_void;
    if !big.is_null() {
      SendMessageW(hwnd, WM_SETICON, ICON_BIG, big as isize);
    }
    if !small.is_null() {
      SendMessageW(hwnd, WM_SETICON, ICON_SMALL, small as isize);
    }
  }
}

/// WebView2 完整内存回收（等效 DevTools 拍快照 / 垃圾桶）。
///
/// 背景：前端 window.gc() 在 WebView2 上不可靠——旧签名 `gc(boolean)` 下对象参数
/// 会被静默当作 gc(true)=minor，或无参 gc 是 stub，老生代大字符串收不掉（用户实测
/// invoked 7 但 486MB 不降）。DevTools 拍快照走 CDP `HeapProfiler.collectGarbage`，
/// 是浏览器进程级完整回收。这里通过 WebView2 的 CallDevToolsProtocolMethod 触发
/// 同一个 CDP 方法，得到与 DevTools 拍快照完全一致的回收效果。
#[cfg(target_os = "windows")]
#[tauri::command]
fn force_devtools_gc(window: tauri::WebviewWindow) -> Result<bool, String> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2CallDevToolsProtocolMethodCompletedHandler;

    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let result = window.with_webview(move |webview| {
        let controller = webview.controller();
        let webview2: ICoreWebView2 = match unsafe { controller.CoreWebView2() } {
            Ok(w) => w,
            Err(e) => {
                let _ = tx.send(Err(format!("get CoreWebView2 failed: {e}")));
                return;
            }
        };
        let method = windows_core::w!("HeapProfiler.collectGarbage");
        let params = windows_core::w!("{}");

        // 完成回调才代表 collectGarbage 真正执行完；回调首参是 Result<(), Error>，
        // 据此上报真实失败原因（此前把结果吞掉，前端只能看到回退）。
        let tx_done = tx.clone();
        let handler: ICoreWebView2CallDevToolsProtocolMethodCompletedHandler =
            CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |hr, _result| {
                match hr {
                    Ok(()) => {
                        let _ = tx_done.send(Ok(()));
                    }
                    Err(e) => {
                        let _ =
                            tx_done.send(Err(format!("HeapProfiler.collectGarbage failed: {e:?}")));
                    }
                }
                Ok(())
            }))
            .into();

        // 调用发起成功时不立即回传，等上面的完成回调 send；发起失败则立刻报错。
        if let Err(e) = unsafe {
            webview2
                .CallDevToolsProtocolMethod(method, params, &handler)
                .map_err(|e| format!("CallDevToolsProtocolMethod failed: {e}"))
        } {
            let _ = tx.send(Err(e));
        }
    });
    if result.is_err() {
        return Err(String::from("force_devtools_gc: with_webview failed"));
    }
    // 部分 WebView2 版本上 CDP 完成回调一直不来；3s 足够判定不可用，
    // 前端会立即回退 window.gc 多轮（实测同样能压 900→500MB），避免清理被拖住。
    match rx.recv_timeout(std::time::Duration::from_secs(3)) {
        Ok(Ok(())) => Ok(true),
        Ok(Err(e)) => Err(e),
        Err(e) => Err(format!("force_devtools_gc: wait result timeout: {e}")),
    }
}

#[cfg(not(target_os = "windows"))]
#[tauri::command]
fn force_devtools_gc(_window: tauri::WebviewWindow) -> Result<bool, String> {
    // 非 Windows：由前端 window.gc 兜底
    Ok(false)
}
