import { KLING_45_REPLICATE } from '../utils/replicate';
import { KLING_45_FAL } from '../utils/kling45Fal';
import { KLING_COMFLY_CONFIGS, KLING_OFFICIAL_CONFIGS } from './klingOfficial';
import { OFFICIAL_IMAGE_CONFIGS } from './officialImageModels';
import { GOOGLE_OFFICIAL_CHAT_CONFIGS, GOOGLE_OFFICIAL_VIDEO_CONFIGS } from './googleOfficialModels';
// API 配置 - 统一管理所有模型的 API 接口
import { ApiConfig, type ApiType } from './api.types';
import { SEEDANCE_ARK_OFFICIAL_URL } from '../utils/seedanceArkUrl';
import {
    SAND_AI_MAGI25_API_MODEL,
    SAND_AI_MAGI25_BASE_URL,
    SAND_AI_MAGI25_DURATIONS,
    SAND_AI_MAGI25_MODEL_ID,
    SAND_AI_MAGI25_RESOLUTIONS,
} from '../utils/sandAiMagi25Soon';
import {
    GROK_VIDEO_DURATIONS,
    GROK_3_VIDEO_FAL_DURATIONS,
    GROK_15_VIDEO_DURATIONS,
    GROK_IMAGINE_VIDEO_FAL_MODEL_ID,
    GROK_IMAGINE_VIDEO_FAL_DURATIONS,
    GROK_IMAGINE_VIDEO_FAL_RESOLUTIONS,
    VEO31_FAL_DURATIONS,
    SORA_2_FAL_DURATIONS,
    GEMINI_OMNI_FLASH_FAL_DURATIONS,
    GEMINI_OMNI_FLASH_12_FAL_DURATIONS,
    GEMINI_OMNI_FLASH_FAL_RESOLUTIONS,
    GEMINI_OMNI_FLASH_FAL_MODEL_ID,
    GEMINI_OMNI_FLASH_12_FAL_MODEL_ID,
    GEMINI_OMNI_FLASH_SOON_MODEL_ID,
    GEMINI_OMNI_FLASH_SOON_DURATIONS,
    FLUX_3_FAL_MODEL_ID,
    FLUX_3_FAL_DURATIONS,
    FLUX_3_FAL_RESOLUTIONS,
    MINIMAX_H3_MAX_FAL_MODEL_ID,
    MINIMAX_H3_MAX_FAL_DURATIONS,
    MINIMAX_H3_MAX_FAL_RESOLUTIONS,
    WAN30_PRIME_FAL_MODEL_ID,
    WAN30_DURATIONS,
    WAN30_RESOLUTIONS,
    HAPPY_HORSE_FAL_MODEL_ID,
    HAPPY_HORSE_FAL_DURATIONS,
    HAPPY_HORSE_FAL_RESOLUTIONS,
    HAPPY_WAN_PRIME_FAL_MODEL_ID,
    HAPPY_WAN_PRIME_FAL_MODEL_NAME,
    HAPPY_WAN_PRIME_FAL_DURATIONS,
    HAPPY_WAN_PRIME_FAL_RESOLUTIONS,
    HAPPY_WAN_EXTEND_FAL_MODEL_ID,
    HAPPY_WAN_EXTEND_FAL_MODEL_NAME,
    HAPPY_WAN_EXTEND_FAL_DURATIONS,
    HAPPY_WAN_EXTEND_FAL_RESOLUTIONS,
    HAPPY_WAN_COMFLY_MODEL_ID,
    HAPPY_WAN_PRIME_COMFLY_MODEL_ID,
    HAPPY_WAN_COMFLY_DURATIONS,
    HAPPY_WAN_COMFLY_RESOLUTIONS,
    VIDU_Q3_MIX_FAL_MODEL_ID,
    VIDU_Q3_MIX_FAL_DURATIONS,
    VIDU_Q3_MIX_FAL_RESOLUTIONS,
    VIDU_Q3_TURBO_FAL_MODEL_ID,
    VIDU_Q3_PRO_FAL_MODEL_ID,
    VIDU_Q3_TURBO_FAL_DURATIONS,
    VIDU_Q3_PRO_FAL_DURATIONS,
    VIDU_Q3_FAL_RESOLUTIONS,
    VIDU_Q4_FAL_MODEL_ID,
    VIDU_Q4_FAL_DURATIONS,
    VIDU_Q4_FAL_RESOLUTIONS,
    SEEDANCE_20_FAL_MODEL_ID,
    SEEDANCE_20_FAL_DURATIONS,
    SEEDANCE_20_FAL_RESOLUTIONS,
    SEEDANCE_25_FAL_MODEL_ID,
    SEEDANCE_25_FAL_DURATIONS,
    SEEDANCE_25_FAL_RESOLUTIONS,
    SEEDANCE_20_MINI_FAL_MODEL_ID,
    SEEDANCE_20_MINI_FAL_DURATIONS,
    SEEDANCE_20_MINI_FAL_RESOLUTIONS,
    SEEDANCE_20_FAST_FAL_MODEL_ID,
    SEEDANCE_20_FAST_FAL_DURATIONS,
    SEEDANCE_20_FAST_FAL_RESOLUTIONS,
    SEEDANCE_25_FLASH_FAL_MODEL_ID,
    SEEDANCE_25_FLASH_FAL_DURATIONS,
    SEEDANCE_25_FLASH_FAL_RESOLUTIONS,
    SEEDANCE_26_FAL_MODEL_ID,
    SEEDANCE_26_FAL_DURATIONS,
    SEEDANCE_26_FAL_RESOLUTIONS,
    SEEDANCE_25_SDOLS_DURATIONS,
    SEEDANCE_26_SDOLS_MODEL_ID,
    SDOLS_SEEDANCE26_DEFAULT_MODEL,
    SEEDANCE_26_SDOLS_RESOLUTIONS,
    SEEDANCE_26_FLASH_SDOLS_MODEL_ID,
    SDOLS_SEEDANCE26_FLASH_DEFAULT_MODEL,
    SEEDANCE_26_FLASH_SDOLS_RESOLUTIONS,
    SEEDANCE_26_SOON_MODEL_ID,
    SEEDANCE_26_SOON_API_MODEL,
    SEEDANCE_26_SOON_BASE_URL,
    SEEDANCE_26_SOON_DURATIONS,
    SEEDANCE_26_SOON_RESOLUTIONS,
    SEEDANCE_26_FLASH_SOON_MODEL_ID,
    SEEDANCE_26_FLASH_SOON_API_MODEL,
    SEEDANCE_26_FLASH_SOON_RESOLUTIONS,
} from './api.constants';

// 默认 API 基础 URL
export const DEFAULT_BASE_URL = 'https://ai.comfly.org';

// 谷歌 Gemini 图片生成官方 API 基础 URL（Nano Banana 官方接口）
export const GEMINI_IMAGE_OFFICIAL_BASE_URL = 'https://generativelanguage.googleapis.com';

// 默认 API 配置列表 - 包含官方和第三方 API 模型
console.log('[API Config] 加载默认配置，包含 Seedream/Seedance API 模型');
export const DEFAULT_API_CONFIGS: ApiConfig[] = [
    // Chat Models - 聊天模型
    { id: 'gemini-3.1-pro', provider: 'Gemini 3.1 Pro', modelName: 'gemini-3.1-pro-preview', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3-flash-thinking', provider: 'Gemini 3 Flash Thinking', modelName: 'gemini-3-flash-preview-thinking-128', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.1-flash-lite-preview', provider: 'Gemini 3.1 Flash Lite', modelName: 'gemini-3.1-flash-lite-preview', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.5-flash', provider: 'Gemini 3.5 Flash', modelName: 'gemini-3.5-flash', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.5-flash-lite', provider: 'Gemini 3.5 Flash Lite', modelName: 'gemini-3.5-flash-lite', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.6-flash', provider: 'Gemini 3.6 Flash', modelName: 'gemini-3.6-flash', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.7-flash', provider: 'Gemini 3.7 Flash', modelName: 'gemini-3.7-flash', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.8-flash', provider: 'Gemini 3.8 Flash', modelName: 'gemini-3.8-flash', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-4-hydrogen', provider: 'Gemini 4 Hydrogen', modelName: 'gemini-4-hydrogen', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-4-neon', provider: 'Gemini 4 Neon', modelName: 'gemini-4-neon', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-5-4', provider: 'GPT 5.4', modelName: 'gpt-5.4', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-5.5', provider: 'GPT 5.5', modelName: 'gpt-5.5', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-5.6-terra', provider: 'GPT 5.6 Terra', modelName: 'gpt-5.6-terra', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-5.6-luna', provider: 'GPT 5.6 Luna', modelName: 'gpt-5.6-luna', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-5.6-sol', provider: 'GPT 5.6 Sol', modelName: 'gpt-5.6-sol', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-6-astra', provider: 'GPT 6 Astra', modelName: 'gpt-6-astra', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-6.1-terra', provider: 'GPT 6.1 Terra', modelName: 'gpt-6.1-terra', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-6.2-sol', provider: 'GPT 6.2 Sol', modelName: 'gpt-6.2-sol', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-6.2-astra', provider: 'GPT 6.2 Astra', modelName: 'gpt-6.2-astra', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-6.3-astra', provider: 'GPT 6.3 Astra', modelName: 'gpt-6.3-astra', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'deepseek-v4.1-flash-1214', provider: 'DeepSeek V4.1 Flash-1214', modelName: 'deepseek-v4.1-flash-1214', chatCapabilities: { contextWindow: 1_000_000, maxOutputTokens: 384 * 1024, tools: true, images: true, videos: false }, type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'deepseek-v4.1-flash', provider: 'DeepSeek V4.1 Flash', modelName: 'deepseek-v4.1-flash', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-opus-4-6', provider: 'Claude 4.6', modelName: 'claude-opus-4-6', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-opus-5', provider: 'Claude Opus 5', modelName: 'claude-opus-5', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-opus-5-6', provider: 'Claude Opus 5.6', modelName: 'claude-opus-5-6', chatCapabilities: { contextWindow: 1_000_000, tools: true, images: true, videos: false }, type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-sonnet-5-6', provider: 'Claude Sonnet 5.6', modelName: 'claude-sonnet-5-6', chatCapabilities: { contextWindow: 2_000_000, tools: true, images: true, videos: false }, type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-fable-5', provider: 'Claude Fable 5', modelName: 'claude-fable-5', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-fable-5-1', provider: 'Claude Fable 5.1', modelName: 'claude-fable-5-1', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-fable-5-2', provider: 'Claude Fable 5.2', modelName: 'claude-fable-5-2', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'claude-fable-5-2-thinking', provider: 'Claude Fable 5.2 Thinking', modelName: 'claude-fable-5-2-thinking', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'kimi-k3.1-pro', provider: 'Kimi K3.1 Pro', modelName: 'kimi-k3.1-pro', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'kimi-k3', provider: 'Kimi K3.0', modelName: 'kimi-k3', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'grok-4.5', provider: 'Grok 4.5', modelName: 'grok-4.5', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'grok-4.6', provider: 'Grok 4.6', modelName: 'grok-4.6', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'glm-5-turbo', provider: 'GLM 5 Turbo', modelName: 'glm-5-turbo', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'glm-5.3', provider: 'GLM 5.3', modelName: 'glm-5.3', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'glm-5.4', provider: 'GLM 5.4', modelName: 'glm-5.4', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'qwen3.8-max', provider: 'Qwen 3.8 Max', modelName: 'qwen3.8-max', type: 'Chat', key: '', url: DEFAULT_BASE_URL },
    { id: 'doubao-seed-2-0-pro-260215', provider: 'Seed 2.0 Pro', modelName: 'doubao-seed-2-0-pro-260215', type: 'Chat', key: '', url: SEEDANCE_ARK_OFFICIAL_URL },
    ...GOOGLE_OFFICIAL_CHAT_CONFIGS,

    // Image Models - 图像生成模型
    { id: 'nano-banana', provider: 'Nano Banana', modelName: 'nano-banana', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'nano-banana-fal', provider: 'Nano Banana - Fal', modelName: 'nano-banana', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'nano-banana-2', provider: 'Nano Banana Pro', modelName: 'nano-banana-pro', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.1-flash-image-preview', provider: 'Nano Banana 2', modelName: 'gemini-3.1-flash-image-preview', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-nano-banana-2.1', provider: 'Nano Banana 2.1', modelName: 'gemini-nano-banana-2.1', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-nano-banana-2.1-fal', provider: 'Nano Banana 2.1 - Fal', modelName: 'google/nano-banana-2.1', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-nano-banana-3', provider: 'Nano Banana 3', modelName: 'gemini-nano-banana-3', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'nano-banana-3-fal', provider: 'Nano Banana 3 - Fal', modelName: 'google/nano-banana-3', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.1-flash-lite-image', provider: 'Nano Banana 2 Lite', modelName: 'gemini-3.1-flash-lite-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.1-flash-lite-image-fal', provider: 'Nano Banana 2 Lite - Fal', modelName: 'google/nano-banana-2-lite', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gemini-3.1-flash-image-preview-fal', provider: 'Nano Banana 2 - Fal', modelName: 'nano-banana-2', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'nano-banana-2-fal', provider: 'Nano Banana Pro - Fal', modelName: 'gemini-3-pro-image-preview', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    // 官方图像与谷歌官方视频模型：与原生接口和参数保持一致。
    ...OFFICIAL_IMAGE_CONFIGS,
    ...GOOGLE_OFFICIAL_VIDEO_CONFIGS,
    ...KLING_OFFICIAL_CONFIGS.filter(c => c.type === 'Video'),
    ...KLING_COMFLY_CONFIGS,
    { id: 'gpt-image', provider: 'GPT-4o Image', modelName: 'gpt-4o-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-1.5', provider: 'GPT Image 1.5', modelName: 'gpt-image-1.5', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2', provider: 'GPT Image 2', modelName: 'gpt-image-2', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.5-sunburst', provider: 'GPT Image 2.5 Pro', modelName: 'gpt-image-2.5-sunburst', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.5-flare', provider: 'GPT Image 2.5 Fast', modelName: 'gpt-image-2.5-flare', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.6-sunburst', provider: 'GPT Image 2.6 Pro', modelName: 'gpt-image-2.6-sunburst', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.6-flare', provider: 'GPT Image 2.6 Fast', modelName: 'gpt-image-2.6-flare', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2-all', provider: 'GPT Image 2 -All', modelName: 'gpt-image-2-all', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2-fal', provider: 'GPT Image 2 - Fal', modelName: 'openai/gpt-image-2', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.5-sunburst-fal', provider: 'GPT Image 2.5 Pro - Fal', modelName: 'openai/gpt-image-2.5/sunburst/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.5-flare-fal', provider: 'GPT Image 2.5 Fast - Fal', modelName: 'openai/gpt-image-2.5/flare/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.6-sunburst-fal', provider: 'GPT Image 2.6 Pro - Fal', modelName: 'openai/gpt-image-2.6/sunburst/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'gpt-image-2.6-flare-fal', provider: 'GPT Image 2.6 Fast - Fal', modelName: 'openai/gpt-image-2.6/flare/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'muse-image-fal', provider: 'Muse-Image - Fal', modelName: 'meta/muse-image/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'mai-image-2.5-pro-fal', provider: 'MAI Image 2.5 Pro - Fal', modelName: 'microsoft/mai-image-2.5-pro', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'fibo-2-generate-fal', provider: 'Fibo 2.0 - Fal', modelName: 'bria/fibo-2/generate', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'qwen-image-edit', provider: 'Qwen Image Edit', modelName: 'qwen-image-edit', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'qwen-image-3-fal', provider: 'Qwen Image 3 - Fal', modelName: 'alibaba/qwen-image-3/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K'] },
    { id: 'minimax-h3-image-fal', provider: 'MiniMax H3 Image - Fal', modelName: 'minimax/h3-image/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K', '4K'] },
    { id: 'kling-v4-image-fal', provider: 'Kling Image V4 - Fal', modelName: 'kling/v4/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['2K', '4K', '8K'] },
    { id: 'kling-v4-long-image-fal', provider: 'Kling V4 Long Image - Fal', modelName: 'kling/v4/long-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['1K', '2K'] },
    { id: 'z-image-turbo-fal', provider: 'Z-Image Turbo - Fal', modelName: 'fal-ai/z-image/turbo', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'moss-image-fal', provider: 'MOSS Image - Fal', modelName: 'fal-ai/moss-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'seedream-5.0-lite-fal', provider: 'Seedream 5.0 Lite - Fal', modelName: 'bytedance/seedream/v5/lite/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['2K', '3K'] },
    { id: 'seedream-5.0-pro-fal', provider: 'Seedream 5.0 Pro - Fal', modelName: 'bytedance/seedream/v5/pro/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['1K', '2K'] },
    { id: 'seedream-5.0-pro-us-fal', provider: 'Seedream 5.0 Pro US - Fal', modelName: 'bytedance/seedream/v5/pro/us/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['1K', '2K'] },
    { id: 'seedream-5.5-fal', provider: 'Seedream 5.5 - Fal', modelName: 'bytedance/seedream/v5.5/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['1K', '1.5K', '2K'] },
    { id: 'grok-4.1-image', provider: 'Grok 4.1 Image', modelName: 'grok-4.1-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'grok-4.2-image', provider: 'Grok 4.2 Image', modelName: 'grok-4.2-image', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'grok-imagine-image', provider: 'Grok-Imagine', modelName: 'grok-imagine-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K'] },
    { id: 'grok-imagine-image-fal', provider: 'Grok-Imagine - Fal', modelName: 'xai/grok-imagine-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K'] },
    { id: 'grok-imagine-image-quality', provider: 'Grok-Quality', modelName: 'grok-imagine-image-quality', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K'] },
    { id: 'grok-imagine-image-quality-fal', provider: 'Grok-Quality - Fal', modelName: 'xai/grok-imagine-image/quality/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K'] },
    { id: 'grok-imagine-image-2.0', provider: 'Grok-Imagine 2.0', modelName: 'grok-imagine-image-2.0', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K'] },
    { id: 'grok-imagine-image-2.0-fal', provider: 'Grok-Imagine 2.0 - Fal', modelName: 'xai/grok-imagine-image/v2.0/text-to-image', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['Auto', '1K', '2K'] },
    { id: 'mj-v6', provider: 'Midjourney', modelName: 'MJ V6', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'seedream-4.5-api', provider: 'Seedream 4.5 API', modelName: 'doubao-seedream-4-5-251128', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'seedream-4.0-api', provider: 'Seedream 4.0 API', modelName: 'doubao-seedream-4-0-250828', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'seedream-5.0-api', provider: 'Seedream 5.0 API', modelName: 'doubao-seedream-5-0-260128', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'seedream-5.0-pro-api', provider: 'Seedream 5.0 Pro API', modelName: 'seedream-v5-pro', type: 'Image', key: '', url: DEFAULT_BASE_URL },
    { id: 'seedream-5.5-api', provider: 'Seedream 5.5 API', modelName: 'seedream-v5.5', type: 'Image', key: '', url: DEFAULT_BASE_URL, resolutions: ['1K', '1.5K', '2K'] },
    // Video Models - 视频生成模型
    { id: 'sora-2', provider: 'Sora 2', modelName: 'sora-2', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['4s', '5s', '8s', '10s', '12s', '15s'] },
    { id: 'sora-2-pro', provider: 'Sora 2 Pro', modelName: 'sora-2-pro', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['4s', '8s', '10s', '12s', '15s', '25s'] },
    { id: 'sora-2-fal', provider: 'Sora 2 - Fal', modelName: 'sora-2', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SORA_2_FAL_DURATIONS] },
    { id: 'sora-2-pro-fal', provider: 'Sora 2 Pro - Fal', modelName: 'sora-2-pro', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SORA_2_FAL_DURATIONS], resolutions: ['720p', '1080p'] },
    { id: 'google-veo3', provider: 'Veo 3.1', modelName: 'veo3.1-components', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['8s'] },
    { id: 'google-veo3.1-pro', provider: 'Veo 3.1 Pro', modelName: 'veo3.1-pro', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['8s'] },
    { id: 'google-veo3.1-lite', provider: 'Veo 3.1 Lite', modelName: 'veo3.1-lite', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['8s'] },
    { id: 'google-veo3-fal', provider: 'Veo 3.1 - Fal', modelName: 'veo3.1', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VEO31_FAL_DURATIONS] },
    { id: 'google-veo3.1-pro-fal', provider: 'Veo 3.1 Pro - Fal', modelName: 'veo3.1', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VEO31_FAL_DURATIONS] },
    { id: 'google-veo3.1-fast-fal', provider: 'Veo 3.1 Fast - Fal', modelName: 'veo3.1/fast', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VEO31_FAL_DURATIONS] },
    { id: 'google-veo3.1-lite-fal', provider: 'Veo 3.1 Lite - Fal', modelName: 'veo3.1/lite', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VEO31_FAL_DURATIONS] },
    { id: GEMINI_OMNI_FLASH_FAL_MODEL_ID, provider: 'Omini-Flash - Fal', modelName: 'google/gemini-omni-flash/v1.1', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...GEMINI_OMNI_FLASH_FAL_DURATIONS], resolutions: [...GEMINI_OMNI_FLASH_FAL_RESOLUTIONS] },
    { id: GEMINI_OMNI_FLASH_12_FAL_MODEL_ID, provider: 'Omini-Flash 1.2 - Fal', modelName: 'google/gemini-omni-flash/v1.2', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...GEMINI_OMNI_FLASH_12_FAL_DURATIONS], resolutions: [...GEMINI_OMNI_FLASH_FAL_RESOLUTIONS] },
    { id: GEMINI_OMNI_FLASH_SOON_MODEL_ID, provider: 'Omini-Flash', modelName: 'gemini-omni-1.2-flash', type: 'Video', key: '', url: 'https://api.soonstudio.ai', durations: [...GEMINI_OMNI_FLASH_SOON_DURATIONS], resolutions: [...GEMINI_OMNI_FLASH_FAL_RESOLUTIONS] },
    { ...KLING_45_FAL, url: DEFAULT_BASE_URL },
    KLING_45_REPLICATE,
    { id: FLUX_3_FAL_MODEL_ID, provider: 'Flux 3 - Fal', modelName: 'blackforestlabs/flux-3', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...FLUX_3_FAL_DURATIONS], resolutions: [...FLUX_3_FAL_RESOLUTIONS] },
    { id: 'omini-flash-10s', provider: 'Omini', modelName: 'omni_flash-10s', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['10s'] },
    { id: 'grok-3', provider: 'Grok3', modelName: 'grok-video-3', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: GROK_VIDEO_DURATIONS },
    { id: 'grok-3-fal', provider: 'Grok3 - Fal', modelName: 'grok-imagine-video', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: GROK_3_VIDEO_FAL_DURATIONS },
    { id: 'grok-1.5-video', provider: 'Grok 1.5', modelName: 'grok-imagine-video-1.5', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: GROK_15_VIDEO_DURATIONS, resolutions: ['480p', '720p', '1080p'] },
    { id: 'grok-1.5-video-fal', provider: 'Grok 1.5 - Fal', modelName: 'xai/grok-imagine-video/v1.5/text-to-video', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: GROK_15_VIDEO_DURATIONS, resolutions: ['480p', '720p', '1080p'] },
    { id: GROK_IMAGINE_VIDEO_FAL_MODEL_ID, provider: 'Grok-Imagine - Fal', modelName: 'xai/grok-imagine-video/text-to-video', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: GROK_IMAGINE_VIDEO_FAL_DURATIONS, resolutions: [...GROK_IMAGINE_VIDEO_FAL_RESOLUTIONS] },
    { id: 'minimax-h3', provider: 'MiniMax-H3', modelName: 'MiniMax-H3', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'], resolutions: ['2K', '768P'] },
    { id: MINIMAX_H3_MAX_FAL_MODEL_ID, provider: 'MiniMax H3 Max - Fal', modelName: 'minimax/h3-max', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...MINIMAX_H3_MAX_FAL_DURATIONS], resolutions: [...MINIMAX_H3_MAX_FAL_RESOLUTIONS] },
    { id: 'wan-3.0', provider: 'Wan 3.0', modelName: 'wan3.0-video', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['自适应', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s', '16s', '17s', '18s', '19s', '20s', '21s', '22s', '23s', '24s', '25s', '26s', '27s', '28s', '29s', '30s'], resolutions: ['480P', '720P', '1080P'] },
    { id: HAPPY_WAN_COMFLY_MODEL_ID, provider: 'HappyWan', modelName: HAPPY_WAN_COMFLY_MODEL_ID, type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...HAPPY_WAN_COMFLY_DURATIONS], resolutions: [...HAPPY_WAN_COMFLY_RESOLUTIONS] },
    { id: HAPPY_WAN_PRIME_COMFLY_MODEL_ID, provider: 'HappyWan Prime', modelName: HAPPY_WAN_PRIME_COMFLY_MODEL_ID, type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...HAPPY_WAN_COMFLY_DURATIONS], resolutions: [...HAPPY_WAN_COMFLY_RESOLUTIONS] },
    { id: WAN30_PRIME_FAL_MODEL_ID, provider: 'Wan 3.0 Prime - Fal', modelName: 'alibaba/wan-3.0-prime', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...WAN30_DURATIONS], resolutions: [...WAN30_RESOLUTIONS] },
    { id: HAPPY_HORSE_FAL_MODEL_ID, provider: 'Happy Horse 1.0 - Fal', modelName: 'alibaba/happy-horse', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...HAPPY_HORSE_FAL_DURATIONS], resolutions: [...HAPPY_HORSE_FAL_RESOLUTIONS] },
    { id: HAPPY_WAN_PRIME_FAL_MODEL_ID, provider: 'HappyWan Prime - Fal', modelName: HAPPY_WAN_PRIME_FAL_MODEL_NAME, type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...HAPPY_WAN_PRIME_FAL_DURATIONS], resolutions: [...HAPPY_WAN_PRIME_FAL_RESOLUTIONS] },
    { id: HAPPY_WAN_EXTEND_FAL_MODEL_ID, provider: 'HappyWan Prime Extend - Fal', modelName: HAPPY_WAN_EXTEND_FAL_MODEL_NAME, type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...HAPPY_WAN_EXTEND_FAL_DURATIONS], resolutions: [...HAPPY_WAN_EXTEND_FAL_RESOLUTIONS] },
    { id: SEEDANCE_20_FAL_MODEL_ID, provider: 'Seedance 2.0 - Fal', modelName: 'bytedance/seedance-2.0', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_20_FAL_DURATIONS], resolutions: [...SEEDANCE_20_FAL_RESOLUTIONS] },
    { id: SEEDANCE_25_FAL_MODEL_ID, provider: 'Seedance 2.5 - Fal', modelName: 'bytedance/seedance-2.5', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_25_FAL_DURATIONS], resolutions: [...SEEDANCE_25_FAL_RESOLUTIONS] },
    { id: SEEDANCE_20_MINI_FAL_MODEL_ID, provider: 'Seedance 2.0 Mini - Fal', modelName: 'bytedance/seedance-2.0/mini', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_20_MINI_FAL_DURATIONS], resolutions: [...SEEDANCE_20_MINI_FAL_RESOLUTIONS] },
    { id: SEEDANCE_20_FAST_FAL_MODEL_ID, provider: 'Seedance 2.0 Flash - Fal', modelName: 'bytedance/seedance-2.0/fast', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_20_FAST_FAL_DURATIONS], resolutions: [...SEEDANCE_20_FAST_FAL_RESOLUTIONS] },
    { id: SEEDANCE_25_FLASH_FAL_MODEL_ID, provider: 'Seedance 2.5 Flash - Fal', modelName: 'bytedance/seedance-2.5/flash', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_25_FLASH_FAL_DURATIONS], resolutions: [...SEEDANCE_25_FLASH_FAL_RESOLUTIONS] },
    { id: SEEDANCE_26_FAL_MODEL_ID, provider: 'Seedance 2.6 - Fal', modelName: 'bytedance/seedance-2.6', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_26_FAL_DURATIONS], resolutions: [...SEEDANCE_26_FAL_RESOLUTIONS] },
    { id: SEEDANCE_26_SDOLS_MODEL_ID, provider: 'Seedance 2.6 API', modelName: SDOLS_SEEDANCE26_DEFAULT_MODEL, type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_25_SDOLS_DURATIONS], resolutions: [...SEEDANCE_26_SDOLS_RESOLUTIONS] },
    { id: SEEDANCE_26_FLASH_SDOLS_MODEL_ID, provider: 'Seedance 2.6 Flash API', modelName: SDOLS_SEEDANCE26_FLASH_DEFAULT_MODEL, type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...SEEDANCE_25_SDOLS_DURATIONS], resolutions: [...SEEDANCE_26_FLASH_SDOLS_RESOLUTIONS] },
    { id: SEEDANCE_26_SOON_MODEL_ID, provider: 'Seedance 2.6 - Soon', modelName: SEEDANCE_26_SOON_API_MODEL, type: 'Video', key: '', url: SEEDANCE_26_SOON_BASE_URL, followGlobalBaseUrl: false, durations: [...SEEDANCE_26_SOON_DURATIONS], resolutions: [...SEEDANCE_26_SOON_RESOLUTIONS] },
    { id: SEEDANCE_26_FLASH_SOON_MODEL_ID, provider: 'Seedance 2.6 Flash - Soon', modelName: SEEDANCE_26_FLASH_SOON_API_MODEL, type: 'Video', key: '', url: SEEDANCE_26_SOON_BASE_URL, followGlobalBaseUrl: false, durations: [...SEEDANCE_26_SOON_DURATIONS], resolutions: [...SEEDANCE_26_FLASH_SOON_RESOLUTIONS] },
    { id: SAND_AI_MAGI25_MODEL_ID, provider: 'MAGI-2.5', modelName: SAND_AI_MAGI25_API_MODEL, type: 'Video', key: '', url: SAND_AI_MAGI25_BASE_URL, followGlobalBaseUrl: false, durations: [...SAND_AI_MAGI25_DURATIONS], resolutions: [...SAND_AI_MAGI25_RESOLUTIONS] },
    // Seedance 官方（需本地代理）
    { id: 'seedance-1.5-pro', provider: 'Seedance 1.5 Pro', modelName: 'doubao-seedance-1-5-pro-251215', type: 'Video', key: '', url: SEEDANCE_ARK_OFFICIAL_URL, durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'] },
    { id: 'seedance-1-0-pro', provider: 'Seedance 1.0 Pro', modelName: 'doubao-seedance-1-0-pro-250528', type: 'Video', key: '', url: SEEDANCE_ARK_OFFICIAL_URL, durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'] },
    { id: 'seedance-1-0-pro-fast', provider: 'Seedance 1.0 Pro fast', modelName: 'doubao-seedance-1-0-pro-fast-251015', type: 'Video', key: '', url: SEEDANCE_ARK_OFFICIAL_URL, durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'] },
    // Seedance 第三方 API（无需代理，使用统一格式接口）
    { id: 'seedance-1.5-pro-api', provider: 'Seedance 1.5 API', modelName: 'doubao-seedance-1-5-pro-251215', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'] },
    { id: 'seedance-1-0-pro-api', provider: 'Seedance 1.0 API', modelName: 'doubao-seedance-1-0-pro-250528', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'] },
    { id: 'seedance-1-0-pro-fast-api', provider: 'Seedance 1.0 Fast API', modelName: 'doubao-seedance-1-0-pro-fast-251015', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'] },
    { id: 'vidu-q2', provider: 'Vidu Q2', modelName: 'viduq2-pro', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['5s', '10s'] },
    { id: 'vidu-q2-turbo', provider: 'Vidu Q2 Turbo', modelName: 'viduq2-turbo', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['5s', '10s'] },
    { id: 'vidu-2.0', provider: 'Vidu 2.0', modelName: 'vidu2.0', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['5s', '10s'] },
    { id: 'vidu-q3-pro', provider: 'Vidu Q3 Pro', modelName: 'viduq3-pro', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['5s', '10s'] },
    { id: 'vidu-q3-turbo', provider: 'Vidu Q3 Turbo', modelName: 'viduq3-turbo', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['5s', '10s'] },
    { id: VIDU_Q3_MIX_FAL_MODEL_ID, provider: 'Vidu Q3 Mix - Fal', modelName: 'fal-ai/vidu/q3/reference-to-video/mix', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VIDU_Q3_MIX_FAL_DURATIONS], resolutions: [...VIDU_Q3_MIX_FAL_RESOLUTIONS] },
    { id: VIDU_Q3_TURBO_FAL_MODEL_ID, provider: 'Vidu Q3 Turbo - Fal', modelName: 'fal-ai/vidu/q3/text-to-video/turbo', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VIDU_Q3_TURBO_FAL_DURATIONS], resolutions: [...VIDU_Q3_FAL_RESOLUTIONS] },
    { id: VIDU_Q3_PRO_FAL_MODEL_ID, provider: 'Vidu Q3 Pro - Fal', modelName: 'fal-ai/vidu/q3/text-to-video', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VIDU_Q3_PRO_FAL_DURATIONS], resolutions: [...VIDU_Q3_FAL_RESOLUTIONS] },
    { id: VIDU_Q4_FAL_MODEL_ID, provider: 'Vidu Q4 - Fal', modelName: 'fal-ai/vidu/q4/reference-to-video', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: [...VIDU_Q4_FAL_DURATIONS], resolutions: [...VIDU_Q4_FAL_RESOLUTIONS] },
    // Midjourney Video - MJ 视频模型（一次生成4个视频）
    { id: 'mj-video', provider: 'MJ Video', modelName: 'mj-video', type: 'Video', key: '', url: DEFAULT_BASE_URL, durations: ['5s'] },
    
    // Music Models - 第三方当前仅 V6 / V6 Wild / V6 Mini
    { id: 'suno-v6', provider: 'Suno V6', modelName: 'suno-v6', type: 'Music', key: '', url: DEFAULT_BASE_URL },
    { id: 'suno-v6-wild', provider: 'Suno V6 Wild', modelName: 'suno-v6-wild', type: 'Music', key: '', url: DEFAULT_BASE_URL },
    { id: 'suno-v6-mini', provider: 'Suno V6 Mini', modelName: 'suno-v6-mini', type: 'Music', key: '', url: DEFAULT_BASE_URL },
    {
        id: 'elevenlabs-music-v2.5-fal',
        provider: 'Elevenlabs Music v2.5 - Fal',
        modelName: 'elevenlabs/music/v2.5',
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'elevenlabs-music-v2-fal',
        provider: 'Elevenlabs Music v2 - Fal',
        modelName: 'elevenlabs/music/v2',
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-music-2.5-fal',
        provider: 'MiniMax Music 2.5 - Fal',
        modelName: 'fal-ai/minimax-music/v2.5',
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-music-2.6-fal',
        provider: 'MiniMax Music 2.6 - Fal',
        modelName: 'fal-ai/minimax-music/v2.6',
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Speech Models - 语音 / 音频生成
    {
        id: 'grok-voice-fal',
        provider: 'Grok Voice - Fal',
        modelName: 'xai/grok-voice',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'qwen-audio-3-tts-fal',
        provider: 'Qwen Audio 3.0 TTS Flash - Fal',
        modelName: 'alibaba/qwen-audio-3-tts',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'qwen-audio-3.1-tts-plus-fal',
        provider: 'Qwen Audio 3.1 TTS Plus - Fal',
        modelName: 'alibaba/qwen-audio-3.1-tts/plus',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'qwen-audio-3.1-tts-flash-fal',
        provider: 'Qwen Audio 3.1 TTS Flash - Fal',
        modelName: 'alibaba/qwen-audio-3.1-tts/flash',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-3.1-flash-tts-fal',
        provider: 'Gemini 3.1 Flash TTS - Fal',
        modelName: 'fal-ai/gemini-3.1-flash-tts',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-speech-02-hd-fal',
        provider: 'MiniMax Speech 02 HD - Fal',
        modelName: 'fal-ai/minimax/speech-02-hd',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-speech-02-turbo-fal',
        provider: 'MiniMax Speech 02 Turbo - Fal',
        modelName: 'fal-ai/minimax/speech-02-turbo',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-speech-2.6-hd-fal',
        provider: 'MiniMax Speech 2.6 HD - Fal',
        modelName: 'fal-ai/minimax/speech-2.6-hd',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-speech-2.6-turbo-fal',
        provider: 'MiniMax Speech 2.6 Turbo - Fal',
        modelName: 'fal-ai/minimax/speech-2.6-turbo',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-speech-2.8-hd-fal',
        provider: 'MiniMax Speech 2.8 HD - Fal',
        modelName: 'fal-ai/minimax/speech-2.8-hd',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-speech-2.8-turbo-fal',
        provider: 'MiniMax Speech 2.8 Turbo - Fal',
        modelName: 'fal-ai/minimax/speech-2.8-turbo',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-voice-clone-fal',
        provider: 'MiniMax Voice Clone - Fal',
        modelName: 'fal-ai/minimax/voice-clone',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'minimax-voice-design-fal',
        provider: 'MiniMax Voice Design - Fal',
        modelName: 'fal-ai/minimax/voice-design',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seed-audio-1.0-fal',
        provider: 'Seed Audio 1.0 - Fal',
        modelName: 'bytedance/seed-audio-1.0',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seed-audio-1.5-fal',
        provider: 'Seed Audio 1.5 - Fal',
        modelName: 'bytedance/seed-audio-1.5/text-to-audio',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seed-audio-1.5-video-translation-fal',
        provider: 'Seed Audio 1.5 视频翻译 - Fal',
        modelName: 'bytedance/seed-audio-1.5/video-translation',
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seed-audio-1.5-soon',
        provider: 'Seed Audio 1.5 - Soon',
        modelName: 'doubao-seed-audio-1.5',
        type: 'Speech',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
    },
];

// 比例选项
export const RATIOS = ['Auto', '1:1', '16:9', '9:16', '4:3', '3:4', '21:9', '3:2', '2:3'];
export const GROK_VIDEO_RATIOS = ['16:9', '9:16', '3:2', '2:3', '1:1'];
export const VIDEO_RES_OPTIONS = ['1080P', '720P'];

// 本地存储键
export const API_CONFIGS_STORAGE_KEY = 'qiaodoumayi_api_configs';
export const GLOBAL_API_KEY_STORAGE_KEY = 'qiaodoumayi_global_api_key';

// 获取保存的 API 配置
export const getSavedApiConfigs = (): ApiConfig[] => {
    try {
        const saved = localStorage.getItem(API_CONFIGS_STORAGE_KEY);
        if (saved) {
            const configs = JSON.parse(saved) as ApiConfig[];
            // 确保所有默认配置都存在
            const savedIds = new Set(configs.map(c => c.id));
            const missingConfigs = DEFAULT_API_CONFIGS.filter(c => !savedIds.has(c.id));
            const synced = configs.map((c) => {
                if (c.id !== FLUX_3_FAL_MODEL_ID) return c;
                const next = { ...c };
                if (next.provider === 'Flux - 3' || next.provider === 'Flux-3') {
                    next.provider = 'Flux 3 - Fal';
                }
                next.durations = [...FLUX_3_FAL_DURATIONS];
                next.resolutions = [...FLUX_3_FAL_RESOLUTIONS];
                return next;
            });
            return [...synced, ...missingConfigs];
        }
    } catch (e) {
        console.error('加载 API 配置失败:', e);
    }
    return [...DEFAULT_API_CONFIGS];
};

// 保存 API 配置
export const saveApiConfigs = (configs: ApiConfig[]): void => {
    try {
        localStorage.setItem(API_CONFIGS_STORAGE_KEY, JSON.stringify(configs));
    } catch (e) {
        console.error('保存 API 配置失败:', e);
    }
};

// 获取全局 API Key
export const getGlobalApiKey = (): string => {
    try {
        return localStorage.getItem(GLOBAL_API_KEY_STORAGE_KEY) || '';
    } catch {
        return '';
    }
};

// 保存全局 API Key
export const saveGlobalApiKey = (key: string): void => {
    try {
        localStorage.setItem(GLOBAL_API_KEY_STORAGE_KEY, key);
    } catch (e) {
        console.error('保存全局 API Key 失败:', e);
    }
};

// 根据类型获取模型列表
export const getModelsByType = (configs: ApiConfig[], type: ApiType): ApiConfig[] => {
    return configs.filter(c => c.type === type);
};

// 获取模型配置
export const getModelConfig = (configs: ApiConfig[], modelId: string): ApiConfig | undefined => {
    return configs.find(c => c.id === modelId);
};
