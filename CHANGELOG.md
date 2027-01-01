# 更新日志（Changelog）

本文件记录 **Atelier Canvas** 开源仓库的重要功能更新与社区贡献。

---

## 2027-01-01 — 出站代理管理、Sand AI MAGI-2.5 与 Nano Banana 3 · Google 工具箱适配

### 新增功能

- **桌面端动态出站代理配置与 Google 一键出口测试**
  - 「设置 → 网络」新增**出站代理**配置卡片，支持**跟随系统代理**（自动动态跟随，无需重启）、**指定代理地址**（如 `http://127.0.0.1:7890`）与**直连**三种模式，实时生效。
  - 新增 **Google 官方 API 代理连通性一键测试**（`test_google_outbound_proxy`），可直接验证代理出口与地区是否受 Google 官方接口支持。
  - 底层由 Tauri Rust `http_clients.rs` / `builtin_proxy.rs` 统一管理客户端池与持久化配置。
- **新增 Sand AI MAGI-2.5（Soon 渠道全能参考视频模型）**
  - 接入 `sand-ai-magi-2.5`（`magi-2.5`），支持文生与全能参考（最多 50 张图片 / 10 段视频 / 10 段音频，4–30 秒整数时长，1080p 原生带声），同步打通画布节点、创作台、任务刷新与画布分享快照。
- **工具箱与角色拆件接入 `Nano Banana 3 · Google` 原生透明底**
  - **角色拆件 / Live2D 精细拆层**与**图像提取**新增 `Nano Banana 3 · Google`（`nb3-google`）模式，直连 Google 官方 `gemini-nano-banana-3` 输出原生透明 PNG 分层，支持单层二次对话拆图与补图。
  - **智能扩图 / 橡皮工具**与**涂鸦精灵（SpriteHop）**全面加入 Google 官方图像模型并启用原生透明底与硬蒙版支持。
  - **对话 Agent 偏好与生图指令**支持为 Nano Banana 3（Google 官方 / Fal）配置透明底（`nb3Background: 'transparent'`），并兼容 `gptImageBackground: 'transparent'` 回退映射。

### 修复与体验优化

- **官方图像模型路由隔离**：修复 Google / OpenAI / 阿里云官方图像模型在改图、扩图子流程中目录 ID 丢失或误落 Comfly Nano Banana 2 / 基础 Banana 适配器的问题；Google 官方扩图/改图自动使用 `x-goog-api-key`、跳过多余云图床中转并正确解析原生返回结果。
- **直接超分自回退**：Nano Banana 3 官方「直接超分」未外接参考图时，自动回退使用当前节点已有生成图作为超分原图。
- **地区受限友好提示与角色拆件优化**：当 Google 官方 API 返回 `User location is not supported` 时，给出明确的代理节点切换地区提示；同步优化角色拆件分析、电商分析与本地 Skill 请求重试策略。

---

## 2026-12-30 — Google 官方全模态直连 & 内置谷歌礼金显示

### 新增功能

- **Google 官方渠道全模态 API 直连（`generativelanguage.googleapis.com`）**
  - **独立 Google 渠道分组**：在绘画、视频与对话模型选择器中新增独立 `Google` 官方渠道，一键筛选并统一管理官方模型，不与第三方聚合网关串用密钥。
  - **对话与推理（10 款官方模型）**：接入 Gemini 4 Carbon / Neon / Helium / Hydrogen、Gemini 3.8 Flash / 3.5 Flash / 3.1 Pro / 3.1 Flash Lite 及 Gemma 4 31B / 26B MoE；原生支持 `x-goog-api-key`、多档思考强度（`thinkingLevel`）、Search Grounding 联网搜索、JSON 输出、原图内联及视频输入（超限自动走 Google Files API 上传）。
  - **图像生成与精修**：Nano Banana 3 / Nano Banana 2 等官方绘画模型支持视频参考输入、硬蒙版局部重绘（`BASE_IMAGE` + `MASK`）、SVG 分层导出、思考档位与透明背景设置；智能图层拆分面板同步适配 Google 官方 Key。
  - **视频生成（Omni 1.2 Flash & Veo 3.1 系列）**：
    - **Omni 1.2 Flash**：支持 Interactions API 异步任务提交与轮询、多参考图与 4K 输出；
    - **Veo 3.1 / Veo 3.1 Fast / Veo 3.1 Lite**：支持首尾帧、全能参考（`r2v`）、视频延长（`extend`）及官方流式二进制下载。
  - **一键同组同步 API Key**：在「设置 → 画布功能 → Google」中填入 Google AI Studio Key，可一键同步至全部 Google 官方模型并支持在线连通性检测。
- **内置 Google 礼金 / 赠金余额显示与同步**
  - **顶栏实时余额徽标**：新增 `GoogleBalanceBadge`，在画布顶部栏直观显示 Google Cloud / AI Studio 剩余赠金余额，支持隐私开关一键隐藏。
  - **三种同步方式**：支持桌面端内置登录读取、配套 Chrome 扩展（[`browser-extensions/google-balance/`](browser-extensions/google-balance/)，仅回传本机画布，不读取 Cookie/密码/API Key）自动同步，以及账单 CSV 导入。

### 社区共建与优化

- 合并开源后首个社区 PR [#1](https://github.com/zhengxinlan1995-code/Atelier-Canvas/pull/1)（感谢 [@fkxianzhou](https://github.com/fkxianzhou)）：彻底移除未使用的服务商预设与 401 KiB 冗余 `soullens.svg` 资源，减小前端构建产物体积，并修正预设描述文案。
- 清理 `src/features/apiAccess/README.md` 与注释中残留的旧内部参考说明。

---

## 2026-12-29 — Atelier Canvas v1.4.0 首次正式开源

- 基于 MIT 协议正式开源 **Atelier Canvas v1.4.0** 跨平台桌面创作工作室（Tauri 2 + React 18 + TypeScript + Three.js）。
- 开放无限节点画布、84 项图像/电商/空间/游戏创作工具箱、内置 PhotoCraft WASM 编辑器、3D 地形编辑器、Spine 动画实验室、灵感库与 Canvas MCP Server。
- 补全第三方开源项目 `@作者` 署名与许可声明（[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)）、赞助商致谢与界面实机展示。
