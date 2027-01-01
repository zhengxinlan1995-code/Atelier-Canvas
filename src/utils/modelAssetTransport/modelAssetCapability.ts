/**
 * 模型素材能力表：按仓库当前真实调用登记。
 * 不确定的 inputType 标 unknown，禁止猜测。
 *
 * 对照主路径：hooks/useGeneration/useGeneration.ts · services/imageGeneration.ts ·
 * utils/agentAliyunOssMedia.ts
 */

import type { ModelAssetCapability, ModelAssetInputType } from './types';
import { isReplicateModel } from '../replicate';
import { isKling45Aggregator, isKling45ComflyModel, KLING_45_RUNNINGHUB_ID } from '../kling45Fal';
import { getOpenRouterImageModel } from '../../config/openRouterImageModels';
import { getOpenRouterVideoModel } from '../../config/openRouterVideoModels';

const CAPABILITIES: ModelAssetCapability[] = [
    // ——— 本轮已迁移 ———
    {
        modelId: 'qwen-image-edit',
        label: 'Qwen Image Edit',
        inputType: 'multipart',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'POST /v1/images/edits FormData：model/prompt/image（同名多图）+ 可选 mask；全局 OSS 时可改 generations JSON 直链。Phase3-A 本地/非 OSS 走 prepareAssetForModel + multipartTransport。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (buildRequest qwen-image-edit)',
            'services/imageGeneration.ts (generateQwenImageEdit)',
        ],
        migratedPhase3A: true,
    },

    // ——— 图片：multipart（Phase3-B 已迁移） ———
    {
        modelId: 'flux-kontext',
        label: 'Flux Kontext',
        inputType: 'multipart',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            '默认异步：/v1/images/edits|generations?async=true；OSS 可 generations JSON；轮询 /v1/images/tasks。Phase3-B 本地走 prepare + appendReferenceImagesViaPrepare。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (flux-kontext)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'gpt-image',
        label: 'GPT Image 系列（含 1.5/2）',
        inputType: 'multipart',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            '图生图 edits multipart（prepare→materialize→可选正方形）；无 mask 的 generations JSON：OSS 直链或 Phase3 prepare 原图。shop.comfly.chat 有参考图时强制 edits multipart（网关不读 URL）。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (gpt-image*)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'qwen-image-3-fal',
        label: 'Qwen Image 3 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 alibaba/qwen-image-3/text-to-image，图生 /edit（image_urls 1–3）。image_size 为 square_hd 或 {width,height}（512–2048）。参考图经 resolveQwenImage3FalImageUrls（prepare / data URI）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isQwenImage3FalModel)',
            'utils/qwenImage3Fal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'minimax-h3-image-metaso',
        label: 'MiniMax H3 Image · 秘塔',
        inputType: 'url', supportsMultipleImages: true, supportsVideo: false, requiresPublicUrl: false,
        actualTransportNotes: '参考图最多 3 张；images[].image_url 支持公网 URL、Data URI 和秘塔 mm_file://。',
        codeLocations: ['config/metasoImage.ts', 'hooks/useGeneration/useGeneration.ts'],
    },
    {
        modelId: 'minimax-h3-image-fal',
        label: 'MiniMax H3 Image - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 minimax/h3-image/text-to-image，图生 /edit（image_urls 最多 16）。极速档 minimax/h3-image/highspeed/*。image_size 为 auto 或 {width,height}（面积 655360～20MP，比例 1:3～3:1）。文生可 enable_prompt_expansion。参考图经 resolveMiniMaxH3ImageFalImageUrls（prepare / data URI）。提示词 @1 / 图片1 转为 Image 1。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isMiniMaxH3ImageFalModel)',
            'utils/minimaxH3ImageFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'z-image-turbo-fal',
        label: 'Z-Image Turbo - Fal',
        inputType: 'url',
        supportsMultipleImages: false,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：仅文生 fal-ai/z-image/turbo。image_size 复用官方 Z-Image Turbo 比例像素。画布批量窗口 1/2/4/9，单次请求 num_images=1。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isZImageTurboFalModel)',
            'utils/zImageTurboFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'moss-image-fal',
        label: 'MOSS Image - Fal',
        inputType: 'url',
        supportsMultipleImages: false,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：仅文生 fal-ai/moss-image。image_size 为 square_hd 或 {width,height}（16 的倍数，512–2048）。画布批量窗口 1/2/4/9，单次请求 num_images=1。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isMossImageFalModel)',
            'utils/mossImageFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedream-5.0-lite-fal',
        label: 'Seedream 5.0 Lite - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedream/v5/lite/text-to-image，图生 /edit（image_urls 最多 10）。image_size 为 auto_2K/auto_3K 或 {width,height}（总像素 2560x1440～4096x4096）。参考图经 resolveSeedream50LiteFalImageUrls（prepare / data URI）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedream50LiteFalModel)',
            'utils/seedream50LiteFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedream-5.0-pro-fal',
        label: 'Seedream 5.0 Pro - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedream/v5/pro/text-to-image，图生 /edit（image_urls 最多 10）。image_size 为 auto_1K/auto_2K 或 {width,height}（总像素 1024x1024～2048x2048）。参考图经 resolveSeedream50ProFalImageUrls（prepare / data URI）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedream50ProFalModel)',
            'utils/seedream50ProFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedream-5.0-pro-us-fal',
        label: 'Seedream 5.0 Pro US - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedream/v5/pro/us/text-to-image，图生 /us/edit（image_urls 最多 10）。image_size 为 auto_1K/auto_2K 或 {width,height}（总像素 921600～4624220）。参考图经 resolveSeedream50ProFalImageUrls（prepare / data URI）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedream50ProFalModel)',
            'utils/seedream50ProFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedream-5.5-fal',
        label: 'Seedream 5.5 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedream/v5.5/text-to-image，图生 /edit（image_urls 最多 10）。image_size 为 auto_1K/auto_1.5K/auto_2K 或 {width,height}（总像素 921600～4624220）。output_format png，background auto。参考图经 resolveSeedream55FalImageUrls（prepare / data URI）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedream55FalModel)',
            'utils/seedream55Fal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'muse-image-fal',
        label: 'Muse-Image - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 meta/muse-image/text-to-image，图生 meta/muse-image/edit（image_urls 1–10）。参考图经 resolveMuseImageFalImageUrls（prepare / data URI）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isMuseImageFalModel)',
            'utils/museImageFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'mai-image-2.5-pro-fal',
        label: 'MAI Image 2.5 Pro - Fal',
        inputType: 'url',
        supportsMultipleImages: false,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 microsoft/mai-image-2.5-pro，图生 microsoft/mai-image-2.5-pro/edit（image_url 仅 1 张）。参考图经 resolveMaiImage25ProFalImageUrls（prepare / data URI）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isMaiImage25ProFalModel)',
            'utils/maiImage25ProFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'fibo-2-generate-fal',
        label: 'Fibo 2.0 - Fal',
        inputType: 'url',
        supportsMultipleImages: false,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：bria/fibo-2/generate。文生 prompt，可选 1 张 image_url（有参考图不发 style）。aspect_ratio 约 1MP。参考图经 resolveFibo2GenerateFalImageUrls。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isFibo2GenerateFalModel)',
            'utils/fibo2GenerateFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-v4-image-fal',
        label: 'Kling Image V4 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：kling/v4/text-to-image（文生）与 kling/v4/image-to-image（图生，1-10 张 image_urls）。2K/4K/8K，支持 single / series。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingV4ImageFalModel)',
            'utils/klingV4ImageFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-v4-long-image-fal',
        label: 'Kling V4 Long Image - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：kling/v4/long-image。webpage 可选 style_image_url / subject_image_url；ecommerce 需 1-3 张 image_urls。参考图经 resolveKlingV4LongImageFalImageUrls。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingV4LongImageFalModel)',
            'utils/klingV4LongImageFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'nano-banana',
        label: 'Nano Banana / Gemini 图像',
        inputType: 'multipart',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'Phase3-D：edits multipart 走 appendReferenceImagesViaPrepare；官方 Gemini generateContent / Grsai / processImageForAPI 均经 prepare。Fal 经 resolveGptImage2FalImageUrls prepare。OSS generations JSON 直链未改。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (nano-banana / nano-banana-2 / Gemini Image Official)',
            'utils/gptImage2Fal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-4.1-image',
        label: 'Grok Image',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            '默认异步：文生图 /v1/images/generations?async=true；图生图 edits multipart 或 OSS generations JSON；轮询 /v1/images/tasks。同步模式仍走 Chat Completions data URL。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (isGrokImageModel)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-4.2-image',
        label: 'Grok 4.2 Image',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes: '同 grok-4.1-image。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts'],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-imagine-image',
        label: 'Grok-Imagine',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'xAI 官方 model=grok-imagine-image；第三方网关 /v1/images/generations|edits；aspect_ratio / resolution(1k|2k)；多图编辑最多 3 张。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (isGrokImageModel)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-imagine-image-quality',
        label: 'Grok-Quality',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes: '同 grok-imagine-image，model=grok-imagine-image-quality。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts'],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-imagine-image-fal',
        label: 'Grok-Imagine - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 xai/grok-imagine-image，图生 /edit（image_urls≤3，num_images≤4）。UI 与官方 Imagine 相同：Auto/1K/2K、Grok 比例，无 quality 档。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isGrokImagineImageFalModel)',
            'utils/grokImagineImageFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-imagine-image-quality-fal',
        label: 'Grok-Quality - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 xai/grok-imagine-image/quality/text-to-image，图生 /quality/edit。UI 与官方 Quality / Imagine Pro 相同：Auto/1K/2K、Grok 比例。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isGrokImagineImageFalModel)',
            'utils/grokImagineImageFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-imagine-image-2.0',
        label: 'Grok-Imagine 2.0',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'xAI 官方 model=grok-imagine-image-2.0；Multi-ref≤5（images[{type,url}]）；单次输出 n≤10；第三方图生图走 /v1/images/generations JSON；支持 quality=low|medium。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (isGrokImageModel)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-imagine-image-2.0-fal',
        label: 'Grok-Imagine 2.0 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 xai/grok-imagine-image/v2.0/text-to-image，图生 /edit（image_urls≤3，num_images≤4）。UI 与官方 2.0 相同：quality low|medium、Auto/1K/2K、Grok 比例。参考图经 resolveGrokImagineImage20FalImageUrls。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isGrokImagineImage20FalModel)',
            'utils/grokImagineImage20Fal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'mj-v6',
        label: 'Midjourney',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'Phase3-D：mjRefImageToUploadBase64 → prepare+base64 再 upload-discord-images；MJ Video 经 processImageForVideoAPI。Discord CDN 可直链跳过上传。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (isMidjourney / isMjVideoModel)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedream-4.5',
        label: 'Seedream 图像',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'Phase3-D：非 OSS 分支 prepare+materialize→resize→base64；OSS/方舟公网直链分支未改。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (seedream*)'],
        migratedPhase3A: true,
    },

    // ——— 视频（Phase3-B/C/D） ———
    {
        modelId: 'seedance-2.0-sdols',
        label: 'Seedance 2.0 sdols',
        inputType: 'multipart',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: false,
        actualTransportNotes:
            '参考视频：Phase3-B prepare(video-reference)+multipart→/v1/files。参考图（sdols）：Phase3-C prepare+base64（maxByteSize=28MB）→ data URL。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (uploadSeedanceVideoToPublicUrl, ensureSdolsArkImageUrlIfNeeded)',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.0-fal',
        label: 'Seedance 2.0 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：bytedance/seedance-2.0/reference-to-video（最多 9 图 / 3 视频 / 3 音频，合计 12）。本地图经 resolveGptImage2FalImageUrls，视频/音频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance20FalModel)',
            'utils/seedance20Fal.ts',
            'hooks/useGeneration/seedance20FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.5-fal',
        label: 'Seedance 2.5 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedance-2.5/text-to-video；有参考图/视频/音频 bytedance/seedance-2.5/reference-to-video（最多 30 图 / 10 视频 / 10 音频，合计 50）。本地图经 resolveGptImage2FalImageUrls，视频/音频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance25FalModel)',
            'utils/seedance25Fal.ts',
            'hooks/useGeneration/seedance25FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.5-fal-draft',
        label: 'Seedance 2.5 草稿 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            '与 Seedance 2.5 - Fal 相同的文生/参考生，请求带 draft=true（固定 480p，返回 draft_id）。分辨率选 1080p 时改走 bytedance/seedance-2.5/draft/complete。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance25FalDraftModel)',
            'utils/seedance25Fal.ts',
            'hooks/useGeneration/seedance25FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.5-flash-fal',
        label: 'Seedance 2.5 Flash - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedance-2.5/flash/text-to-video；首尾帧 image-to-video（image_url + 可选 end_image_url，aspect_ratio 固定 auto）；全能参考 reference-to-video（最多 10 图 / 5 视频 / 5 音频）。本地图经 resolveGptImage2FalImageUrls，视频/音频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance25FlashFalModel)',
            'utils/seedance25FlashFal.ts',
            'hooks/useGeneration/seedance25FlashFalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.6-fal',
        label: 'Seedance 2.6 - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedance-2.6/text-to-video；首尾帧 image-to-video（image_url + 可选 end_image_url，aspect_ratio 固定 auto）；全能参考 reference-to-video（最多 30 图 / 10 视频 / 10 音频，合计 50）。720p/1080p/4k、4-30s/auto。本地图经 resolveGptImage2FalImageUrls，视频/音频经 resolveFalMediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance26FalModel)',
            'utils/seedance26Fal.ts',
            'hooks/useGeneration/seedance26FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.6-soon',
        label: 'Seedance 2.6 - Soon',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Soon /seedance/v3/contents/generations/tasks（doubao-seedance-2.6，默认分组 sd-global）：首尾帧 firstFrameUrl/lastFrameUrl；参考/编辑/延长 imageUrls/videoUrls/audioUrls（最多 30 图 / 10 视频 / 10 音频，合计 50）。分辨率 720p/native1080p/native4k/1080p/4k、时长 4-30s/-1（自适应）。本地素材经 resolveFalMediaUrl 转公网 HTTPS。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance26SoonModel)',
            'utils/seedance26Soon.ts',
            'hooks/useGeneration/seedance26SoonRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.6-flash-soon',
        label: 'Seedance 2.6 Flash - Soon',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Soon /seedance/v3/contents/generations/tasks（doubao-seedance-2.6-flash，默认分组 default）：首尾帧 firstFrameUrl/lastFrameUrl；参考/编辑/延长 imageUrls/videoUrls/audioUrls（最多 10 图 / 5 视频 / 5 音频，合计 20）。分辨率 720p/native1080p、时长 4-30s/-1（自适应）。本地素材经 resolveFalMediaUrl 转公网 HTTPS。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance26SoonModel)',
            'utils/seedance26Soon.ts',
            'hooks/useGeneration/seedance26SoonRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.0-mini-fal',
        label: 'Seedance 2.0 Mini - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedance-2.0/mini/text-to-video；首尾帧 image-to-video（image_url + 可选 end_image_url）；全能参考 reference-to-video（最多 9 图 / 3 视频 / 3 音频，合计 12）。本地图经 resolveGptImage2FalImageUrls，视频/音频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance20MiniFalModel)',
            'utils/seedance20MiniFal.ts',
            'hooks/useGeneration/seedance20MiniFalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-2.0-fast-fal',
        label: 'Seedance 2.0 Flash - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 bytedance/seedance-2.0/fast/text-to-video；首尾帧 image-to-video（image_url + 可选 end_image_url）；全能参考 reference-to-video（最多 9 图 / 3 视频 / 3 音频，合计 12）。本地图经 resolveGptImage2FalImageUrls，视频/音频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSeedance20FastFalModel)',
            'utils/seedance20FastFal.ts',
            'hooks/useGeneration/seedance20FastFalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'seedance-1.5-pro',
        label: 'Seedance 1.5 Pro（方舟）',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: true,
        actualTransportNotes: '方舟 contents/generations；首尾帧多为可访问 URL（经 processImageForVideoAPI Phase3-C）。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts'],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-v2.5-turbo',
        label: '可灵 v2.5 / v2.6 / v3（图生视频参考图）',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'image / image_tail 纯 Base64。Phase3-B：processImageForKlingIfNeeded → prepare + toBase64String（原图）→ compressImageForKling。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (processImageForKlingIfNeeded)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-motion-control',
        label: '可灵动作迁移',
        inputType: 'multipart',
        supportsMultipleImages: false,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Phase3-C：图/视频 prepare→multipart /v1/files 拿公网链；图片亦可 prepare→纯 base64。失败回退 getBlobFromUrl。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (uploadUrlToKlingFiles / urlToKlingBase64)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'sora-2',
        label: 'Sora 2',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'Phase3-D：第三方 JSON images 经 processImageForVideoAPI；官方 multipart input_reference 经 processImageForAPI；Fal 经 resolveSora2FalImageUrls→prepare。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts', 'utils/sora2VideoFal.ts'],
        migratedPhase3A: true,
    },
    {
        modelId: 'google-veo3',
        label: 'Veo 3 系列',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Phase3-C/D：veoImageRefToBase64 / 官方 toVeoImageObject(processImageForAPI) / Fal resolveVeo31FalImageUrls 均经 prepare。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (veoImageRefToBase64)', 'utils/veo31VideoFal.ts'],
        migratedPhase3A: true,
    },
    {
        modelId: 'gemini-omni-flash',
        label: 'Gemini Omni Flash',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Soon POST /v1/videos，公开模型名 gemini-omni-1.2-flash。参考图/参考视频须为公网 HTTPS；轮询 GET /v1/videos/{id}，保持原 API Key 与渠道分组。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isGeminiOmniFlashSoonModel)',
            'utils/geminiOmniFlashSoonRequest.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'gemini-omini-flash-fal',
        label: 'Gemini Omni Flash Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Phase3-D：参考图经 resolveGeminiOmniFlashFalImageUrls（prepare/data URI）；参考/编辑视频经 resolveMiniMaxH3MediaUrl 转存网关公网 URL。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isGeminiOmniFlashFalModel)',
            'utils/geminiOmniFlashFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'gemini-omini-flash-1.2-fal',
        label: 'Gemini Omni Flash 1.2 Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Fal /google/gemini-omni-flash/v1.2/{text-to-video,image-to-video,reference-to-video,edit,extend,upscale}。参考图最多 10 张，参考视频最多 3 条；延长和超分走源视频公网地址。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isGeminiOmniFlashFalModel)',
            'utils/geminiOmniFlashFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-native-4k-fal',
        label: 'Kling-Native 4K Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal o3/4k：文生/图生/参考图/视频转视频编辑/视频转视频参考。图经 resolveKlingNative4kFalImageUrls；源/参考视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingO3FalFamily)',
            'utils/klingNative4kFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-o3-fal',
        label: 'Kling O3 Omni Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal o3/pro：文生/图生/参考图/视频转视频编辑/视频转视频参考。图经 resolveKlingNative4kFalImageUrls；源/参考视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingO3FalFamily)',
            'utils/klingNative4kFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-o3-standard-fal',
        label: 'Kling O3 Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal o3/standard：文生/图生/参考图/视频转视频编辑/视频转视频参考。图经 resolveKlingNative4kFalImageUrls；源/参考视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingO3FalFamily)',
            'utils/klingNative4kFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-o1-standard-fal',
        label: 'Kling O1 Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal o1/standard：图生首尾帧/参考图/视频转视频编辑/视频转视频参考。图经 resolveKlingNative4kFalImageUrls；源/参考视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingO3FalFamily)',
            'utils/klingNative4kFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-o1-fal',
        label: 'Kling O1 Pro Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal o1：图生首尾帧/参考图/视频转视频编辑/视频转视频参考。图经 resolveKlingNative4kFalImageUrls；源/参考视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingO3FalFamily)',
            'utils/klingNative4kFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'vidu-q3-mix-fal',
        label: 'Vidu Q3 Mix Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：fal-ai/vidu/q3/reference-to-video/mix（1–4 张参考图，时长 1–16s，360p/540p/720p/1080p，音画同出）。本地图经 resolveViduQ3MixFalImageUrls。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isViduQ3MixFalModel)',
            'utils/viduQ3MixFal.ts',
            'hooks/useGeneration/viduQ3MixFalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'vidu-q3-turbo-fal',
        label: 'Vidu Q3 Turbo Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 fal-ai/vidu/q3/text-to-video/turbo；图生 fal-ai/vidu/q3/image-to-video/turbo（首帧 image_url，可选尾帧 end_image_url）。时长 3–16s（首尾帧 1–16s），360p/540p/720p/1080p（首尾帧无 360p），音画同出。本地图经 resolveViduQ3FalImageUrls。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isViduQ3VideoFalModel)',
            'utils/viduQ3Fal.ts',
            'hooks/useGeneration/viduQ3FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'vidu-q3-pro-fal',
        label: 'Vidu Q3 Pro Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 fal-ai/vidu/q3/text-to-video；图生 fal-ai/vidu/q3/image-to-video（首帧 image_url，可选尾帧 end_image_url）。时长 1–16s，360p/540p/720p/1080p（首尾帧无 360p），音画同出。本地图经 resolveViduQ3FalImageUrls。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isViduQ3VideoFalModel)',
            'utils/viduQ3Fal.ts',
            'hooks/useGeneration/viduQ3FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'vidu-q4-fal',
        label: 'Vidu Q4 Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：参考生 fal-ai/vidu/q4/reference-to-video（最多 12 张图、3 段音色）；首尾帧只取首帧走 fal-ai/vidu/q4/image-to-video。时长 3–16s，540p/720p/1080p/2K/4K。图经 resolveViduQ4FalImageUrls，音频经 resolveViduQ4FalAudioUrls。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isViduQ4FalModel)',
            'utils/viduQ4Fal.ts',
            'hooks/useGeneration/viduQ4FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'happy-horse-fal',
        label: 'Happy Horse 1.0 Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 alibaba/happy-horse/text-to-video；首帧 image-to-video；参考 reference-to-video（最多 9 图，character1…）；剪辑 video-edit（源视频 + 最多 5 张 @Image）。图经 resolveHappyHorseFalImageUrls，源视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isHappyHorseFalModel)',
            'utils/happyHorseFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'happy-wan-prime-fal',
        label: 'HappyWan Prime - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：无素材 alibaba/happy-wan/prime/text-to-video；首尾帧模式 image-to-video（start_image_url / end_image_url）；有参考 reference-to-video（最多 50 图 / 10 视频 / 10 音频）。图经 resolveGptImage2FalImageUrls，视频/音频经 resolveFalMediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isHappyWanPrimeFalModel)',
            'utils/happyWanPrimeFal.ts',
            'hooks/useGeneration/happyWanPrimeFalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'happywan-metaso',
        label: 'HappyWan · 秘塔',
        inputType: 'url', supportsMultipleImages: true, supportsVideo: true, requiresPublicUrl: false,
        actualTransportNotes: '全能参考最多 50 张图、10 段视频和 10 段音频，支持纯音频。首尾帧可单独提供。支持公网 URL、Data URI 和秘塔 mm_file://。',
        codeLocations: ['hooks/useGeneration/metasoH3Service.ts'],
    },
    {
        modelId: 'happywan',
        label: 'HappyWan (Comfly)',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly POST /v2/videos/generations（model=happywan）：支持文生（size/resolution）、图生（images）、首尾帧（images: [first, last]）；轮询 GET /v2/videos/generations/{task_id}。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isHappyWanComflyModel)',
            'utils/happyWanComfly.ts',
            'hooks/useGeneration/happyWanComflyRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'happywan-prime',
        label: 'HappyWan Prime (Comfly)',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly POST /v2/videos/generations（model=happywan-prime）：高速版，支持文生（size/resolution）、图生（images）、首尾帧（images: [first, last]）；轮询 GET /v2/videos/generations/{task_id}。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isHappyWanComflyModel)',
            'utils/happyWanComfly.ts',
            'hooks/useGeneration/happyWanComflyRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'happy-wan-extend-fal',
        label: 'HappyWan Prime Extend - Fal',
        inputType: 'url',
        supportsMultipleImages: false,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：alibaba/happy-wan/prime/extend-video；第 1 条连线视频为 video_url（被延长），其余最多 4 条为 reference_video_urls。视频经 resolveHappyWanExtendFalVideoUrls（resolveFalMediaUrl）。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isHappyWanExtendFalModel)',
            'utils/happyWanExtendFal.ts',
            'hooks/useGeneration/happyWanExtendFalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'flux-3-fal',
        label: 'Flux 3 Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal blackforestlabs/flux-3：文生/图生/首尾帧/关键帧/编辑视频/延长视频。图经 resolveFlux3FalImageUrls；源视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isFlux3VideoFalModel)',
            'utils/flux3VideoFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-3',
        label: 'Grok 视频',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            '图生视频参考图经 processImageForVideoAPI / Fal resolveGrok3VideoFalImageUrls（prepare）；Grok 1.5 官方格式走 /xai/v1/videos；Fal 1.5 走 /fal xai/grok-imagine-video/v1.5/{text,image,reference}-to-video；Imagine Fal 走 /fal xai/grok-imagine-video/{text,image,reference}-to-video 与 edit/extend-video。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (Grok)',
            'utils/grok3VideoFal.ts',
            'utils/grokImagineVideo15.ts',
            'utils/grokImagineVideo15Fal.ts',
            'utils/grokImagineVideoFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'grok-imagine-video-fal',
        label: 'Grok-Imagine - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal xai/grok-imagine-video：文生/图生/参考/剪辑/扩展。图经 resolveGrokImagineVideoFalImageUrls；源视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isGrokImagineVideoFalModel)',
            'utils/grokImagineVideoFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'hailuo-2.3',
        label: '海螺视频',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'Phase3-D：首尾帧/图生 first_frame_image 经 processImageForVideoAPI（prepare）。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (isHailuoModel)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'minimax-h3-max-fal',
        label: 'MiniMax H3 Max - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: false,
        actualTransportNotes:
            'Comfly /fal：文生 minimax/h3-max/text-to-video；Turbo 无图 minimax/h3-max-turbo/text-to-video，有参考图 minimax/h3-max-turbo/image-to-video（image_url + 可选 end_image_url）；导演模式 minimax/h3-max/director（WMA WebRTC 实时流，可连首帧图，会话中发新 prompt）；参考导演 minimax/h3-max/reference-director（WMA WebRTC，最多 9 张参考图和 3 段音频）；相机控制 minimax/h3-max/camera-controls（image_url + camera_trajectory，分辨率含 1080P）；口型同步 minimax/h3-max/lip-sync/image-to-video（image_url + audio_url，分辨率 480P–2K，时长跟随音频）；画幅扩展 minimax/h3-max/reframe-video（video_url + aspect_ratio，分辨率 480p/768p/1080p，保留源视频时间轴与音频）；首尾帧 minimax/h3-max/image-to-video（image_url + 可选 end_image_url）；全能参考 minimax/h3-max/reference-to-video（reference_image_urls / reference_video_urls / reference_audio_urls，合计最多 12 个）。提示词 @1 转为 Image 1 / Video 1 / Audio 1。指定比例时图生 letterbox。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isMiniMaxH3MaxFalModel)',
            'utils/minimaxH3MaxFal.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'minimax-h3',
        label: 'MiniMax-H3',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'POST /v1/videos multipart：imageUrls/videoUrls/audioUrls 经 resolveMiniMaxH3MediaUrl（用户七牛/图床强制转存网关 /v1/files|/v1/upload，规避 MiniMax 1013）。resolution 2K/768P。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isMiniMaxH3Model)',
            'utils/agentAliyunOssMedia.ts (resolveMiniMaxH3MediaUrl)',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'muse-video',
        label: 'Muse Video',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Soon POST /v2/videos/generations JSON：images 最多 2 张公网 HTTPS 参考图；本地图经 resolveMiniMaxH3MediaUrl 上传。',
        codeLocations: ['hooks/useGeneration/museVideoRequestAdapter.ts'],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-4.0',
        label: '可灵 4.0',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Soon POST /v1/videos JSON：referenceImages 最多 10、referenceVideos 最多 5、referenceAudios 最多 3，须公网 HTTPS。本地经 resolveMiniMaxH3MediaUrl。完成后轮询取 url。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKling40VideoModel)',
            'hooks/useGeneration/kling40RequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-4.5-preview-fal',
        label: 'Kling 4.5 Preview Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: false,
        requiresPublicUrl: true,
        actualTransportNotes: '首尾帧使用 start_image_url / end_image_url，草稿转高清仅提交 draft_id。',
        codeLocations: ['hooks/useGeneration/kling45FalRequestAdapter.ts'],
        migratedPhase3A: true,
    },
    {
        modelId: 'kling-4.0-fal',
        label: 'Kling 4.0 Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal kling/v4：文生 text-to-video；单图 image-to-video（start_image_url）；参考 reference-to-video（最多 10 图、5 视频，@Image/@Video）；编辑 video-to-video/edit。图经 resolveKlingV4FalImageUrls，视频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isKlingV4FalModel)',
            'utils/klingV4Fal.ts',
            'hooks/useGeneration/klingV4FalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'wan-3.0',
        label: '万相3.0',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            '第三方 POST /v1/videos JSON：mode=image-to-video|reference-to-video；image_urls/video_urls/audio_urls。本地经 resolveMiniMaxH3MediaUrl → 网关 /v1/files|/v1/upload。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isWan30ApiVideoModel)',
            'utils/wan30Api.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'wan-3.0-fal',
        label: 'Wan 3.0 Prime - Fal',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Comfly /fal：文生 alibaba/wan-3.0-prime/text-to-video；有参考图/视频/音频 alibaba/wan-3.0-prime/reference-to-video（最多 10 图 / 5 视频 / 5 音频）。本地图经 resolveGptImage2FalImageUrls，视频/音频经 resolveMiniMaxH3MediaUrl。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isWan30PrimeFalModel)',
            'utils/wan30PrimeFal.ts',
            'hooks/useGeneration/wan30PrimeFalRequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'wan-2.6',
        label: '万相视频',
        inputType: 'base64',
        supportsMultipleImages: true,
        supportsVideo: true,
        actualTransportNotes:
            'Phase3-D：视频参考图先 processImageForVideoAPI 再量尺寸；图像编辑本地图同 prepare→base64。',
        codeLocations: ['hooks/useGeneration/useGeneration.ts (isWan26Model / isWan26ImageOfficialModel)'],
        migratedPhase3A: true,
    },
    {
        modelId: 'sand-ai-magi-2.5',
        label: 'MAGI-2.5',
        inputType: 'url',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: true,
        actualTransportNotes:
            'Soon POST /v1/videos（model: magi-2.5，默认分组 default）：文生或全能参考（reference_image_urls≤50 / reference_videos≤10 / reference_audios≤10，不支持首尾帧）。1080p、4–30 整数秒、原生带声。本地素材经 resolveFalMediaUrl 转公网 HTTPS；轮询 GET /v1/videos/{request_id}。',
        codeLocations: [
            'hooks/useGeneration/useGeneration.ts (isSandAiMagi25Model)',
            'utils/sandAiMagi25Soon.ts',
            'hooks/useGeneration/sandAiMagi25RequestAdapter.ts',
        ],
        migratedPhase3A: true,
    },
    {
        modelId: 'jimeng-cli',
        label: '即梦 CLI',
        inputType: 'multipart',
        supportsMultipleImages: true,
        supportsVideo: true,
        requiresPublicUrl: false,
        actualTransportNotes:
            '本地原文件直接传路径；OSS 原始 URL 由 Rust 下载；活 Blob 二进制落临时文件后交给 CLI 上传。',
        codeLocations: ['utils/jimengCliUrl.ts', 'services/jimengCliGeneration.ts'],
        migratedPhase3A: true,
    },

    // ——— Agent / Chat ———
    {
        modelId: 'agent-chat-vision',
        label: 'Agent / 视觉反推 Chat',
        inputType: 'multipart',
        supportsMultipleImages: true,
        supportsVideo: false,
        actualTransportNotes:
            'Phase3-C：resolveChatImageForApi / 本地恢复上传走 prepare+materialize（原图），再压缩/网关或 OSS；失败回退 urlToBlob。',
        codeLocations: ['utils/agentAliyunOssMedia.ts (resolveAgentImageUrlForApi)'],
        migratedPhase3A: true,
    },
];

const BY_ID = new Map<string, ModelAssetCapability>();
for (const c of CAPABILITIES) {
    BY_ID.set(c.modelId, c);
}

/** 模糊匹配：id 包含或被包含登记键 */
export function lookupModelAssetCapability(modelId: string | undefined | null): ModelAssetCapability | null {
    const id = String(modelId || '').trim();
    if (!id) return null;
    if (isReplicateModel(id)) {
        return {
            modelId: id, label: 'Kling 4.5 Preview Replicate', inputType: 'url', supportsMultipleImages: true,
            supportsVideo: false, requiresPublicUrl: true, migratedPhase3A: true,
            actualTransportNotes: '本地图片上传至 Replicate Files，首帧和尾帧分别填入 input.start_image 与 input.end_image。',
            codeLocations: ['utils/replicate.ts', 'hooks/useGeneration/useGeneration.ts'],
        };
    }
    if (isKling45ComflyModel(id)) {
        return {
            modelId: id, label: 'Kling 4.5 Preview Comfly', inputType: 'base64', supportsMultipleImages: true,
            supportsVideo: false, requiresPublicUrl: false, migratedPhase3A: true,
            actualTransportNotes: 'Comfly /kling 官方透传：HTTP URL 原样发送，本地图去前缀转纯 base64 填入 first_frame / last_frame；草稿转高清提交 outputs[].id 作为 draft_id。',
            codeLocations: ['config/klingOfficial.ts', 'hooks/useGeneration/kling45FalRequestAdapter.ts'],
        };
    }
    if (isKling45Aggregator(id)) {
        const rh = id === KLING_45_RUNNINGHUB_ID;
        return {
            modelId: id, label: rh ? 'Kling 4.5 Preview RunningHub' : 'Kling 4.5 Preview Runware',
            inputType: 'url', supportsMultipleImages: true, supportsVideo: false, requiresPublicUrl: true,
            actualTransportNotes: rh ? '首尾帧使用 firstImageUrl / lastImageUrl，转高清使用 480p taskId。'
                : '首尾帧使用 inputs.frameImages，转高清使用 inputs.draftId。',
            codeLocations: ['hooks/useGeneration/customMediaRequest.ts'], migratedPhase3A: true,
        };
    }
    const openRouterVideo = getOpenRouterVideoModel(id);
    if (openRouterVideo) {
        return {
            modelId: id,
            label: openRouterVideo.label,
            inputType: 'base64',
            supportsMultipleImages: true,
            supportsVideo: openRouterVideo.mediaRefs,
            requiresPublicUrl: false,
            actualTransportNotes: 'POST /api/v1/videos JSON。首尾帧用 frame_images，其余参考用 input_references。完成后取 urls。',
            codeLocations: ['hooks/useGeneration/useGeneration.ts (isOpenRouterVideoModel)', 'config/openRouterVideoModels.ts'],
            migratedPhase3A: true,
        };
    }
    const openRouterImage = getOpenRouterImageModel(id);
    if (openRouterImage) {
        return {
            modelId: id,
            label: openRouterImage.label,
            inputType: openRouterImage.maxReferences > 0 ? 'base64' : 'unknown',
            supportsMultipleImages: openRouterImage.maxReferences > 1,
            supportsVideo: false,
            requiresPublicUrl: false,
            actualTransportNotes: 'POST /api/v1/images JSON。参考图用 HTTPS 或 data URL，字段 input_references。',
            codeLocations: ['hooks/useGeneration/useGeneration.ts (isOpenRouterImageModel)', 'config/openRouterImageModels.ts'],
            migratedPhase3A: true,
        };
    }
    const exact = BY_ID.get(id);
    if (exact) return exact;

    // 前缀/包含：gpt-image-2 → gpt-image；Seedance 2.0 变体 → sdols 能力。
    if (id.includes('moss-image')) return BY_ID.get('moss-image-fal') ?? null;
    if (id.includes('qwen-image-3')) return BY_ID.get('qwen-image-3-fal') ?? null;
    if (id.includes('h3-image')) return BY_ID.get('minimax-h3-image-fal') ?? null;
    if (id.includes('seedream') && id.includes('fal')) return BY_ID.get('seedream-5.0-lite-fal') ?? null;
    if (id.includes('qwen-image-edit')) return BY_ID.get('qwen-image-edit') ?? null;
    if (id.includes('flux-kontext')) return BY_ID.get('flux-kontext') ?? null;
    if (id.includes('gpt-image')) return BY_ID.get('gpt-image') ?? null;
    if (id.includes('muse-image')) return BY_ID.get('muse-image-fal') ?? null;
    if (id.includes('mai-image')) return BY_ID.get('mai-image-2.5-pro-fal') ?? null;
    if (id.includes('fibo-2-generate')) return BY_ID.get('fibo-2-generate-fal') ?? null;
    if (id.includes('kling-v4-image') || id.includes('kling/v4/text-to-image') || id.includes('kling/v4/image-to-image')) return BY_ID.get('kling-v4-image-fal') ?? null;
    if (id.includes('kling-v4-long-image') || id.includes('kling/v4/long-image')) return BY_ID.get('kling-v4-long-image-fal') ?? null;
    if (id.includes('nano-banana') || (id.includes('gemini') && id.includes('image'))) {
        return BY_ID.get('nano-banana') ?? null;
    }
    if (id.includes('grok-imagine-image-quality-fal') || id.endsWith('grok-imagine-quality-fal')) {
        return BY_ID.get('grok-imagine-image-quality-fal') ?? null;
    }
    if (id.includes('grok-imagine-image-quality')) {
        return BY_ID.get('grok-imagine-image-quality') ?? null;
    }
    if (id.includes('grok-imagine-image-2.0-fal') || id.endsWith('grok-imagine-image-2-fal')) {
        return BY_ID.get('grok-imagine-image-2.0-fal') ?? null;
    }
    if (id.includes('grok-imagine-image-2.0') || id.includes('grok-imagine-image-2')) {
        return BY_ID.get('grok-imagine-image-2.0') ?? null;
    }
    if (id.includes('grok-imagine-image-fal') || id.endsWith('grok-imagine-image-fal')) {
        return BY_ID.get('grok-imagine-image-fal') ?? null;
    }
    if (id.includes('grok-imagine-image')) {
        return BY_ID.get('grok-imagine-image') ?? null;
    }
    if (id.includes('grok-4.1-image') || id.includes('grok-4.2-image')) {
        return BY_ID.get(id.includes('4.2') ? 'grok-4.2-image' : 'grok-4.1-image') ?? null;
    }
    if (id.includes('mj') || id.toLowerCase().includes('midjourney')) return BY_ID.get('mj-v6') ?? null;
    if (id.includes('seedream')) return BY_ID.get('seedream-4.5') ?? null;
    if (id.includes('seedance-2.5') || id.includes('seedance-2-5')) {
        return BY_ID.get('seedance-2.5-fal') ?? null;
    }
    if (id === 'seedance-2.0-fal') return BY_ID.get('seedance-2.0-fal') ?? null;
    if (id.includes('seedance-2')) return BY_ID.get('seedance-2.0-sdols') ?? null;
    if (id.includes('seedance-1.5-pro') || id.includes('seedance-1-0-pro')) {
        return BY_ID.get('seedance-1.5-pro') ?? null;
    }
    if (id.includes('kling') && (id.includes('2.5') || id.includes('turbo') || id.includes('2.6') || id.includes('v3'))) {
        return BY_ID.get('kling-v2.5-turbo') ?? null;
    }
    if (id.includes('motion') || id.includes('motion-control')) {
        return BY_ID.get('kling-motion-control') ?? null;
    }
    if (id.includes('sora')) return BY_ID.get('sora-2') ?? null;
    if (id === 'gemini-omni-flash') return BY_ID.get('gemini-omni-flash') ?? null;
    if (id === 'gemini-omini-flash-1.2-fal' || id.includes('gemini-omni-flash/v1.2')) {
        return BY_ID.get('gemini-omini-flash-1.2-fal') ?? null;
    }
    if (id.includes('gemini-omini-flash') || id.includes('gemini-omni-flash')) {
        return BY_ID.get('gemini-omini-flash-fal') ?? null;
    }
    if (id.includes('kling-o3-standard') || id.includes('kling-video/o3/standard')) {
        return BY_ID.get('kling-o3-standard-fal') ?? null;
    }
    if (id.includes('kling-native-4k') || id.includes('kling-video/o3/4k')) {
        return BY_ID.get('kling-native-4k-fal') ?? null;
    }
    if (id === 'kling-o3-fal' || id.includes('kling-video/o3/pro')) {
        return BY_ID.get('kling-o3-fal') ?? null;
    }
    if (id.includes('kling-o1-standard') || id.includes('kling-video/o1/standard')) {
        return BY_ID.get('kling-o1-standard-fal') ?? null;
    }
    if (id === 'kling-o1-fal' || id.includes('kling-video/o1')) {
        return BY_ID.get('kling-o1-fal') ?? null;
    }
    if (id === 'vidu-q3-mix-fal' || id.includes('vidu/q3/reference-to-video/mix')) {
        return BY_ID.get('vidu-q3-mix-fal') ?? null;
    }
    if (id === 'vidu-q3-turbo-fal' || id.includes('vidu/q3/text-to-video/turbo') || id.includes('vidu/q3/image-to-video/turbo')) {
        return BY_ID.get('vidu-q3-turbo-fal') ?? null;
    }
    if (id === 'vidu-q3-pro-fal' || id.includes('vidu/q3/text-to-video') || id.includes('vidu/q3/image-to-video')) {
        return BY_ID.get('vidu-q3-pro-fal') ?? null;
    }
    if (id === 'vidu-q4-fal' || id.includes('vidu/q4/')) {
        return BY_ID.get('vidu-q4-fal') ?? null;
    }
    if (id === 'happy-horse-fal' || id.includes('alibaba/happy-horse')) {
        return BY_ID.get('happy-horse-fal') ?? null;
    }
    if (id.includes('kling/v4.5-preview')) return BY_ID.get('kling-4.5-preview-fal') ?? null;
    if (id === 'kling-4.0-fal' || id.includes('kling/v4')) {
        return BY_ID.get('kling-4.0-fal') ?? null;
    }
    if (id.includes('flux-3') || id.includes('blackforestlabs/flux-3')) {
        return BY_ID.get('flux-3-fal') ?? null;
    }
    if (id.includes('veo')) return BY_ID.get('google-veo3') ?? null;
    if (id.includes('grok-imagine-video-fal') || id.endsWith('grok-imagine-video-fal')) {
        return BY_ID.get('grok-imagine-video-fal') ?? null;
    }
    if (id.includes('grok-3') || id.includes('grok-1.5') || (id.includes('grok') && id.includes('video'))) {
        return BY_ID.get('grok-3') ?? null;
    }
    if (id === 'minimax-h3-max-fal' || id.includes('h3-max')) {
        return BY_ID.get('minimax-h3-max-fal') ?? null;
    }
    if (id.includes('minimax-h3') || id === 'minimax-h3') return BY_ID.get('minimax-h3') ?? null;
    if (id.includes('hailuo')) return BY_ID.get('hailuo-2.3') ?? null;
    if (id === 'happy-wan-extend-fal' || id.includes('alibaba/happy-wan/prime/extend-video')) {
        return BY_ID.get('happy-wan-extend-fal') ?? null;
    }
    if (id === 'happy-wan-prime-fal' || id === 'alibaba/happy-wan/prime') {
        return BY_ID.get('happy-wan-prime-fal') ?? null;
    }
    if (id === 'wan-3.0-fal' || id.includes('alibaba/wan-3.0-prime')) {
        return BY_ID.get('wan-3.0-fal') ?? null;
    }
    if (id === 'wan-3.0' || id === 'wan-3.0-prime' || id.includes('wan-3.0')) {
        return BY_ID.get('wan-3.0') ?? null;
    }
    if (id.includes('wan-2.6') || id.includes('wan26')) return BY_ID.get('wan-2.6') ?? null;
    if (id.includes('jimeng')) return BY_ID.get('jimeng-cli') ?? null;

    return null;
}

export function listModelAssetCapabilities(): readonly ModelAssetCapability[] {
    return CAPABILITIES;
}

export function listUnmigratedModelCapabilities(): ModelAssetCapability[] {
    return CAPABILITIES.filter((c) => !c.migratedPhase3A);
}

export function listMigratedModelCapabilities(): ModelAssetCapability[] {
    return CAPABILITIES.filter((c) => c.migratedPhase3A);
}

export function getModelAssetInputType(modelId: string | undefined | null): ModelAssetInputType {
    return lookupModelAssetCapability(modelId)?.inputType ?? 'unknown';
}
