import { createRunwareConfigs, getRunwareConfig } from './runwareModels';
import { createRunningHubConfigs, getRunningHubConfig } from './runningHubModels';
import { createRunningHubLlmConfigs } from './runningHubLlm';
import { KLING_COMFLY_CONFIGS, KLING_OFFICIAL_CONFIGS, getKlingOfficialModel } from './klingOfficial';
import { METASO_IMAGE_API_MODEL, METASO_IMAGE_MODEL_ID, METASO_IMAGE_PROTOCOL, METASO_IMAGE_RATIOS, METASO_IMAGE_RESOLUTIONS } from './metasoImage';
import { GEMINI_WEB_VIDEO_RATIOS, geminiVideoMode } from './geminiWebModels';
import { OFFICIAL_IMAGE_CONFIGS, getOfficialImageConfig } from './officialImageModels';
import {
    GOOGLE_OFFICIAL_CHAT_CONFIGS,
    GOOGLE_OFFICIAL_VIDEO_CONFIGS,
    GOOGLE_OMNI_OFFICIAL_RESOLUTIONS,
    GOOGLE_VEO_LITE_OFFICIAL_RESOLUTIONS,
    GOOGLE_VEO_OFFICIAL_DURATIONS,
    GOOGLE_VEO_OFFICIAL_RESOLUTIONS,
    isGoogleChatOfficialModel,
    isGoogleImageOfficialModel,
    isGoogleOfficialModel,
    isGoogleOmniOfficialModel,
    isGoogleVeoOfficialModel,
    isGoogleVideoOfficialModel,
} from './googleOfficialModels';
// API 常量配置
// 这里集中管理所有 API 端点和默认配置，方便一键切换

import type { ApiConfig, ApiEndpoint } from './api.types';
import {
    isKling40VideoModel,
    KLING_40_BASE_URL,
    KLING_40_DEFAULT_DURATION,
    KLING_40_DURATIONS,
    KLING_40_MODEL_ID,
    KLING_40_RATIOS,
    KLING_40_RESOLUTIONS,
} from '../utils/kling40Model';
export { isKling40VideoModel };
import {
    GPT_IMAGE_26_SOON_MODEL_ID,
    GPT_IMAGE_26_SOON_API_MODEL,
    GPT_IMAGE_26_SOON_RATIOS,
    GPT_IMAGE_26_1K_SOON_MODEL_ID,
    GPT_IMAGE_26_1K_SOON_API_MODEL,
    GPT_IMAGE_26_1K_SOON_RATIOS,
    GPT_IMAGE_25_1K_SOON_MODEL_ID,
    GPT_IMAGE_25_1K_SOON_API_MODEL,
} from '../utils/gptImage26SoonIds';
import { SEEDREAM_55_SOON_MODEL_ID, SEEDREAM_50_FLASH_SOON_MODEL_ID, SEEDREAM_SOON_RESOLUTIONS, isSeedreamSoonModel } from '../utils/seedreamSoonIds';
import {
    GEMINI_NANO_BANANA_3_SOON_MODEL_ID,
    GEMINI_NANO_BANANA_3_SOON_API_MODEL,
    GEMINI_NANO_BANANA_3_SOON_RATIOS,
    GEMINI_NANO_BANANA_3_SOON_RESOLUTIONS,
    isGeminiNanoBanana3SoonModel,
} from '../utils/nanoBanana3SoonIds';
export {
    GEMINI_NANO_BANANA_3_SOON_MODEL_ID,
    GEMINI_NANO_BANANA_3_SOON_API_MODEL,
    GEMINI_NANO_BANANA_3_SOON_RATIOS,
    GEMINI_NANO_BANANA_3_SOON_RESOLUTIONS,
    isGeminiNanoBanana3SoonModel,
};
import { isMuseVideoModel, MUSE_VIDEO_MODEL_ID, MUSE_VIDEO_RATIOS, MUSE_VIDEO_DURATIONS, MUSE_VIDEO_RESOLUTIONS } from '../utils/museVideo';
import {
    isSandAiMagi2Model,
    SAND_AI_MAGI2_BASE_URL,
    SAND_AI_MAGI2_DEFAULT_DURATION,
    SAND_AI_MAGI2_DURATIONS,
    SAND_AI_MAGI2_MODEL_ID,
    SAND_AI_MAGI2_RATIOS,
    SAND_AI_MAGI2_RESOLUTIONS,
} from '../utils/sandAiMagi2Soon';
export { isSandAiMagi2Model };
import {
    isSandAiMagi25Model,
    SAND_AI_MAGI25_API_MODEL,
    SAND_AI_MAGI25_BASE_URL,
    SAND_AI_MAGI25_DEFAULT_DURATION,
    SAND_AI_MAGI25_DURATIONS,
    SAND_AI_MAGI25_MODEL_ID,
    SAND_AI_MAGI25_RATIOS,
    SAND_AI_MAGI25_RESOLUTIONS,
} from '../utils/sandAiMagi25Soon';
export { isSandAiMagi25Model };
import {
    isSeedance26FlashSoonModel,
    isSeedance26SoonModel,
    seedance26SoonResolutions,
    SEEDANCE_26_FLASH_SOON_API_MODEL,
    SEEDANCE_26_FLASH_SOON_MODEL_ID,
    SEEDANCE_26_FLASH_SOON_RESOLUTIONS,
    SEEDANCE_26_SOON_API_MODEL,
    SEEDANCE_26_SOON_BASE_URL,
    SEEDANCE_26_SOON_DEFAULT_DURATION,
    SEEDANCE_26_SOON_DURATIONS,
    SEEDANCE_26_SOON_MODEL_ID,
    SEEDANCE_26_SOON_RATIOS,
    SEEDANCE_26_SOON_RESOLUTIONS,
} from '../utils/seedance26Soon';
export {
    isSeedance26FlashSoonModel,
    isSeedance26SoonModel,
    SEEDANCE_26_FLASH_SOON_API_MODEL,
    SEEDANCE_26_FLASH_SOON_MODEL_ID,
    SEEDANCE_26_FLASH_SOON_RESOLUTIONS,
    SEEDANCE_26_SOON_API_MODEL,
    SEEDANCE_26_SOON_BASE_URL,
    SEEDANCE_26_SOON_DEFAULT_DURATION,
    SEEDANCE_26_SOON_DURATIONS,
    SEEDANCE_26_SOON_MODEL_ID,
    SEEDANCE_26_SOON_RATIOS,
    SEEDANCE_26_SOON_RESOLUTIONS,
};
import { OPENROUTER_CHAT_CONFIGS } from './openRouterModels';
import { OPENAI_OFFICIAL_CHAT_CONFIGS } from './openAiOfficialModels';
import { OPENROUTER_IMAGE_CONFIGS, getOpenRouterImageUiRatios, getOpenRouterImageUiResolutions, isOpenRouterImageModel } from './openRouterImageModels';
import { OPENROUTER_VIDEO_CONFIGS, getOpenRouterVideoDefaultDuration, getOpenRouterVideoUiDurations, getOpenRouterVideoUiRatios, getOpenRouterVideoUiResolutions, isOpenRouterVideoModel } from './openRouterVideoModels';
import { getCustomModelConfig, resolveModelUiTemplateId } from './customModelTemplates';
import { resolveCustomVideoControls } from './customVideoControls';
import {
    isGrok3VideoFalModel,
    GROK_3_VIDEO_FAL_MODEL_ID,
    GROK_3_VIDEO_FAL_DURATIONS,
    GROK_3_VIDEO_FAL_RATIOS,
} from '../utils/grok3VideoFal';
import {
    GROK_VOICE_FAL_MODEL_ID,
    GROK_VOICE_FAL_API_MODEL,
} from '../utils/grokVoiceFal';
import {
    QWEN_AUDIO_3_TTS_FAL_MODEL_ID,
    QWEN_AUDIO_3_TTS_FAL_API_MODEL,
    QWEN_AUDIO_31_TTS_PLUS_FAL_MODEL_ID,
    QWEN_AUDIO_31_TTS_PLUS_FAL_API_MODEL,
    QWEN_AUDIO_31_TTS_FLASH_FAL_MODEL_ID,
    QWEN_AUDIO_31_TTS_FLASH_FAL_API_MODEL,
} from '../utils/qwenAudio3TtsFal';
import {
    HEYGEN_VOICE_FAL_MODEL_ID,
    HEYGEN_VOICE_FAL_API_MODEL,
    HEYGEN_VOICE_TURBO_FAL_MODEL_ID,
    HEYGEN_VOICE_TURBO_FAL_API_MODEL,
} from '../utils/heygenVoiceFal';
import {
    GEMINI_31_FLASH_TTS_FAL_MODEL_ID,
    GEMINI_31_FLASH_TTS_FAL_API_MODEL,
} from '../utils/gemini31FlashTtsFal';
import {
    GEMINI_38_FLASH_TTS_FAL_MODEL_ID,
    GEMINI_38_FLASH_TTS_FAL_API_MODEL,
    GEMINI_38_FLASH_LITE_TTS_FAL_MODEL_ID,
    GEMINI_38_FLASH_LITE_TTS_FAL_API_MODEL,
} from '../utils/gemini38FlashTtsFal';
import {
    SEED_AUDIO_FAL_MODEL_ID,
    SEED_AUDIO_FAL_API_MODEL,
} from '../utils/seedAudioFal';
import {
    SEED_AUDIO_15_FAL_MODEL_ID,
    SEED_AUDIO_15_FAL_API_MODEL,
} from '../utils/seedAudio15Fal';
import {
    SEED_AUDIO_VT_FAL_MODEL_ID,
    SEED_AUDIO_VT_FAL_API_MODEL,
} from '../utils/seedAudioVideoTranslationFal';
import {
    SEED_AUDIO_SOON_MODEL_ID,
    SEED_AUDIO_SOON_API_MODEL,
    SEED_AUDIO_SOON_BASE_URL,
} from '../utils/seedAudioSoon';
import {
    ELEVENLABS_MUSIC_V2_FAL_MODEL_ID,
    ELEVENLABS_MUSIC_V2_FAL_API_MODEL,
    ELEVENLABS_MUSIC_V25_FAL_MODEL_ID,
    ELEVENLABS_MUSIC_V25_FAL_API_MODEL,
} from '../utils/elevenlabsMusicFal';
import {
    MINIMAX_MUSIC_25_FAL_MODEL_ID,
    MINIMAX_MUSIC_25_FAL_API_MODEL,
    MINIMAX_MUSIC_FAL_MODEL_ID,
    MINIMAX_MUSIC_FAL_API_MODEL,
} from '../utils/minimaxMusicFal';
import {
    MINIMAX_SPEECH_02_HD_FAL_MODEL_ID,
    MINIMAX_SPEECH_02_HD_FAL_API_PATH,
    MINIMAX_SPEECH_02_TURBO_FAL_MODEL_ID,
    MINIMAX_SPEECH_02_TURBO_FAL_API_PATH,
    MINIMAX_SPEECH_26_HD_FAL_MODEL_ID,
    MINIMAX_SPEECH_26_HD_FAL_API_PATH,
    MINIMAX_SPEECH_26_TURBO_FAL_MODEL_ID,
    MINIMAX_SPEECH_26_TURBO_FAL_API_PATH,
    MINIMAX_SPEECH_28_HD_FAL_MODEL_ID,
    MINIMAX_SPEECH_28_HD_FAL_API_PATH,
    MINIMAX_SPEECH_28_TURBO_FAL_MODEL_ID,
    MINIMAX_SPEECH_28_TURBO_FAL_API_PATH,
    MINIMAX_VOICE_CLONE_FAL_MODEL_ID,
    MINIMAX_VOICE_CLONE_FAL_API_PATH,
    MINIMAX_VOICE_DESIGN_FAL_MODEL_ID,
    MINIMAX_VOICE_DESIGN_FAL_API_PATH,
} from '../utils/minimaxSpeechFal';
import {
    HUNYUAN_3D_PRO_FAL_API_MODEL,
    HUNYUAN_3D_PRO_FAL_MODEL_ID,
    HUNYUAN_3D_RAPID_FAL_API_MODEL,
    HUNYUAN_3D_RAPID_FAL_MODEL_ID,
    HUNYUAN_3D_SMART_TOPOLOGY_FAL_API_PATH,
    HUNYUAN_3D_SMART_TOPOLOGY_FAL_MODEL_ID,
} from '../utils/hunyuan3dFal';
import {
    TRIPO_H3_FAL_API_MODEL,
    TRIPO_H3_FAL_MODEL_ID,
} from '../utils/tripo3dFal';
import {
    ABOT_WORLD_FAL_APP_ID,
    ABOT_WORLD_FAL_MODEL_ID,
} from '../utils/abotWorldFal';
import {
    isGrok15VideoModel,
    GROK_15_VIDEO_MODEL_ID,
    GROK_15_VIDEO_API_MODEL,
    GROK_15_VIDEO_DURATIONS,
    GROK_15_VIDEO_RATIOS,
    GROK_15_VIDEO_RESOLUTIONS,
} from '../utils/grokImagineVideo15';
import {
    isGrok15VideoFalModel,
    isGrok15VideoUiModel,
    GROK_15_VIDEO_FAL_MODEL_ID,
    GROK_15_VIDEO_FAL_DURATIONS,
    GROK_15_VIDEO_FAL_RATIOS,
    GROK_15_VIDEO_FAL_RESOLUTIONS,
} from '../utils/grokImagineVideo15Fal';
import {
    isGrokImagineVideoFalModel,
    GROK_IMAGINE_VIDEO_FAL_MODEL_ID,
    GROK_IMAGINE_VIDEO_FAL_DURATIONS,
    GROK_IMAGINE_VIDEO_FAL_RATIOS,
    GROK_IMAGINE_VIDEO_FAL_RESOLUTIONS,
} from '../utils/grokImagineVideoFal';
import {
    isVeo31VideoFalModel,
    GOOGLE_VEO3_FAL_MODEL_ID,
    GOOGLE_VEO31_PRO_FAL_MODEL_ID,
    GOOGLE_VEO31_FAST_FAL_MODEL_ID,
    GOOGLE_VEO31_LITE_FAL_MODEL_ID,
    VEO31_FAL_DURATIONS,
    VEO31_FAL_RATIOS,
} from '../utils/veo31VideoFal';
import { SEEDANCE_ARK_OFFICIAL_URL } from '../utils/seedanceArkUrl';
import { ALIYUN_VIDEO_OFFICIAL_URL, WAN30_OFFICIAL_MODEL_ID, WAN30_OFFICIAL_RATIOS, isWan30OfficialModel, HAPPYHORSE_OFFICIAL_RATIOS, isHappyHorseOfficialModel } from '../utils/aliyunVideoOfficial';
import { DEEPSEEK_OFFICIAL_BASE_URL, DEEPSEEK_OFFICIAL_CHAT_CAPABILITIES } from '../utils/deepseekOfficial';
import { MIMO_OFFICIAL_BASE_URL } from '../utils/mimoOfficial';
import { getJimengCanvasModel, JIMENG_CANVAS_3D_MODELS, JIMENG_CANVAS_MODELS, RETIRED_JIMENG_CANVAS_VIDEO_MODEL_IDS } from '../utils/jimengCanvasModels';
import { JIMENG_CLI_AUDIO_MODELS } from '../utils/jimengCliAudio';
import {
    JIMENG_CLI_BUILTIN_PROXY_URL,
    getJimengCliRatiosForModel,
    getJimengCliResolutionsForModel,
    isJimengCliVideoModel,
} from '../utils/jimengCliUrl';
import {
    isSora2VideoFalModel,
    isSora2ProFalModel,
    SORA_2_FAL_MODEL_ID,
    SORA_2_PRO_FAL_MODEL_ID,
    SORA_2_FAL_DURATIONS,
    SORA_2_FAL_RATIOS,
} from '../utils/sora2VideoFal';
import {
    isKlingVideoFalModel,
    KLING_V25_TURBO_FAL_MODEL_ID,
    KLING_V26_FAL_MODEL_ID,
    KLING_V3_FAL_MODEL_ID,
    KLING_FAL_DURATIONS_5_10,
    KLING_V3_FAL_DURATIONS,
    KLING_V3_FAL_RESOLUTIONS,
    KLING_FAL_RATIOS,
} from '../utils/klingVideoFal';
import {
    isMiniMaxH3MaxFalModel,
    isMiniMaxH3MaxFalDirectorEnabled,
    isMiniMaxH3MaxFalLiveDirectorEnabled,
    isMiniMaxH3MaxFalCameraEnabled,
    MINIMAX_H3_MAX_FAL_MODEL_ID,
    MINIMAX_H3_MAX_FAL_DURATIONS,
    MINIMAX_H3_MAX_FAL_RATIOS,
    MINIMAX_H3_MAX_FAL_RESOLUTIONS,
} from '../utils/minimaxH3MaxFal';
import {
    isWan30PrimeFalModel,
    WAN30_PRIME_FAL_MODEL_ID,
} from '../utils/wan30PrimeFal';
import {
    isSeedance20FalModel,
    SEEDANCE_20_FAL_MODEL_ID,
    SEEDANCE_20_FAL_DURATIONS,
    SEEDANCE_20_FAL_RATIOS,
    SEEDANCE_20_FAL_RESOLUTIONS,
} from '../utils/seedance20Fal';
import {
    isSeedance25FalDraftModel,
    isSeedance25FalModel,
    SEEDANCE_25_FAL_MODEL_ID,
    SEEDANCE_25_FAL_DRAFT_MODEL_ID,
    SEEDANCE_25_FAL_DURATIONS,
    SEEDANCE_25_FAL_RATIOS,
    SEEDANCE_25_FAL_RESOLUTIONS,
    SEEDANCE_25_FAL_DRAFT_RESOLUTIONS,
} from '../utils/seedance25Fal';
import {
    isSeedance20MiniFalModel,
    SEEDANCE_20_MINI_FAL_MODEL_ID,
    SEEDANCE_20_MINI_FAL_DURATIONS,
    SEEDANCE_20_MINI_FAL_RATIOS,
    SEEDANCE_20_MINI_FAL_RESOLUTIONS,
} from '../utils/seedance20MiniFal';
import {
    isSeedance20FastFalModel,
    SEEDANCE_20_FAST_FAL_MODEL_ID,
    SEEDANCE_20_FAST_FAL_DURATIONS,
    SEEDANCE_20_FAST_FAL_RATIOS,
    SEEDANCE_20_FAST_FAL_RESOLUTIONS,
} from '../utils/seedance20FastFal';
import {
    isSeedance25FlashFalModel,
    SEEDANCE_25_FLASH_FAL_MODEL_ID,
    SEEDANCE_25_FLASH_FAL_DURATIONS,
    SEEDANCE_25_FLASH_FAL_RATIOS,
    SEEDANCE_25_FLASH_FAL_RESOLUTIONS,
} from '../utils/seedance25FlashFal';
import {
    isSeedance26FalModel,
    SEEDANCE_26_FAL_MODEL_ID,
    SEEDANCE_26_FAL_DURATIONS,
    SEEDANCE_26_FAL_RATIOS,
    SEEDANCE_26_FAL_RESOLUTIONS,
} from '../utils/seedance26Fal';
import {
    isGeminiOmniFlashFalModel,
    isGeminiOmniFlash12FalModel,
    GEMINI_OMNI_FLASH_FAL_MODEL_ID,
    GEMINI_OMNI_FLASH_12_FAL_MODEL_ID,
    GEMINI_OMNI_FLASH_FAL_DURATIONS,
    GEMINI_OMNI_FLASH_12_FAL_DURATIONS,
    GEMINI_OMNI_FLASH_FAL_RATIOS,
    GEMINI_OMNI_FLASH_FAL_RESOLUTIONS,
} from '../utils/geminiOmniFlashFal';
import {
    isGeminiOmniFlashSoonModel,
    GEMINI_OMNI_FLASH_SOON_MODEL_ID,
    GEMINI_OMNI_FLASH_SOON_DURATIONS,
    GEMINI_OMNI_FLASH_SOON_RATIOS,
} from '../utils/geminiOmniFlashSoon';
import {
    isKlingNative4kFalModel,
    isKlingO1FalFamily,
    isKlingO1FalModel,
    isKlingO1StandardFalModel,
    isKlingO3FalFamily,
    isKlingO3FalModel,
    isKlingO3StandardFalModel,
    KLING_NATIVE_4K_FAL_MODEL_ID,
    KLING_O1_FAL_MODEL_ID,
    KLING_O1_STANDARD_FAL_MODEL_ID,
    KLING_O3_FAL_MODEL_ID,
    KLING_O3_STANDARD_FAL_MODEL_ID,
    KLING_NATIVE_4K_FAL_DURATIONS,
    KLING_O1_FAL_DURATIONS,
    KLING_NATIVE_4K_FAL_RATIOS,
} from '../utils/klingNative4kFal';
import {
    isHappyHorseFalModel,
    HAPPY_HORSE_FAL_MODEL_ID,
    HAPPY_HORSE_FAL_DURATIONS,
    HAPPY_HORSE_FAL_RATIOS,
    HAPPY_HORSE_FAL_RESOLUTIONS,
} from '../utils/happyHorseFal';
import {
    isHappyWanExtendFalModel,
    HAPPY_WAN_EXTEND_FAL_MODEL_ID,
    HAPPY_WAN_EXTEND_FAL_MODEL_NAME,
    HAPPY_WAN_EXTEND_FAL_DURATIONS,
    HAPPY_WAN_EXTEND_FAL_RATIOS,
    HAPPY_WAN_EXTEND_FAL_RESOLUTIONS,
} from '../utils/happyWanExtendFal';
import {
    isHappyWanPrimeFalModel,
    HAPPY_WAN_PRIME_FAL_MODEL_ID,
    HAPPY_WAN_PRIME_FAL_MODEL_NAME,
    HAPPY_WAN_PRIME_FAL_DURATIONS,
    HAPPY_WAN_PRIME_FAL_RATIOS,
    HAPPY_WAN_PRIME_FAL_RESOLUTIONS,
} from '../utils/happyWanPrimeFal';
import {
    isHappyWanComflyModel,
    HAPPY_WAN_COMFLY_MODEL_ID,
    HAPPY_WAN_PRIME_COMFLY_MODEL_ID,
    HAPPY_WAN_COMFLY_DURATIONS,
    HAPPY_WAN_COMFLY_RATIOS,
    HAPPY_WAN_COMFLY_RESOLUTIONS,
} from '../utils/happyWanComfly';
import {
    isKlingV4FalModel,
    KLING_V4_FAL_MODEL_ID,
    KLING_V4_FAL_DURATIONS,
    KLING_V4_FAL_RATIOS,
    KLING_V4_FAL_RESOLUTIONS,
} from '../utils/klingV4Fal';
import { isReplicateModel, KLING_45_REPLICATE } from '../utils/replicate';
import {
    isKling45FalModel,
    isKling45Model,
    KLING_45_FAL,
    kling45SupportsAdaptiveDuration,
} from '../utils/kling45Fal';
import {
    isViduQ3MixFalModel,
    VIDU_Q3_MIX_FAL_MODEL_ID,
    VIDU_Q3_MIX_FAL_DURATIONS,
    VIDU_Q3_MIX_FAL_RATIOS,
    VIDU_Q3_MIX_FAL_RESOLUTIONS,
} from '../utils/viduQ3MixFal';
import {
    isViduQ3VideoFalModel,
    isViduQ3TurboFalModel,
    isViduQ3ProFalModel,
    VIDU_Q3_TURBO_FAL_MODEL_ID,
    VIDU_Q3_PRO_FAL_MODEL_ID,
    VIDU_Q3_TURBO_FAL_DURATIONS,
    VIDU_Q3_PRO_FAL_DURATIONS,
    VIDU_Q3_FAL_RATIOS,
    VIDU_Q3_FAL_RESOLUTIONS,
    getViduQ3FalDurations,
    getViduQ3FalResolutions,
} from '../utils/viduQ3Fal';
import {
    isViduQ4FalModel,
    VIDU_Q4_FAL_MODEL_ID,
    VIDU_Q4_FAL_DURATIONS,
    VIDU_Q4_FAL_RATIOS,
    VIDU_Q4_FAL_RESOLUTIONS,
} from '../utils/viduQ4Fal';
import {
    isFlux3VideoFalModel,
    FLUX_3_FAL_MODEL_ID,
    FLUX_3_FAL_DURATIONS,
    FLUX_3_FAL_RATIOS,
    FLUX_3_FAL_RESOLUTIONS,
} from '../utils/flux3VideoFal';
import {
    isMuseImageFalModel,
    MUSE_IMAGE_FAL_MODEL_ID,
    MUSE_IMAGE_FAL_ASPECT_RATIOS,
} from '../utils/museImageFal';
import {
    isMaiImage25ProFalModel,
    MAI_IMAGE_25_PRO_FAL_MODEL_ID,
    MAI_IMAGE_25_PRO_FAL_ASPECT_RATIOS,
} from '../utils/maiImage25ProFal';
import {
    isFibo2GenerateFalModel,
    FIBO_2_GENERATE_FAL_MODEL_ID,
    FIBO_2_GENERATE_FAL_ASPECT_RATIOS,
} from '../utils/fibo2GenerateFal';
import {
    isGrokImagineImage20FalModel,
    GROK_IMAGINE_IMAGE_20_FAL_MODEL_ID,
    GROK_IMAGINE_IMAGE_20_FAL_RATIOS,
    GROK_IMAGINE_IMAGE_20_FAL_MAX_REFERENCE_IMAGES,
} from '../utils/grokImagineImage20Fal';
import {
    isGrokImagineImageFalModel,
    GROK_IMAGINE_IMAGE_FAL_MODEL_ID,
    GROK_IMAGINE_IMAGE_QUALITY_FAL_MODEL_ID,
    GROK_IMAGINE_IMAGE_FAL_RATIOS,
    GROK_IMAGINE_IMAGE_FAL_MAX_REFERENCE_IMAGES,
} from '../utils/grokImagineImageFal';
import {
    isQwenImage3FalModel,
    QWEN_IMAGE_3_FAL_MODEL_ID,
    QWEN_IMAGE_3_FAL_ASPECT_RATIOS,
    QWEN_IMAGE_3_FAL_RESOLUTIONS,
} from '../utils/qwenImage3Fal';
import {
    isMiniMaxH3ImageFalModel,
    MINIMAX_H3_IMAGE_FAL_MODEL_ID,
    MINIMAX_H3_IMAGE_FAL_ASPECT_RATIOS,
    MINIMAX_H3_IMAGE_FAL_RESOLUTIONS,
} from '../utils/minimaxH3ImageFal';
import {
    isKlingV4LongImageFalModel,
    KLING_V4_LONG_IMAGE_FAL_MODEL_ID,
    KLING_V4_LONG_IMAGE_FAL_RESOLUTIONS,
} from '../utils/klingV4LongImageFal';
import {
    isKlingV4ImageFalModel,
    KLING_V4_IMAGE_FAL_MODEL_ID,
    KLING_V4_IMAGE_FAL_ASPECT_RATIOS,
    KLING_V4_IMAGE_FAL_RESOLUTIONS,
} from '../utils/klingV4ImageFal';
import {
    isZImageTurboFalModel,
    Z_IMAGE_TURBO_FAL_MODEL_ID,
    Z_IMAGE_TURBO_FAL_ASPECT_RATIOS,
} from '../utils/zImageTurboFal';
import {
    isMossImageFalModel,
    MOSS_IMAGE_FAL_MODEL_ID,
    MOSS_IMAGE_FAL_ASPECT_RATIOS,
} from '../utils/mossImageFal';
import {
    isSeedream50LiteFalModel,
    SEEDREAM_50_LITE_FAL_MODEL_ID,
    SEEDREAM_50_LITE_FAL_ASPECT_RATIOS,
    SEEDREAM_50_LITE_FAL_RESOLUTIONS,
} from '../utils/seedream50LiteFal';
import {
    isSeedream50ProFalModel,
    SEEDREAM_50_PRO_FAL_MODEL_ID,
    SEEDREAM_50_PRO_US_FAL_MODEL_ID,
    SEEDREAM_50_PRO_FAL_ASPECT_RATIOS,
    SEEDREAM_50_PRO_FAL_RESOLUTIONS,
} from '../utils/seedream50ProFal';
import {
    isSeedream55FalModel,
    SEEDREAM_55_FAL_MODEL_ID,
    SEEDREAM_55_FAL_ASPECT_RATIOS,
    SEEDREAM_55_FAL_RESOLUTIONS,
} from '../utils/seedream55Fal';
import {
    isGptImage2FalModel,
    isGptImage25FalModel,
    isAnyGptImageFalModel,
    GPT_IMAGE_2_FAL_MODEL_ID,
    GPT_IMAGE_25_SUNBURST_FAL_MODEL_ID,
    GPT_IMAGE_25_FLARE_FAL_MODEL_ID,
    GPT_IMAGE_26_FLARE_FAL_MODEL_ID,
    GPT_IMAGE_26_SUNBURST_FAL_MODEL_ID,
} from '../utils/gptImage2Fal';
import {
    isFluxVideoUpscaleModel,
    FLUX_VIDEO_UPSCALE_MODEL_ID,
    FLUX_VIDEO_UPSCALE_API_MODEL,
} from '../utils/fluxVideoUpscaleFal';
import {
    isSeedvr2ImageUpscaleModel,
    SEEDVR2_IMAGE_UPSCALE_MODEL_ID,
    SEEDVR2_IMAGE_UPSCALE_API_MODEL,
} from '../utils/seedvr2ImageUpscaleFal';
import {
    isNanoBanana3UpsampleModel,
    NANO_BANANA_3_UPSAMPLE_MODEL_ID,
    NANO_BANANA_3_UPSAMPLE_API_MODEL,
} from '../utils/nanoBanana3UpsampleFal';
import {
    isNanoBanana3FalModel,
    NANO_BANANA_3_FAL_MODEL_ID,
    NANO_BANANA_3_FAL_API_PATH,
    NANO_BANANA_3_FAL_EDIT_API_PATH,
    NANO_BANANA_3_FAL_RATIOS,
} from '../utils/nanoBanana3Fal';
import {
    GPT_IMAGE_2_API_QUALITY_OPTIONS,
    type GptImage2ApiQuality,
    isGptImage2OfficialSizeUiModel,
    GPT_IMAGE_25_SUNBURST_MODEL_ID,
    GPT_IMAGE_25_FLARE_MODEL_ID,
    GPT_IMAGE_26_SUNBURST_MODEL_ID,
    GPT_IMAGE_26_FLARE_MODEL_ID,
} from '../utils/gptImage2OfficialSize';

export { isGrok3VideoFalModel, GROK_3_VIDEO_FAL_MODEL_ID, GROK_3_VIDEO_FAL_DURATIONS };
export { isGrokVoiceFalModel, GROK_VOICE_FAL_MODEL_ID, GROK_VOICE_FAL_API_PATH, GROK_VOICE_FAL_API_MODEL } from '../utils/grokVoiceFal';
export {
    isQwenAudio3TtsFalModel,
    QWEN_AUDIO_3_TTS_FAL_MODEL_ID,
    QWEN_AUDIO_3_TTS_FAL_API_PATH,
    QWEN_AUDIO_3_TTS_FAL_API_MODEL,
} from '../utils/qwenAudio3TtsFal';
export {
    isHeygenVoiceFalModel,
    HEYGEN_VOICE_FAL_MODEL_ID,
    HEYGEN_VOICE_FAL_API_PATH,
    HEYGEN_VOICE_FAL_API_MODEL,
    HEYGEN_VOICE_TURBO_FAL_MODEL_ID,
    HEYGEN_VOICE_TURBO_FAL_API_PATH,
    HEYGEN_VOICE_TURBO_FAL_API_MODEL,
} from '../utils/heygenVoiceFal';
export {
    isGemini31FlashTtsFalModel,
    GEMINI_31_FLASH_TTS_FAL_MODEL_ID,
    GEMINI_31_FLASH_TTS_FAL_API_PATH,
    GEMINI_31_FLASH_TTS_FAL_API_MODEL,
} from '../utils/gemini31FlashTtsFal';
export {
    isGemini38FlashTtsFalModel,
    GEMINI_38_FLASH_TTS_FAL_MODEL_ID,
    GEMINI_38_FLASH_TTS_FAL_API_PATH,
    GEMINI_38_FLASH_TTS_FAL_API_MODEL,
    GEMINI_38_FLASH_LITE_TTS_FAL_MODEL_ID,
    GEMINI_38_FLASH_LITE_TTS_FAL_API_PATH,
    GEMINI_38_FLASH_LITE_TTS_FAL_API_MODEL,
} from '../utils/gemini38FlashTtsFal';
export {
    isSeedAudioFalModel,
    SEED_AUDIO_FAL_MODEL_ID,
    SEED_AUDIO_FAL_API_PATH,
    SEED_AUDIO_FAL_API_MODEL,
} from '../utils/seedAudioFal';
export {
    isSeedAudio15FalModel,
    SEED_AUDIO_15_FAL_MODEL_ID,
    SEED_AUDIO_15_FAL_API_MODEL,
    SEED_AUDIO_15_FAL_TEXT_TO_AUDIO_PATH,
    SEED_AUDIO_15_FAL_VIDEO_DUBBING_PATH,
    SEED_AUDIO_15_FAL_STEM_SEPARATION_PATH,
    SEED_AUDIO_15_FAL_VIDEO_TRANSLATION_PATH,
} from '../utils/seedAudio15Fal';
export {
    isSeedAudioVideoTranslationFalModel,
    SEED_AUDIO_VT_FAL_MODEL_ID,
    SEED_AUDIO_VT_FAL_API_PATH,
    SEED_AUDIO_VT_FAL_API_MODEL,
} from '../utils/seedAudioVideoTranslationFal';
export {
    isElevenlabsMusicFalModel,
    ELEVENLABS_MUSIC_FAL_MODEL_ID,
    ELEVENLABS_MUSIC_V2_FAL_MODEL_ID,
    ELEVENLABS_MUSIC_V25_FAL_MODEL_ID,
    ELEVENLABS_MUSIC_FAL_API_PATH,
    ELEVENLABS_MUSIC_FAL_API_MODEL,
    ELEVENLABS_MUSIC_FAL_LENGTH_MIN_SEC,
    ELEVENLABS_MUSIC_FAL_LENGTH_MAX_SEC,
} from '../utils/elevenlabsMusicFal';
export {
    isMinimaxMusicFalModel,
    MINIMAX_MUSIC_25_FAL_MODEL_ID,
    MINIMAX_MUSIC_26_FAL_MODEL_ID,
    MINIMAX_MUSIC_FAL_MODEL_ID,
    MINIMAX_MUSIC_25_FAL_API_PATH,
    MINIMAX_MUSIC_26_FAL_API_PATH,
    MINIMAX_MUSIC_FAL_API_PATH,
    MINIMAX_MUSIC_25_FAL_API_MODEL,
    MINIMAX_MUSIC_26_FAL_API_MODEL,
    MINIMAX_MUSIC_FAL_API_MODEL,
    MINIMAX_MUSIC_FAL_MIN_PROMPT,
    MINIMAX_MUSIC_FAL_MAX_PROMPT,
} from '../utils/minimaxMusicFal';
export {
    isMinimaxSpeechFalModel,
    MINIMAX_SPEECH_02_HD_FAL_MODEL_ID,
    MINIMAX_SPEECH_02_TURBO_FAL_MODEL_ID,
    MINIMAX_SPEECH_26_HD_FAL_MODEL_ID,
    MINIMAX_SPEECH_26_TURBO_FAL_MODEL_ID,
    MINIMAX_SPEECH_28_HD_FAL_MODEL_ID,
    MINIMAX_SPEECH_28_TURBO_FAL_MODEL_ID,
    MINIMAX_VOICE_CLONE_FAL_MODEL_ID,
    MINIMAX_VOICE_DESIGN_FAL_MODEL_ID,
    MINIMAX_SPEECH_02_HD_FAL_API_PATH,
    MINIMAX_SPEECH_02_TURBO_FAL_API_PATH,
    MINIMAX_SPEECH_26_HD_FAL_API_PATH,
    MINIMAX_SPEECH_26_TURBO_FAL_API_PATH,
    MINIMAX_SPEECH_28_HD_FAL_API_PATH,
    MINIMAX_SPEECH_28_TURBO_FAL_API_PATH,
    MINIMAX_VOICE_CLONE_FAL_API_PATH,
    MINIMAX_VOICE_DESIGN_FAL_API_PATH,
} from '../utils/minimaxSpeechFal';
export {
    isGrok15VideoModel,
    GROK_15_VIDEO_MODEL_ID,
    GROK_15_VIDEO_API_MODEL,
    GROK_15_VIDEO_DURATIONS,
    GROK_15_VIDEO_RATIOS,
    GROK_15_VIDEO_RESOLUTIONS,
};
export {
    isGrok15VideoFalModel,
    isGrok15VideoUiModel,
    GROK_15_VIDEO_FAL_MODEL_ID,
    GROK_15_VIDEO_FAL_DURATIONS,
    GROK_15_VIDEO_FAL_RATIOS,
    GROK_15_VIDEO_FAL_RESOLUTIONS,
};
export {
    isGrokImagineVideoFalModel,
    GROK_IMAGINE_VIDEO_FAL_MODEL_ID,
    GROK_IMAGINE_VIDEO_FAL_DURATIONS,
    GROK_IMAGINE_VIDEO_FAL_RATIOS,
    GROK_IMAGINE_VIDEO_FAL_RESOLUTIONS,
};
export {
    isVeo31VideoFalModel,
    GOOGLE_VEO3_FAL_MODEL_ID,
    GOOGLE_VEO31_PRO_FAL_MODEL_ID,
    GOOGLE_VEO31_FAST_FAL_MODEL_ID,
    GOOGLE_VEO31_LITE_FAL_MODEL_ID,
    VEO31_FAL_DURATIONS,
    VEO31_FAL_RATIOS,
};
export {
    isSora2VideoFalModel,
    isSora2ProFalModel,
    SORA_2_FAL_MODEL_ID,
    SORA_2_PRO_FAL_MODEL_ID,
    SORA_2_FAL_DURATIONS,
    SORA_2_FAL_RATIOS,
};
export {
    isKlingVideoFalModel,
    KLING_V25_TURBO_FAL_MODEL_ID,
    KLING_V26_FAL_MODEL_ID,
    KLING_V3_FAL_MODEL_ID,
    KLING_FAL_DURATIONS_5_10,
    KLING_V3_FAL_DURATIONS,
    KLING_V3_FAL_RESOLUTIONS,
    KLING_FAL_RATIOS,
};
export {
    isMiniMaxH3MaxFalModel,
    isMiniMaxH3MaxFalDirectorEnabled,
    isMiniMaxH3MaxFalLiveDirectorEnabled,
    isMiniMaxH3MaxFalCameraEnabled,
    MINIMAX_H3_MAX_FAL_MODEL_ID,
    MINIMAX_H3_MAX_FAL_DURATIONS,
    MINIMAX_H3_MAX_FAL_RATIOS,
    MINIMAX_H3_MAX_FAL_RESOLUTIONS,
};
export {
    isWan30PrimeFalModel,
    WAN30_PRIME_FAL_MODEL_ID,
};
export {
    isSeedance20FalModel,
    SEEDANCE_20_FAL_MODEL_ID,
    SEEDANCE_20_FAL_DURATIONS,
    SEEDANCE_20_FAL_RATIOS,
    SEEDANCE_20_FAL_RESOLUTIONS,
};
export {
    isSeedance25FalDraftModel,
    isSeedance25FalModel,
    SEEDANCE_25_FAL_MODEL_ID,
    SEEDANCE_25_FAL_DRAFT_MODEL_ID,
    SEEDANCE_25_FAL_DURATIONS,
    SEEDANCE_25_FAL_RATIOS,
    SEEDANCE_25_FAL_RESOLUTIONS,
    SEEDANCE_25_FAL_DRAFT_RESOLUTIONS,
};
export {
    isSeedance20MiniFalModel,
    SEEDANCE_20_MINI_FAL_MODEL_ID,
    SEEDANCE_20_MINI_FAL_DURATIONS,
    SEEDANCE_20_MINI_FAL_RATIOS,
    SEEDANCE_20_MINI_FAL_RESOLUTIONS,
};
export {
    isSeedance20FastFalModel,
    SEEDANCE_20_FAST_FAL_MODEL_ID,
    SEEDANCE_20_FAST_FAL_DURATIONS,
    SEEDANCE_20_FAST_FAL_RATIOS,
    SEEDANCE_20_FAST_FAL_RESOLUTIONS,
};
export {
    isSeedance25FlashFalModel,
    SEEDANCE_25_FLASH_FAL_MODEL_ID,
    SEEDANCE_25_FLASH_FAL_DURATIONS,
    SEEDANCE_25_FLASH_FAL_RATIOS,
    SEEDANCE_25_FLASH_FAL_RESOLUTIONS,
};
export {
    isSeedance26FalModel,
    SEEDANCE_26_FAL_MODEL_ID,
    SEEDANCE_26_FAL_DURATIONS,
    SEEDANCE_26_FAL_RATIOS,
    SEEDANCE_26_FAL_RESOLUTIONS,
};
export function isSeedanceFalModel(modelId: string | undefined | null): boolean {
    return isSeedance20FalModel(modelId)
        || isSeedance20MiniFalModel(modelId)
        || isSeedance20FastFalModel(modelId)
        || isSeedance25FlashFalModel(modelId)
        || isSeedance25FalModel(modelId)
        || isSeedance26FalModel(modelId);
}
export {
    isGeminiOmniFlashFalModel,
    isGeminiOmniFlash12FalModel,
    GEMINI_OMNI_FLASH_FAL_MODEL_ID,
    GEMINI_OMNI_FLASH_12_FAL_MODEL_ID,
    GEMINI_OMNI_FLASH_FAL_DURATIONS,
    GEMINI_OMNI_FLASH_12_FAL_DURATIONS,
    GEMINI_OMNI_FLASH_FAL_RATIOS,
    GEMINI_OMNI_FLASH_FAL_RESOLUTIONS,
};
export {
    isGeminiOmniFlashSoonModel,
    isGeminiOmniFlashCanvasModel,
    GEMINI_OMNI_FLASH_SOON_MODEL_ID,
    GEMINI_OMNI_FLASH_SOON_DURATIONS,
} from '../utils/geminiOmniFlashSoon';
export {
    isKlingNative4kFalModel,
    isKlingO1FalFamily,
    isKlingO1FalModel,
    isKlingO1StandardFalModel,
    isKlingO3FalFamily,
    isKlingO3FalModel,
    isKlingO3StandardFalModel,
    KLING_NATIVE_4K_FAL_MODEL_ID,
    KLING_O1_FAL_MODEL_ID,
    KLING_O1_STANDARD_FAL_MODEL_ID,
    KLING_O3_FAL_MODEL_ID,
    KLING_O3_STANDARD_FAL_MODEL_ID,
    KLING_NATIVE_4K_FAL_DURATIONS,
    KLING_O1_FAL_DURATIONS,
    KLING_NATIVE_4K_FAL_RATIOS,
};
export {
    isHappyHorseFalModel,
    HAPPY_HORSE_FAL_MODEL_ID,
    HAPPY_HORSE_FAL_DURATIONS,
    HAPPY_HORSE_FAL_RATIOS,
    HAPPY_HORSE_FAL_RESOLUTIONS,
};
export {
    isHappyWanExtendFalModel,
    HAPPY_WAN_EXTEND_FAL_MODEL_ID,
    HAPPY_WAN_EXTEND_FAL_MODEL_NAME,
    HAPPY_WAN_EXTEND_FAL_DURATIONS,
    HAPPY_WAN_EXTEND_FAL_RATIOS,
    HAPPY_WAN_EXTEND_FAL_RESOLUTIONS,
};
export {
    isHappyWanPrimeFalModel,
    HAPPY_WAN_PRIME_FAL_MODEL_ID,
    HAPPY_WAN_PRIME_FAL_MODEL_NAME,
    HAPPY_WAN_PRIME_FAL_DURATIONS,
    HAPPY_WAN_PRIME_FAL_RATIOS,
    HAPPY_WAN_PRIME_FAL_RESOLUTIONS,
};
export {
    isHappyWanComflyModel,
    HAPPY_WAN_COMFLY_MODEL_ID,
    HAPPY_WAN_PRIME_COMFLY_MODEL_ID,
    HAPPY_WAN_COMFLY_DURATIONS,
    HAPPY_WAN_COMFLY_RATIOS,
    HAPPY_WAN_COMFLY_RESOLUTIONS,
};
export {
    isKlingV4FalModel,
    KLING_V4_FAL_MODEL_ID,
    KLING_V4_FAL_DURATIONS,
    KLING_V4_FAL_RATIOS,
    KLING_V4_FAL_RESOLUTIONS,
};
export {
    isViduQ3MixFalModel,
    VIDU_Q3_MIX_FAL_MODEL_ID,
    VIDU_Q3_MIX_FAL_DURATIONS,
    VIDU_Q3_MIX_FAL_RATIOS,
    VIDU_Q3_MIX_FAL_RESOLUTIONS,
};
export {
    isViduQ3VideoFalModel,
    isViduQ3TurboFalModel,
    isViduQ3ProFalModel,
    VIDU_Q3_TURBO_FAL_MODEL_ID,
    VIDU_Q3_PRO_FAL_MODEL_ID,
    VIDU_Q3_TURBO_FAL_DURATIONS,
    VIDU_Q3_PRO_FAL_DURATIONS,
    VIDU_Q3_FAL_RATIOS,
    VIDU_Q3_FAL_RESOLUTIONS,
};
export {
    isViduQ4FalModel,
    VIDU_Q4_FAL_MODEL_ID,
    VIDU_Q4_FAL_DURATIONS,
    VIDU_Q4_FAL_RATIOS,
    VIDU_Q4_FAL_RESOLUTIONS,
};
export {
    isFlux3VideoFalModel,
    FLUX_3_FAL_MODEL_ID,
    FLUX_3_FAL_DURATIONS,
    FLUX_3_FAL_RATIOS,
    FLUX_3_FAL_RESOLUTIONS,
};
export {
    isMuseImageFalModel,
    MUSE_IMAGE_FAL_MODEL_ID,
    MUSE_IMAGE_FAL_ASPECT_RATIOS,
};
export {
    isMaiImage25ProFalModel,
    MAI_IMAGE_25_PRO_FAL_MODEL_ID,
    MAI_IMAGE_25_PRO_FAL_ASPECT_RATIOS,
};
export {
    isFibo2GenerateFalModel,
    FIBO_2_GENERATE_FAL_MODEL_ID,
    FIBO_2_GENERATE_FAL_ASPECT_RATIOS,
};
export {
    isGrokImagineImage20FalModel,
    GROK_IMAGINE_IMAGE_20_FAL_MODEL_ID,
    GROK_IMAGINE_IMAGE_20_FAL_RATIOS,
    GROK_IMAGINE_IMAGE_20_FAL_MAX_REFERENCE_IMAGES,
};
export {
    isGrokImagineImageFalModel,
    GROK_IMAGINE_IMAGE_FAL_MODEL_ID,
    GROK_IMAGINE_IMAGE_QUALITY_FAL_MODEL_ID,
    GROK_IMAGINE_IMAGE_FAL_RATIOS,
    GROK_IMAGINE_IMAGE_FAL_MAX_REFERENCE_IMAGES,
};
export {
    isQwenImage3FalModel,
    QWEN_IMAGE_3_FAL_MODEL_ID,
    QWEN_IMAGE_3_FAL_ASPECT_RATIOS,
    QWEN_IMAGE_3_FAL_RESOLUTIONS,
};
export {
    isMiniMaxH3ImageFalModel,
    MINIMAX_H3_IMAGE_FAL_MODEL_ID,
    MINIMAX_H3_IMAGE_FAL_ASPECT_RATIOS,
    MINIMAX_H3_IMAGE_FAL_RESOLUTIONS,
};
export {
    isKlingV4LongImageFalModel,
    KLING_V4_LONG_IMAGE_FAL_MODEL_ID,
    KLING_V4_LONG_IMAGE_FAL_RESOLUTIONS,
};
export {
    isKlingV4ImageFalModel,
    KLING_V4_IMAGE_FAL_MODEL_ID,
    KLING_V4_IMAGE_FAL_ASPECT_RATIOS,
    KLING_V4_IMAGE_FAL_RESOLUTIONS,
};
export {
    isZImageTurboFalModel,
    Z_IMAGE_TURBO_FAL_MODEL_ID,
    Z_IMAGE_TURBO_FAL_ASPECT_RATIOS,
};
export {
    isMossImageFalModel,
    MOSS_IMAGE_FAL_MODEL_ID,
    MOSS_IMAGE_FAL_ASPECT_RATIOS,
};
export {
    isSeedream50LiteFalModel,
    SEEDREAM_50_LITE_FAL_MODEL_ID,
    SEEDREAM_50_LITE_FAL_ASPECT_RATIOS,
    SEEDREAM_50_LITE_FAL_RESOLUTIONS,
};
export {
    isSeedream50ProFalModel,
    SEEDREAM_50_PRO_FAL_MODEL_ID,
    SEEDREAM_50_PRO_US_FAL_MODEL_ID,
    SEEDREAM_50_PRO_FAL_ASPECT_RATIOS,
    SEEDREAM_50_PRO_FAL_RESOLUTIONS,
};
export {
    isSeedream55FalModel,
    SEEDREAM_55_FAL_MODEL_ID,
    SEEDREAM_55_FAL_ASPECT_RATIOS,
    SEEDREAM_55_FAL_RESOLUTIONS,
};
export {
    isGptImage2FalModel,
    isGptImage25FalModel,
    isAnyGptImageFalModel,
    GPT_IMAGE_2_FAL_MODEL_ID,
    GPT_IMAGE_25_SUNBURST_FAL_MODEL_ID,
    GPT_IMAGE_25_FLARE_FAL_MODEL_ID,
    GPT_IMAGE_26_FLARE_FAL_MODEL_ID,
    GPT_IMAGE_26_SUNBURST_FAL_MODEL_ID,
};
export {
    isFluxVideoUpscaleModel,
    FLUX_VIDEO_UPSCALE_MODEL_ID,
};
export {
    isSeedvr2ImageUpscaleModel,
    SEEDVR2_IMAGE_UPSCALE_MODEL_ID,
};
export {
    isNanoBanana3UpsampleModel,
    NANO_BANANA_3_UPSAMPLE_MODEL_ID,
};
export {
    isNanoBanana3FalModel,
    NANO_BANANA_3_FAL_MODEL_ID,
    NANO_BANANA_3_FAL_API_PATH,
    NANO_BANANA_3_FAL_EDIT_API_PATH,
};

// ============================================
// API 端点配置 - 支持一键切换
// ============================================

export const API_ENDPOINTS: ApiEndpoint[] = [
    {
        id: 'comfly',
        name: 'Comfly AI',
        baseUrl: 'https://ai.comfly.org',
        description: '默认 API 端点',
        isDefault: true,
    },
    {
        id: 't8star',
        name: 'T8Star',
        baseUrl: 'https://ai.t8star.org',
        description: '备用 API 端点',
    },
    {
        id: 'soonstudio',
        name: 'Soon',
        baseUrl: 'https://soonstudio.ai',
        description: 'Soonstudio API 端点',
    },
    {
        id: 'midjourney',
        name: 'Midjourney',
        baseUrl: 'https://api.midjourney.com',
        description: 'Midjourney 官方',
    },
    {
        id: 'custom',
        name: '自定义',
        baseUrl: '',
        description: '用户自定义端点',
    },
];

// 默认 API 基础 URL
export const DEFAULT_BASE_URL = 'https://ai.comfly.org';

// 备用 API 基础 URL（一键切换或故障转移时使用）
export const BACKUP_BASE_URL = 'https://ai.t8star.org';

// 谷歌 Gemini 图片生成官方 API 基础 URL（Nano Banana 官方接口，模型接口配置中可见）
export const GEMINI_IMAGE_OFFICIAL_BASE_URL = 'https://generativelanguage.googleapis.com';

export { DEEPSEEK_OFFICIAL_BASE_URL } from '../utils/deepseekOfficial';
export { MIMO_OFFICIAL_BASE_URL } from '../utils/mimoOfficial';

// Grsai 第三方 Nano Banana API 基础 URL（独立配置，不与其他 URL 混用）
export const GRSAI_BASE_URL = 'https://grsaiapi.com';

export function supportsSeedream55Background(modelId: string | undefined): boolean {
    return isSeedream55FalModel(modelId)
        || modelId === 'seedream-5.5-api' || modelId === SEEDREAM_55_SOON_MODEL_ID;
}

export const SEEDREAM_55_BACKGROUND_OPTIONS = ['auto', 'opaque', 'transparent'] as const;
export type Seedream55Background = (typeof SEEDREAM_55_BACKGROUND_OPTIONS)[number];
export const SEEDREAM_55_BACKGROUND_LABELS: Record<Seedream55Background, string> = {
    auto: '自动',
    opaque: '不透明',
    transparent: '透明',
};

export function mapSeedream55Background(value: unknown): Seedream55Background {
    const raw = String(value ?? 'auto').trim().toLowerCase();
    if (raw === 'opaque' || raw === 'transparent') return raw;
    return 'auto';
}

/** Nano Banana Pro - Fal（Comfly /fal → fal-ai/gemini-3-pro-image-preview） */
export function isNanoBanana2FalModel(modelId: string | undefined): boolean {
    return String(modelId || '').trim() === 'nano-banana-2-fal';
}

/** Nano Banana 2 - Fal（Comfly /fal → fal-ai/nano-banana-2） */
export function isGemini31FlashImageFalModel(modelId: string | undefined): boolean {
    return String(modelId || '').trim() === 'gemini-3.1-flash-image-preview-fal';
}

/** Nano Banana 2.1 - Fal（Comfly /fal → google/nano-banana-2.1，有参考图走 /edit） */
export function isGeminiNanoBanana21FalModel(modelId: string | undefined | null): boolean {
    return String(modelId || '').trim() === 'gemini-nano-banana-2.1-fal';
}

/** Nano Banana 2 Lite（Comfly，仅 1K，发送 model=gemini-3.1-flash-lite-image） */
export const GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID = 'gemini-3.1-flash-lite-image';

export function isGemini31FlashLiteImageModel(modelId: string | undefined | null): boolean {
    return String(modelId || '').trim() === GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID;
}

/** Nano Banana 2 Lite - Fal（Comfly /fal → google/nano-banana-2-lite） */
export function isGemini31FlashLiteImageFalModel(modelId: string | undefined | null): boolean {
    return String(modelId || '').trim() === 'gemini-3.1-flash-lite-image-fal';
}

/** Nano Banana - Fal（Comfly /fal → fal-ai/nano-banana） */
export function isNanoBananaFalModel(modelId: string | undefined): boolean {
    return String(modelId || '').trim() === 'nano-banana-fal';
}

export function isAnyNanoBananaFalModel(modelId: string | undefined): boolean {
    return (
        isNanoBananaFalModel(modelId) ||
        isNanoBanana2FalModel(modelId) ||
        isGeminiNanoBanana21FalModel(modelId) ||
        isNanoBanana3FalModel(modelId) ||
        isGemini31FlashImageFalModel(modelId) ||
        isGemini31FlashLiteImageFalModel(modelId)
    );
}

/** Fal 绘画：Nano Banana 系列 + GPT Image 2 / 2.5 + Muse-Image + MAI Image 2.5 Pro + Fibo 2.0 + Grok Imagine / Quality / 2.0 + Qwen Image 3 + MiniMax H3 Image + Z-Image Turbo + MOSS Image + Seedream 5.0 Lite / Pro + Seedream 5.5 */
export function isAnyFalImageModel(modelId: string | undefined): boolean {
    return (
        isAnyNanoBananaFalModel(modelId) ||
        isAnyGptImageFalModel(modelId) ||
        isMuseImageFalModel(modelId) ||
        isMaiImage25ProFalModel(modelId) ||
        isFibo2GenerateFalModel(modelId) ||
        isGrokImagineImageFalModel(modelId) ||
        isGrokImagineImage20FalModel(modelId) ||
        isQwenImage3FalModel(modelId) ||
        isMiniMaxH3ImageFalModel(modelId) ||
        isKlingV4ImageFalModel(modelId) ||
        isKlingV4LongImageFalModel(modelId) ||
        isZImageTurboFalModel(modelId) ||
        isMossImageFalModel(modelId) ||
        isSeedream50LiteFalModel(modelId) ||
        isSeedream50ProFalModel(modelId) ||
        isSeedream55FalModel(modelId)
    );
}

/** 火山文档：Seedance 1.5 pro / 1.0 pro / 1.0 pro fast 输出宽高比（Auto → adaptive） */
export const SEEDANCE_1510_PRO_OFFICIAL_RATIOS = [
    'Auto',
    '21:9',
    '16:9',
    '4:3',
    '1:1',
    '3:4',
    '9:16',
] as const;

/** 方舟官款 + 第三方 `-api`：1.5 pro / 1.0 pro / 1.0 pro fast（不含 lite） */
export function isSeedance1510ProLineArkVideoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    const b = String(modelId).replace(/-api$/i, '');
    return b === 'seedance-1.5-pro' || b === 'seedance-1-0-pro' || b === 'seedance-1-0-pro-fast';
}

/**
 * Seedance 1.5 Pro / 1.0 Pro / 1.0 Pro Fast：方舟官方与 `-api` 共用同一套底部控制（比例、时长、分辨率、有声、镜头固定、首尾帧）。
 */
export function isSeedance1510ProFamilyVideoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isSeedance1510ProLineArkVideoModel(modelId);
}

/** 秘塔 MiniMax H3：POST /v2/video_generation，默认地址不跟全局中转 */
export const MINIMAX_H3_METASO_MODEL_ID = 'minimax-h3-metaso';
export const MINIMAX_H3_METASO_API_MODEL = 'MiniMax-H3';
export const MINIMAX_H3_METASO_BASE_URL = 'https://metaso.cn/api/minimax';
export const MINIMAX_H3_METASO_RATIOS = ['Auto', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] as const;
export const MINIMAX_H3_METASO_RESOLUTIONS = ['768P', '480p', '1080p', '2K'] as const;
/** 480p / 768P / 1080p 最长 30 秒；2K 最长 15 秒 */
export const MINIMAX_H3_METASO_LONG_DURATIONS = Array.from({ length: 27 }, (_, i) => `${i + 4}s`);
export const MINIMAX_H3_METASO_SHORT_DURATIONS = Array.from({ length: 12 }, (_, i) => `${i + 4}s`);

// Verified against https://metaso.cn/api/video-generation/models.
export const METASO_SEEDANCE_MODELS = [
    { id: 'seedance-2.0-mini-metaso', modelName: 'seedance-2.0-mini', provider: 'Seedance 2.0 Mini · 秘塔', resolutions: ['480p', '720p'], maxDuration: 15, maxImages: 9, maxVideos: 3, maxAudios: 3 },
    { id: 'seedance-2.0-fast-metaso', modelName: 'seedance-2.0-fast', provider: 'Seedance 2.0 Fast · 秘塔', resolutions: ['480p', '720p'], maxDuration: 15, maxImages: 9, maxVideos: 3, maxAudios: 3 },
    { id: 'seedance-2.0-metaso', modelName: 'seedance-2.0', provider: 'Seedance 2.0 标准版 · 秘塔', resolutions: ['480p', '720p', '1080p', '4k'], maxDuration: 15, maxImages: 9, maxVideos: 3, maxAudios: 3 },
    { id: 'seedance-2.5-metaso', modelName: 'seedance-2.5', provider: 'Seedance 2.5 · 秘塔', resolutions: ['480p', '720p', '1080p'], maxDuration: 30, maxImages: 30, maxVideos: 10, maxAudios: 10 },
];

export const METASO_HAPPYWAN_MODEL = {
    id: 'happywan-metaso', modelName: 'happywan', provider: 'HappyWan · 秘塔',
    resolutions: ['480p', '720p', '1080p'], minDuration: 2, maxDuration: 45,
    maxImages: 50, maxVideos: 10, maxAudios: 10,
} as const;

// H3 的时长上限随分辨率变化，单独处理。
const METASO_FIXED_DURATION_MODELS = [
    METASO_HAPPYWAN_MODEL,
    ...METASO_SEEDANCE_MODELS.map(model => ({ ...model, minDuration: 4 })),
];

export function getMetasoFixedDurationModel(modelId: string | undefined) {
    return METASO_FIXED_DURATION_MODELS.find(model => model.id === modelId);
}

export function isMetasoModel(modelId: string | undefined): boolean {
    return modelId === METASO_IMAGE_MODEL_ID || isMetasoVideoModel(modelId);
}

export function isMetasoVideoModel(modelId: string | undefined): boolean {
    return isMiniMaxH3MetasoModel(modelId) || !!getMetasoFixedDurationModel(modelId);
}

export function isMiniMaxH3MetasoModel(modelId: string | undefined): boolean {
    return String(modelId || '').trim() === MINIMAX_H3_METASO_MODEL_ID;
}

export function miniMaxH3MetasoDurationCap(resolution?: string): number {
    const r = String(resolution || '').trim().toLowerCase();
    return r === '2k' ? 15 : 30;
}

/** Wan 3.0 通用比例 / 分辨率 / 时长选项 */
export const WAN30_RATIOS = ['Auto', '16:9', '9:16', '1:1', '4:3', '3:4'] as const;
export const WAN30_RESOLUTIONS = ['480P', '720P', '1080P'] as const;
export const WAN30_DURATIONS: string[] = [
    '自适应',
    ...Array.from({ length: 29 }, (_, i) => `${i + 2}s`),
];
export const SEEDANCE25_RATIOS = ['Auto', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] as const;

/**
 * 第三方 Wan 3.0（gpt-best /v1/videos）：
 * 画布单模型 `wan-3.0`；标准 `wan3.0-video` / 快速 `wan3.0-video-prime` 由 settings.wan30Prime 切换。
 * 支持文生 / 首尾帧 / 全能参考，参数用 API 扁平字段。
 */
export const WAN30_API_MODEL_ID = 'wan-3.0';
/** @deprecated 已合并进 wan-3.0，仅用于识别旧节点 / DELETED_MODEL_IDS */
export const WAN30_PRIME_API_MODEL_ID = 'wan-3.0-prime';
export const WAN30_API_MODEL_NAME = 'wan3.0-video';
export const WAN30_PRIME_API_MODEL_NAME = 'wan3.0-video-prime';

export function isWan30ApiVideoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    const id = String(modelId).trim();
    // 兼容尚未迁移的旧「万相3.0 快速」节点 id
    return id === WAN30_API_MODEL_ID || id === WAN30_PRIME_API_MODEL_ID;
}

/** 第三方 Wan 3.0 + Fal Wan 3.0 Prime + 官方 Wan 3.0：共用比例/时长/有声/扩写 UI */
export function isWan30VideoFamily(modelId: string | undefined): boolean {
    return isWan30ApiVideoModel(modelId) || isWan30PrimeFalModel(modelId) || isWan30OfficialModel(modelId);
}

/** 第三方 Wan 3.0：是否走快速版 model（旧节点 id=wan-3.0-prime 视为开启） */
export function isWan30ApiPrimeEnabled(
    modelId: string | undefined,
    settings?: Record<string, unknown> | null,
): boolean {
    if (String(modelId || '').trim() === WAN30_PRIME_API_MODEL_ID) return true;
    return Boolean(settings?.wan30Prime);
}

export function resolveWan30ApiModelName(opts: {
    modelId?: string | null;
    modelName?: string | null;
    prime?: boolean;
}): string {
    if (opts.prime) return WAN30_PRIME_API_MODEL_NAME;
    const id = String(opts.modelId || '').trim();
    if (id === WAN30_PRIME_API_MODEL_ID) return WAN30_PRIME_API_MODEL_NAME;
    const n = String(opts.modelName || '').trim();
    if (n === WAN30_PRIME_API_MODEL_NAME || /prime/i.test(n)) return WAN30_PRIME_API_MODEL_NAME;
    return WAN30_API_MODEL_NAME;
}

/** Seed Audio 渠道：共用音效场景与参考条 UI */
export function isSeedAudioModel(modelId: string | undefined): boolean {
    return String(modelId || '').trim() === SEED_AUDIO_FAL_MODEL_ID;
}

/** 视频生成轮询墙钟：统一 45 分钟。图片仍用 20 分钟。 */
export const API_VIDEO_POLL_TIMEOUT_MS = 45 * 60 * 1000;
/** Comfly 下 Nano Banana Pro（节点配置 `id` 仍为 `nano-banana-2`）默认请求体 `model` 基名 */
export const NANO_BANANA_PRO_COMFLY_DEFAULT_MODEL_NAME = 'nano-banana-pro';

/** 画布 Nano Banana 2（Comfly）请求体 model，不含 -2k/-4k/-512px */
export const GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL = 'gemini-3.1-flash-image-preview';

/** 画布 Nano Banana 2.1（第三方 Comfly）：请求体 model 固定为此名，1K/2K/4K 走 image_size */
export const GEMINI_NANO_BANANA_21_MODEL_ID = 'gemini-nano-banana-2.1';

export function isGeminiNanoBanana21Model(modelId: string | undefined | null): boolean {
    return String(modelId || '').trim().toLowerCase() === GEMINI_NANO_BANANA_21_MODEL_ID;
}

/** 画布 Nano Banana 3（第三方 Comfly）：请求体 model 固定为此名（不带 -2k/-4k/-8k 后缀），1K/2K/4K/8K 走 image_size */
export const GEMINI_NANO_BANANA_3_MODEL_ID = 'gemini-nano-banana-3';

export function isGeminiNanoBanana3Model(modelId: string | undefined | null): boolean {
    const id = String(modelId || '').trim().toLowerCase();
    if (!id) return false;
    if (id.includes('-fal') || id.includes('-official')) {
        return false;
    }
    return id.replace(/-(2k|4k|8k)$/i, '') === GEMINI_NANO_BANANA_3_MODEL_ID;
}

/** 画布 Comfly 渠道的 gemini-3.1-flash-image-preview（排除 Fal / Lite / 官方） */
export function isGemini31FlashImagePreviewComflyModel(
    ...candidates: Array<string | undefined | null>
): boolean {
    return candidates.some((raw) => {
        const id = String(raw || '').trim().toLowerCase();
        if (!id) return false;
        if (id.includes('-fal') || id.includes('-official') || id.includes('lite')) {
            return false;
        }
        const base = id.replace(/-(2k|4k|512px)$/i, '');
        return base === GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL;
    });
}

/**
 * Comfly OpenAI 风格 `/v1/images/generations` | `/v1/images/edits`：解析 Nano Banana Pro 请求体中的 `model`。
 * - UI 为 **2K** → `基名-2k`，**4K** → `基名-4k`，**Auto / 1K** 等 → 仅基名（档位仍由 `image_size` 表达）。
 * - `gemini-3.1-flash-image-preview`、`gemini-nano-banana-2.1` 与 `gemini-nano-banana-3` 不拼 `-2k`/`-4k`/`-8k`，始终用默认名；档位由顶层 `image_size`（1K/2K/4K/8K）表达。
 * - `modelName` 为空或历史值 `nano-banana-2` 时视为 `nano-banana-pro` 基名。
 * - 自定义基名会先去掉末尾 `-2k`/`-4k`/`-8k`（不区分大小写）再按分辨率拼接，避免重复后缀。
 */
export function resolveNanoBananaProComflyApiModelName(
    configuredModelName: string | undefined,
    uiResolution: string | undefined
): string {
    let raw = String(configuredModelName ?? '').trim();
    if (!raw || raw.toLowerCase() === 'nano-banana-2') {
        raw = NANO_BANANA_PRO_COMFLY_DEFAULT_MODEL_NAME;
    }
    const baseStripped = raw.replace(/-(2k|4k|8k)$/i, '');
    const base =
        baseStripped.toLowerCase() === 'nano-banana-pro'
            ? NANO_BANANA_PRO_COMFLY_DEFAULT_MODEL_NAME
            : baseStripped;
    if (isGemini31FlashImagePreviewComflyModel(base)) {
        return GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL;
    }
    if (isGeminiNanoBanana21Model(base) || isGeminiNanoBanana21Model(raw)) {
        return GEMINI_NANO_BANANA_21_MODEL_ID;
    }
    if (isGeminiNanoBanana3Model(base) || isGeminiNanoBanana3Model(raw)) {
        return GEMINI_NANO_BANANA_3_MODEL_ID;
    }
    const r = String(uiResolution ?? 'Auto').trim();
    if (r === '2K') return `${base}-2k`;
    if (r === '4K') return `${base}-4k`;
    return base;
}

/** Comfly 基础 Nano Banana（非 Pro / 非 Fal）：仅 Auto / HD，请求体不传 image_size */
export function isBasicNanoBananaComflyModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return id === 'nano-banana' || id === 'nano-banana-hd';
}

/** 将节点分辨率纠正为 Auto / HD，避免从其它模型带入 1K/2K/4K 导致网关解析为 nano-banana-2k */
export function normalizeNanoBananaComflyNodeSettings(settings: Record<string, unknown>): void {
    const res = String(settings.resolution ?? '').trim();
    if (res !== 'Auto' && res !== 'HD') {
        settings.resolution = 'Auto';
    }
}

/**
 * 是否走 Comfly Nano Banana Pro 发参路径（image_size + model 变体），与绘画节点一致。
 * 扩图/改图等子流程须用 config.id 判定；不能仅用 modelName `nano-banana-pro`（会误落基础 Banana 路径且不带 image_size）。
 */
export function isComflyNanoBananaProImageBuildModel(
    configId: string | undefined,
    modelName?: string | undefined,
): boolean {
    const id = String(configId || '').trim();
    const name = String(modelName ?? '').trim();
    if (isBasicNanoBananaComflyModel(id)) return false;
    if (isGoogleOfficialModel(id) || isGeminiImageOfficialModel(id)) return false;
    if (isNanoBanana2FalModel(id)) return false;
    if (isGeminiNanoBanana21FalModel(id)) return false;
    if (isNanoBanana3FalModel(id)) return false;
    if (isGemini31FlashImageFalModel(id)) return false;
    if (isGemini31FlashLiteImageFalModel(id)) return false;
    if (id === 'nano-banana-2') return true;
    const nameLower = name.toLowerCase();
    if (nameLower === 'nano-banana-pro' || nameLower.startsWith('nano-banana-pro-')) return true;
    const combined = `${id} ${name}`.toLowerCase();
    if (combined.includes('gemini-3.1-flash-image-preview')) return true;
    if (isGemini31FlashLiteImageModel(id) || isGemini31FlashLiteImageModel(name)) return true;
    if (isGeminiNanoBanana21Model(id) || isGeminiNanoBanana21Model(name)) return true;
    if (isGeminiNanoBanana3Model(id) || isGeminiNanoBanana3Model(name)) return true;
    return false;
}

/**
 * comfly Seedance 2.0 默认 model：与仓库内 ComfyUI `nodes_doubao.py` → `Comfly_Doubao_Seedance2_0` 一致
 *（`doubao-seedance-2-0-260128` / `doubao-seedance-2-0-fast-260128` / `doubao-seedance-2.0-mini`）。历史 `sdols-2.0*` 会自动映射到此。
 * 勿用 `doubao-seedance-1-0-lite-t2v*`（文生专用）。若中转要求其它 ID 可在设置改 MODEL ID。
 */
export const SDOLS_UNIFIED_DEFAULT_MODEL = 'doubao-seedance-2-0-260128';

/** Seedance 2.0 Fast（comfly 同款节点默认） */
export const SDOLS_UNIFIED_FAST_DEFAULT_MODEL = 'doubao-seedance-2-0-fast-260128';

/** Seedance 2.0 Mini（comfly / T8Star 同款节点默认，按 TOKEN 计费） */
export const SDOLS_UNIFIED_MINI_DEFAULT_MODEL = 'doubao-seedance-2.0-mini';

/**
 * Seedance 2.5 API（comfly 等中转 /seedance/v3/...）：
 * 发送 `model` 为 `doubao-seedance-2.5`（与中转站约定；官方方舟 Model ID 另为 doubao-seedance-2-5-260628）。
 */
export const SDOLS_SEEDANCE25_DEFAULT_MODEL = 'doubao-seedance-2.5';

/** 画布 id：Seedance 2.5 API（sdols 管线） */
export const SEEDANCE_25_SDOLS_MODEL_ID = 'seedance-2.5-sdols';

/** Seedance 2.5 API：自适应(-1) + 4~30 秒（对齐火山 Seedance 2.5 duration） */
export const SEEDANCE_25_SDOLS_DURATIONS: string[] = [
    '自适应',
    ...Array.from({ length: 27 }, (_, i) => `${i + 4}s`),
];

/**
 * Seedance 2.6 / 2.6 Flash API（comfly 等中转 /seedance/v3/...）：
 * 与 ai.comfly.org 模型详情页一致，model 分别为 `doubao-seedance-2.6` 与 `doubao-seedance-2.6-flash`。
 */
export const SDOLS_SEEDANCE26_DEFAULT_MODEL = 'doubao-seedance-2.6';
export const SEEDANCE_26_SDOLS_MODEL_ID = 'seedance-2.6-sdols';
export const SEEDANCE_26_SDOLS_RESOLUTIONS = ['720p', '1080p', '4k'] as const;

export const SDOLS_SEEDANCE26_FLASH_DEFAULT_MODEL = 'doubao-seedance-2.6-flash';
export const SEEDANCE_26_FLASH_SDOLS_MODEL_ID = 'seedance-2.6-flash-sdols';
export const SEEDANCE_26_FLASH_SDOLS_RESOLUTIONS = ['480p', '720p', '1080p'] as const;

/** 空值或历史误填：回落到上方默认 doubao 型号 */
const SDOLS_LEGACY_MODEL_NAMES = new Set<string>([
    'doubao-seedance-2.0',
    'doubao-seedance-1-0-lite-t2v-250428',
    'sdols-2.0',
    'sdols-2.0-fast',
]);

/** 旧版 / 文档简写 id → ComfyUI 节点所用 model 字符串 */
const SDOLS_ALIAS_TO_COMFY_MODEL: Record<string, string> = {
    'sdols-2.0': SDOLS_UNIFIED_DEFAULT_MODEL,
    'sdols-2.0-fast': SDOLS_UNIFIED_FAST_DEFAULT_MODEL,
};

export function normalizeSdolsUnifiedModelName(
    modelName: string | undefined | null,
    appModelId?: string | null
): string {
    const m = String(modelName ?? '').trim();
    const defaultModel =
        appModelId === 'seedance-2.0-fast-sdols'
            ? SDOLS_UNIFIED_FAST_DEFAULT_MODEL
            : appModelId === 'seedance-2.0-mini-sdols'
              ? SDOLS_UNIFIED_MINI_DEFAULT_MODEL
              : appModelId === SEEDANCE_25_SDOLS_MODEL_ID
                ? SDOLS_SEEDANCE25_DEFAULT_MODEL
                : appModelId === SEEDANCE_26_SDOLS_MODEL_ID
                  ? SDOLS_SEEDANCE26_DEFAULT_MODEL
                  : appModelId === SEEDANCE_26_FLASH_SDOLS_MODEL_ID
                    ? SDOLS_SEEDANCE26_FLASH_DEFAULT_MODEL
                    : SDOLS_UNIFIED_DEFAULT_MODEL;
    if (!m || SDOLS_LEGACY_MODEL_NAMES.has(m)) {
        return defaultModel;
    }
    const aliased = SDOLS_ALIAS_TO_COMFY_MODEL[m.toLowerCase()];
    if (aliased) return aliased;
    return m;
}

// ============================================
// 本地缓存服务器配置
// ============================================

export const LOCAL_CACHE_CONFIG = {
    SERVER_URL: 'http://127.0.0.1:9528', // 与阿里云代理 9527 错开
    PING_INTERVAL: 30000, // 30秒检查一次
};

// ============================================
// 模型配置
// ============================================

export const RETIRED_FLOW_MODEL_IDS = ['flow:gemini-3.1-flash-image', 'flow:gemini-3.1-flash-lite-image', 'flow:veo-fast'];

// 已删除的模型 ID（用于过滤旧配置）
export const DELETED_MODEL_IDS = [
    ...RETIRED_FLOW_MODEL_IDS,
    ...RETIRED_JIMENG_CANVAS_VIDEO_MODEL_IDS,
    'jimeng-cli-4.6', 'jimeng-cli-4.1', 'jimeng-cli-4.0',
    'jimeng-cli-5.0', 'jimeng-cli-3.1', 'jimeng-cli-3.0',
    'jimeng-cli-seedance2.0', 'jimeng-cli-seedance2.0fast', 'jimeng-cli-seedance1.5-pro',
    'jimeng-cli-seedance1.0', 'jimeng-cli-video-3.5pro', 'jimeng-cli-video-3.0pro', 'jimeng-cli-video-3.0',

    'gemini-image',
    'qwen-image',
    'doubao-seedream',
    'jimeng', // Jimeng Video (旧版)
    'jimeng-5.0',
    'jimeng-4.6',
    'jimeng-4.5',
    'jimeng-4.1',
    'jimeng-4.0',
    'jimeng-3.1',
    'jimeng-video-3.0',
    'jimeng-video-3.0-fast',
    'jimeng-video-3.0-pro',
    'jimeng-video-3.5-pro',
    'jimeng-video-seedance-2.0',
    'jimeng-video-seedance-2.0-fast',
    'kling-v1-6',
    'wan-2.5',
    'wan-3.0-prime', // 已合并进 Wan 3.0（settings.wan30Prime）
    'google-veo3.1', // 已移除，使用 Veo 3.1 Pro 代替
    'deepseek-v3', // 已从 Chat 列表移除
    'deepseek-v3-1-250821-thinking', // 已从 Chat 列表移除
    'seedance-2.0-pro-nsfw-volc',
    'seedance-2.0-fast-nsfw-volc',
    'grsai-nano-banana-fast',
    'grsai-nano-banana-pro',
    'grsai-nano-banana-2',
    'z-image-turbo', // 已移除第三方 Z-Image Turbo，保留官方 z-image-official
    'gpt-5-1',
    'gpt-5-2',
    'gpt-5-3-codex',
    'gpt-5.4-mini',
    'gpt-5.4-nano',
    'gpt-5-4-mini',
    'gpt-5-4-nano',
    'gpt-5.4-pro',
    'gpt-5-4-pro',
    'gpt-5.5-pro',
    'gpt-4o',
    // Suno 旧版已下架，统一走 V6 / V6 Wild / V6 Mini
    'suno-v3.0',
    'suno-v3.5',
    'suno-v4',
    'suno-v4.5',
    'suno-v4.5+',
    'suno-v4.5all',
    'suno-v5',
    'suno-v5.5',
    'claude-opus-4-8-thinking', // 已合并进 Claude 4.8 的思考模式开关
    'claude-opus-5-5-thinking', // 已合并进 Claude Opus 5.5 的思考模式开关
    'claude-sonnet-5-5-thinking', // 已合并进 Claude Sonnet 5.5 的思考模式开关
    'claude-haiku-5-5-thinking', // 已合并进 Claude Haiku 5.5 的思考模式开关
    'deepseek-v4-exp-official', // 官方已下线，请求由 deepseek-flash 承接
    'gemini-3.1-flash-lite-preview', // 已合并进 Gemini 3.1 的型号开关
    'gemini-3.5-flash-lite', // 已合并进 Gemini 3.5 的型号开关
    'bria-ad-delayer-fal',
    'openrouter:google/gemma-4-31b-it',
    'openrouter:google/gemma-4-31b-it:free',
    'openrouter:google/gemma-4-26b-a4b-it',
    'openrouter:google/gemma-4-26b-a4b-it:free',
    'openrouter:meta/muse-image',
    // 官方已下架 / 已官宣弃用的 LLM（2026-12-02 清理）
    'deepseek-v4-flash',
    'deepseek-v4-exp',
    'claude-opus-4-5',
    'kimi-k2.5',
    'grok-4',
    'grok-4-fast-non-reasoning',
    'minimax-m2.5-highspeed',
    'minimax-m2.7',
    'openrouter:openai/gpt-5.4-nano',
    'openrouter:anthropic/claude-opus-4.5',
    'openrouter:anthropic/claude-sonnet-4.5',
    'openrouter:anthropic/claude-opus-4.1',
    'openrouter:deepseek/deepseek-v4-flash-0731',
    'openrouter:deepseek/deepseek-v4-flash',
    'openrouter:xiaomi/mimo-v2.5-pro',
    'openrouter:xiaomi/mimo-v2.5',
    'openrouter:moonshotai/kimi-k2.6',
    'openrouter:minimax/minimax-m2.7',
    'openrouter:minimax/minimax-m2.5',
    'openrouter:moonshotai/kimi-k2.5',
    'openrouter:minimax/minimax-m2-her',
    'openrouter:writer/palmyra-x5',
    'openrouter:mistralai/devstral-2512',
    'openrouter:amazon/nova-premier-v1',
    'openrouter:perplexity/sonar-pro-search',
    'openrouter:perplexity/sonar-reasoning-pro',
    'openrouter:perplexity/sonar-pro',
    'openrouter:perplexity/sonar-deep-research',
    'openrouter:perplexity/sonar',
    'rh:llm:deepseek/deepseek-v4-flash-vision-exp',
    'rh:llm:openai/gpt-5.3-codex',
    'rh:llm:anthropic/claude-sonnet-4.5',
    'rh:llm:anthropic/claude-opus-4.5',
    'rh:llm:deepseek/deepseek-v4-flash',
    'rh:llm:openai/gpt-5.4-nano',
    'rh:llm:google/gemini-2.5-flash',
    'rh:llm:minimax/minimax-m2.7',
    'rh:llm:google/gemini-2.5-pro',
    'runware:minimax-m2-7',
    'runware:openai-gpt-5-4-nano',
    // OpenRouter 现网 /api/v1/models 实测已下架的 LLM（2026-12-02）
    'openrouter:moondream/moondream3.1-9b-a2b',
    'openrouter:unbiased/pareto-26.9',
    'openrouter:inception/mercury-2.5',
    'openrouter:nex-agi/nex-n2.5-mini',
    'openrouter:nex-agi/nex-n2.5-pro',
    'openrouter:bytedance-seed/seed-2.0-code',
    'openrouter:liquid/lfm-2.5-2.6b:free',
    'openrouter:thinkingmachines/inkling-small:free',
    'openrouter:poolside/laguna-s-2.1',
    'openrouter:poolside/laguna-s-2.1:free',
    'openrouter:meituan/longcat-2.0',
    'openrouter:thinkingmachines/inkling:free',
    'openrouter:poolside/laguna-xs-2.1',
    'openrouter:poolside/laguna-xs-2.1:free',
    'openrouter:cohere/north-mini-code:free',
    'openrouter:arcee-ai/trinity-large-thinking',
    'openrouter:nvidia/nemotron-3-super-120b-a12b:free',
    'openrouter:inception/mercury-2',
    'openrouter:stepfun/step-3.5-flash',
    'openrouter:upstage/solar-pro-3',
    // OpenRouter / 中转网关现网实测已下架的图像与视频模型（2026-12-02）
    'openrouter:microsoft/mai-image-2.5-pro',
    'openrouter:x-ai/grok-imagine-image-quality',
    'openrouter:kwaivgi/kling-v3.0-pro',
    'openrouter:kwaivgi/kling-video-o1',
    'flux-kontext',
    'runware:bfl-flux-1-kontext-pro',
];

// 比例选项
export const RATIOS = ['Auto', '1:1', '16:9', '9:16', '4:3', '3:4', '21:9', '3:2', '2:3'];
/** Midjourney 绘画比例（与画布 RatioLegendBar 展示一致，含常用扩展比例） */
export const MJ_RATIOS = [
    'Auto', '1:1', '16:9', '9:16', '4:3', '3:4', '21:9', '3:2', '2:3', '4:5', '5:4', '7:4', '4:7',
];
/** Grok 视频（grok-3 等）：含 LongXia / Grok Imagine 常用横竖屏 */
export const GROK_VIDEO_RATIOS = ['16:9', '9:16', '3:2', '2:3', '1:1'];
/** Grok3 Video：可选时长 6s–30s（与中转 API 一致） */
export const GROK_VIDEO_DURATIONS: string[] = Array.from({ length: 25 }, (_, i) => `${i + 6}s`);
// Grok Image：与 xAI 官方 aspect_ratio 一致
// https://docs.x.ai/developers/model-capabilities/images/generation
export const GROK_IMAGE_RATIOS = [
    'Auto',
    '1:1',
    '16:9',
    '9:16',
    '4:3',
    '3:4',
    '3:2',
    '2:3',
    '2:1',
    '1:2',
    '19.5:9',
    '9:19.5',
    '20:9',
    '9:20',
];
/** Grok Imagine / Quality / 2.0：官方 resolution 为 1k / 2k */
export const GROK_IMAGE_RESOLUTIONS = ['Auto', '1K', '2K'];
/** Grok 绘画多图编辑上限（通用 Multi-Image Editing ≤ 3）
 * 文档：https://docs.x.ai/developers/model-capabilities/images/multi-image-editing
 */
export const GROK_IMAGE_MAX_REFERENCE_IMAGES = 3;
/**
 * Grok Imagine 2.0 Multi-ref Editing 上限（2026-08-07 官方公告：最多 5 张）
 * https://x.ai/news/grok-imagine-image-2
 * 注意：旧版「通用多图编辑」文档仍写 3；2.0 以公告为准。
 */
export const GROK_IMAGINE_IMAGE_20_MAX_REFERENCE_IMAGES = 5;
/**
 * Grok Imagine 单次请求输出张数上限（官方 n，最多 10）
 * 文档：https://docs.x.ai/developers/model-capabilities/imagine
 */
export const GROK_IMAGE_MAX_OUTPUT_N = 10;
/** xAI Grok Imagine 2.0 官方 model id */
export const GROK_IMAGINE_IMAGE_20_MODEL_ID = 'grok-imagine-image-2.0';
/**
 * Grok Imagine 2.0 独有 quality（官方仅 low | medium，默认 medium）
 * https://docs.x.ai/developers/model-capabilities/images/generation
 */
export const GROK_IMAGE_QUALITY_OPTIONS = ['medium', 'low'] as const;
export type GrokImageQuality = (typeof GROK_IMAGE_QUALITY_OPTIONS)[number];
export const GROK_IMAGE_QUALITY_LABELS: Record<GrokImageQuality, string> = {
    medium: '中',
    low: '低',
};

// 分辨率选项
export const RESOLUTIONS = ['Auto', '1K', '2K', '4K'];
export const VIDEO_RES_OPTIONS = ['1080P', '720P'];

// Midjourney 版本列表
export const MJ_VERSIONS = [
    { label: 'MJ V9', value: '--v 9' },
    { label: 'MJ V8.2', value: '--v 8.2' },
    { label: 'MJ V8.1', value: '--v 8.1' },
    { label: 'MJ V8', value: '--v 8' },
    { label: 'MJ V7', value: '--v 7' },
    { label: 'MJ V6.1', value: '--v 6.1' },
    { label: 'MJ V6', value: '--v 6' },
    { label: 'MJ V5.2', value: '--v 5.2' },
    { label: 'MJ V5.1', value: '--v 5.1' },
    { label: 'Niji V7', value: '--niji 7' },
    { label: 'Niji V6', value: '--niji 6' },
    { label: 'Niji V5', value: '--niji 5' },
    { label: 'Niji V4', value: '--niji 4' },
];

/** 第三方 Comfly MJ：图片提示词（垫图前缀）上限（最多 4 张） */
export const MJ_IMAGE_PROMPT_MAX = 4;
/** 第三方 Comfly MJ：风格参考 --sref 上限（最多 4 张） */
export const MJ_STYLE_REF_MAX = 4;
/** 第三方 Comfly MJ：主体参考 --oref 上限（最多 1 张） */
export const MJ_SUBJECT_REF_MAX = 1;

// Suno 音乐模型：第三方当前仅 V6 / V6 Wild / V6 Mini
export const DEFAULT_SUNO_MODEL_ID = 'suno-v6';
export const SUNO_VERSIONS = [
    { label: 'V6', value: 'suno-v6' },
    { label: 'V6 Wild', value: 'suno-v6-wild' },
    { label: 'V6 Mini', value: 'suno-v6-mini' },
];

/** 官方 generate / extend 必填 callBackUrl；桌面端以轮询为准，占位即可 */
export const SUNO_CALLBACK_URL_PLACEHOLDER = 'https://api.example.com/callback';

export type SunoV6Mv = 'chirp-hawk' | 'chirp-hawk-wild' | 'chirp-goose';
export type SunoOfficialModel = 'V6' | 'V6_WILD' | 'V6_MINI';

/** 画布模型 id：旧 V3–V5.x 回落到 V6；Wild / Mini 需显式保留。 */
export function normalizeSunoModelId(modelId: string | undefined): string {
    const raw = String(modelId || '').trim();
    const id = raw.toLowerCase();
    if (id.includes('wild') || id.includes('hawk-wild')) return 'suno-v6-wild';
    if (id.includes('mini') || id.includes('goose')) return 'suno-v6-mini';
    if (id === 'suno-v6' || id.includes('v6') || id.includes('hawk')) return 'suno-v6';
    return DEFAULT_SUNO_MODEL_ID;
}

/**
 * 官方兼容网关请求体 `model`。
 * 判断顺序：Wild → Mini → 默认 V6（含旧版本回退）。
 */
export function getSunoOfficialModelParam(modelId: string): SunoOfficialModel {
    const id = normalizeSunoModelId(modelId);
    if (id === 'suno-v6-wild') return 'V6_WILD';
    if (id === 'suno-v6-mini') return 'V6_MINI';
    return 'V6';
}

/** 第三方 Comfly /suno/* 请求体 `mv`：chirp-hawk / chirp-hawk-wild / chirp-goose */
export function getSunoMvParam(modelId: string): SunoV6Mv {
    const id = normalizeSunoModelId(modelId);
    if (id === 'suno-v6-wild') return 'chirp-hawk-wild';
    if (id === 'suno-v6-mini') return 'chirp-goose';
    return 'chirp-hawk';
}

/** 是否为 sunoapi.org / kie 等官方协议网关（可用 /api/v1/generate）；Comfly 等仍走 /suno/* */
export function isSunoOfficialCompatibleBaseUrl(baseUrl: string | undefined): boolean {
    const host = String(baseUrl || '')
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .split('/')[0]
        .split('?')[0];
    if (!host) return false;
    return (
        host.includes('sunoapi.org') ||
        host.includes('sunoapi.com') ||
        host.includes('kie.ai') ||
        host.startsWith('api.kie.') ||
        host.includes('apikie')
    );
}

/** V6 系列字数上限：灵感描述 3000；自定义歌词 / 风格 5000 / 1000；标题 100 */
export function getSunoPromptLimit(_modelId: string, customMode: boolean): number {
    return customMode ? 5000 : 3000;
}

export function getSunoStyleLimit(_modelId: string): number {
    return 1000;
}

export function getSunoTitleLimit(_modelId: string): number {
    return 100;
}

/** 从灵感描述里提取语言/曲风提示，嵌入描述文本（不走 tags，避免被当成自定义歌词） */
export function buildSunoInspirationLanguageHintText(prompt: string): string {
    const p = String(prompt || '');
    const hints: string[] = [];
    if (/韩语|韩文|korea|k-?pop|korean/i.test(p)) {
        hints.push('Lyrics must be written in Korean (한국어 가사)');
    }
    if (/日语|日文|japanese|j-?pop/i.test(p)) {
        hints.push('Lyrics must be written in Japanese');
    }
    if (/英语|英文|\benglish\b/i.test(p)) {
        hints.push('Lyrics must be written in English');
    }
    if (/粤语|广东话|cantonese/i.test(p)) {
        hints.push('Lyrics must be written in Cantonese');
    }
    if (/rap|说唱|嘻哈|hip-?hop/i.test(p)) {
        hints.push('Style: rap / hip-hop');
    }
    return hints.join('. ');
}

/**
 * 灵感描述加强：语言/曲风写进描述正文（Comfly 走 gpt_description_prompt）。
 */
export function strengthenSunoInspirationPrompt(prompt: string, extraStyle?: string): string {
    const p = String(prompt || '').trim();
    if (!p) return p;
    const parts: string[] = [p];
    const langHint = buildSunoInspirationLanguageHintText(p);
    if (langHint) parts.push(langHint);
    const style = String(extraStyle || '').trim();
    if (style) parts.push(`Music style: ${style}`);
    return parts.join('. ');
}

/** @deprecated 灵感模式勿再往 tags 塞 hint；保留给调试/其它调用 */
export function buildSunoInspirationHintTags(prompt: string, extraStyle?: string): string {
    const p = String(prompt || '');
    const tags: string[] = [];
    if (/韩语|韩文|korea|k-?pop|korean/i.test(p)) {
        tags.push('korean', 'k-pop');
    }
    if (/日语|日文|japanese|j-?pop/i.test(p)) {
        tags.push('japanese', 'j-pop');
    }
    if (/英语|英文|\benglish\b/i.test(p)) {
        tags.push('english');
    }
    if (/粤语|广东话|cantonese/i.test(p)) {
        tags.push('cantonese');
    }
    if (/rap|说唱|嘻哈|hip-?hop/i.test(p)) {
        tags.push('rap', 'hip-hop');
    }
    const extra = String(extraStyle || '')
        .split(/[,，、]/)
        .map((s) => s.trim())
        .filter(Boolean);
    tags.push(...extra);
    return [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].join(', ');
}

// ============================================
// 默认 API 配置列表
// ============================================

/** 默认模型清单版本：变更 DEFAULT_API_CONFIGS / DELETED_MODEL_IDS 时递增，触发本地配置合并 */
export const DEFAULT_API_CONFIGS_REVISION = '20261230-google-official-channel';

export const DEFAULT_API_CONFIGS: ApiConfig[] = [
    // ========== Chat Models ==========
    { 
        id: 'gemini-3.1-pro', 
        provider: 'Gemini 3.1', 
        modelName: 'gemini-3.1-pro-preview', 
        type: 'Chat', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    { 
        id: 'gemini-3-flash-thinking', 
        provider: 'Gemini 3 Flash Thinking', 
        modelName: 'gemini-3-flash-preview-thinking-128', 
        type: 'Chat', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: 'gemini-3.5-flash',
        provider: 'Gemini 3.5',
        modelName: 'gemini-3.5-flash',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-3.6-flash',
        provider: 'Gemini 3.6 Flash',
        modelName: 'gemini-3.6-flash',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-3.7-flash',
        provider: 'Gemini 3.7 Flash',
        modelName: 'gemini-3.7-flash',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-3.8-flash',
        provider: 'Gemini 3.8 Flash',
        modelName: 'gemini-3.8-flash',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-4-argon',
        provider: 'Gemini 4 Argon',
        modelName: 'gemini-4-argon',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-4-carbon',
        provider: 'Gemini 4 Carbon',
        modelName: 'gemini-4-carbon',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-4-hydrogen',
        provider: 'Gemini 4 Hydrogen',
        modelName: 'gemini-4-hydrogen',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-4-neon',
        provider: 'Gemini 4 Neon',
        modelName: 'gemini-4-neon',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    { 
        id: 'gpt-5.4', 
        provider: 'GPT 5.4', 
        modelName: 'gpt-5.4', 
        type: 'Chat', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: 'gpt-5.5',
        provider: 'GPT 5.5',
        modelName: 'gpt-5.5',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-5.6-terra',
        provider: 'GPT 5.6 Terra',
        modelName: 'gpt-5.6-terra',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-5.6-luna',
        provider: 'GPT 5.6 Luna',
        modelName: 'gpt-5.6-luna',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-5.6-sol',
        provider: 'GPT 5.6 Sol',
        modelName: 'gpt-5.6-sol',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6-astra',
        provider: 'GPT 6 Astra',
        modelName: 'gpt-6-astra',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6-luna',
        provider: 'GPT 6 Luna',
        modelName: 'gpt-6-luna',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6-sol',
        provider: 'GPT 6 Sol',
        modelName: 'gpt-6-sol',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6.1-sol',
        provider: 'GPT 6.1 Sol',
        modelName: 'gpt-6.1-sol',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6.1-terra',
        provider: 'GPT 6.1 Terra',
        modelName: 'gpt-6.1-terra',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6.2-sol',
        provider: 'GPT 6.2 Sol',
        modelName: 'gpt-6.2-sol',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6.2-astra',
        provider: 'GPT 6.2 Astra',
        modelName: 'gpt-6.2-astra',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'gpt-6.3-astra',
        provider: 'GPT 6.3 Astra',
        modelName: 'gpt-6.3-astra',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'deepseek-v4-flash-official',
        provider: 'DeepSeek V4.1 Flash-1214 官',
        modelName: 'deepseek-flash',
        chatCapabilities: { ...DEEPSEEK_OFFICIAL_CHAT_CAPABILITIES, images: true },
        type: 'Chat',
        key: '',
        url: DEEPSEEK_OFFICIAL_BASE_URL,
    },
    {
        id: 'deepseek-v4.1-flash-1214',
        provider: 'DeepSeek V4.1 Flash-1214',
        modelName: 'deepseek-v4.1-flash-1214',
        chatCapabilities: { contextWindow: 1_000_000, maxOutputTokens: 384 * 1024, tools: true, images: true, videos: false },
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'deepseek-v4.1-flash',
        provider: 'DeepSeek V4.1 Flash',
        modelName: 'deepseek-v4.1-flash',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'deepseek-v4-pro',
        provider: 'DeepSeek V4 Pro',
        modelName: 'deepseek-v4-pro',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'deepseek-v4-pro-official',
        provider: 'DeepSeek V4 Pro-0813 官',
        modelName: 'deepseek-v4-pro',
        chatCapabilities: { ...DEEPSEEK_OFFICIAL_CHAT_CAPABILITIES, images: false },
        type: 'Chat',
        key: '',
        url: DEEPSEEK_OFFICIAL_BASE_URL,
    },
    {
        id: 'mimo-v2.6-pro-official',
        provider: 'MiMo V2.6 Pro 官',
        modelName: 'mimo-v2.6-pro',
        type: 'Chat',
        key: '',
        url: MIMO_OFFICIAL_BASE_URL,
    },
    {
        id: 'mimo-v2.6-flash-official',
        provider: 'MiMo V2.6 Flash 官',
        modelName: 'mimo-v2.6-flash',
        type: 'Chat',
        key: '',
        url: MIMO_OFFICIAL_BASE_URL,
    },
    { 
        id: 'claude-opus-4-6', 
        provider: 'Claude 4.6', 
        modelName: 'claude-opus-4-6', 
        type: 'Chat', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: 'claude-opus-4-7',
        provider: 'Claude 4.7',
        modelName: 'claude-opus-4-7',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'claude-opus-4-8',
        provider: 'Claude 4.8',
        modelName: 'claude-opus-4-8',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-opus-5',
        provider: 'Claude Opus 5',
        modelName: 'claude-opus-5',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-opus-5-5',
        provider: 'Claude Opus 5.5',
        modelName: 'claude-opus-5-5',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-opus-5-6',
        provider: 'Claude Opus 5.6',
        modelName: 'claude-opus-5-6',
        chatCapabilities: { contextWindow: 1_000_000, tools: true, images: true, videos: false },
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-sonnet-5-5',
        provider: 'Claude Sonnet 5.5',
        modelName: 'claude-sonnet-5-5',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-sonnet-5-6',
        provider: 'Claude Sonnet 5.6',
        modelName: 'claude-sonnet-5-6',
        chatCapabilities: { contextWindow: 2_000_000, tools: true, images: true, videos: false },
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-haiku-5-5',
        provider: 'Claude Haiku 5.5',
        modelName: 'claude-haiku-5-5',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-fable-5',
        provider: 'Claude Fable 5',
        modelName: 'claude-fable-5',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-fable-5-1',
        provider: 'Claude Fable 5.1',
        modelName: 'claude-fable-5-1',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-fable-5-2',
        provider: 'Claude Fable 5.2',
        modelName: 'claude-fable-5-2',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'claude-fable-5-2-thinking',
        provider: 'Claude Fable 5.2 Thinking',
        modelName: 'claude-fable-5-2-thinking',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'kimi-k3.1-pro',
        provider: 'Kimi K3.1 Pro',
        modelName: 'kimi-k3.1-pro',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'kimi-k3',
        provider: 'Kimi K3.0',
        modelName: 'kimi-k3',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'grok-4.5',
        provider: 'Grok 4.5',
        modelName: 'grok-4.5',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'grok-4.6',
        provider: 'Grok 4.6',
        modelName: 'grok-4.6',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'grok-4.7',
        provider: 'Grok 4.7',
        modelName: 'grok-4.7',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    { 
        id: 'glm-5-turbo', 
        provider: 'GLM 5 Turbo', 
        modelName: 'glm-5-turbo', 
        type: 'Chat', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: 'glm-5.1',
        provider: 'GLM 5.1',
        modelName: 'glm-5.1',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'glm-5.3',
        provider: 'GLM 5.3',
        modelName: 'glm-5.3',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'glm-5.4',
        provider: 'GLM 5.4',
        modelName: 'glm-5.4',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'qwen3.8-max',
        provider: 'Qwen 3.8 Max',
        modelName: 'qwen3.8-max',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: 'jev-latest',
        provider: 'JEV',
        modelName: 'jev-latest',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    // 方舟官方 Chat 多模态模型（Electron 内置代理转发 /v1/chat/completions → 方舟 /api/v3/chat/completions）
    { 
        id: 'doubao-seed-2-0-pro-260215', 
        provider: 'Seed 2.0 Pro', 
        modelName: 'doubao-seed-2-0-pro-260215', 
        type: 'Chat', 
        key: '', 
        // 代理将把 {baseUrl}/v1/chat/completions 映射到方舟 /api/v3/chat/completions
        url: SEEDANCE_ARK_OFFICIAL_URL 
    },
    {
        id: 'doubao-seed-2-0-code-preview-260215',
        provider: 'Seed 2.0 API',
        modelName: 'doubao-seed-2-0-code-preview-260215',
        type: 'Chat',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    ...OPENROUTER_CHAT_CONFIGS,
    ...OPENAI_OFFICIAL_CHAT_CONFIGS,
    ...GOOGLE_OFFICIAL_CHAT_CONFIGS,
    ...OPENROUTER_IMAGE_CONFIGS,
    ...OPENROUTER_VIDEO_CONFIGS,

    // ========== Image Models ==========
    // 顺序：Nano Banana, Nano Banana 2, GPT-4o Image, GPT Image 1.5, Flux Kontext, Z Image Turbo, Midjourney
    { 
        id: 'nano-banana', 
        provider: 'Nano Banana', 
        modelName: 'nano-banana', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: 'nano-banana-fal',
        provider: 'Nano Banana - Fal',
        modelName: 'nano-banana',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    { 
        id: 'nano-banana-2', 
        provider: 'Nano Banana Pro', 
        modelName: 'nano-banana-pro', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    { 
        id: 'gemini-3.1-flash-image-preview', 
        provider: 'Nano Banana 2', 
        modelName: 'gemini-3.1-flash-image-preview', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: GEMINI_NANO_BANANA_21_MODEL_ID,
        provider: 'Nano Banana 2.1',
        modelName: GEMINI_NANO_BANANA_21_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-nano-banana-2.1-fal',
        provider: 'Nano Banana 2.1 - Fal',
        modelName: 'google/nano-banana-2.1',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: GEMINI_NANO_BANANA_3_MODEL_ID,
        provider: 'Nano Banana 3',
        modelName: GEMINI_NANO_BANANA_3_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: ['Auto', '1K', '2K', '4K', '8K'],
    },
    // Soon 网页版 gemini-nano-banana-3（https://soonstudio.ai/model/google/gemini-nano-banana-3）：
    // 文生图 /v1/images/generations/async，参考图 /v1/images/edits 用 image 文件，支持 14 张参考图、1K–8K、14 档比例、thinking_level、output_format
    {
        id: GEMINI_NANO_BANANA_3_SOON_MODEL_ID,
        provider: 'Nano Banana 3',
        modelName: GEMINI_NANO_BANANA_3_SOON_API_MODEL,
        type: 'Image',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        ratios: [...GEMINI_NANO_BANANA_3_SOON_RATIOS],
        resolutions: [...GEMINI_NANO_BANANA_3_SOON_RESOLUTIONS],
    },
    {
        id: NANO_BANANA_3_FAL_MODEL_ID,
        provider: 'Nano Banana 3 - Fal',
        modelName: NANO_BANANA_3_FAL_API_PATH,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: ['Auto', '1K', '2K', '4K', '8K'],
    },
    {
        id: GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
        provider: 'Nano Banana 2 Lite',
        modelName: GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-3.1-flash-lite-image-fal',
        provider: 'Nano Banana 2 Lite - Fal',
        modelName: 'google/nano-banana-2-lite',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'gemini-3.1-flash-image-preview-fal',
        provider: 'Nano Banana 2 - Fal',
        modelName: 'nano-banana-2',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'nano-banana-2-fal',
        provider: 'Nano Banana Pro - Fal',
        modelName: 'gemini-3-pro-image-preview',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    // 官方图像与谷歌官方视频模型：与原生接口和参数保持一致。
    ...OFFICIAL_IMAGE_CONFIGS,
    ...GOOGLE_OFFICIAL_VIDEO_CONFIGS,
    ...KLING_OFFICIAL_CONFIGS.filter(c => c.type === 'Video'),
    ...KLING_COMFLY_CONFIGS,
    { 
        id: 'gpt-image', 
        provider: 'GPT-4o Image', 
        modelName: 'gpt-4o-image', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    { 
        id: 'gpt-image-1.5', 
        provider: 'GPT Image 1.5', 
        modelName: 'gpt-image-1.5', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: 'gpt-image-2',
        provider: 'GPT Image 2',
        modelName: 'gpt-image-2',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: GPT_IMAGE_25_SUNBURST_MODEL_ID,
        provider: 'GPT Image 2.5 Pro',
        modelName: GPT_IMAGE_25_SUNBURST_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: GPT_IMAGE_25_FLARE_MODEL_ID,
        provider: 'GPT Image 2.5 Fast',
        modelName: GPT_IMAGE_25_FLARE_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: GPT_IMAGE_26_SUNBURST_MODEL_ID,
        provider: 'GPT Image 2.6 Pro',
        modelName: GPT_IMAGE_26_SUNBURST_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: GPT_IMAGE_26_FLARE_MODEL_ID,
        provider: 'GPT Image 2.6 Fast',
        modelName: GPT_IMAGE_26_FLARE_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: SEEDREAM_55_SOON_MODEL_ID,
        provider: 'Seedream 5.5 API',
        modelName: 'seedream-v5.5',
        type: 'Image',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        ratios: ['Auto'],
        resolutions: [...SEEDREAM_SOON_RESOLUTIONS],
    },
    {
        id: SEEDREAM_50_FLASH_SOON_MODEL_ID,
        provider: 'Dola Seedream 5.0 Flash',
        modelName: 'Dola-Seedream-5.0-Flash',
        type: 'Image',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        ratios: ['Auto'],
        resolutions: [...SEEDREAM_SOON_RESOLUTIONS],
    },
    // Soon 网页版 gpt-image-2.6：比例直传（无 1K/2K/4K），无 quality，地址固定 Soon，不跟 Comfly 走
    {
        id: GPT_IMAGE_26_SOON_MODEL_ID,
        provider: 'GPT Image 2.6',
        modelName: GPT_IMAGE_26_SOON_API_MODEL,
        type: 'Image',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        ratios: [...GPT_IMAGE_26_SOON_RATIOS],
        resolutions: [],
    },
    // Soon gpt-image-2.6-1k：分辨率锁定 1K，单次 1 张，支持 quality auto/low，文生图 generations / 参考图 edits
    {
        id: GPT_IMAGE_26_1K_SOON_MODEL_ID,
        provider: 'GPT Image 2.6 1K',
        modelName: GPT_IMAGE_26_1K_SOON_API_MODEL,
        type: 'Image',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        ratios: [...GPT_IMAGE_26_1K_SOON_RATIOS],
        resolutions: [],
    },
    // Soon gpt-image-2.5-1k：分辨率锁定 1K，比例直传，支持 quality
    {
        id: GPT_IMAGE_25_1K_SOON_MODEL_ID,
        provider: 'GPT Image 2.5 1K',
        modelName: GPT_IMAGE_25_1K_SOON_API_MODEL,
        type: 'Image',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        ratios: [...GPT_IMAGE_26_SOON_RATIOS],
        resolutions: [],
    },
    {
        id: 'gpt-image-2-all',
        provider: 'GPT Image 2 -All',
        modelName: 'gpt-image-2-all',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL
    },
    {
        id: GPT_IMAGE_2_FAL_MODEL_ID,
        provider: 'GPT Image 2 - Fal',
        modelName: 'openai/gpt-image-2',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: GPT_IMAGE_25_SUNBURST_FAL_MODEL_ID,
        provider: 'GPT Image 2.5 Pro - Fal',
        modelName: 'openai/gpt-image-2.5/sunburst/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: GPT_IMAGE_25_FLARE_FAL_MODEL_ID,
        provider: 'GPT Image 2.5 Fast - Fal',
        modelName: 'openai/gpt-image-2.5/flare/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: GPT_IMAGE_26_SUNBURST_FAL_MODEL_ID,
        provider: 'GPT Image 2.6 Pro - Fal',
        modelName: 'openai/gpt-image-2.6/sunburst/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: GPT_IMAGE_26_FLARE_FAL_MODEL_ID,
        provider: 'GPT Image 2.6 Fast - Fal',
        modelName: 'openai/gpt-image-2.6/flare/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MUSE_IMAGE_FAL_MODEL_ID,
        provider: 'Muse-Image - Fal',
        modelName: 'meta/muse-image/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MAI_IMAGE_25_PRO_FAL_MODEL_ID,
        provider: 'MAI Image 2.5 Pro - Fal',
        modelName: 'microsoft/mai-image-2.5-pro',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: FIBO_2_GENERATE_FAL_MODEL_ID,
        provider: 'Fibo 2.0 - Fal',
        modelName: 'bria/fibo-2/generate',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    { 
        id: 'qwen-image-edit', 
        provider: 'Qwen Image Edit', 
        modelName: 'qwen-image-edit', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    {
        id: QWEN_IMAGE_3_FAL_MODEL_ID,
        provider: 'Qwen Image 3 - Fal',
        modelName: 'alibaba/qwen-image-3/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...QWEN_IMAGE_3_FAL_RESOLUTIONS],
    },
    {
        id: METASO_IMAGE_MODEL_ID, provider: 'MiniMax H3 Image · 秘塔', modelName: METASO_IMAGE_API_MODEL,
        type: 'Image', key: '', url: MINIMAX_H3_METASO_BASE_URL, customProtocol: METASO_IMAGE_PROTOCOL,
        ratios: [...METASO_IMAGE_RATIOS], resolutions: [...METASO_IMAGE_RESOLUTIONS],
    },
    {
        id: MINIMAX_H3_IMAGE_FAL_MODEL_ID,
        provider: 'MiniMax H3 Image - Fal',
        modelName: 'minimax/h3-image/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...MINIMAX_H3_IMAGE_FAL_RESOLUTIONS],
    },
    {
        id: KLING_V4_IMAGE_FAL_MODEL_ID,
        provider: 'Kling Image V4 - Fal',
        modelName: 'kling/v4/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...KLING_V4_IMAGE_FAL_RESOLUTIONS],
    },
    {
        id: KLING_V4_LONG_IMAGE_FAL_MODEL_ID,
        provider: 'Kling V4 Long Image - Fal',
        modelName: 'kling/v4/long-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...KLING_V4_LONG_IMAGE_FAL_RESOLUTIONS],
    },
    {
        id: SEEDREAM_50_LITE_FAL_MODEL_ID,
        provider: 'Seedream 5.0 Lite - Fal',
        modelName: 'bytedance/seedream/v5/lite/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...SEEDREAM_50_LITE_FAL_RESOLUTIONS],
    },
    {
        id: SEEDREAM_50_PRO_FAL_MODEL_ID,
        provider: 'Seedream 5.0 Pro - Fal',
        modelName: 'bytedance/seedream/v5/pro/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...SEEDREAM_50_PRO_FAL_RESOLUTIONS],
    },
    {
        id: SEEDREAM_50_PRO_US_FAL_MODEL_ID,
        provider: 'Seedream 5.0 Pro US - Fal',
        modelName: 'bytedance/seedream/v5/pro/us/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...SEEDREAM_50_PRO_FAL_RESOLUTIONS],
    },
    {
        id: SEEDREAM_55_FAL_MODEL_ID,
        provider: 'Seedream 5.5 - Fal',
        modelName: 'bytedance/seedream/v5.5/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...SEEDREAM_55_FAL_RESOLUTIONS],
    },
    { 
        id: 'grok-4.1-image', 
        provider: 'Grok 4.1 Image', 
        modelName: 'grok-4.1-image', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    { 
        id: 'grok-4.2-image', 
        provider: 'Grok 4.2 Image', 
        modelName: 'grok-4.2-image', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    // xAI Grok Imagine：第三方网关 POST /v1/images/generations|edits（官方 model 名）
    {
        id: 'grok-imagine-image',
        provider: 'Grok-Imagine',
        modelName: 'grok-imagine-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...GROK_IMAGE_RESOLUTIONS],
    },
    {
        id: GROK_IMAGINE_IMAGE_FAL_MODEL_ID,
        provider: 'Grok-Imagine - Fal',
        modelName: 'xai/grok-imagine-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...GROK_IMAGE_RESOLUTIONS],
    },
    {
        id: 'grok-imagine-image-quality',
        provider: 'Grok-Quality',
        modelName: 'grok-imagine-image-quality',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...GROK_IMAGE_RESOLUTIONS],
    },
    {
        id: GROK_IMAGINE_IMAGE_QUALITY_FAL_MODEL_ID,
        provider: 'Grok-Quality - Fal',
        modelName: 'xai/grok-imagine-image/quality/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...GROK_IMAGE_RESOLUTIONS],
    },
    {
        id: GROK_IMAGINE_IMAGE_20_MODEL_ID,
        provider: 'Grok-Imagine 2.0',
        modelName: GROK_IMAGINE_IMAGE_20_MODEL_ID,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...GROK_IMAGE_RESOLUTIONS],
    },
    {
        id: GROK_IMAGINE_IMAGE_20_FAL_MODEL_ID,
        provider: 'Grok-Imagine 2.0 - Fal',
        modelName: 'xai/grok-imagine-image/v2.0/text-to-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: [...GROK_IMAGE_RESOLUTIONS],
    },
    {
        id: Z_IMAGE_TURBO_FAL_MODEL_ID,
        provider: 'Z-Image Turbo - Fal',
        modelName: 'fal-ai/z-image/turbo',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MOSS_IMAGE_FAL_MODEL_ID,
        provider: 'MOSS Image - Fal',
        modelName: 'fal-ai/moss-image',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    { 
        id: 'mj-v6', 
        provider: 'Midjourney', 
        modelName: 'MJ V6', 
        type: 'Image', 
        key: '', 
        url: DEFAULT_BASE_URL 
    },
    // Seedream 第三方 API（与 Official 相同请求体，POST {baseUrl}/v1/images/generations，默认 comfly）
    {
        id: 'seedream-4.5-api',
        provider: 'Seedream 4.5 API',
        modelName: 'doubao-seedream-4-5-251128',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seedream-4.0-api',
        provider: 'Seedream 4.0 API',
        modelName: 'doubao-seedream-4-0-250828',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seedream-5.0-api',
        provider: 'Seedream 5.0 API',
        modelName: 'doubao-seedream-5-0-260128',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seedream-5.0-pro-api',
        provider: 'Seedream 5.0 Pro API',
        modelName: 'seedream-v5-pro',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'seedream-5.5-api',
        provider: 'Seedream 5.5 API',
        modelName: 'seedream-v5.5',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: ['1K', '1.5K', '2K'],
    },
    {
        id: 'topaz-upscale-image',
        provider: 'Topaz图像放大',
        modelName: 'topaz/upscale/image/precision',
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: SEEDVR2_IMAGE_UPSCALE_MODEL_ID,
        provider: 'SeedVR2图像放大',
        modelName: SEEDVR2_IMAGE_UPSCALE_API_MODEL,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: NANO_BANANA_3_UPSAMPLE_MODEL_ID,
        provider: 'Nano Banana 3 放大 - Fal',
        modelName: NANO_BANANA_3_UPSAMPLE_API_MODEL,
        type: 'Image',
        key: '',
        url: DEFAULT_BASE_URL,
        resolutions: ['2K', '4K', '8K'],
    },

    // ========== 即梦画布 CLI（Tauri 内置 9531，使用 dreamina-canvas 授权）==========
    ...JIMENG_CANVAS_MODELS.map(model => ({
        id: model.id, provider: model.provider, modelName: `canvas:${model.model}`,
        type: model.type as 'Image' | 'Video', key: 'jimeng-cli', url: JIMENG_CLI_BUILTIN_PROXY_URL,
        durations: model.durations, resolutions: model.resolutions,
    })),
    ...JIMENG_CLI_AUDIO_MODELS.map(model => ({
        id: model.id, provider: model.provider, modelName: `canvas:${model.model}`,
        type: model.type as 'Speech' | 'Music', key: 'jimeng-cli', url: JIMENG_CLI_BUILTIN_PROXY_URL,
    })),

    // ========== Video Models ==========
    { 
        id: 'sora-2', 
        provider: 'Sora 2', 
        modelName: 'sora-2', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['4s', '5s', '8s', '10s', '12s', '15s'],
        resolutions: ['720P', '1080P', '2K', '4K']
    },
    { 
        id: 'sora-2-pro', 
        provider: 'Sora 2 Pro', 
        modelName: 'sora-2-pro', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['4s', '8s', '10s', '12s', '15s', '25s'],
        resolutions: ['720P', '1080P', '2K', '4K']
    },
    {
        id: 'sora-2-fal',
        provider: 'Sora 2 - Fal',
        modelName: 'sora-2',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SORA_2_FAL_DURATIONS],
    },
    {
        id: 'sora-2-pro-fal',
        provider: 'Sora 2 Pro - Fal',
        modelName: 'sora-2-pro',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SORA_2_FAL_DURATIONS],
        resolutions: ['720p', '1080p'],
    },
    { 
        id: 'google-veo3', 
        provider: 'Veo 3.1', 
        modelName: 'veo3.1-components', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['8s'],
        resolutions: ['720P', '4K']
    },
    { 
        id: 'google-veo3.1-pro', 
        provider: 'Veo 3.1 Pro', 
        modelName: 'veo3.1-pro', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['8s'],
        resolutions: ['720P', '1080P', '4K']
    },
    { 
        id: 'google-veo3.1-fast', 
        provider: 'Veo 3.1 Fast', 
        modelName: 'veo3.1-fast', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['8s'],
        resolutions: ['720P', '1080P']
    },
    {
        id: 'google-veo3.1-lite',
        provider: 'Veo 3.1 Lite',
        modelName: 'veo3.1-lite',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['8s'],
        resolutions: ['720P', '1080P'],
    },
    {
        id: 'google-veo3-fal',
        provider: 'Veo 3.1 - Fal',
        modelName: 'veo3.1',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VEO31_FAL_DURATIONS],
        resolutions: ['720P', '1080P', '4K'],
    },
    {
        id: 'google-veo3.1-pro-fal',
        provider: 'Veo 3.1 Pro - Fal',
        modelName: 'veo3.1',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VEO31_FAL_DURATIONS],
        resolutions: ['720P', '1080P', '4K'],
    },
    {
        id: 'google-veo3.1-fast-fal',
        provider: 'Veo 3.1 Fast - Fal',
        modelName: 'veo3.1/fast',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VEO31_FAL_DURATIONS],
        resolutions: ['720P', '1080P'],
    },
    {
        id: 'google-veo3.1-lite-fal',
        provider: 'Veo 3.1 Lite - Fal',
        modelName: 'veo3.1/lite',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VEO31_FAL_DURATIONS],
        resolutions: ['720P', '1080P'],
    },
    {
        id: GEMINI_OMNI_FLASH_FAL_MODEL_ID,
        provider: 'Omini-Flash - Fal',
        modelName: 'google/gemini-omni-flash/v1.1',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...GEMINI_OMNI_FLASH_FAL_DURATIONS],
        resolutions: [...GEMINI_OMNI_FLASH_FAL_RESOLUTIONS],
    },
    {
        id: GEMINI_OMNI_FLASH_12_FAL_MODEL_ID,
        provider: 'Omini-Flash 1.2 - Fal',
        modelName: 'google/gemini-omni-flash/v1.2',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...GEMINI_OMNI_FLASH_12_FAL_DURATIONS],
        resolutions: [...GEMINI_OMNI_FLASH_FAL_RESOLUTIONS],
    },
    {
        id: GEMINI_OMNI_FLASH_SOON_MODEL_ID,
        provider: 'Omini-Flash',
        modelName: 'gemini-omni-1.2-flash',
        type: 'Video',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        durations: [...GEMINI_OMNI_FLASH_SOON_DURATIONS],
        resolutions: [...GEMINI_OMNI_FLASH_FAL_RESOLUTIONS],
    },
    {
        id: FLUX_3_FAL_MODEL_ID,
        provider: 'Flux 3 - Fal',
        modelName: 'blackforestlabs/flux-3',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...FLUX_3_FAL_DURATIONS],
        resolutions: [...FLUX_3_FAL_RESOLUTIONS],
    },
    {
        id: 'omini-flash-10s',
        provider: 'Omini',
        modelName: 'omni_flash-10s',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['10s'],
    },
    { 
        id: 'grok-3', 
        provider: 'Grok3', 
        modelName: 'grok-video-3', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: GROK_VIDEO_DURATIONS,
        resolutions: ['720P', '1080P']
    },
    {
        id: 'grok-3-fal',
        provider: 'Grok3 - Fal',
        modelName: 'grok-imagine-video',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: GROK_3_VIDEO_FAL_DURATIONS,
    },
    {
        id: GROK_15_VIDEO_MODEL_ID,
        provider: 'Grok 1.5',
        modelName: GROK_15_VIDEO_API_MODEL,
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: GROK_15_VIDEO_DURATIONS,
        resolutions: [...GROK_15_VIDEO_RESOLUTIONS],
    },
    {
        id: GROK_15_VIDEO_FAL_MODEL_ID,
        provider: 'Grok 1.5 - Fal',
        modelName: 'xai/grok-imagine-video/v1.5/text-to-video',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: GROK_15_VIDEO_FAL_DURATIONS,
        resolutions: [...GROK_15_VIDEO_FAL_RESOLUTIONS],
    },
    {
        id: GROK_IMAGINE_VIDEO_FAL_MODEL_ID,
        provider: 'Grok-Imagine - Fal',
        modelName: 'xai/grok-imagine-video/text-to-video',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: GROK_IMAGINE_VIDEO_FAL_DURATIONS,
        resolutions: [...GROK_IMAGINE_VIDEO_FAL_RESOLUTIONS],
    },
    // MiniMax Hailuo 视频模型
    { 
        id: 'hailuo-2.3', 
        provider: 'Hailuo 2.3', 
        modelName: 'MiniMax-Hailuo-2.3', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['6s', '10s'],
        resolutions: ['768P', '1080P']
    },
    { 
        id: 'hailuo-2.3-fast', 
        provider: 'Hailuo 2.3-Fast', 
        modelName: 'MiniMax-Hailuo-2.3-Fast', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['6s', '10s'],
        resolutions: ['768P', '1080P']
    },
    {
        id: MINIMAX_H3_METASO_MODEL_ID,
        provider: '秘塔H3(低至0.01元一秒)',
        modelName: MINIMAX_H3_METASO_API_MODEL,
        type: 'Video',
        key: '',
        url: MINIMAX_H3_METASO_BASE_URL,
        durations: [...MINIMAX_H3_METASO_LONG_DURATIONS],
        resolutions: [...MINIMAX_H3_METASO_RESOLUTIONS],
    },
    ...METASO_FIXED_DURATION_MODELS.map(model => ({
        id: model.id, provider: model.provider, modelName: model.modelName,
        type: 'Video' as const, key: '', url: MINIMAX_H3_METASO_BASE_URL,
        durations: buildViduSecondDurations(model.minDuration, model.maxDuration),
        resolutions: [...model.resolutions],
    })),
    { 
        id: 'hailuo-2.0', 
        provider: 'Hailuo 2.0', 
        modelName: 'MiniMax-Hailuo-02', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['6s', '10s'],
        resolutions: ['512P', '768P', '1080P']
    },
    // MiniMax-H3（海螺 / 第三方 Comfly：POST /v1/videos multipart，非旧版 /minimax/v1/video_generation）
    {
        id: 'minimax-h3',
        provider: 'MiniMax-H3',
        modelName: 'MiniMax-H3',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['2K', '768P'],
    },
    {
        id: MINIMAX_H3_MAX_FAL_MODEL_ID,
        provider: 'MiniMax H3 Max - Fal',
        modelName: 'minimax/h3-max',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...MINIMAX_H3_MAX_FAL_DURATIONS],
        resolutions: [...MINIMAX_H3_MAX_FAL_RESOLUTIONS],
    },
    // Wan 2.6 视频模型（第三方代理）
    { 
        id: 'wan-2.6', 
        provider: 'Wan 2.6', 
        modelName: 'wan2.6-i2v', 
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['5s', '10s', '15s'],
        resolutions: ['720P', '1080P']
    },
    {
        id: WAN30_API_MODEL_ID,
        provider: 'Wan 3.0',
        modelName: WAN30_API_MODEL_NAME,
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...WAN30_DURATIONS],
        resolutions: ['480P', '720P', '1080P'],
    },
    // Comfly HappyWan / HappyWan Prime（POST /v2/videos/generations）
    {
        id: HAPPY_WAN_COMFLY_MODEL_ID,
        provider: 'HappyWan',
        modelName: HAPPY_WAN_COMFLY_MODEL_ID,
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...HAPPY_WAN_COMFLY_DURATIONS],
        resolutions: [...HAPPY_WAN_COMFLY_RESOLUTIONS],
    },
    {
        id: HAPPY_WAN_PRIME_COMFLY_MODEL_ID,
        provider: 'HappyWan Prime',
        modelName: HAPPY_WAN_PRIME_COMFLY_MODEL_ID,
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...HAPPY_WAN_COMFLY_DURATIONS],
        resolutions: [...HAPPY_WAN_COMFLY_RESOLUTIONS],
    },
    {
        id: WAN30_PRIME_FAL_MODEL_ID,
        provider: 'Wan 3.0 Prime - Fal',
        modelName: 'alibaba/wan-3.0-prime',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...WAN30_DURATIONS],
        resolutions: ['480P', '720P', '1080P'],
    },
    {
        id: HAPPY_HORSE_FAL_MODEL_ID,
        provider: 'Happy Horse 1.0 - Fal',
        modelName: 'alibaba/happy-horse',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...HAPPY_HORSE_FAL_DURATIONS],
        resolutions: [...HAPPY_HORSE_FAL_RESOLUTIONS],
    },
    {
        id: HAPPY_WAN_PRIME_FAL_MODEL_ID,
        provider: 'HappyWan Prime - Fal',
        modelName: HAPPY_WAN_PRIME_FAL_MODEL_NAME,
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...HAPPY_WAN_PRIME_FAL_DURATIONS],
        resolutions: [...HAPPY_WAN_PRIME_FAL_RESOLUTIONS],
    },
    {
        id: HAPPY_WAN_EXTEND_FAL_MODEL_ID,
        provider: 'HappyWan Prime Extend - Fal',
        modelName: HAPPY_WAN_EXTEND_FAL_MODEL_NAME,
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...HAPPY_WAN_EXTEND_FAL_DURATIONS],
        resolutions: [...HAPPY_WAN_EXTEND_FAL_RESOLUTIONS],
    },
    {
        id: WAN30_OFFICIAL_MODEL_ID,
        provider: 'Wan 3.0 官',
        modelName: 'wan3.0-video',
        type: 'Video', key: '', url: ALIYUN_VIDEO_OFFICIAL_URL,
        durations: [...WAN30_DURATIONS],
        resolutions: ['480P', '720P', '1080P'],
    },
    ...(['t2v', 'i2v', 'r2v'] as const).map(mode => ({
        id: `happyhorse-1.1-${mode}-official`,
        provider: `HappyHorse 1.1 ${{ t2v: '文生', i2v: '首帧', r2v: '参考' }[mode]} 官`,
        modelName: `happyhorse-1.1-${mode}`,
        type: 'Video' as const, key: '', url: ALIYUN_VIDEO_OFFICIAL_URL,
        durations: Array.from({ length: 13 }, (_, i) => `${i + 3}s`),
        resolutions: ['480P', '720P', '1080P'],
    })),
    // Wan 2.6 官方视频（阿里云 DashScope - 北京地域）
    // 注意：由于 CORS 限制，需要通过代理访问
    // 开发环境（localhost + http）：通过 Vite 代理
    // Tauri 环境：使用 Tauri 本地代理
    // 生产环境（Web）：需要后端服务器转发，或使用第三方代理（wan-2.6）
    { 
        id: 'wan-2.6-official', 
        provider: 'Wan 2.6 官', 
        modelName: 'wan2.6-i2v-flash', 
        type: 'Video', 
        key: '', // 不再从环境变量读取，让用户自行配置
        url: ALIYUN_VIDEO_OFFICIAL_URL,
        durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['720P', '1080P']
    },
    // Seedance 系列（火山方舟官方，Electron 内置代理转发）
    {
        id: 'seedance-1.5-pro',
        provider: 'Seedance 1.5 Pro',
        modelName: 'doubao-seedance-1-5-pro-251215',
        type: 'Video',
        key: '',
        url: SEEDANCE_ARK_OFFICIAL_URL,
        durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'],
        resolutions: ['480P', '720P', '1080P']
    },
    {
        id: 'seedance-1-0-pro',
        provider: 'Seedance 1.0 Pro',
        modelName: 'doubao-seedance-1-0-pro-250528',
        type: 'Video',
        key: '',
        url: SEEDANCE_ARK_OFFICIAL_URL,
        durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'],
        resolutions: ['480P', '720P', '1080P']
    },
    {
        id: 'seedance-1-0-pro-fast',
        provider: 'Seedance 1.0 Pro fast',
        modelName: 'doubao-seedance-1-0-pro-fast-251015',
        type: 'Video',
        key: '',
        url: SEEDANCE_ARK_OFFICIAL_URL,
        durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'],
        resolutions: ['480P', '720P', '1080P']
    },
    // Seedance 第三方 API（无需本地方舟代理，走统一 Ark 中转路径）
    {
        id: 'seedance-1.5-pro-api',
        provider: 'Seedance 1.5 API',
        modelName: 'doubao-seedance-1-5-pro-251215',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'],
        resolutions: ['480P', '720P', '1080P']
    },
    {
        id: 'seedance-1-0-pro-api',
        provider: 'Seedance 1.0 API',
        modelName: 'doubao-seedance-1-0-pro-250528',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'],
        resolutions: ['480P', '720P', '1080P']
    },
    {
        id: 'seedance-1-0-pro-fast-api',
        provider: 'Seedance 1.0 Fast API',
        modelName: 'doubao-seedance-1-0-pro-fast-251015',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s'],
        resolutions: ['480P', '720P', '1080P']
    },
    {
        id: 'seedance-2-5-260628',
        provider: 'Seedance 2.5 官',
        modelName: 'doubao-seedance-2-5-260628',
        type: 'Video', key: '', url: SEEDANCE_ARK_OFFICIAL_URL,
        durations: ['自适应', ...buildViduSecondDurations(4, 30)],
        resolutions: ['480P', '720P', '1080P'],
    },
    {
        id: 'seedance-2-0-mini-260615',
        provider: 'Seedance 2.0 Mini 官',
        modelName: 'doubao-seedance-2-0-mini-260615',
        type: 'Video', key: '', url: SEEDANCE_ARK_OFFICIAL_URL,
        durations: ['自适应', ...buildViduSecondDurations(4, 15)],
        resolutions: ['480P', '720P'],
    },
    // Seedance 2.0 / 2.0 Fast（火山方舟官方，/api/v3/contents/generations/tasks；与 sdols 中转区分）
    {
        id: 'seedance-2-0-260128',
        provider: 'Seedance 2.0 官',
        modelName: 'doubao-seedance-2-0-260128',
        type: 'Video',
        key: '',
        url: SEEDANCE_ARK_OFFICIAL_URL,
        durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['480P', '720P', '1080P', '4K']
    },
    {
        id: 'seedance-2-0-fast-260128',
        provider: 'Seedance 2.0 Fast 官',
        modelName: 'doubao-seedance-2-0-fast-260128',
        type: 'Video',
        key: '',
        url: SEEDANCE_ARK_OFFICIAL_URL,
        durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['480P', '720P']
    },
    // Seedance 2.0 API / Fast（comfly 等：官方 Ark 格式，路径 /seedance/v3/contents/generations/tasks）
    {
        id: 'seedance-2.0-sdols',
        provider: 'Seedance 2.0 API',
        modelName: SDOLS_UNIFIED_DEFAULT_MODEL,
        type: 'Video',
        key: '',
        url: 'https://ai.comfly.org',
        durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['480p', '720p', '1080p', '4k']
    },
    // Seedance 2.0 Fast（comfly：网关 model 同 nodes_doubao.py）
    {
        id: 'seedance-2.0-fast-sdols',
        provider: 'Seedance 2.0 Fast API',
        modelName: SDOLS_UNIFIED_FAST_DEFAULT_MODEL,
        type: 'Video',
        key: '',
        url: 'https://ai.comfly.org',
        durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['480p', '720p', '1080p']
    },
    // Seedance 2.0 Mini（comfly / T8Star：/seedance/v3/...，model=doubao-seedance-2.0-mini）
    {
        id: 'seedance-2.0-mini-sdols',
        provider: 'Seedance 2.0 Mini API',
        modelName: SDOLS_UNIFIED_MINI_DEFAULT_MODEL,
        type: 'Video',
        key: '',
        url: 'https://ai.comfly.org',
        durations: ['4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['480p', '720p']
    },
    {
        id: SEEDANCE_20_MINI_FAL_MODEL_ID,
        provider: 'Seedance 2.0 Mini - Fal',
        modelName: 'bytedance/seedance-2.0/mini',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SEEDANCE_20_MINI_FAL_DURATIONS],
        resolutions: [...SEEDANCE_20_MINI_FAL_RESOLUTIONS],
    },
    {
        id: SEEDANCE_20_FAST_FAL_MODEL_ID,
        provider: 'Seedance 2.0 Flash - Fal',
        modelName: 'bytedance/seedance-2.0/fast',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SEEDANCE_20_FAST_FAL_DURATIONS],
        resolutions: [...SEEDANCE_20_FAST_FAL_RESOLUTIONS],
    },
    // Seedance 2.5 API（comfly 等：Ark 官方格式 /seedance/v3/...，model=doubao-seedance-2.5）
    {
        id: SEEDANCE_25_SDOLS_MODEL_ID,
        provider: 'Seedance 2.5 API',
        modelName: SDOLS_SEEDANCE25_DEFAULT_MODEL,
        type: 'Video',
        key: '',
        url: 'https://ai.comfly.org',
        durations: [...SEEDANCE_25_SDOLS_DURATIONS],
        resolutions: ['480p', '720p', '1080p'],
    },
    // Seedance 2.6 / 2.6 Flash API（comfly：Ark 官方格式 /seedance/v3/...）
    {
        id: SEEDANCE_26_SDOLS_MODEL_ID,
        provider: 'Seedance 2.6 API',
        modelName: SDOLS_SEEDANCE26_DEFAULT_MODEL,
        type: 'Video',
        key: '',
        url: 'https://ai.comfly.org',
        durations: [...SEEDANCE_25_SDOLS_DURATIONS],
        resolutions: [...SEEDANCE_26_SDOLS_RESOLUTIONS],
    },
    {
        id: SEEDANCE_26_FLASH_SDOLS_MODEL_ID,
        provider: 'Seedance 2.6 Flash API',
        modelName: SDOLS_SEEDANCE26_FLASH_DEFAULT_MODEL,
        type: 'Video',
        key: '',
        url: 'https://ai.comfly.org',
        durations: [...SEEDANCE_25_SDOLS_DURATIONS],
        resolutions: [...SEEDANCE_26_FLASH_SDOLS_RESOLUTIONS],
    },
    {
        id: SEEDANCE_20_FAL_MODEL_ID,
        provider: 'Seedance 2.0 - Fal',
        modelName: 'bytedance/seedance-2.0',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SEEDANCE_20_FAL_DURATIONS],
        resolutions: [...SEEDANCE_20_FAL_RESOLUTIONS],
    },
    {
        id: SEEDANCE_25_FAL_MODEL_ID,
        provider: 'Seedance 2.5 - Fal',
        modelName: 'bytedance/seedance-2.5',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SEEDANCE_25_FAL_DURATIONS],
        resolutions: [...SEEDANCE_25_FAL_RESOLUTIONS],
    },
    {
        id: SEEDANCE_25_FAL_DRAFT_MODEL_ID,
        provider: 'Seedance 2.5 草稿 - Fal',
        modelName: 'bytedance/seedance-2.5',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SEEDANCE_25_FAL_DURATIONS],
        resolutions: [...SEEDANCE_25_FAL_DRAFT_RESOLUTIONS],
    },
    {
        id: SEEDANCE_25_FLASH_FAL_MODEL_ID,
        provider: 'Seedance 2.5 Flash - Fal',
        modelName: 'bytedance/seedance-2.5/flash',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SEEDANCE_25_FLASH_FAL_DURATIONS],
        resolutions: [...SEEDANCE_25_FLASH_FAL_RESOLUTIONS],
    },
    {
        id: SEEDANCE_26_FAL_MODEL_ID,
        provider: 'Seedance 2.6 - Fal',
        modelName: 'bytedance/seedance-2.6',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...SEEDANCE_26_FAL_DURATIONS],
        resolutions: [...SEEDANCE_26_FAL_RESOLUTIONS],
    },
    { 
        id: 'kling-o1', 
        provider: 'Kling O1', 
        modelName: 'kling-video-o1',
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s'],
        resolutions: ['720p', '1080p']
    },
    // 快手可灵 3.0 Omni（omni-video 接口：参考图/视频/主体，3–15s、720/1080/4K、sound）
    {
        id: 'kling-v3-omni',
        provider: 'Kling 3.0 Omni',
        modelName: 'kling-v3-omni',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['720P', '1080P', '4K']
    },
    // 快手可灵 v2.5 Turbo 视频模型
    { 
        id: 'kling-v2-5-turbo', 
        provider: 'Kling v2.5 Turbo', 
        modelName: 'kling-v2-5-turbo',
        type: 'Video', 
        key: '', 
        url: DEFAULT_BASE_URL, 
        durations: ['5s', '10s'],
        resolutions: ['std', 'pro'] // std=高性能, pro=高表现
    },
    // 快手可灵 v2.6 视频模型（支持 5s/10s、std/pro、sound on/off、首尾帧仅 pro）
    {
        id: 'kling-video-v2-6',
        provider: 'Kling v2.6',
        modelName: 'kling-v2-6',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s', '10s'],
        resolutions: ['std', 'pro']
    },
    // 快手可灵 v3 视频模型（3–15s、720/1080、智能分镜、主体、音画同步默认 on）
    {
        id: 'kling-v3',
        provider: 'Kling 3.0',
        modelName: 'kling-v3',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'],
        resolutions: ['720P', '1080P', '4K']
    },
    {
        id: MUSE_VIDEO_MODEL_ID,
        provider: 'Muse Video',
        modelName: MUSE_VIDEO_MODEL_ID,
        type: 'Video',
        key: '',
        url: 'https://api.soonstudio.ai',
        followGlobalBaseUrl: false,
        durations: [...MUSE_VIDEO_DURATIONS],
        resolutions: [...MUSE_VIDEO_RESOLUTIONS],
    },
    // 可灵 4.0：Soon /v1/videos 官方请求体（参考图/视频/音频），地址固定 Soon，不跟 Comfly 走
    {
        id: KLING_40_MODEL_ID,
        provider: 'Kling 4.0',
        modelName: 'kling-4.0',
        type: 'Video',
        key: '',
        url: KLING_40_BASE_URL,
        durations: [...KLING_40_DURATIONS],
        resolutions: [...KLING_40_RESOLUTIONS],
    },
    // Sand AI MAGI-2：Soon /sand-ai/v1/magi-2/{text|image|reference}-to-video，地址固定 Soon
    {
        id: SAND_AI_MAGI2_MODEL_ID,
        provider: 'MAGI-2',
        modelName: 'sand-ai/magi-2',
        type: 'Video',
        key: '',
        url: SAND_AI_MAGI2_BASE_URL,
        followGlobalBaseUrl: false,
        durations: [...SAND_AI_MAGI2_DURATIONS],
        resolutions: [...SAND_AI_MAGI2_RESOLUTIONS],
    },
    // Sand AI MAGI-2.5：Soon POST /v1/videos（model: magi-2.5），仅文生/全能参考，不支持首尾帧，地址固定 Soon
    {
        id: SAND_AI_MAGI25_MODEL_ID,
        provider: 'MAGI-2.5',
        modelName: SAND_AI_MAGI25_API_MODEL,
        type: 'Video',
        key: '',
        url: SAND_AI_MAGI25_BASE_URL,
        followGlobalBaseUrl: false,
        durations: [...SAND_AI_MAGI25_DURATIONS],
        resolutions: [...SAND_AI_MAGI25_RESOLUTIONS],
    },
    // Seedance 2.6 / 2.6 Flash：Soon /seedance/v3/contents/generations/tasks，地址固定 Soon，不跟 Comfly 走
    {
        id: SEEDANCE_26_SOON_MODEL_ID,
        provider: 'Seedance 2.6 - Soon',
        modelName: SEEDANCE_26_SOON_API_MODEL,
        type: 'Video',
        key: '',
        url: SEEDANCE_26_SOON_BASE_URL,
        followGlobalBaseUrl: false,
        durations: [...SEEDANCE_26_SOON_DURATIONS],
        resolutions: [...SEEDANCE_26_SOON_RESOLUTIONS],
    },
    {
        id: SEEDANCE_26_FLASH_SOON_MODEL_ID,
        provider: 'Seedance 2.6 Flash - Soon',
        modelName: SEEDANCE_26_FLASH_SOON_API_MODEL,
        type: 'Video',
        key: '',
        url: SEEDANCE_26_SOON_BASE_URL,
        followGlobalBaseUrl: false,
        durations: [...SEEDANCE_26_SOON_DURATIONS],
        resolutions: [...SEEDANCE_26_FLASH_SOON_RESOLUTIONS],
    },
    { ...KLING_45_FAL, url: DEFAULT_BASE_URL },
    KLING_45_REPLICATE,
    {
        id: KLING_V4_FAL_MODEL_ID,
        provider: 'Kling 4.0 - Fal',
        modelName: 'kling/v4',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_V4_FAL_DURATIONS],
        resolutions: [...KLING_V4_FAL_RESOLUTIONS],
    },
    {
        id: 'kling-v2-5-turbo-fal',
        provider: 'Kling v2.5 Turbo - Fal',
        modelName: 'kling-video/v2.5-turbo/pro',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_FAL_DURATIONS_5_10],
    },
    {
        id: 'kling-video-v2-6-fal',
        provider: 'Kling v2.6 - Fal',
        modelName: 'kling-video/v2.6/pro',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_FAL_DURATIONS_5_10],
    },
    {
        id: 'kling-v3-fal',
        provider: 'Kling 3.0 - Fal',
        modelName: 'kling-video/v3/pro',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_V3_FAL_DURATIONS],
        resolutions: [...KLING_V3_FAL_RESOLUTIONS],
    },
    {
        id: KLING_O1_STANDARD_FAL_MODEL_ID,
        provider: 'Kling O1 - Fal',
        modelName: 'kling-video/o1/standard',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_O1_FAL_DURATIONS],
    },
    {
        id: KLING_O1_FAL_MODEL_ID,
        provider: 'Kling O1 Pro - Fal',
        modelName: 'kling-video/o1',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_O1_FAL_DURATIONS],
    },
    {
        id: KLING_O3_STANDARD_FAL_MODEL_ID,
        provider: 'Kling O3 - Fal',
        modelName: 'kling-video/o3/standard',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_NATIVE_4K_FAL_DURATIONS],
    },
    {
        id: KLING_O3_FAL_MODEL_ID,
        provider: 'Kling O3 Omni - Fal',
        modelName: 'kling-video/o3/pro',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_NATIVE_4K_FAL_DURATIONS],
    },
    {
        id: KLING_NATIVE_4K_FAL_MODEL_ID,
        provider: 'Kling-Native 4K - Fal',
        modelName: 'kling-video/o3/4k',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...KLING_NATIVE_4K_FAL_DURATIONS],
    },
    // Vidu 视频模型（与 API 一致：img2video 支持 viduq2-pro/viduq2-turbo/vidu2.0 等）
    {
        id: 'vidu-q2',
        provider: 'Vidu Q2',
        modelName: 'viduq2-pro',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s', '10s'],
        resolutions: ['360p', '540p', '720p', '1080p']
    },
    {
        id: 'vidu-q2-turbo',
        provider: 'Vidu Q2 Turbo',
        modelName: 'viduq2-turbo',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s', '10s'],
        resolutions: ['360p', '540p', '720p', '1080p']
    },
    {
        id: 'vidu-2.0',
        provider: 'Vidu 2.0',
        modelName: 'vidu2.0',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s', '10s'],
        resolutions: ['360p', '540p', '720p', '1080p']
    },
    {
        id: 'vidu-q3-pro',
        provider: 'Vidu Q3 Pro',
        modelName: 'viduq3-pro',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s', '10s'],
        resolutions: ['360p', '540p', '720p', '1080p']
    },
    {
        id: 'vidu-q3-turbo',
        provider: 'Vidu Q3 Turbo',
        modelName: 'viduq3-turbo',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s', '10s'],
        resolutions: ['540p', '720p', '1080p']
    },
    {
        id: VIDU_Q3_MIX_FAL_MODEL_ID,
        provider: 'Vidu Q3 Mix - Fal',
        modelName: 'fal-ai/vidu/q3/reference-to-video/mix',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VIDU_Q3_MIX_FAL_DURATIONS],
        resolutions: [...VIDU_Q3_MIX_FAL_RESOLUTIONS],
    },
    {
        id: VIDU_Q3_TURBO_FAL_MODEL_ID,
        provider: 'Vidu Q3 Turbo - Fal',
        modelName: 'fal-ai/vidu/q3/text-to-video/turbo',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VIDU_Q3_TURBO_FAL_DURATIONS],
        resolutions: [...VIDU_Q3_FAL_RESOLUTIONS],
    },
    {
        id: VIDU_Q3_PRO_FAL_MODEL_ID,
        provider: 'Vidu Q3 Pro - Fal',
        modelName: 'fal-ai/vidu/q3/text-to-video',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VIDU_Q3_PRO_FAL_DURATIONS],
        resolutions: [...VIDU_Q3_FAL_RESOLUTIONS],
    },
    {
        id: VIDU_Q4_FAL_MODEL_ID,
        provider: 'Vidu Q4 - Fal',
        modelName: 'fal-ai/vidu/q4/reference-to-video',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: [...VIDU_Q4_FAL_DURATIONS],
        resolutions: [...VIDU_Q4_FAL_RESOLUTIONS],
    },
    // Midjourney Video - MJ 视频模型（一次生成4个视频）
    // Midjourney Video - MJ 视频模型（一次生成4个视频）
    {
        id: 'mj-video',
        provider: 'MJ Video',
        modelName: 'mj-video',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
        durations: ['5s']
    },
    {
        id: 'topaz-upscale-video',
        provider: 'Topaz视频放大',
        modelName: 'topaz/upscale/video/precision',
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: FLUX_VIDEO_UPSCALE_MODEL_ID,
        provider: 'FLUX 超分',
        modelName: FLUX_VIDEO_UPSCALE_API_MODEL,
        type: 'Video',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    // ========== Music Models（第三方 V6：chirp-hawk / chirp-hawk-wild / chirp-goose）==========
    {
        id: 'suno-v6',
        provider: 'Suno V6',
        modelName: 'suno-v6',
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'suno-v6-wild',
        provider: 'Suno V6 Wild',
        modelName: 'suno-v6-wild',
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: 'suno-v6-mini',
        provider: 'Suno V6 Mini',
        modelName: 'suno-v6-mini',
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Elevenlabs Music v2 / v2.5 - Fal（Comfly /fal → elevenlabs/music/v2{,.5}，文生音乐）
    {
        id: ELEVENLABS_MUSIC_V25_FAL_MODEL_ID,
        provider: 'Elevenlabs Music v2.5 - Fal',
        modelName: ELEVENLABS_MUSIC_V25_FAL_API_MODEL,
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: ELEVENLABS_MUSIC_V2_FAL_MODEL_ID,
        provider: 'Elevenlabs Music v2 - Fal',
        modelName: ELEVENLABS_MUSIC_V2_FAL_API_MODEL,
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // MiniMax Music 2.5 / 2.6 - Fal（Comfly /fal → fal-ai/minimax-music/v2.{5,6}，文生音乐）
    {
        id: MINIMAX_MUSIC_25_FAL_MODEL_ID,
        provider: 'MiniMax Music 2.5 - Fal',
        modelName: MINIMAX_MUSIC_25_FAL_API_MODEL,
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_MUSIC_FAL_MODEL_ID,
        provider: 'MiniMax Music 2.6 - Fal',
        modelName: MINIMAX_MUSIC_FAL_API_MODEL,
        type: 'Music',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // ========== Minimax Speech (TTS) Models ==========
    // 第三方 Comfly/T8Star：官方 POST /v1/t2a_v2 → {baseUrl}/minimax/v1/t2a_v2，model 字段用 speech-* 名称
    { id: 'speech-2.8-hd', provider: 'Minimax', modelName: 'speech-2.8-hd', type: 'Speech', key: '', url: DEFAULT_BASE_URL },
    { id: 'speech-2.8-turbo', provider: 'Minimax', modelName: 'speech-2.8-turbo', type: 'Speech', key: '', url: DEFAULT_BASE_URL },
    { id: 'speech-2.6-hd', provider: 'Minimax', modelName: 'speech-2.6-hd', type: 'Speech', key: '', url: DEFAULT_BASE_URL },
    { id: 'speech-2.6-turbo', provider: 'Minimax', modelName: 'speech-2.6-turbo', type: 'Speech', key: '', url: DEFAULT_BASE_URL },
    { id: 'speech-02-hd', provider: 'Minimax', modelName: 'speech-02-hd', type: 'Speech', key: '', url: DEFAULT_BASE_URL },
    { id: 'speech-02-turbo', provider: 'Minimax', modelName: 'speech-02-turbo', type: 'Speech', key: '', url: DEFAULT_BASE_URL },
    { id: 'speech-01-hd', provider: 'Minimax', modelName: 'speech-01-hd', type: 'Speech', key: '', url: DEFAULT_BASE_URL },
    { id: 'speech-01-turbo', provider: 'Minimax', modelName: 'speech-01-turbo', type: 'Speech', key: '', url: DEFAULT_BASE_URL },

    // MiniMax Speech / Voice - Fal（Comfly /fal → fal-ai/minimax/speech-* · voice-clone · voice-design）
    {
        id: MINIMAX_SPEECH_02_HD_FAL_MODEL_ID,
        provider: 'MiniMax Speech 02 HD - Fal',
        modelName: MINIMAX_SPEECH_02_HD_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_SPEECH_02_TURBO_FAL_MODEL_ID,
        provider: 'MiniMax Speech 02 Turbo - Fal',
        modelName: MINIMAX_SPEECH_02_TURBO_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_SPEECH_26_HD_FAL_MODEL_ID,
        provider: 'MiniMax Speech 2.6 HD - Fal',
        modelName: MINIMAX_SPEECH_26_HD_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_SPEECH_26_TURBO_FAL_MODEL_ID,
        provider: 'MiniMax Speech 2.6 Turbo - Fal',
        modelName: MINIMAX_SPEECH_26_TURBO_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_SPEECH_28_HD_FAL_MODEL_ID,
        provider: 'MiniMax Speech 2.8 HD - Fal',
        modelName: MINIMAX_SPEECH_28_HD_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_SPEECH_28_TURBO_FAL_MODEL_ID,
        provider: 'MiniMax Speech 2.8 Turbo - Fal',
        modelName: MINIMAX_SPEECH_28_TURBO_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_VOICE_CLONE_FAL_MODEL_ID,
        provider: 'MiniMax Voice Clone - Fal',
        modelName: MINIMAX_VOICE_CLONE_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: MINIMAX_VOICE_DESIGN_FAL_MODEL_ID,
        provider: 'MiniMax Voice Design - Fal',
        modelName: MINIMAX_VOICE_DESIGN_FAL_API_PATH,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Grok Voice - Fal（Comfly /fal → xai/grok-voice，speech-to-speech）
    {
        id: GROK_VOICE_FAL_MODEL_ID,
        provider: 'Grok Voice - Fal',
        modelName: GROK_VOICE_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Qwen Audio 3.0 TTS Flash - Fal（Comfly /fal → alibaba/qwen-audio-3-tts）
    {
        id: QWEN_AUDIO_3_TTS_FAL_MODEL_ID,
        provider: 'Qwen Audio 3.0 TTS Flash - Fal',
        modelName: QWEN_AUDIO_3_TTS_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Qwen Audio 3.1 TTS Plus / Flash - Fal（Comfly /fal → alibaba/qwen-audio-3.1-tts/plus|flash）
    {
        id: QWEN_AUDIO_31_TTS_PLUS_FAL_MODEL_ID,
        provider: 'Qwen Audio 3.1 TTS Plus - Fal',
        modelName: QWEN_AUDIO_31_TTS_PLUS_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: QWEN_AUDIO_31_TTS_FLASH_FAL_MODEL_ID,
        provider: 'Qwen Audio 3.1 TTS Flash - Fal',
        modelName: QWEN_AUDIO_31_TTS_FLASH_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // HeyGen Voice - Fal（Comfly /fal → heygen/heygen-voice）
    {
        id: HEYGEN_VOICE_FAL_MODEL_ID,
        provider: 'HeyGen Voice - Fal',
        modelName: HEYGEN_VOICE_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: HEYGEN_VOICE_TURBO_FAL_MODEL_ID,
        provider: 'HeyGen Voice Turbo - Fal',
        modelName: HEYGEN_VOICE_TURBO_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Gemini 3.1 Flash TTS - Fal（Comfly /fal → fal-ai/gemini-3.1-flash-tts）
    {
        id: GEMINI_31_FLASH_TTS_FAL_MODEL_ID,
        provider: 'Gemini 3.1 Flash TTS - Fal',
        modelName: GEMINI_31_FLASH_TTS_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Gemini 3.8 Flash TTS - Fal（Comfly /fal → google/gemini-3.8-flash-tts）
    {
        id: GEMINI_38_FLASH_TTS_FAL_MODEL_ID,
        provider: 'Gemini 3.8 Flash TTS - Fal',
        modelName: GEMINI_38_FLASH_TTS_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: GEMINI_38_FLASH_LITE_TTS_FAL_MODEL_ID,
        provider: 'Gemini 3.8 Flash Lite TTS - Fal',
        modelName: GEMINI_38_FLASH_LITE_TTS_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Seed Audio 1.0 - Fal（Comfly /fal → bytedance/seed-audio-1.0）
    {
        id: SEED_AUDIO_FAL_MODEL_ID,
        provider: 'Seed Audio 1.0 - Fal',
        modelName: SEED_AUDIO_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Seed Audio 1.5 - Fal（Comfly /fal → text-to-audio / video-dubbing / stem-separation / video-translation）
    {
        id: SEED_AUDIO_15_FAL_MODEL_ID,
        provider: 'Seed Audio 1.5 - Fal',
        modelName: SEED_AUDIO_15_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Seed Audio 1.5 视频翻译 - Fal（Comfly /fal → bytedance/seed-audio-1.5/video-translation）
    {
        id: SEED_AUDIO_VT_FAL_MODEL_ID,
        provider: 'Seed Audio 1.5 视频翻译 - Fal',
        modelName: SEED_AUDIO_VT_FAL_API_MODEL,
        type: 'Speech',
        key: '',
        url: DEFAULT_BASE_URL,
    },

    // Seed Audio 1.5 - Soon（POST /v1/audio/speech，mode 选能力；GET /v1/audio/tasks/{id}）
    {
        id: SEED_AUDIO_SOON_MODEL_ID,
        provider: 'Seed Audio 1.5 - Soon',
        modelName: SEED_AUDIO_SOON_API_MODEL,
        type: 'Speech',
        key: '',
        url: SEED_AUDIO_SOON_BASE_URL,
        followGlobalBaseUrl: false,
    },

    // Hunyuan 3D v3.1 - Fal（Comfly /fal → fal-ai/hunyuan-3d/v3.1/*）
    {
        id: HUNYUAN_3D_PRO_FAL_MODEL_ID,
        provider: 'Hunyuan 3D Pro - Fal',
        modelName: HUNYUAN_3D_PRO_FAL_API_MODEL,
        type: '3D',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: HUNYUAN_3D_RAPID_FAL_MODEL_ID,
        provider: 'Hunyuan 3D Rapid - Fal',
        modelName: HUNYUAN_3D_RAPID_FAL_API_MODEL,
        type: '3D',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: HUNYUAN_3D_SMART_TOPOLOGY_FAL_MODEL_ID,
        provider: 'Hunyuan 3D Topology - Fal',
        modelName: HUNYUAN_3D_SMART_TOPOLOGY_FAL_API_PATH,
        type: '3D',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: TRIPO_H3_FAL_MODEL_ID,
        provider: 'Tripo H3.1 - Fal',
        modelName: TRIPO_H3_FAL_API_MODEL,
        type: '3D',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    {
        id: ABOT_WORLD_FAL_MODEL_ID,
        provider: 'Abot World - Fal',
        modelName: ABOT_WORLD_FAL_APP_ID,
        type: '3D',
        key: '',
        url: DEFAULT_BASE_URL,
    },
    ...JIMENG_CANVAS_3D_MODELS.map(model => ({
        id: model.id, provider: model.provider, modelName: `canvas:${model.model}`,
        type: '3D' as const, key: 'jimeng-cli', url: JIMENG_CLI_BUILTIN_PROXY_URL,
    })),
];

// Runware 条目可挂到 RunningHub 型号上，先算出 RH 列表再匹配，追加顺序保持不变。
const RUNNINGHUB_CONFIGS = [...createRunningHubConfigs(), ...createRunningHubLlmConfigs()];
DEFAULT_API_CONFIGS.push(...createRunwareConfigs([...DEFAULT_API_CONFIGS, ...RUNNINGHUB_CONFIGS]));
DEFAULT_API_CONFIGS.push(...RUNNINGHUB_CONFIGS);

// ============================================
// 辅助函数
// ============================================

// Nano Banana 2 (gemini-3.1-flash-image-preview) 官方 Gemini API 支持的比例（与官方文档一致）
// 官方：aspect_ratio = "1:1","1:4","1:8","2:3","3:2","3:4","4:1","4:3","4:5","5:4","8:1","9:16","16:9","21:9"
export const GEMINI_IMAGE_RATIOS = ['Auto', '1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1', '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9'];

// Gemini 3 Pro Image / 2.5 Flash Image 官方支持的比例（无 1:4、1:8、4:1、8:1）
export const GEMINI_IMAGE_RATIOS_PRO = ['Auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];

/**
 * 根据模型 ID 获取比例选项
 */
export const OMINI_FLASH_10S_MODEL_ID = 'omini-flash-10s';
export const OMINI_FLASH_10S_API_MODEL = 'omni_flash-10s';
export const MINIMAX_H3_MODEL_ID = 'minimax-h3';
export const MINIMAX_H3_API_MODEL = 'MiniMax-H3';
/** MiniMax-H3 画布比例（含 Auto→adaptive；文生视频勿发 adaptive） */
export const MINIMAX_H3_RATIOS = ['Auto', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] as const;
/** MiniMax-H3 第三方：分辨率 2K / 768P（对齐官方 enum；Comfly POST /v1/videos） */
export const MINIMAX_H3_RESOLUTIONS = ['2K', '768P'] as const;
export const MJ_V6_MODEL_ID = 'mj-v6';
export const MJ_VIDEO_MODEL_ID = 'mj-video';
/** 模型接口配置 → 图像：Topaz 高清放大（Comfly /fal → topaz/upscale/image/{precision,generative,creative,transparent}） */
export const TOPAZ_UPSCALE_IMAGE_MODEL_ID = 'topaz-upscale-image';
/** 模型接口配置 → 图像：SeedVR2 高清放大（Comfly /fal → fal-ai/seedvr/upscale/image） */
// SEEDVR2_IMAGE_UPSCALE_MODEL_ID 已从 seedvr2ImageUpscaleFal 再导出
/** 模型接口配置 → 图像：Nano Banana 3 放大（Comfly /fal → google/nano-banana-3/upsample） */
// NANO_BANANA_3_UPSAMPLE_MODEL_ID 已从 nanoBanana3UpsampleFal 再导出
/** 模型接口配置 → 视频：Topaz 视频高清（Comfly /fal → topaz/upscale/video/{precision,generative,creative} 与 denoise） */
export const TOPAZ_UPSCALE_VIDEO_MODEL_ID = 'topaz-upscale-video';
/** 模型接口配置 → 视频：FLUX 超分（Comfly /fal → blackforestlabs/flux-video-upscale） */
// FLUX_VIDEO_UPSCALE_MODEL_ID 已从 fluxVideoUpscaleFal 再导出
/** 仅供工具节点读取 Key/URL，不出现在绘画/视频节点模型下拉 */
export const GEN_NODE_EXCLUDED_TOOL_CONFIG_MODEL_IDS = new Set<string>([
    TOPAZ_UPSCALE_IMAGE_MODEL_ID,
    SEEDVR2_IMAGE_UPSCALE_MODEL_ID,
    NANO_BANANA_3_UPSAMPLE_MODEL_ID,
    TOPAZ_UPSCALE_VIDEO_MODEL_ID,
    FLUX_VIDEO_UPSCALE_MODEL_ID,
]);

/**
 * @deprecated 2026-07-25 起绘画/视频下拉不再按 /api/pricing 锁死可见性，
 * `filterCanvasThirdPartyApiConfigs` 已不再读取本集合。保留导出以免外部脚本引用报错。
 */
export const CANVAS_PRICING_BYPASS_MODEL_IDS = new Set<string>([
    OMINI_FLASH_10S_MODEL_ID,
    MINIMAX_H3_MODEL_ID,
    MJ_V6_MODEL_ID,
    MJ_VIDEO_MODEL_ID,
    'seedance-2.0-mini-sdols',
    SEEDANCE_25_SDOLS_MODEL_ID,
    SEEDANCE_26_SDOLS_MODEL_ID,
    SEEDANCE_26_FLASH_SDOLS_MODEL_ID,
    GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
    'seedream-5.0-pro-api',
    'seedream-5.5-api',
]);

export function isOminiVideoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return String(modelId).trim() === OMINI_FLASH_10S_MODEL_ID;
}

/** MiniMax-H3（海螺）：第三方 POST /v1/videos multipart，勿走旧版 Hailuo JSON */
export function isMiniMaxH3Model(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return String(modelId).trim() === MINIMAX_H3_MODEL_ID;
}

/** Omini Flash：画布比例 → API size（宽x高） */
export function resolveOminiVideoSize(ratio: string | undefined): string {
    const r = String(ratio || 'Auto').trim();
    if (r === '9:16') return '720x1280';
    return '1280x720';
}

/**
 * MiniMax-H3 aspect_ratio（第三方 Comfly 字段名；官方 V2 对应 ratio）：
 * - 纯文生：必填具体比例，Auto → 16:9（禁止 adaptive）
 * - 全能参考（imageUrls/videoUrls/audioUrls，对应官方 r2va）：Auto → adaptive；可选具体比例
 * - 首尾帧（framesMode / 官方 i2va）：固定 adaptive（具体值会被忽略）
 */
export function resolveMiniMaxH3AspectRatio(
    ratio: string | undefined,
    opts?: {
        hasImageRefs?: boolean;
        hasVideoRefs?: boolean;
        hasAudioRefs?: boolean;
        /** 首尾帧模式：官方 i2va 固定 adaptive */
        framesMode?: boolean;
    },
): string {
    const r = String(ratio || 'Auto').trim();
    const hasMedia = Boolean(opts?.hasImageRefs || opts?.hasVideoRefs || opts?.hasAudioRefs);
    if (opts?.framesMode) return 'adaptive';
    if (!r || r === 'Auto' || r === 'adaptive') {
        return hasMedia ? 'adaptive' : '16:9';
    }
    if (
        r === '21:9' ||
        r === '16:9' ||
        r === '4:3' ||
        r === '1:1' ||
        r === '3:4' ||
        r === '9:16'
    ) {
        return r;
    }
    return hasMedia ? 'adaptive' : '16:9';
}

/** UI → 第三方 MiniMax-H3 resolution（官方 enum：2K | 768P） */
export function mapMiniMaxH3ResolutionToApi(res?: string): '2K' | '768P' {
    const r = String(res || '2K').trim();
    if (r === '768P' || r === '768p' || r.toLowerCase() === '768p') return '768P';
    return '2K';
}

import { flowImageModel, flowImageResolutions, FLOW_RATIOS, flowVideoModel, FLOW_VIDEO_RATIOS } from './flowWebModels';
export function getRatiosForModel(modelId: string | undefined): string[] {
    if (flowImageModel(modelId)) return [...FLOW_RATIOS];
    if (flowVideoModel(modelId)) return [...FLOW_VIDEO_RATIOS];
    if (geminiVideoMode(modelId)) return GEMINI_WEB_VIDEO_RATIOS;
    if (!modelId) return RATIOS;
    if (modelId === SEEDREAM_55_SOON_MODEL_ID) return [...SEEDREAM_55_FAL_ASPECT_RATIOS];
    if (modelId === SEEDREAM_50_FLASH_SOON_MODEL_ID) return ['Auto'];
    if (modelId === GPT_IMAGE_26_1K_SOON_MODEL_ID) return [...GPT_IMAGE_26_1K_SOON_RATIOS];
    if (isGeminiNanoBanana3SoonModel(modelId)) return [...GEMINI_NANO_BANANA_3_SOON_RATIOS];
    const official = getOfficialImageConfig(modelId) || getKlingOfficialModel(modelId);
    if (official?.ratios) return [...official.ratios];
    const custom = getCustomModelConfig(modelId) || getRunwareConfig(modelId) || getRunningHubConfig(modelId);
    if (custom?.customProtocol && custom.ratios?.length) return [...custom.ratios];
    modelId = resolveModelUiTemplateId(getCustomModelConfig(modelId), modelId);
    if (isOpenRouterImageModel(modelId)) return getOpenRouterImageUiRatios(modelId);
    if (isOpenRouterVideoModel(modelId)) return getOpenRouterVideoUiRatios(modelId);
    if (isKling40VideoModel(modelId)) return [...KLING_40_RATIOS];
    if (isMuseVideoModel(modelId)) return [...MUSE_VIDEO_RATIOS];
    if (isSandAiMagi2Model(modelId)) return [...SAND_AI_MAGI2_RATIOS];
    if (isSandAiMagi25Model(modelId)) return [...SAND_AI_MAGI25_RATIOS];
    if (isSeedance26SoonModel(modelId)) return [...SEEDANCE_26_SOON_RATIOS];
    // Veo / Omni Official（Comfly / Fal / Google Official）：上游仅稳支持 16:9 / 9:16
    if (isVeoVideoUiModel(modelId) || isGeminiVeoOfficialModel(modelId) || isGoogleOmniOfficialModel(modelId)) {
        return [...VEO31_FAL_RATIOS];
    }
    if (modelId === 'codex-image') {
        return ['Auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'];
    }
    if (isMidjourneyImageModel(modelId)) return [...MJ_RATIOS];
    const jimengRatios = getJimengCliRatiosForModel(modelId);
    if (jimengRatios) return jimengRatios;
    if (modelId === METASO_IMAGE_MODEL_ID) return [...METASO_IMAGE_RATIOS];
    if (isMetasoVideoModel(modelId)) return [...MINIMAX_H3_METASO_RATIOS];
    if (isMiniMaxH3Model(modelId)) return [...MINIMAX_H3_RATIOS];
    if (isMiniMaxH3MaxFalModel(modelId)) return [...MINIMAX_H3_MAX_FAL_RATIOS];
    if (isHappyHorseOfficialModel(modelId)) return modelId?.includes('-i2v-') ? [] : [...HAPPYHORSE_OFFICIAL_RATIOS];
    if (isWan30OfficialModel(modelId)) return [...WAN30_OFFICIAL_RATIOS];
    if (isWan30VideoFamily(modelId)) return [...WAN30_RATIOS];
    if (isOminiVideoModel(modelId)) return ['16:9', '9:16'];
    if (isGptImage2OfficialSizeUiModel(modelId)) return [];
    if (isMuseImageFalModel(modelId)) {
        return [...MUSE_IMAGE_FAL_ASPECT_RATIOS];
    }
    if (isMaiImage25ProFalModel(modelId)) {
        return [...MAI_IMAGE_25_PRO_FAL_ASPECT_RATIOS];
    }
    if (isFibo2GenerateFalModel(modelId)) {
        return [...FIBO_2_GENERATE_FAL_ASPECT_RATIOS];
    }
    if (isGrokImagineImageFalModel(modelId)) {
        return [...GROK_IMAGINE_IMAGE_FAL_RATIOS];
    }
    if (isGrokImagineImage20FalModel(modelId)) {
        return [...GROK_IMAGINE_IMAGE_20_FAL_RATIOS];
    }
    if (isQwenImage3FalModel(modelId)) {
        return [...QWEN_IMAGE_3_FAL_ASPECT_RATIOS];
    }
    if (isMiniMaxH3ImageFalModel(modelId)) {
        return [...MINIMAX_H3_IMAGE_FAL_ASPECT_RATIOS];
    }
    if (isKlingV4ImageFalModel(modelId)) {
        return [...KLING_V4_IMAGE_FAL_ASPECT_RATIOS];
    }
    if (isKlingV4LongImageFalModel(modelId)) {
        return [];
    }
    if (isZImageTurboFalModel(modelId)) {
        return [...Z_IMAGE_TURBO_FAL_ASPECT_RATIOS];
    }
    if (isMossImageFalModel(modelId)) {
        return [...MOSS_IMAGE_FAL_ASPECT_RATIOS];
    }
    if (isSeedream50LiteFalModel(modelId)) {
        return [...SEEDREAM_50_LITE_FAL_ASPECT_RATIOS];
    }
    if (isSeedream50ProFalModel(modelId)) {
        return [...SEEDREAM_50_PRO_FAL_ASPECT_RATIOS];
    }
    if (isSeedream55FalModel(modelId)) {
        return [...SEEDREAM_55_FAL_ASPECT_RATIOS];
    }
    if (isNanoBananaFalModel(modelId)) {
        return RATIOS;
    }
    if (isNanoBanana3FalModel(modelId)) {
        return [...NANO_BANANA_3_FAL_RATIOS];
    }
    if (
        isGeminiNanoBanana21FalModel(modelId) ||
        isGemini31FlashImageFalModel(modelId) ||
        isGemini31FlashLiteImageFalModel(modelId)
    ) {
        return GEMINI_IMAGE_RATIOS;
    }
    if (isNanoBanana2FalModel(modelId)) {
        return ['Auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
    }
    if (isSeedance26FalModel(modelId)) return [...SEEDANCE_26_FAL_RATIOS];
    if (isSeedance25FlashFalModel(modelId)) return [...SEEDANCE_25_FLASH_FAL_RATIOS];
    if (isSeedance25SdolsModel(modelId) || isSeedance26SdolsModel(modelId) || isSeedance25FalModel(modelId) || isSeedance25ArkOfficialModel(modelId)) {
        return isSeedance25FalModel(modelId) ? [...SEEDANCE_25_FAL_RATIOS] : [...SEEDANCE25_RATIOS];
    }
    if (isSeedance20MiniFalModel(modelId) || isSeedance20FastFalModel(modelId)) {
        return isSeedance20FastFalModel(modelId)
            ? [...SEEDANCE_20_FAST_FAL_RATIOS]
            : [...SEEDANCE_20_MINI_FAL_RATIOS];
    }
    if (isSeedance20FalModel(modelId)) {
        return [...SEEDANCE_20_FAL_RATIOS];
    }
    if (isSeedance1510ProLineArkVideoModel(modelId)) {
        return [...SEEDANCE_1510_PRO_OFFICIAL_RATIOS];
    }
    if (isGrokImageModel(modelId)) return GROK_IMAGE_RATIOS;
    if (isGrok3VideoFalModel(modelId)) return [...GROK_3_VIDEO_FAL_RATIOS];
    if (isGeminiOmniFlashSoonModel(modelId)) return [...GEMINI_OMNI_FLASH_SOON_RATIOS];
    if (isGeminiOmniFlashFalModel(modelId)) return [...GEMINI_OMNI_FLASH_FAL_RATIOS];
    if (isFlux3VideoFalModel(modelId)) return [...FLUX_3_FAL_RATIOS];
    if (isKlingO3FalFamily(modelId)) return [...KLING_NATIVE_4K_FAL_RATIOS];
    if (isHappyHorseFalModel(modelId)) return [...HAPPY_HORSE_FAL_RATIOS];
    if (isHappyWanExtendFalModel(modelId)) return [...HAPPY_WAN_EXTEND_FAL_RATIOS];
    if (isHappyWanPrimeFalModel(modelId)) return [...HAPPY_WAN_PRIME_FAL_RATIOS];
    if (isHappyWanComflyModel(modelId)) return [...HAPPY_WAN_COMFLY_RATIOS];
    if (isReplicateModel(modelId)) return [...KLING_45_REPLICATE.ratios];
    if (isKling45FalModel(modelId)) return [...KLING_45_FAL.ratios];
    if (isKlingV4FalModel(modelId)) return [...KLING_V4_FAL_RATIOS];
    if (isViduQ3MixFalModel(modelId)) return [...VIDU_Q3_MIX_FAL_RATIOS];
    if (isViduQ3VideoFalModel(modelId)) return [...VIDU_Q3_FAL_RATIOS];
    if (isViduQ4FalModel(modelId)) return [...VIDU_Q4_FAL_RATIOS];
    if (isGrok15VideoModel(modelId) || isGrok15VideoFalModel(modelId)) return [...GROK_15_VIDEO_RATIOS];
    if (isGrokImagineVideoFalModel(modelId)) return [...GROK_IMAGINE_VIDEO_FAL_RATIOS];
    if (isSora2VideoFalModel(modelId)) return [...SORA_2_FAL_RATIOS];
    if (isKlingVideoFalModel(modelId)) return [...KLING_FAL_RATIOS];
    if (modelId.includes('grok')) return GROK_VIDEO_RATIOS;
    // Nano Banana 2 (gemini-3.1-flash-image-preview) 使用官方 Gemini 完整比例列表
    if (modelId === 'gemini-3.1-flash-image-preview') {
        return GEMINI_IMAGE_RATIOS;
    }
    if (isGeminiNanoBanana21Model(modelId)) {
        return GEMINI_IMAGE_RATIOS;
    }
    if (isGeminiNanoBanana3Model(modelId)) {
        return GEMINI_IMAGE_RATIOS;
    }
    if (isGemini31FlashLiteImageModel(modelId) || isGemini31FlashLiteImageFalModel(modelId)) {
        return GEMINI_IMAGE_RATIOS;
    }
    // 谷歌 Gemini 图片官方接口：3.1 Flash 用完整比例，3 Pro / 2.5 Flash 用文档规定比例（无 1:4/1:8/4:1/8:1）
    if (modelId === 'gemini-3.1-flash-image-official') {
        return GEMINI_IMAGE_RATIOS;
    }
    if (modelId === 'gemini-3-pro-image-official' || modelId === 'gemini-2.5-flash-image-official') {
        return GEMINI_IMAGE_RATIOS_PRO;
    }
    return RATIOS;
}

/** 火山 Seedream 4.0 官方「1K + 方式2」推荐宽高（与文档一致） */
const SEEDREAM_ARK_1K_WH: Record<string, [number, number]> = {
    '1:1': [1024, 1024],
    '4:3': [1152, 864],
    '3:4': [864, 1152],
    '16:9': [1280, 720],
    '9:16': [720, 1280],
    '3:2': [1248, 832],
    '2:3': [832, 1248],
    '21:9': [1512, 648],
    '9:21': [648, 1512],
};

/** 4.5 / 4.0 / 5.0 共用官方「2K + 方式2」推荐宽高（5.0-lite 总像素下限 3686400，不可用 2048×1536 等） */
const SEEDREAM_ARK_2K_WH: Record<string, [number, number]> = {
    '1:1': [2048, 2048],
    '4:3': [2304, 1728],
    '3:4': [1728, 2304],
    '16:9': [2848, 1600],
    '9:16': [1600, 2848],
    '3:2': [2496, 1664],
    '2:3': [1664, 2496],
    '21:9': [3136, 1344],
    '9:21': [1344, 3136],
};

/** 4.5 / 4.0 官方「4K + 方式2」推荐宽高 */
const SEEDREAM_ARK_4K_WH: Record<string, [number, number]> = {
    '1:1': [4096, 4096],
    '4:3': [4704, 3520],
    '3:4': [3520, 4704],
    '16:9': [5504, 3040],
    '9:16': [3040, 5504],
    '3:2': [4992, 3328],
    '2:3': [3328, 4992],
    '21:9': [6240, 2656],
    '9:21': [2656, 6240],
};

/**
 * Seedream 5.0 图生图：中转侧易报 memory overloaded；在仍满足方式2 总像素下限 3686400 的前提下用「最小合法」输出，减轻与 4.0/4.5 同档 2K 表（如 2848×1600）的差压。
 * 文生图不传 hasReferenceImage 时仍走 SEEDREAM_ARK_2K_WH。
 */
const SEEDREAM_50_2K_IMG2IMG_WH: Record<string, [number, number]> = {
    '1:1': [1920, 1920],
    '4:3': [2220, 1665],
    '3:4': [1665, 2220],
    '16:9': [2560, 1440],
    '9:16': [1440, 2560],
    '3:2': [2352, 1568],
    '2:3': [1568, 2352],
    '21:9': [2940, 1260],
    '9:21': [1260, 2940],
};

/** Seedream 5.0 Pro 官方 1K 推荐宽高（方式1 像素 / 方式2 档位映射，文档一致） */
const SEEDREAM_50_PRO_1K_WH: Record<string, [number, number]> = {
    '1:1': [1024, 1024],
    '4:3': [1152, 864],
    '3:4': [864, 1152],
    '16:9': [1424, 800],
    '9:16': [800, 1424],
    '3:2': [1248, 832],
    '2:3': [832, 1248],
    '21:9': [1568, 672],
    '9:21': [672, 1568],
};

/** Seedream 5.0 Pro 官方 2K 推荐宽高 */
const SEEDREAM_50_PRO_2K_WH: Record<string, [number, number]> = {
    '1:1': [2048, 2048],
    '4:3': [2368, 1776],
    '3:4': [1776, 2368],
    '16:9': [2816, 1584],
    '9:16': [1584, 2816],
    '3:2': [2496, 1664],
    '2:3': [1664, 2496],
    '21:9': [3136, 1344],
    '9:21': [1344, 3136],
};

/** doubao-seedream-5.0-lite 官方「3K + 方式2」推荐宽高 */
const SEEDREAM_50_3K_WH: Record<string, [number, number]> = {
    '1:1': [3072, 3072],
    '4:3': [3456, 2592],
    '3:4': [2592, 3456],
    '16:9': [4096, 2304],
    '9:16': [2304, 4096],
    '2:3': [2496, 3744],
    '3:2': [3744, 2496],
    '21:9': [4704, 2016],
    '9:21': [2016, 4704],
};

/** 5.0 图生图 + 3K：约为满档 3K 的 0.875 线倍，减轻中转内存，仍高于 2K 最小档像素 */
const SEEDREAM_50_3K_IMG2IMG_WH: Record<string, [number, number]> = {
    '1:1': [2688, 2688],
    '4:3': [3024, 2268],
    '3:4': [2268, 3024],
    '16:9': [3584, 2016],
    '9:16': [2016, 3584],
    '2:3': [2184, 3276],
    '3:2': [3276, 2184],
    '21:9': [4116, 1764],
    '9:21': [1764, 4116],
};

function seedreamWhToSize([w, h]: [number, number]): string {
    return `${w}x${h}`;
}

/**
 * 方舟图片生成 API `size` 字段（与 POST .../api/v3/images/generations 一致，中转仅换域名）。
 * - 方式1：传文档推荐 `宽x高` 像素（5.0 Pro 非 1:1 必须用此方式才能锁定比例）。
 * - 方式2：Auto / 1:1 时可传 `1K` | `2K` 档位字面值。
 * - 第三方 Seedream 4.5 API：指定比例（含 1:1）一律发同一张 `宽x高` 表。中转收到 `2K`/`4K` 不会锁定画幅。Auto 仍发档位字面值。
 */
export function getSeedreamArkSizeForPayload(
    modelId: string,
    ratio: string,
    resolution: string,
    options?: { hasReferenceImage?: boolean }
): string {
    const is50Lite = modelId === 'seedream-5.0-api' || modelId === 'seedream-5.0-lite';
    if (modelId === 'seedream-5.0-lite' && resolution === '4K') {
        const d = SEEDREAM_ARK_4K_WH[ratio];
        return d ? seedreamWhToSize(d) : '4K';
    }
    if ((modelId === 'seedream-5.0-pro' || modelId === 'seedream-5.0-flash' || modelId === 'seedream-5.5-api') && resolution === '1.5K') {
        if (ratio === 'Auto' || ratio === '1:1') return '1.5K';
        const [w, h] = SEEDREAM_50_PRO_2K_WH[ratio] || [2048, 2048];
        return `${Math.floor(w * 0.75 / 16) * 16}x${Math.floor(h * 0.75 / 16) * 16}`;
    }
    const is50Pro = isSeedream50ProLineModel(modelId);
    const is45Api = modelId === 'seedream-4.5-api';
    const allows1K = modelId === 'seedream-4.0' || modelId === 'seedream-4.0-api' || is50Pro;
    const hasReferenceImage = options?.hasReferenceImage === true;

    let res = resolution;
    if (is50Lite && res === '4K') {
        res = '3K';
    }
    if (is50Pro && (res === '3K' || res === '4K')) {
        res = '2K';
    }

    if (ratio === 'Auto' || (ratio === '1:1' && !is45Api)) {
        if (is50Pro) return res === '1K' ? '1024x1024' : '2048x2048';
        if (allows1K && res === '1K') return '1K';
        if (is50Lite) return res === '3K' ? '3K' : '2K';
        if (res === '4K') return '4K';
        return '2K';
    }

    // Seedream 5.0 Pro：官方方式1，按 UI 比例+分辨率发文档像素（如 16:9+1K → 1424x800）
    if (is50Pro) {
        const table = res === '1K' ? SEEDREAM_50_PRO_1K_WH : SEEDREAM_50_PRO_2K_WH;
        const d = table[ratio];
        return d ? seedreamWhToSize(d) : (res === '1K' ? '1024x1024' : '2048x2048');
    }

    if (allows1K && res === '1K') {
        const d1k = SEEDREAM_ARK_1K_WH[ratio];
        return d1k ? seedreamWhToSize(d1k) : '1024x1024';
    }

    if (is50Lite && res === '3K') {
        if (hasReferenceImage && ratio !== 'Auto' && ratio !== '1:1') {
            const d3i = SEEDREAM_50_3K_IMG2IMG_WH[ratio];
            if (d3i) return seedreamWhToSize(d3i);
        }
        const d = SEEDREAM_50_3K_WH[ratio];
        return d ? seedreamWhToSize(d) : '3072x3072';
    }

    if (!is50Lite && !is50Pro && res === '4K') {
        const d = SEEDREAM_ARK_4K_WH[ratio];
        return d ? seedreamWhToSize(d) : '4096x4096';
    }

    // 5.0-lite 图生图 + 2K：略小于 4.5/4.0 同比例 2K，仍满足 5.0 方式2 像素下限
    if (is50Lite && hasReferenceImage && (res === '2K' || res === 'Auto')) {
        const d50i = SEEDREAM_50_2K_IMG2IMG_WH[ratio];
        if (d50i) return seedreamWhToSize(d50i);
    }

    const d2 = SEEDREAM_ARK_2K_WH[ratio];
    return d2 ? seedreamWhToSize(d2) : '2048x2048';
}

/**
 * 根据模型 ID 获取分辨率选项（Vidu vidu2.0 的选项依赖时长，可传 duration）
 */
export function getResolutionsForModel(
    modelId: string | undefined,
    duration?: string,
    options?: ModelResolutionOptions,
): string[] {
    if (flowImageModel(modelId)) return [...flowImageResolutions(modelId)];
    if (geminiVideoMode(modelId)) return [];
    const flow = flowVideoModel(modelId);
    if (flow) return [...flow.resolutions];
    if (!modelId) return RESOLUTIONS;
    if (isSeedreamSoonModel(modelId)) return [...SEEDREAM_SOON_RESOLUTIONS];
    const official = getOfficialImageConfig(modelId) || getKlingOfficialModel(modelId);
    if (official?.resolutions) return [...official.resolutions];
    const custom = getCustomModelConfig(modelId) || getRunwareConfig(modelId) || getRunningHubConfig(modelId);
    // Wan API 的高速版由 model 区分，规范化极速清晰度后缀。
    if (custom?.type === 'Video' && /^wan3\.0-video(?:-prime)?$/i.test(custom.modelName.trim())) {
        const resolutions = custom.resolutions?.length ? custom.resolutions : ['480P', '720P', '1080P'];
        return [...new Set(resolutions.map((res) => res.replace(/(?:（极速版）|-prime)$/i, '')))];
    }
    if ((custom?.templateId || custom?.customProtocol) && custom.resolutions && (!custom.canvasUiTemplateId || custom.resolutions.length)) return [...custom.resolutions];
    modelId = resolveModelUiTemplateId(custom, modelId);
    if (isOpenRouterImageModel(modelId)) return getOpenRouterImageUiResolutions(modelId);
    if (isOpenRouterVideoModel(modelId)) return getOpenRouterVideoUiResolutions(modelId);
    if (isKling40VideoModel(modelId)) return [...KLING_40_RESOLUTIONS];
    if (isMuseVideoModel(modelId)) return [...MUSE_VIDEO_RESOLUTIONS];
    if (isSandAiMagi2Model(modelId)) return [...SAND_AI_MAGI2_RESOLUTIONS];
    if (isSandAiMagi25Model(modelId)) return [...SAND_AI_MAGI25_RESOLUTIONS];
    if (isSeedance26SoonModel(modelId)) return [...seedance26SoonResolutions(modelId)];
    const jimengRes = getJimengCliResolutionsForModel(modelId);
    if (jimengRes) return jimengRes;
    // Nano Banana：只显示 Auto / HD，分辨率开关用于切换模型 ID（nano-banana / nano-banana-hd）
    if (modelId === 'nano-banana' || modelId === 'nano-banana-hd') return ['Auto', 'HD'];
    // GPT-4o Image / GPT Image：不支持自定义分辨率，隐藏分辨率选择
    if (modelId === 'gpt-image' || modelId === 'gpt-4o-image' || modelId === 'gpt-image-1.5' || isGptImage2OfficialSizeUiModel(modelId)) return [];
    // Soon gpt-image-2.5-1k / 2.6-1k：分辨率锁定 1K，不显示分辨率控件
    if (modelId === GPT_IMAGE_25_1K_SOON_MODEL_ID || modelId === GPT_IMAGE_26_1K_SOON_MODEL_ID) return [];
    if (isMuseImageFalModel(modelId)) return [];
    if (isMaiImage25ProFalModel(modelId)) return [];
    if (isFibo2GenerateFalModel(modelId)) return [];
    if (isQwenImage3FalModel(modelId)) return [...QWEN_IMAGE_3_FAL_RESOLUTIONS];
    if (modelId === METASO_IMAGE_MODEL_ID) return [...METASO_IMAGE_RESOLUTIONS];
    if (isMiniMaxH3ImageFalModel(modelId)) return [...MINIMAX_H3_IMAGE_FAL_RESOLUTIONS];
    if (isKlingV4ImageFalModel(modelId)) return [...KLING_V4_IMAGE_FAL_RESOLUTIONS];
    if (isKlingV4LongImageFalModel(modelId)) return [...KLING_V4_LONG_IMAGE_FAL_RESOLUTIONS];
    if (isSeedream50LiteFalModel(modelId)) return [...SEEDREAM_50_LITE_FAL_RESOLUTIONS];
    if (isSeedream50ProFalModel(modelId)) return [...SEEDREAM_50_PRO_FAL_RESOLUTIONS];
    if (isSeedream55FalModel(modelId)) return [...SEEDREAM_55_FAL_RESOLUTIONS];
    if (isNanoBananaFalModel(modelId)) return [];
    if (isNanoBanana3FalModel(modelId)) return ['Auto', '1K', '2K', '4K', '8K'];
    if (isGeminiNanoBanana21FalModel(modelId)) return ['Auto', '1K', '2K', '4K'];
    if (isGemini31FlashImageFalModel(modelId)) return ['Auto', '512px', '1K', '2K', '4K'];
    if (isGemini31FlashLiteImageFalModel(modelId)) return ['1K'];
    if (isNanoBanana2FalModel(modelId)) return ['Auto', '1K', '2K', '4K'];
    if (isSora2ProFalModel(modelId)) return ['720p', '1080p'];
    if (isOminiVideoModel(modelId)) return [];
    const metaso = getMetasoFixedDurationModel(modelId);
    if (metaso) return [...metaso.resolutions];
    if (isMiniMaxH3MetasoModel(modelId)) return [...MINIMAX_H3_METASO_RESOLUTIONS];
    if (isMiniMaxH3Model(modelId)) return [...MINIMAX_H3_RESOLUTIONS];
    if (isMiniMaxH3MaxFalModel(modelId)) return [...MINIMAX_H3_MAX_FAL_RESOLUTIONS];
    if (isWan30ApiVideoModel(modelId) || isWan30PrimeFalModel(modelId) || isWan30OfficialModel(modelId) || isHappyHorseOfficialModel(modelId)) return ['480P', '720P', '1080P'];
    // Sora 2 / Sora 2 Pro（Comfly）当前不支持用户选择分辨率，UI 中隐藏分辨率控件
    if (modelId.includes('sora-2') && !isSora2VideoFalModel(modelId)) return [];
    if (isSora2VideoFalModel(modelId)) return [];
    // Seedance 2.0 API / Fast API（sdols）：分辨率字段为小写 p（480p/720p/1080p/4k）；Fast 不支持 4k
    if (modelId === 'seedance-2.0-sdols' || isSeedance20FalModel(modelId)) return ['480p', '720p', '1080p', '4k'];
    if (modelId === 'seedance-2.0-mini-sdols' || isSeedance20MiniFalModel(modelId)) return ['480p', '720p'];
    if (modelId === 'seedance-2.0-fast-sdols' || isSeedance20FastFalModel(modelId)) return ['480p', '720p'];
    if (isSeedance26FalModel(modelId)) return [...SEEDANCE_26_FAL_RESOLUTIONS];
    if (isSeedance25FlashFalModel(modelId)) return [...SEEDANCE_25_FLASH_FAL_RESOLUTIONS];
    // Seedance 2.5 API / Fal：480p / 720p / 1080p（官方 1080p 为 10bit；中转另带 native1080p）
    if (isSeedance25FalDraftModel(modelId)) return [...SEEDANCE_25_FAL_DRAFT_RESOLUTIONS];
    if (isSeedance25SdolsModel(modelId) || isSeedance25FalModel(modelId)) return [...SEEDANCE_25_FAL_RESOLUTIONS];
    if (isSeedance26FlashSdolsModel(modelId)) return [...SEEDANCE_26_FLASH_SDOLS_RESOLUTIONS];
    if (isSeedance26SdolsModel(modelId)) return [...SEEDANCE_26_SDOLS_RESOLUTIONS];
    // Seedance 2.0 官 / Fast 官：UI 用大写 P（发送时会映射为小写 p）；仅 2.0 官款支持 4K
    if (modelId === 'seedance-2-0-260128') return ['480P', '720P', '1080P', '4K'];
    if (modelId === 'seedance-2-0-fast-260128' || modelId === 'seedance-2-0-mini-260615') return ['480P', '720P'];
    // Grok 4.1/4.2 Image：不支持分辨率选择，隐藏 1K/2K/4K 选项
    if (modelId === 'grok-4.1-image' || modelId === 'grok-4.2-image') return [];
    // Grok-Imagine / Grok-Quality / Grok-Imagine 2.0 / Fal：resolution 1k / 2k
    if (
        modelId === 'grok-imagine-image' ||
        modelId === 'grok-imagine-image-quality' ||
        isGrokImagineImageFalModel(modelId) ||
        isGrokImagineImage20Model(modelId) ||
        isGrokImagineImage20FalModel(modelId)
    ) {
        return [...GROK_IMAGE_RESOLUTIONS];
    }
    if (isGrok3VideoFalModel(modelId)) return ['480p', '720p'];
    if (isGeminiOmniFlashFalModel(modelId) || isGeminiOmniFlashSoonModel(modelId) || isGoogleOmniOfficialModel(modelId)) return [...GOOGLE_OMNI_OFFICIAL_RESOLUTIONS];
    if (isFlux3VideoFalModel(modelId)) return [...FLUX_3_FAL_RESOLUTIONS];
    if (isKlingO3FalFamily(modelId)) return [];
    if (isHappyHorseFalModel(modelId)) return [...HAPPY_HORSE_FAL_RESOLUTIONS];
    if (isHappyWanExtendFalModel(modelId)) return [...HAPPY_WAN_EXTEND_FAL_RESOLUTIONS];
    if (isHappyWanPrimeFalModel(modelId)) return [...HAPPY_WAN_PRIME_FAL_RESOLUTIONS];
    if (isHappyWanComflyModel(modelId)) return [...HAPPY_WAN_COMFLY_RESOLUTIONS];
    if (isKling45Model(modelId)) return [...KLING_45_FAL.resolutions];
    if (isKlingV4FalModel(modelId)) return [...KLING_V4_FAL_RESOLUTIONS];
    if (isViduQ3MixFalModel(modelId)) return [...VIDU_Q3_MIX_FAL_RESOLUTIONS];
    if (isViduQ3VideoFalModel(modelId)) return getViduQ3FalResolutions(!!options?.viduStartEndFrames);
    if (isViduQ4FalModel(modelId)) return [...VIDU_Q4_FAL_RESOLUTIONS];
    // Grok 1.5 Video：官方 / Fal 480p/720p/1080p（r2v 发送时会压到 ≤720p）
    if (isGrok15VideoModel(modelId) || isGrok15VideoFalModel(modelId)) return [...GROK_15_VIDEO_RESOLUTIONS];
    if (isGrokImagineVideoFalModel(modelId)) return [...GROK_IMAGINE_VIDEO_FAL_RESOLUTIONS];
    // Grok3 Video：按现有发送字段 `resolution`，提供 480p/720p
    if (modelId.includes('grok')) return ['480p', '720p'];
    if (isVeo31VideoFalModel(modelId)) {
        if (modelId === GOOGLE_VEO31_FAST_FAL_MODEL_ID || modelId === GOOGLE_VEO31_LITE_FAL_MODEL_ID) {
            return ['720P', '1080P'];
        }
        return ['720P', '1080P', '4K'];
    }
    // Veo 3.1 Pro 支持 720P, 1080P 和 4K
    if (isVeo31ProModel(modelId)) return ['720P', '1080P', '4K'];
    // Veo 3.1 Fast / Lite 支持 720P 和 1080P
    if (isVeo31FastModel(modelId)) return ['720P', '1080P'];
    if (isVeo31LiteModel(modelId)) return ['720P', '1080P'];
    // Veo 3.1 / Fast / Lite 官方接口：3.1 与 Fast 支持 720p/1080p/4k，Lite 支持 720p/1080p
    if (isGeminiVeoOfficialModel(modelId)) {
        return modelId === 'veo-3.1-lite-official'
            ? [...GOOGLE_VEO_LITE_OFFICIAL_RESOLUTIONS]
            : [...GOOGLE_VEO_OFFICIAL_RESOLUTIONS];
    }
    // Veo 3.1 (veo3.1-components) 支持 720P, 1080P 和 4K
    if (isVeoModel(modelId) && !isVeo31ProModel(modelId)) return ['720P', '1080P', '4K'];
    // Hailuo 2.0 支持 512P, 768P, 1080P
    // 注意：首尾帧模式只支持 768P 和 1080P
    if (modelId === 'hailuo-2.0') return ['512P', '768P', '1080P'];
    // Hailuo 2.3 和 2.3-Fast 支持 768P, 1080P
    if (modelId === 'hailuo-2.3' || modelId === 'hailuo-2.3-fast') return ['768P', '1080P'];
    // Wan 2.6 支持 720P 和 1080P
    if (isWan26Model(modelId)) return ['720P', '1080P'];
    // Seedance 1.5 pro 支持 480p, 720p, 1080p（UI 用 480P/720P/1080P）
    if (isSeedanceModel(modelId)) return ['480P', '720P', '1080P'];
    // 可灵 O1 模型支持 720p 和 1080p
    if (isKlingO1Model(modelId)) return ['720p', '1080p'];
    // 可灵 3.0 Omni（omni-video）支持 720P、1080P、4K
    if (isKlingV3OmniModel(modelId)) return ['720P', '1080P', '4K'];
    if (isKlingVideoFalModel(modelId)) {
        return modelId === KLING_V3_FAL_MODEL_ID ? [...KLING_V3_FAL_RESOLUTIONS] : [];
    }
    // 可灵 v2.5 Turbo 模型支持 std 和 pro
    if (isKlingV25TurboModel(modelId)) return ['std', 'pro'];
    // 可灵 v2.6 模型支持 std 和 pro
    if (isKlingV26Model(modelId)) return ['std', 'pro'];
    // 可灵 v3 模型支持 720P、1080P 和 4K
    if (isKlingV3Model(modelId)) return ['720P', '1080P', '4K'];
    // Vidu 模型分辨率（按 API 文档；首尾帧见 start-end2video，参考生见 reference2video）
    if (isViduModel(modelId)) {
        if (isViduQ3Model(modelId)) return ['540p', '720p', '1080p'];
        if (modelId === 'vidu-q2' || modelId === 'vidu-q2-turbo') return ['540p', '720p', '1080p'];
        if (modelId === 'vidu-2.0') {
            if (duration === '8s') return ['720p'];
            return ['360p', '720p', '1080p'];
        }
        return ['540p', '720p', '1080p'];
    }
    // Z-Image Official / Fal 暂不支持分辨率选择，不显示分辨率控件
    if (modelId === 'z-image-official' || isZImageTurboFalModel(modelId) || isMossImageFalModel(modelId)) return [];
    // Nano Banana 2 (gemini-3.1-flash-image-preview) 官方支持 512px、1K、2K、4K
    if (modelId === 'gemini-3.1-flash-image-preview') return ['Auto', '512px', '1K', '2K', '4K'];
    // Nano Banana 2.1：画布 Auto / 1K / 2K / 4K，发送时 Auto 按现有逻辑落成 2K
    if (isGeminiNanoBanana21Model(modelId)) return ['Auto', '1K', '2K', '4K'];
    // Nano Banana 3（Comfly）：画布 Auto / 1K / 2K / 4K / 8K，发送时 model 不带 k 后缀，档位走 image_size
    if (isGeminiNanoBanana3Model(modelId)) return ['Auto', '1K', '2K', '4K', '8K'];
    // Nano Banana 3（Soon）：画布 Auto / 1K / 2K / 4K / 8K，发送时 Auto 落为 1K
    if (isGeminiNanoBanana3SoonModel(modelId)) return [...GEMINI_NANO_BANANA_3_SOON_RESOLUTIONS];
    // Nano Banana 2 Lite / Lite Fal：仅 1K
    if (isGemini31FlashLiteImageModel(modelId) || isGemini31FlashLiteImageFalModel(modelId)) return ['1K'];
    // 谷歌 Gemini 3.1 Flash Image 官：512、1K、2K、4K（与官方文档一致）
    if (modelId === 'gemini-3.1-flash-image-official') return ['Auto', '512px', '1K', '2K', '4K'];
    // 谷歌 Gemini 3 Pro Image 官：1K、2K、4K
    if (modelId === 'gemini-3-pro-image-official') return ['Auto', '1K', '2K', '4K'];
    // 谷歌 Gemini 2.5 Flash Image 官：固定 1024，仅显示 Auto
    if (modelId === 'gemini-2.5-flash-image-official') return ['Auto'];
    // Seedream 5.0 Pro（API）：官方方式1 仅 1K、2K；5.0-lite（API）为 2K/3K；4.5 为 2K/4K；4.0 为 1K/2K/4K
    if (modelId === 'seedream-5.0-pro' || modelId === 'seedream-5.0-pro-api') return ['1K', '2K'];
    if (modelId === 'seedream-5.5-api') return ['1K', '1.5K', '2K'];
    if (modelId === 'seedream-5.0-api') return ['2K', '3K'];
    if (modelId === 'seedream-4.5' || modelId === 'seedream-4.5-api') return ['2K', '4K'];
    if (modelId === 'seedream-4.0' || modelId === 'seedream-4.0-api') return ['1K', '2K', '4K'];
    return RESOLUTIONS;
}

/** 规范化部分模型展示名 */
export function normalizeProviderBrandLabel(provider: string | undefined | null): string {
    if (!provider) return '';
    return String(provider)
        .trim()
        .replace(/^Seedance Doubao Seed 2\.0 Pro(?: 官)?$/i, 'Seed 2.0 Pro')
        .replace(/^Seedance Doubao Seed 2\.0 API$/i, 'Seed 2.0 API');
}

/** Grok 视频模型：列表不展示 Video，id / 接口不变 */
function stripGrokVideoDisplay(provider: string): string {
    if (provider === 'Grok3 Video') return 'Grok3';
    if (provider === 'Grok3 Video - Fal') return 'Grok3 - Fal';
    if (provider === 'Grok 1.5 Video') return 'Grok 1.5';
    if (provider === 'Flux - 3' || provider === 'Flux-3') return 'Flux 3 - Fal';
    return provider;
}

/** Seedance 1.5/1.0 第三方 API：列表不展示 Pro，id / 接口不变 */
function stripSeedanceApiProDisplay(provider: string): string {
    if (provider === 'Seedance 1.5 Pro API') return 'Seedance 1.5 API';
    if (provider === 'Seedance 1.0 Pro API') return 'Seedance 1.0 API';
    if (provider === 'Seedance 1.0 Pro Fast API') return 'Seedance 1.0 Fast API';
    return provider;
}

/** 即梦 CLI Seedance：Logo 已标明即梦，列表不展示「即梦」前缀，id / 接口不变 */
function stripJimengCliSeedanceDisplay(provider: string): string {
    return provider.startsWith('即梦 Seedance') ? provider.slice('即梦 '.length) : provider;
}

/**
 * 画布/设置等 UI 中的模型展示名：对火山 Seedream/Seedance 方舟官款在 `provider` 后追加「 官」。
 * 已以「 官」结尾、含 `API`、以 Fal 结尾、或非 Seedream/Seedance 开头则不追加。
 * 即梦 CLI Seedance 省略「即梦」前缀，且不追加「 官」。
 * @see 模型接口名称修改说明.md
 */
export function getModelProviderDisplayLabel(provider: string | undefined | null): string {
    if (!provider) return '';
    if (/\s*·\s*(?:Runware|RH|秘塔)$/i.test(provider)) return provider;
    const p = stripGrokVideoDisplay(
        stripSeedanceApiProDisplay(normalizeProviderBrandLabel(provider)),
    );
    if (p.startsWith('即梦 Seedance')) return stripJimengCliSeedanceDisplay(p);
    if (p.endsWith(' 官')) {
        const withoutOfficial = p.replace(/\s+官$/, '');
        if (/\s*[-–—]?\s*Fal$/i.test(withoutOfficial)) return withoutOfficial;
        return p;
    }
    if (!(p.startsWith('Seedream') || p.startsWith('Seedance'))) return p;
    if (p.includes('API')) return p;
    if (/\s*[-–—]?\s*Fal$/i.test(p)) return p;
    if (/\s*[-–—]?\s*Soon$/i.test(p)) return p;
    return `${p} 官`;
}

/**
 * Chat 下拉展示名。
 */
export function getChatModelProviderDisplayLabel(
    provider: string | undefined | null,
    _modelId?: string | null,
    _isHidden?: boolean,
): string {
    return getModelProviderDisplayLabel(provider);
}

/** 展示名含「官」的官方渠道模型（含方舟 Seedream/Seedance 官款） */
export function isOfficialChannelModelDisplay(provider: string | undefined | null): boolean {
    const label = getModelProviderDisplayLabel(provider);
    return label.includes('官') || label === 'Seed 2.0 Pro';
}

/** 紧凑底栏：保留开头若干字符，超出部分以 … 省略（完整文案请用 title） */
export function truncateLabelHead3(label: string | undefined | null, headLen = 3): string {
    const s = String(label || '').trim();
    if (!s || s.length <= headLen) return s;
    return `${s.slice(0, headLen)}...`;
}

/**
 * 火山方舟官方 Seedance 2.0 / Fast / Mini（应用内 id，走内置代理与 `/api/v3/contents/generations/tasks`）
 */
export function isSeedance20ArkOfficialModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'seedance-2-0-260128' || modelId === 'seedance-2-0-fast-260128' || modelId === 'seedance-2-0-mini-260615';
}

export function isSeedance25ArkOfficialModel(modelId: string | undefined): boolean {
    return modelId === 'seedance-2-5-260628';
}

/**
 * Seedance 2.0 / 2.5 多素材视频模型（支持多模态素材 @1 @2）
 */
export function isJimengSeedanceModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return (
        isSeedanceSdolsUnifiedModel(modelId) ||
        isSeedance20ArkOfficialModel(modelId) || isSeedance25ArkOfficialModel(modelId)
    );
}

/** Seedance 2.0 / 2.5 API / Fast / Mini：走 comfly 等中转的 Ark 官方格式（/seedance/v3/contents/generations/tasks） */
export function isSeedanceSdolsUnifiedModel(modelId: string | undefined): boolean {
    return (
        modelId === 'seedance-2.0-sdols' ||
        modelId === 'seedance-2.0-fast-sdols' ||
        modelId === 'seedance-2.0-mini-sdols' ||
        isSeedance25SdolsModel(modelId) ||
        isSeedance26SdolsModel(modelId)
    );
}

/** Seedance 2.5 API（sdols 中转）：时长 4~30s / 自适应，分辨率 480p/720p/1080p，model=`doubao-seedance-2.5` */
export function isSeedance25SdolsModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return id === SEEDANCE_25_SDOLS_MODEL_ID || id.replace(/-api$/, '') === SEEDANCE_25_SDOLS_MODEL_ID;
}

/** Seedance 2.6 Flash API（sdols 中转）：时长 4~30s / 自适应，分辨率 480p/720p/1080p，model=`doubao-seedance-2.6-flash` */
export function isSeedance26FlashSdolsModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return id === SEEDANCE_26_FLASH_SDOLS_MODEL_ID || id.replace(/-api$/, '') === SEEDANCE_26_FLASH_SDOLS_MODEL_ID;
}

/** Seedance 2.6 / 2.6 Flash API（sdols 中转）：时长 4~30s / 自适应 */
export function isSeedance26SdolsModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    const base = id.replace(/-api$/, '');
    return base === SEEDANCE_26_SDOLS_MODEL_ID || base === SEEDANCE_26_FLASH_SDOLS_MODEL_ID;
}

/** 画布 Seedance 2.5：官渠 / 第三方 API / Fal，共用素材条与时长交互 */
export function isSeedance25FamilyModel(modelId: string | undefined): boolean {
    return (
        isSeedance25ArkOfficialModel(modelId) ||
        isSeedance25SdolsModel(modelId) ||
        isSeedance26SdolsModel(modelId) ||
        isSeedance25FalModel(modelId) ||
        isSeedance25FlashFalModel(modelId) ||
        isSeedance26FalModel(modelId) ||
        isSeedance26SoonModel(modelId)
    );
}

/** Ark 原生协议及 Fal 支持 2.5 / 2.6 的自动 / 参考 / 编辑 / 延长任务。 */
export function isSeedance25ApiWorkflowModel(modelId: string | undefined): boolean {
    return isSeedance25SdolsModel(modelId)
        || isSeedance26SdolsModel(modelId)
        || isSeedance25ArkOfficialModel(modelId)
        || isSeedance25FalModel(modelId)
        || isSeedance25FlashFalModel(modelId)
        || isSeedance26FalModel(modelId)
        || isSeedance26SoonModel(modelId);
}

/** Seedance 2.0 Mini（sdols 中转）：最高 720p，无 1080p / 4K */
export function isSeedance20MiniSdolsModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return id === 'seedance-2.0-mini-sdols' || id.replace(/-api$/, '') === 'seedance-2.0-mini-sdols';
}

/** 画布 Seedance 2.0 Mini 全家桶：第三方 API / Fal */
export function isSeedance20MiniFamilyModel(modelId: string | undefined): boolean {
    return isSeedance20MiniSdolsModel(modelId) || isSeedance20MiniFalModel(modelId) || modelId === 'seedance-2-0-mini-260615';
}

/** Seedance 2.0 fast（官方 / sdols）：火山文档不支持 1080p */
export function isSeedance20FastVideoModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return (
        isSeedance20FastFalModel(id) ||
        id === 'seedance-2.0-fast-sdols' ||
        id === 'seedance-2-0-fast-260128' ||
        id.replace(/-api$/, '') === 'seedance-2.0-fast-sdols' ||
        id.replace(/-api$/, '') === 'seedance-2-0-fast-260128'
    );
}

/** Seedance 2.0 Fast / Mini：发送与 UI 最高档均为 720p（2.5 API 已支持 1080p，不含在内） */
export function isSeedance20Max720pVideoModel(modelId: string | undefined): boolean {
    return (
        isSeedance20FastVideoModel(modelId) ||
        isSeedance20MiniFamilyModel(modelId)
    );
}

export type SeedanceArkResolution = '480p' | '720p' | '1080p' | '4k' | 'native4k';

/** UI / settings 分辨率是否为 Seedance 2.0 的 4K 档 */
export function isSeedance20FourKResolution(resolution: string | undefined): boolean {
    const raw = String(resolution ?? '').trim().toLowerCase();
    return raw === '4k' || raw === 'native4k';
}

/**
 * 火山官方 Ark JSON（方舟官款 / sdols 等同形请求体）：
 * 1080P 仅写 `resolution: "1080p"`；4K 写 `resolution: "4k"`（与 CreateContentsGenerationsTasks 文档一致）。
 */
export function buildSeedanceVolcArkResolutionFields(
    resolution: string | undefined,
    modelId?: string
): { resolution: SeedanceArkResolution } {
    const raw = String(resolution ?? '720p').trim().toLowerCase();
    if (!isSeedance20Max720pVideoModel(modelId)) {
        if (raw === 'native4k' || (raw.includes('native') && raw.includes('4k'))) {
            return { resolution: 'native4k' };
        }
        if (raw.includes('4k')) {
            return { resolution: '4k' };
        }
        if (raw.includes('1080')) {
            return { resolution: '1080p' };
        }
    }
    if (raw.includes('480')) return { resolution: '480p' };
    return { resolution: '720p' };
}

/**
 * Seedance 全系：将 UI/记忆里的分辨率规范为当前模型允许的 Ark 档位（小写 p）。
 * 避免未写入 settings 时界面默认 480P、发送却回落 720P，以及 `720P`/`1080p` 大小写不一致。
 */
export function normalizeSeedanceSdolsUiResolution(
    resolution: string | undefined,
    modelId: string | undefined,
): SeedanceArkResolution {
    const allowed = getResolutionsForModel(modelId).map((r) => r.toLowerCase()) as SeedanceArkResolution[];
    const raw = String(resolution ?? '').trim().toLowerCase();
    if (allowed.includes(raw as SeedanceArkResolution)) {
        return raw as SeedanceArkResolution;
    }
    if (raw.includes('480') && allowed.includes('480p')) return '480p';
    if (raw.includes('1080') && allowed.includes('1080p')) return '1080p';
    if ((raw === '4k' || raw.includes('4k')) && allowed.includes('4k')) return '4k';
    if (raw.includes('720') && allowed.includes('720p')) return '720p';
    if (isSeedance20Max720pVideoModel(modelId)) {
        if (raw.includes('480')) return '480p';
        return allowed.includes('720p') ? '720p' : ((allowed[0] as SeedanceArkResolution) || '480p');
    }
    return (allowed[0] as SeedanceArkResolution) || '720p';
}

/** 底栏显示：保留当前模型下拉项大小写（480P / 480p） */
export function normalizeSeedanceUiResolution(
    resolution: string | undefined,
    modelId: string | undefined,
): string {
    const options = getResolutionsForModel(modelId);
    if (getJimengCanvasModel(modelId)) return options.find(option => option.toLowerCase() === resolution?.toLowerCase()) || options[0];
    const ark = normalizeSeedanceSdolsUiResolution(resolution || options[0], modelId);
    const matched = options.find((o) => o.toLowerCase() === ark.toLowerCase());
    return matched || options[0] || ark;
}

/** 视频时长：与底栏显示一致；跨模型残留（如 12s 切到仅 5s/10s 的 API）时回落到当前模型合法档位 */
export function normalizeSeedanceVideoDuration(
    modelId: string | undefined,
    duration: string | undefined,
): string {
    const options = getDurationsForModel(modelId);
    const raw = String(duration ?? '').trim();
    if (options.includes(raw)) return raw;
    const fallback = getDefaultDurationForModel(modelId);
    if (options.includes(fallback)) return fallback;
    return options[0] || '5s';
}

/**
 * Seedance 2.0 API / Fast API（comfly 等中转 /seedance/v3/...）：
 * 在官方 `resolution` 基础上，1080P 额外带 `native1080p: true`（中转站约定；方舟官款直调勿带此字段）。
 */
export function buildSeedanceSdolsArkResolutionFields(
    resolution: string | undefined,
    modelId?: string
): { resolution: SeedanceArkResolution; native1080p?: boolean } {
    const normalized =
        modelId && isSeedanceSdolsUnifiedModel(modelId)
            ? normalizeSeedanceSdolsUiResolution(resolution, modelId)
            : buildSeedanceVolcArkResolutionFields(resolution, modelId).resolution;
    const volc = buildSeedanceVolcArkResolutionFields(normalized, modelId);
    if (volc.resolution === '1080p') {
        return { resolution: '1080p', native1080p: true };
    }
    return { resolution: volc.resolution };
}

/** 生成连续秒数选项，如 buildViduSecondDurations(3, 16) → ['3s'…'16s'] */
function buildViduSecondDurations(minSec: number, maxSec: number): string[] {
    const out: string[] = [];
    for (let s = minSec; s <= maxSec; s++) out.push(`${s}s`);
    return out;
}

export type ModelDurationOptions = {
    /** Vidu 首尾帧模式：时长档位与 reference2video 不同，见 start-end2video 文档 */
    viduStartEndFrames?: boolean;
};

export type ModelResolutionOptions = {
    viduStartEndFrames?: boolean;
};

export const LOCAL_H3_DURATIONS = Array.from({ length: 22 }, (_, i) => `${i + 4}s`);

/**
 * 根据模型 ID 获取时长选项（用于视频模型）
 */
export function getDurationsForModel(
    modelId: string | undefined,
    resolution?: string,
    options?: ModelDurationOptions,
): string[] {
    if (geminiVideoMode(modelId)) return [];
    const flow = flowVideoModel(modelId);
    if (flow) return [...flow.durations];
    if (!modelId) return ['5s', '10s', '15s'];
    const kling = getKlingOfficialModel(modelId);
    if (kling) return [...(kling.durations || [])];
    const custom = getCustomModelConfig(modelId) || getRunwareConfig(modelId) || getRunningHubConfig(modelId);
    // 本地工作流能力随程序更新，旧配置中保存的 4–15 秒列表不再限制画布。
    if (custom?.localComfy?.model === 'h3') return [...LOCAL_H3_DURATIONS];
    if ((custom?.templateId || custom?.customProtocol) && custom.durations?.length) return [...custom.durations];
    modelId = resolveModelUiTemplateId(custom, modelId);
    if (isOpenRouterVideoModel(modelId)) return getOpenRouterVideoUiDurations(modelId);
    if (isSeedance20ArkOfficialModel(modelId)) return ['自适应', ...buildViduSecondDurations(4, 15)];
    if (isKling40VideoModel(modelId)) return [...KLING_40_DURATIONS];
    if (isMuseVideoModel(modelId)) return [...MUSE_VIDEO_DURATIONS];
    if (isSandAiMagi2Model(modelId)) return [...SAND_AI_MAGI2_DURATIONS];
    if (isSandAiMagi25Model(modelId)) return [...SAND_AI_MAGI25_DURATIONS];
    if (isSeedance26SoonModel(modelId)) return [...SEEDANCE_26_SOON_DURATIONS];
    
    // 可灵 O1 模型支持 3-10 秒
    if (isKlingO1Model(modelId)) {
        return ['3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s'];
    }

    // 可灵 3.0 Omni 模型支持 3–15 秒
    if (isKlingV3OmniModel(modelId)) {
        return ['3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'];
    }
    
    if (isKlingVideoFalModel(modelId)) {
        return modelId === KLING_V3_FAL_MODEL_ID
            ? [...KLING_V3_FAL_DURATIONS]
            : [...KLING_FAL_DURATIONS_5_10];
    }
    // 可灵 v2.5 Turbo 模型支持 5s 和 10s
    if (isKlingV25TurboModel(modelId)) {
        return ['5s', '10s'];
    }
    // 可灵 v2.6 模型支持 5s 和 10s
    if (isKlingV26Model(modelId)) {
        return ['5s', '10s'];
    }
    // 可灵 v3 模型支持 3s–15s
    if (isKlingV3Model(modelId)) {
        return ['3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s'];
    }
    
    // Hailuo 模型的时长受分辨率限制
    if (modelId === 'hailuo-2.3' || modelId === 'hailuo-2.3-fast') {
        // Hailuo 2.3/2.3-Fast: 768P 支持 6s/10s，1080P 只支持 6s
        if (resolution === '1080P') {
            return ['6s'];
        }
        return ['6s', '10s'];
    }
    
    if (modelId === 'hailuo-2.0') {
        // Hailuo 2.0: 768P 支持 6s/10s，1080P 只支持 6s，512P 支持 6s/10s
        if (resolution === '1080P') {
            return ['6s'];
        }
        return ['6s', '10s'];
    }

    const metaso = getMetasoFixedDurationModel(modelId);
    if (metaso) return buildViduSecondDurations(metaso.minDuration, metaso.maxDuration);
    if (isMiniMaxH3MetasoModel(modelId)) {
        return miniMaxH3MetasoDurationCap(resolution) === 15
            ? [...MINIMAX_H3_METASO_SHORT_DURATIONS]
            : [...MINIMAX_H3_METASO_LONG_DURATIONS];
    }
    // MiniMax-H3 / H3 Max Fal：秒数 5~15
    if (isMiniMaxH3Model(modelId) || isMiniMaxH3MaxFalModel(modelId)) {
        return buildViduSecondDurations(5, 15);
    }
    // 万相3.0（官方 / 第三方 API / Fal）：自适应 + 2~30s
    if (isWan30VideoFamily(modelId)) {
        return [...WAN30_DURATIONS];
    }
    
    // Vidu 模型时长（首尾帧 start-end2video 与 reference2video 档位不同）
    if (isViduModel(modelId)) {
        if (options?.viduStartEndFrames && supportsViduStartEndFrames(modelId)) {
            if (isViduQ3Model(modelId)) return buildViduSecondDurations(1, 16);
            if (modelId === 'vidu-q2' || modelId === 'vidu-q2-turbo') return buildViduSecondDurations(1, 8);
            if (modelId === 'vidu-2.0') return ['4s', '8s'];
        }
        if (modelId === 'vidu-q3-pro' || modelId === 'viduq3-pro') {
            return buildViduSecondDurations(1, 16);
        }
        if (modelId === 'vidu-q3-turbo' || modelId === 'viduq3-turbo') {
            return buildViduSecondDurations(3, 16);
        }
        if (modelId === 'vidu-q2' || modelId === 'vidu-q2-turbo') {
            return buildViduSecondDurations(1, 10);
        }
        if (modelId === 'vidu-2.0') {
            return ['4s', '8s'];
        }
    }
    if (isViduQ3VideoFalModel(modelId)) {
        return getViduQ3FalDurations(modelId, !!options?.viduStartEndFrames);
    }
    if (isViduQ4FalModel(modelId)) return [...VIDU_Q4_FAL_DURATIONS];

    const config = DEFAULT_API_CONFIGS.find(c => c.id === modelId);
    if (config?.durations) return config.durations;
    
    // 默认时长选项（与 DEFAULT_API_CONFIGS 中 Sora/Grok 对齐；无配置时的兜底）
    if (isSora2VideoFalModel(modelId)) return [...SORA_2_FAL_DURATIONS];
    if (modelId.includes('sora-2-pro')) return ['4s', '8s', '10s', '12s', '15s', '25s'];
    if (modelId.includes('sora')) return ['4s', '5s', '8s', '10s', '12s', '15s'];
    if (isVeo31VideoFalModel(modelId)) return [...VEO31_FAL_DURATIONS];
    if (isGeminiVeoOfficialModel(modelId)) return [...GOOGLE_VEO_OFFICIAL_DURATIONS];
    if (modelId.includes('veo')) return ['8s'];
    if (isGrok3VideoFalModel(modelId)) return GROK_3_VIDEO_FAL_DURATIONS;
    if (isGeminiOmniFlashFalModel(modelId)) return [...GEMINI_OMNI_FLASH_FAL_DURATIONS];
    if (isFlux3VideoFalModel(modelId)) return [...FLUX_3_FAL_DURATIONS];
    if (isKlingO1FalFamily(modelId)) return [...KLING_O1_FAL_DURATIONS];
    if (isKlingO3FalFamily(modelId)) return [...KLING_NATIVE_4K_FAL_DURATIONS];
    if (isHappyHorseFalModel(modelId)) return [...HAPPY_HORSE_FAL_DURATIONS];
    if (isHappyWanExtendFalModel(modelId)) return [...HAPPY_WAN_EXTEND_FAL_DURATIONS];
    if (isHappyWanPrimeFalModel(modelId)) return [...HAPPY_WAN_PRIME_FAL_DURATIONS];
    if (isHappyWanComflyModel(modelId)) return [...HAPPY_WAN_COMFLY_DURATIONS];
    if (isKling45Model(modelId)) return [...KLING_45_FAL.durations];
    if (isKlingV4FalModel(modelId)) return [...KLING_V4_FAL_DURATIONS];
    if (isViduQ3MixFalModel(modelId)) return [...VIDU_Q3_MIX_FAL_DURATIONS];
    if (isGrok15VideoModel(modelId) || isGrok15VideoFalModel(modelId)) return GROK_15_VIDEO_DURATIONS;
    if (isGrokImagineVideoFalModel(modelId)) return GROK_IMAGINE_VIDEO_FAL_DURATIONS;
    if (modelId.includes('grok')) return GROK_VIDEO_DURATIONS;
    if (modelId.startsWith('hailuo-')) return ['6s', '10s'];
    if (isWan26Model(modelId)) return ['5s', '10s', '15s'];
    // Seedance 1.5 pro 官方 4~12s；1.0 pro / 1.0 pro fast 官方 2~12s（含对应 -api）
    if (modelId === 'seedance-1.5-pro' || modelId === 'seedance-1.5-pro-api') {
        return buildViduSecondDurations(4, 12);
    }
    if (
        modelId === 'seedance-1-0-pro' ||
        modelId === 'seedance-1-0-pro-api' ||
        modelId === 'seedance-1-0-pro-fast' ||
        modelId === 'seedance-1-0-pro-fast-api'
    ) {
        return buildViduSecondDurations(2, 12);
    }
    if (isSeedanceModel(modelId)) return buildViduSecondDurations(2, 12);

    return ['5s', '10s', '15s'];
}

/**
 * 获取视频模型的默认时长
 */
export function getDefaultDurationForModel(modelId: string | undefined): string {
    if (isKling45Model(modelId)) return kling45SupportsAdaptiveDuration(modelId) ? '10s' : '5s';
    if (flowVideoModel(modelId)) return '8s';
    if (getKlingOfficialModel(modelId)) return modelId?.startsWith('kling-4.') ? '10s' : '5s';
    if (!modelId) return '5s';
    const custom = getCustomModelConfig(modelId) || getRunwareConfig(modelId) || getRunningHubConfig(modelId);
    if ((custom?.templateId || custom?.customProtocol) && custom.durations?.length) return custom.durations[0];
    modelId = resolveModelUiTemplateId(custom, modelId);
    if (isOpenRouterVideoModel(modelId)) return getOpenRouterVideoDefaultDuration(modelId);
    if (isKling40VideoModel(modelId)) return KLING_40_DEFAULT_DURATION;
    if (isSandAiMagi2Model(modelId)) return SAND_AI_MAGI2_DEFAULT_DURATION;
    if (isSandAiMagi25Model(modelId)) return SAND_AI_MAGI25_DEFAULT_DURATION;
    if (isSeedance26SoonModel(modelId)) return SEEDANCE_26_SOON_DEFAULT_DURATION;
    // 新增长档位后仍保持与历史版本一致的默认时长（不随下拉第一项改变）
    if (modelId === 'sora-2') return '5s';
    if (modelId === 'sora-2-pro') return '10s';
    if (modelId === SORA_2_FAL_MODEL_ID || modelId === SORA_2_PRO_FAL_MODEL_ID) return '8s';
    if (modelId === 'grok-3') return '10s';
    if (modelId === 'grok-3-fal') return '6s';
    if (isGeminiOmniFlashSoonModel(modelId)) return '5s';
    if (isGeminiOmniFlashFalModel(modelId) || isGoogleOmniOfficialModel(modelId)) return '8s';
    if (isGeminiVeoOfficialModel(modelId)) return '8s';
    if (isFlux3VideoFalModel(modelId)) return '5s';
    if (isKlingO3FalFamily(modelId)) return '5s';
    if (isHappyHorseFalModel(modelId)) return '5s';
    if (isKlingV4FalModel(modelId)) return '5s';
    if (isViduQ3MixFalModel(modelId)) return '5s';
    if (isViduQ3VideoFalModel(modelId)) return '5s';
    if (isViduQ4FalModel(modelId)) return '5s';
    if (isGrok15VideoModel(modelId) || isGrok15VideoFalModel(modelId)) return '10s';
    if (isGrokImagineVideoFalModel(modelId)) return '6s';
    if (isOminiVideoModel(modelId)) return '10s';
    if (isMetasoVideoModel(modelId) || isMiniMaxH3Model(modelId) || isMiniMaxH3MaxFalModel(modelId)) return '5s';
    if (isWan30VideoFamily(modelId)) return '5s';
    if (isVeo31VideoFalModel(modelId)) return '8s';
    if (modelId === 'seedance-1.5-pro' || modelId === 'seedance-1.5-pro-api') return '5s';
    if (
        modelId === 'seedance-1-0-pro' ||
        modelId === 'seedance-1-0-pro-api' ||
        modelId === 'seedance-1-0-pro-fast' ||
        modelId === 'seedance-1-0-pro-fast-api'
    ) {
        return '5s';
    }
    if (isSeedance25SdolsModel(modelId) || isSeedance26SdolsModel(modelId) || isSeedance25FalModel(modelId)) return '8s';
    if (isSeedance20MiniFalModel(modelId) || isSeedance20FastFalModel(modelId) || isSeedance25FlashFalModel(modelId) || isSeedance26FalModel(modelId)) return '自适应';
    if (isSeedance20FalModel(modelId)) return '5s';

    if (modelId === 'vidu-q3-turbo' || modelId === 'viduq3-turbo') return '5s';
    if (modelId === 'vidu-q3-pro' || modelId === 'viduq3-pro') return '5s';
    const durations = getDurationsForModel(modelId);
    return durations[0] || '5s';
}

/**
 * 检查是否为 Veo 3 模型（支持首尾帧功能）
 */
export function isVeoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (isVeo31VideoFalModel(modelId)) return false;
    // 兼容：第三方/代理 veo3.* 以及 Gemini 官方 veo-3.1*（Video Official）
    return modelId.includes('veo3') || modelId.includes('google-veo') || isGeminiVeoOfficialModel(modelId);
}

/** Veo 视频 UI：含 Comfly 渠道与 Fal 渠道 */
export function isVeoVideoUiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isVeoModel(modelId) || isVeo31VideoFalModel(modelId);
}

/**
 * 检查是否为 Veo 3.1 模型（兼容旧代码）
 * @deprecated 使用 isVeoModel 代替
 */
export function isVeo31Model(modelId: string | undefined): boolean {
    return isVeoModel(modelId);
}

/**
 * 检查是否为 Grok 视频模型（画布 Comfly 渠道 grok-3）
 */
export function isGrokVideoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'grok-3';
}

/**
 * Grok Imagine 2.0（官方 model=grok-imagine-image-2.0，支持 quality low|medium）
 * 不含 Fal 渠道 grok-imagine-image-2.0-fal。
 */
export function isGrokImagineImage20Model(modelId: string | undefined | null): boolean {
    if (!modelId || isGrokImagineImage20FalModel(modelId)) return false;
    return (
        modelId === GROK_IMAGINE_IMAGE_20_MODEL_ID ||
        modelId.includes('grok-imagine-image-2.0') ||
        modelId.includes('grok-imagine-image-2')
    );
}

/** 官方 2.0 与 Fal 2.0 共用质量 / 比例 / 分辨率底栏 */
export function isGrokImagineImage20UiModel(modelId: string | undefined | null): boolean {
    return isGrokImagineImage20Model(modelId) || isGrokImagineImage20FalModel(modelId);
}

/** Grok 绘画参考图上限：官方 2.0 ≤5；Fal Imagine / Quality / 2.0 ≤3；其余 Imagine/4.x ≤3 */
export function getGrokImageMaxReferenceImages(modelId?: string | null): number {
    if (isGrokImagineImage20FalModel(modelId) || isGrokImagineImageFalModel(modelId)) {
        return isGrokImagineImage20FalModel(modelId)
            ? GROK_IMAGINE_IMAGE_20_FAL_MAX_REFERENCE_IMAGES
            : GROK_IMAGINE_IMAGE_FAL_MAX_REFERENCE_IMAGES;
    }
    if (isGrokImagineImage20Model(modelId)) {
        return GROK_IMAGINE_IMAGE_20_MAX_REFERENCE_IMAGES;
    }
    return GROK_IMAGE_MAX_REFERENCE_IMAGES;
}

/** 构造 Grok Imagine 2.0 官方 multi-ref `images` 字段 */
export function buildGrokImagine20ImagesField(
    urls: string[],
): Array<{ type: 'image_url'; url: string }> {
    return urls
        .map((u) => String(u || '').trim())
        .filter(Boolean)
        .slice(0, GROK_IMAGINE_IMAGE_20_MAX_REFERENCE_IMAGES)
        .map((url) => ({ type: 'image_url' as const, url }));
}

/** Grok Imagine 单次输出 n（1～10）；非法回退 1 */
export function resolveGrokImageOutputN(
    ...sources: Array<number | string | undefined | null>
): number {
    for (const source of sources) {
        const n = typeof source === 'number' ? source : Number(source);
        if (Number.isFinite(n) && n >= 1) {
            return Math.min(GROK_IMAGE_MAX_OUTPUT_N, Math.max(1, Math.floor(n)));
        }
    }
    return 1;
}

/** 解析 Grok Imagine 2.0 quality；非法值回退 medium（官方默认） */
export function resolveGrokImageQuality(
    ...sources: Array<string | undefined | null>
): GrokImageQuality {
    for (const source of sources) {
        const v = String(source || '')
            .trim()
            .toLowerCase();
        if (v === 'low' || v === 'medium') return v;
    }
    return 'medium';
}

/**
 * Grok 绘画模型（第三方 /v1/images/generations|edits，官方 model：grok-imagine-image*）
 * 含历史 grok-4.1/4.2-image 与 Imagine / Quality / 2.0。
 */
export function isGrokImageModel(modelId: string | undefined | null): boolean {
    if (!modelId || isGrokImagineImage20FalModel(modelId) || isGrokImagineImageFalModel(modelId)) return false;
    return (
        modelId === 'grok-4.1-image' ||
        modelId === 'grok-4.2-image' ||
        modelId === 'grok-imagine-image' ||
        modelId === 'grok-imagine-image-quality' ||
        modelId === GROK_IMAGINE_IMAGE_20_MODEL_ID ||
        modelId.includes('grok-4.1-image') ||
        modelId.includes('grok-4.2-image') ||
        modelId.includes('grok-imagine-image')
    );
}

/** Grok3 Video UI：含 grok-3、grok-3-fal、Grok 1.5 / Grok 1.5 Fal（比例/分辨率/多图引用） */
export function isGrokVideoUiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isGrokVideoModel(modelId) || isGrok3VideoFalModel(modelId) || isGrok15VideoUiModel(modelId);
}

/**
 * 检查是否为 Seedance 视频模型（火山方舟）- 包括官方和第三方 API
 */
export function isSeedanceModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (modelId.startsWith('openrouter:') || modelId.startsWith('runware:') || isMetasoVideoModel(modelId)) return false;
    if (isSeedance26SoonModel(modelId)) return false;
    return modelId.includes('seedance');
}

/**
 * 检查是否为 Seedance 第三方 API 版本（使用统一格式接口）
 */
export function isSeedanceApiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (isSeedance26SoonModel(modelId)) return false;
    return modelId.includes('seedance') && modelId.endsWith('-api');
}

/**
 * 检查是否为 Seedance 官方版本（需要本地代理）
 */
export function isSeedanceOfficialModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (modelId.startsWith('openrouter:') || modelId.startsWith('runware:')) return false;
    if (isSeedanceFalModel(modelId) || isSeedance26SoonModel(modelId)) return false;
    return modelId.includes('seedance') && !modelId.endsWith('-api');
}

/**
 * Seedance 火山方舟「创建任务 / 查询任务」路径（不含 baseUrl）
 * - 官方直连：`POST https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks`（请求体字段见火山文档 CreateContentsGenerationsTasks）
 * - 本地方舟代理：`{baseUrl}/api/v3/contents/generations/tasks`
 * - 第三方中转（如 [comfly](https://ai.comfly.org/)）：`{baseUrl}/seedance/v3/contents/generations/tasks`，**JSON 与官方一致**，仅换域名/路径前缀；图生需按官方区分「首帧 first_frame / 首尾帧 / 多模态 reference_image」，三者互斥
 * - 方舟官 2.0 / Fast（`seedance-2-0-260128`、`seedance-2-0-fast-260128`）：与 1.5 pro 相同，走 **`/api/v3/contents/generations/tasks`**
 */
export function getSeedanceArkContentsGenerationsPath(modelId: string | undefined): string {
    // comfly 等中转：官方 Ark 创建/查询（与文档「sdols > 官方格式」一致）
    if (isSeedanceSdolsUnifiedModel(modelId)) {
        return '/seedance/v3/contents/generations/tasks';
    }
    if (isSeedanceApiModel(modelId)) {
        return '/seedance/v3/contents/generations/tasks';
    }
    return '/api/v3/contents/generations/tasks';
}

/**
 * Seedance 中支持首尾帧的模型：1.5 pro、1.0 pro、2.0 API / Fast API（sdols，火山文档首尾帧）
 * （1.0 pro fast、lite 不支持；即梦 CLI 支持 1.5 Pro 和 2.x 首尾帧）
 */
export function supportsSeedanceStartEndFrames(modelId: string | undefined): boolean {
    const canvas = getJimengCanvasModel(modelId);
    if (canvas) return canvas.startEndFrames;
    if (!modelId) return false;
    const baseId = modelId.replace(/-api$/, '');
    if (isJimengCliVideoModel(baseId)) {
        return baseId.includes('seedance2.') || baseId === 'jimeng-cli-seedance1.5-pro' || baseId === 'jimeng-cli-video-3.5pro';
    }
    return (
        baseId === 'seedance-1.5-pro' ||
        baseId === 'seedance-1-0-pro' ||
        isSeedanceSdolsUnifiedModel(baseId) ||
        isSeedance20MiniFalModel(baseId) ||
        isSeedance20FastFalModel(baseId) ||
        isSeedance25FlashFalModel(baseId) ||
        isSeedance26FalModel(baseId) ||
        isSeedance20ArkOfficialModel(baseId) ||
        isSeedance25ArkOfficialModel(baseId)
    );
}

/** Seedance 1.5 Pro：官方 generate_audio（2.0 / 2.5 API 同样支持，见 isSeedance25SdolsModel） */
export function isSeedance15ProModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'seedance-1.5-pro' || modelId === 'seedance-1.5-pro-api';
}

/**
 * 检查是否为 Seedream 生图模型（火山方舟图片生成 API）- 包括官方和第三方 API
 */
export function isSeedreamModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    const id = String(modelId).trim();
    if (id.endsWith('-fal') || isSeedreamSoonModel(id)) return false;
    return id.startsWith('seedream-');
}

/**
 * 检查是否为 Seedream 第三方 API 版本（使用统一格式接口）
 */
export function isSeedreamApiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId.startsWith('seedream-') && modelId.endsWith('-api');
}

/** 火山方舟官款 Seedream 5.0 Pro（内置 9530 代理 → POST /api/v3/images/generations） */
export const SEEDREAM_50_PRO_OFFICIAL_MODEL_ID = 'seedream-5.0-pro';

/** Seedream 5.0 Pro 第三方 API（comfly / T8Star：model=seedream-v5-pro，不支持 sequential_image_generation） */
export function isSeedream50ProApiModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return id === 'seedream-5.0-pro-api' || id === 'seedream-5.5-api';
}

/** Seedream 5.0 第三方 API 线（5.0 Lite API + 5.0 Pro API） */
export function isSeedream50ApiLineModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return id === 'seedream-5.0-api' || id === 'seedream-5.0-pro-api' || id === 'seedream-5.5-api';
}

/** Seedream 5.0 Pro 官款（方舟内置代理） */
export function isSeedream50ProOfficialModel(modelId: string | undefined): boolean {
    return String(modelId || '').trim() === SEEDREAM_50_PRO_OFFICIAL_MODEL_ID;
}

/** Seedream 5.0 Pro 官 + API：共用官方 size 映射、参考图上限与发参约束 */
export function isSeedream50ProLineModel(modelId: string | undefined): boolean {
    const id = String(modelId || '').trim();
    return id === 'seedream-5.0-pro-api' || id === 'seedream-5.5-api' || id === SEEDREAM_50_PRO_OFFICIAL_MODEL_ID || id === 'seedream-5.0-flash';
}

/**
 * Seedream 5.0 Pro：在 prompt 中补充官方像素尺寸，辅助锁定输出比例（size 字段同步发官方像素）。
 */
export function appendSeedream50ProAspectRatioToPrompt(
    prompt: string,
    ratio: string,
    sizePx: string,
): string {
    const base = String(prompt || '').trim();
    const px = String(sizePx || '').trim();
    if (!px) return base;
    if (base.includes(px)) return base;
    const r = String(ratio || 'Auto').trim();
    if (r && r !== 'Auto' && r !== '1:1') {
        return `${base}\n\n请生成宽高比为 ${r}、输出尺寸为 ${px} 的图片。`;
    }
    return `${base}\n\n请生成输出尺寸为 ${px} 的图片。`;
}

/**
 * 检查是否为 Seedream 官方版本（需要本地代理）
 */
export function isSeedreamOfficialModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    const id = String(modelId).trim();
    if (id.endsWith('-fal') || id.endsWith('-api') || isSeedreamSoonModel(id)) return false;
    return id.startsWith('seedream-');
}

/**
 * 检查是否为 Sora Pro 模型
 */
export function isSoraProModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (isSora2ProFalModel(modelId)) return true;
    if (isSora2VideoFalModel(modelId)) return false;
    return modelId.includes('sora-2-pro') || modelId.includes('sora-pro');
}

/** Sora 视频 UI：含 Comfly 与 Fal 渠道 */
export function isSoraVideoUiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isSora2VideoFalModel(modelId) || modelId.includes('sora');
}

/**
 * 检查是否为 Veo 3.1 Pro 模型（支持首尾帧功能）
 */
export function isVeo31ProModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (modelId === GOOGLE_VEO31_PRO_FAL_MODEL_ID) return true;
    if (isVeo31VideoFalModel(modelId)) return false;
    return modelId.includes('veo3.1-pro') || modelId.includes('google-veo3.1-pro');
}

/**
 * 检查是否为 Veo 3.1 Fast 模型（支持首尾帧功能）
 */
export function isVeo31FastModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (modelId === GOOGLE_VEO31_FAST_FAL_MODEL_ID) return true;
    if (isVeo31VideoFalModel(modelId)) return false;
    return modelId.includes('veo3.1-fast') || modelId.includes('google-veo3.1-fast');
}

/** Comfly / T8Star 等：Veo 3.1 Lite（仅 720P/1080P，与 Fast 同类 `/v2/videos/generations`） */
export function isVeo31LiteModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (modelId === GOOGLE_VEO31_LITE_FAL_MODEL_ID) return true;
    if (isVeo31VideoFalModel(modelId)) return false;
    return modelId.includes('veo3.1-lite') || modelId.includes('google-veo3.1-lite');
}

/**
 * Comfly 视频网关（Veo / Sora 等 `/v2/videos/generations`）：UI 比例 → `aspect_ratio`。
 * 仅 16:9 / 9:16；Auto 不传；其余（含 1:1）映射到最近的横/竖屏。
 */
export function resolveVeoGatewayAspectRatio(ratio: string | undefined): string | undefined {
    const r = String(ratio || '').trim();
    if (!r || r === 'Auto' || r.toLowerCase() === 'auto' || r === '自适应') return undefined;
    if (r === '16:9' || r === '9:16') return r;
    const [rw, rh] = r.split(':').map(Number);
    if (!Number.isFinite(rw) || !Number.isFinite(rh) || rh === 0) return undefined;
    return rw / rh >= 1 ? '16:9' : '9:16';
}

/**
 * 检查模型是否支持首尾帧（veo_start/veo_end）
 * Veo、Hailuo 2.0、Kling v2.5 Turbo、Kling v2.6、Kling v3；Seedance 含 1.5/1.0 pro 及 sdols 2.0 API/Fast；万相3.0 / MiniMax-H3；Vidu Q2/Q2 Turbo/2.0/Q3 Pro/Q3 Turbo（start-end2video）
 */
export function supportsStartEndFrames(modelId: string | undefined): boolean {
    if (flowVideoModel(modelId)) return true;
    if (isMuseVideoModel(modelId)) return true; // 实际入口按 Muse 的 VIP 分组控制。
    if (isSandAiMagi2Model(modelId)) return true;
    if (isSeedance26SoonModel(modelId)) return true;
    if (isKling45Model(modelId)) return true;
    const kling = getKlingOfficialModel(modelId);
    if (kling) return kling.frames;
    const custom = modelId ? getCustomModelConfig(modelId) || getRunwareConfig(modelId) || getRunningHubConfig(modelId) : undefined;
    if (custom?.type === 'Video' && custom.customProtocol && !custom.localComfy) return resolveCustomVideoControls(custom.customProtocol).options.some(option => option.value === 'first' || option.value === 'frames');
    if (modelId && getCustomModelConfig(modelId)?.localComfy?.model === 'h3') return true;
    const canvas = getJimengCanvasModel(modelId);
    if (canvas) return canvas.startEndFrames;
    return (
        isVeoModel(modelId) ||
        isVeo31VideoFalModel(modelId) ||
        isGeminiVeoOfficialModel(modelId) ||
        isHailuo20Model(modelId) ||
        isKlingV25TurboModel(modelId) ||
        isKlingV26Model(modelId) ||
        isKlingV3Model(modelId) ||
        isKlingVideoFalModel(modelId) ||
        (isSeedanceModel(modelId) && supportsSeedanceStartEndFrames(modelId)) ||
        isSeedance1510ProFamilyVideoModel(modelId) ||
        // 万相3.0：veoFramesMode → 首尾帧；否则全能参考
        // Fal Wan 3.0 Prime 仅有 text-to-video / reference-to-video，不展示首尾帧
        (isWan30VideoFamily(modelId) && !isWan30PrimeFalModel(modelId)) ||
        // HappyWan Prime - Fal：首尾帧走 image-to-video
        isHappyWanPrimeFalModel(modelId) ||
        // Comfly HappyWan / HappyWan Prime：首尾帧走 /v2/videos/generations (images: [first, last])
        isHappyWanComflyModel(modelId) ||
        // 秘塔 MiniMax H3：首尾帧 role=first_frame/last_frame，不传 ratio
        isMetasoVideoModel(modelId) ||
        // MiniMax H3 Max - Fal：首尾帧 image_url + end_image_url；全能参考 reference-to-video；Turbo 文生/图生 h3-max-turbo；导演模式 WMA WebRTC；参考导演 reference-director；相机控制 camera-controls；口型同步 lip-sync/image-to-video；画幅扩展 reframe-video
        isMiniMaxH3MaxFalModel(modelId) ||
        // Gemini Omni Flash 常规生产：veo_start / veo_end（Fal、Soon 与 Google 官方同一套节点）
        isGeminiOmniFlashFalModel(modelId) ||
        isGeminiOmniFlashSoonModel(modelId) ||
        isGoogleOmniOfficialModel(modelId) ||
        // Flux 3 Fal 常规生产：veo_start / veo_end → first-last-frame
        isFlux3VideoFalModel(modelId) ||
        // Kling O3 Fal（Omni Pro / Native 4K）常规生产：veo_start / veo_end
        isKlingO3FalFamily(modelId) ||
        (isViduModel(modelId) && supportsViduStartEndFrames(modelId)) ||
        isViduQ3VideoFalModel(modelId) ||
        isViduQ4FalModel(modelId)
    );
}

/**
 * 检查是否为 Hailuo 2.0 模型（支持首尾帧）
 */
export function isHailuo20Model(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'hailuo-2.0';
}

/**
 * 检查是否为 Hailuo 2.3 模型（不支持首尾帧）
 * @deprecated Hailuo 2.3 不支持首尾帧，使用 isHailuo20Model 代替
 */
export function isHailuo23Model(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'hailuo-2.3';
}

/**
 * 检查是否为 MiniMax Hailuo 系列模型
 */
export function isHailuoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId.startsWith('hailuo-');
}

/**
 * 检查是否为快手可灵 O1 模型
 */
export function isKlingO1Model(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (isKlingO1FalFamily(modelId)) return false;
    return modelId.includes('kling-o1') || modelId.includes('kling_o1');
}

/**
 * 检查是否为快手可灵 3.0 Omni 模型（omni-video 接口，model_name: kling-v3-omni）
 */
export function isKlingV3OmniModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'kling-v3-omni' || modelId.includes('kling-v3-omni');
}

/** 可灵 omni-video 接口模型（O1 / 3.0 Omni） */
export function isKlingOmniVideoModel(modelId: string | undefined): boolean {
    return isKlingO1Model(modelId) || isKlingV3OmniModel(modelId);
}

/**
 * 检查是否为快手可灵 v2.5 Turbo 模型
 */
export function isKlingV25TurboModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (isKlingVideoFalModel(modelId)) return false;
    return modelId.includes('kling-v2-5-turbo') || modelId.includes('kling-video-v2-5-turbo');
}

/**
 * 检查是否为快手可灵 v2.6 视频模型（支持 duration/mode/sound、首尾帧仅 pro）
 */
export function isKlingV26Model(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (modelId === KLING_V26_FAL_MODEL_ID) return false;
    return modelId.includes('kling-video-v2-6') || modelId.includes('kling-v2-6');
}

/**
 * 检查是否为快手可灵 v3 视频模型（3–15s、720/1080、智能分镜、主体、sound 默认 on）
 */
export function isKlingV3Model(modelId: string | undefined): boolean {
    if (!modelId) return false;
    if (modelId.startsWith('openrouter:') || modelId.startsWith('runware:')) return false;
    if (modelId === KLING_V3_FAL_MODEL_ID) return false;
    if (isKlingV3OmniModel(modelId)) return false;
    return modelId === 'kling-v3' || modelId.includes('kling-v3');
}

/** Kling v2.5 Turbo UI：含 Comfly 与 Fal */
export function isKlingV25TurboUiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isKlingV25TurboModel(modelId) || modelId === KLING_V25_TURBO_FAL_MODEL_ID;
}

/** Kling v2.6 UI：含 Comfly 与 Fal */
export function isKlingV26UiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isKlingV26Model(modelId) || modelId === KLING_V26_FAL_MODEL_ID;
}

/** Kling v3 UI：含 Comfly 与 Fal */
export function isKlingV3UiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isKlingV3Model(modelId) || modelId === KLING_V3_FAL_MODEL_ID;
}

/** 画布主体按钮：Comfly Omni / V3 */
export function showsKlingSubjectUiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isKlingOmniVideoModel(modelId) || isKlingV3Model(modelId);
}

/** 智能分镜 UI：Comfly kling-v3 */
export function showsKlingMultiShotUiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return isKlingV3Model(modelId);
}

/**
 * 检查是否为 Vidu 视频模型（文生视频/图生视频/参考图/首尾帧）
 */
export function isViduModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return (
        modelId === 'vidu-q2' ||
        modelId === 'vidu-q2-turbo' ||
        modelId === 'vidu-2.0' ||
        modelId === 'vidu-q3-pro' ||
        modelId === 'vidu-q3-turbo'
    );
}

/**
 * Vidu Q3 系列（viduq3 / viduq3-pro / viduq3-turbo）：支持音画同出，movement_amplitude 不生效
 * @see https://platform.vidu.cn/docs/reference-to-video
 */
export function isViduQ3Model(modelIdOrApiName: string | undefined): boolean {
    if (!modelIdOrApiName) return false;
    return (
        modelIdOrApiName === 'vidu-q3-pro' ||
        modelIdOrApiName === 'vidu-q3-turbo' ||
        modelIdOrApiName === 'viduq3' ||
        modelIdOrApiName === 'viduq3-pro' ||
        modelIdOrApiName === 'viduq3-turbo' ||
        modelIdOrApiName === 'viduq3-mix'
    );
}

/** Vidu Q3 Turbo：官方 model=viduq3-turbo，时长 3–16s */
export function isViduQ3TurboModel(modelIdOrApiName: string | undefined): boolean {
    if (!modelIdOrApiName) return false;
    return modelIdOrApiName === 'vidu-q3-turbo' || modelIdOrApiName === 'viduq3-turbo';
}

/**
 * 检查是否为 MJ 视频模型（文生视频/图生视频，一次生成4个视频）
 */
export function isMjVideoModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'mj-video';
}

/** Midjourney 绘画模型（不含 mj-video） */
export function isMidjourneyImageModel(modelId: string | undefined): boolean {
    if (!modelId || isMjVideoModel(modelId)) return false;
    const id = String(modelId).toLowerCase();
    return id.includes('mj') || id.includes('midjourney');
}

/**
 * Vidu start-end2video 支持的模型（官方文档）
 * @see https://platform.vidu.cn/docs/start-end2video
 */
export function supportsViduStartEndFrames(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return (
        modelId === 'vidu-q2' ||
        modelId === 'vidu-q2-turbo' ||
        modelId === 'vidu-2.0' ||
        modelId === 'vidu-q3-pro' ||
        modelId === 'vidu-q3-turbo'
    );
}

/**
 * 检查是否为快手可灵系列模型
 */
export function isKlingModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId.includes('kling');
}

/**
 * 检查是否为 Wan 2.6 模型（包括第三方代理和官方）
 */
export function isWan26Model(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'wan-2.6' || modelId === 'wan-2.6-official' || modelId === 'wan-2.6-image-official' || modelId.includes('wan2.6');
}

/**
 * 检查是否为 Wan 2.6 官方模型（视频）
 */
export function isWan26OfficialModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'wan-2.6-official';
}

/**
 * 检查是否为 Wan 2.6 图片官方模型
 */
export function isWan26ImageOfficialModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'wan-2.6-image-official';
}

/**
 * 检查是否为 Wan 系列模型（2.6）
 */
export function isWanModel(modelId: string | undefined): boolean {
    return isWan26Model(modelId);
}

/**
 * 检查是否为 Z Image 官方模型
 */
export function isZImageOfficialModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId === 'z-image-official';
}

/**
 * 检查是否为谷歌 Gemini 图片生成官方模型（Nano Banana 官方接口）
 * 包含：Gemini 3.1 Flash Image 官、Gemini 3 Pro Image 官、Gemini 2.5 Flash Image 官
 */
/** Grsai 第三方 Nano Banana 模型（使用独立 URL https://grsaiapi.com） */
export function isGrsaiModel(modelId: string | undefined): boolean {
    if (!modelId) return false;
    return modelId.startsWith('grsai-nano-banana');
}

export {
    isGoogleImageOfficialModel,
    isGoogleOfficialModel,
    isGoogleOmniOfficialModel,
    isGoogleVeoOfficialModel,
    isGoogleVideoOfficialModel,
};

export function isGeminiImageOfficialModel(modelId: string | undefined): boolean {
    return isGoogleImageOfficialModel(modelId);
}

/**
 * 检查是否为谷歌 Veo 官方视频模型（Gemini API / v1beta / predictLongRunning）
 * 包含：Veo 3.1、Veo 3.1 Fast、Veo 3.1 Lite
 */
export function isGeminiVeoOfficialModel(modelId: string | undefined): boolean {
    return isGoogleVeoOfficialModel(modelId);
}


