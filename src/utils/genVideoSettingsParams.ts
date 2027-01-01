import { flowVideoModel, flowVideoOptions } from '../config/flowWebModels';
import { getKlingOfficialModel, klingOfficialModeOptions, resolveKlingOfficialMode } from '../config/klingOfficial';
import { isWan30OfficialModel } from './aliyunVideoOfficial';
import { isMuseVideoModel, museVideoMode } from './museVideo';
import {
    isSandAiMagi2Model,
    sandAiMagi2Mode,
    clampSandAiMagi2Duration,
    SAND_AI_MAGI2_DURATION_PRESETS,
} from './sandAiMagi2Soon';
import {
    isSandAiMagi25Model,
    sandAiMagi25Mode,
    clampSandAiMagi25Duration,
    SAND_AI_MAGI25_DURATION_PRESETS,
} from './sandAiMagi25Soon';
import { museVideoChannelGroup } from './soonVideoApi';
import { isSeedance20ArkOfficialModel } from '../config/api.constants';
/**
 * 视频节点底栏合并弹层：解析比例/清晰度/时长/生成方式/有声选项，并应用既有联动副作用。
 */
import {
    getDurationsForModel,
    getRatiosForModel,
    getResolutionsForModel,
    isGrokVideoUiModel,
    isHailuoModel,
    isMiniMaxH3Model,
    isMiniMaxH3MetasoModel,
    isMetasoVideoModel,
    METASO_HAPPYWAN_MODEL,
    miniMaxH3MetasoDurationCap,
    isMiniMaxH3MaxFalModel,
    isWan30ApiVideoModel,
    isWan30ApiPrimeEnabled,
    isWan30VideoFamily,
    isHappyWanPrimeFalModel,
    isHappyWanExtendFalModel,
    isHappyWanComflyModel,
    isSeedance20FalModel,
    isSeedance20MiniFalModel,
    isSeedance20FastFalModel,
    isSeedance25FlashFalModel,
    isSeedance25FalModel,
    isSeedance26FalModel,
    isSeedance26SoonModel,
    isSeedance25FamilyModel,
    isSeedance25ApiWorkflowModel,
    isJimengSeedanceModel,
    isKlingV3OmniModel,
    isKlingV3UiModel,
    isKling40VideoModel,
    isSeedance15ProModel,
    isSeedanceModel,
    isSeedance25SdolsModel,
    isSeedance26SdolsModel,
    isSeedanceSdolsUnifiedModel,
    isVeoVideoUiModel,
    isViduModel,
    isViduQ3MixFalModel,
    isViduQ3VideoFalModel,
    isViduQ4FalModel,
    isWan26Model,
    normalizeSeedanceSdolsUiResolution,
    normalizeSeedanceUiResolution,
    supportsStartEndFrames,
    supportsViduStartEndFrames,
} from '../config/api.constants';
import { isJimengCliVideoModel } from './jimengCliUrl';
import { getCustomModelConfig } from '../config/customModelTemplates';
import { isOpenRouterVideoModel } from '../config/openRouterVideoModels';
import { getRunwareConfig } from '../config/runwareModels';
import { resolveCustomVideoControls } from '../config/customVideoControls';
import {
    isGrok15VideoModel,
    GROK_15_REFERENCE_VOICES,
    GROK_15_SETTINGS_VOICES_KEY,
    GROK_15_VIDEO_EXTEND_DURATIONS,
    GROK_15_WORKFLOW_MODE_OPTIONS,
    applyGrok15WorkflowModeChange,
    grok15WorkflowShowsDuration,
    grok15WorkflowShowsRatio,
    grok15WorkflowShowsReferenceVoices,
    grok15WorkflowShowsResolution,
    normalizeGrok15ReferenceVoices,
    resolveGrok15WorkflowMode,
    type Grok15WorkflowMode,
} from './grokImagineVideo15';
import {
    GROK_15_VIDEO_FAL_WORKFLOW_MODE_OPTIONS,
    isGrok15VideoFalModel,
    isGrok15VideoUiModel,
    resolveGrok15FalWorkflowMode,
} from './grokImagineVideo15Fal';
import {
    GROK_IMAGINE_VIDEO_FAL_EDIT_RESOLUTIONS,
    GROK_IMAGINE_VIDEO_FAL_EXTEND_DURATIONS,
    GROK_IMAGINE_VIDEO_FAL_R2V_DURATIONS,
    GROK_IMAGINE_VIDEO_FAL_WORKFLOW_MODE_OPTIONS,
    applyGrokImagineVideoFalWorkflowModeChange,
    grokImagineVideoFalWorkflowShowsDuration,
    grokImagineVideoFalWorkflowShowsRatio,
    grokImagineVideoFalWorkflowShowsResolution,
    isGrokImagineVideoFalModel,
    isGrokImagineVideoFalMode,
    resolveGrokImagineVideoFalWorkflowMode,
    type GrokImagineVideoFalMode,
} from './grokImagineVideoFal';
import {
    GEMINI_OMNI_FLASH_12_FAL_EXTEND_DURATIONS,
    GEMINI_OMNI_FLASH_12_FAL_UPSCALE_RESOLUTIONS,
    applyGeminiOmniFlashFalWorkflowModeChange,
    geminiOmniFlashFalMaxRefImages,
    geminiOmniFlashFalWorkflowModeOptions,
    geminiOmniFlashFalWorkflowShowsDuration,
    geminiOmniFlashFalWorkflowShowsRatio,
    geminiOmniFlashFalWorkflowShowsResolution,
    isGeminiOmniFlash12WorkflowModel,
    isGeminiOmniFlashFalMode,
    resolveGeminiOmniFlashFalWorkflowMode,
} from './geminiOmniFlashFal';
import {
    googleVeoOfficialSupportsReferenceAndExtend,
    isGoogleOmniOfficialModel,
} from '../config/googleOfficialModels';
import {
    applyGeminiVeoOfficialWorkflowModeChange,
    GEMINI_VEO_OFFICIAL_WORKFLOW_MODE_OPTIONS,
    isGeminiVeoOfficialWorkflowMode,
    resolveGeminiVeoOfficialWorkflowMode,
} from '../hooks/useGeneration/geminiVeoOfficialRequestAdapter';
import { isGeminiOmniFlashCanvasModel } from './geminiOmniFlashSoon';
import {
    KLING_NATIVE_4K_WORKFLOW_MODE_OPTIONS,
    applyKlingNative4kFalWorkflowModeChange,
    isKlingO1FalFamily,
    isKlingO3FalFamily,
    isKlingNative4kFalMode,
    klingNative4kFalWorkflowShowsDuration,
    klingNative4kFalWorkflowShowsRatio,
    resolveKlingNative4kFalWorkflowMode,
} from './klingNative4kFal';
import {
    HAPPY_HORSE_WORKFLOW_MODE_OPTIONS,
    applyHappyHorseFalWorkflowModeChange,
    happyHorseFalWorkflowShowsDuration,
    happyHorseFalWorkflowShowsRatio,
    isHappyHorseFalModel,
    isHappyHorseFalMode,
    resolveHappyHorseFalWorkflowMode,
} from './happyHorseFal';
import {
    KLING_V4_FAL_WORKFLOW_MODE_OPTIONS,
    applyKlingV4FalWorkflowModeChange,
    isKlingV4FalMode,
    isKlingV4FalModel,
    klingV4FalWorkflowShowsDuration,
    klingV4FalWorkflowShowsRatio,
    resolveKlingV4FalWorkflowMode,
} from './klingV4Fal';
import { isReplicateModel } from './replicate';
import { isKling45ComflyModel, isKling45Model, kling45Mode, kling45Params, KLING_45_FAL, kling45Modes, kling45AllowsEndOnly, kling45Resolutions, kling45SupportsAdaptiveDuration } from './kling45Fal';
import {
    FLUX_3_FAL_FIXED_DURATIONS,
    FLUX_3_SETTINGS_AUDIO_KEY,
    FLUX_3_WORKFLOW_MODE_OPTIONS,
    applyFlux3FalWorkflowModeChange,
    flux3FalWorkflowShowsAudio,
    flux3FalWorkflowShowsDuration,
    flux3FalWorkflowShowsRatio,
    flux3FalWorkflowShowsResolution,
    isFlux3FalMode,
    isFlux3VideoFalModel,
    resolveFlux3FalWorkflowMode,
} from './flux3VideoFal';
import {
    isMiniMaxH3MaxFalCameraEnabled,
    isMiniMaxH3MaxFalDirectorEnabled,
    isMiniMaxH3MaxFalLipSyncEnabled,
    isMiniMaxH3MaxFalReferenceDirectorEnabled,
    isMiniMaxH3MaxFalReframeEnabled,
    isMiniMaxH3MaxFalTurboEnabled,
    MINIMAX_H3_MAX_FAL_CAMERA_RESOLUTIONS,
    MINIMAX_H3_MAX_FAL_LIPSYNC_RESOLUTIONS,
    MINIMAX_H3_MAX_FAL_REF_DIRECTOR_RESOLUTIONS,
    MINIMAX_H3_MAX_FAL_REFRAME_RESOLUTIONS,
} from './minimaxH3MaxFal';
import { resolveSeedance25WorkflowMode, seedance25WorkflowConstraints } from './seedance25Workflow';

export type VideoGenModeLabels = {
    frames: string;
    reference: string;
};

export type VideoAudioField =
    | 'customVideoAudio'
    | 'seedanceGenerateAudio'
    | 'seedanceVolcGenerateAudio'
    | 'wanAudio'
    | 'flux3GenerateAudio'
    | 'viduQ3MixAudio'
    | 'viduQ3FalAudio'
    | 'viduQ4FalAudio';

export type VideoResolutionField = 'resolution' | 'wan26Resolution';

export type ResolvedVideoToolbarParams = {
    customMode?: string;
    showGenMode: boolean;
    modeLabels: VideoGenModeLabels | null;
    framesMode: boolean;
    /** Grok 1.5 / Gemini Omni Flash 等纵向工作流；其它模型为空 */
    grok15WorkflowMode: Grok15WorkflowMode | null;
    grok15ModeOptions: Array<{ value: string; label: string; badge?: string }>;
    modeLayout: 'pills' | 'list';
    showRatioSection: boolean;
    showResolutionSection: boolean;
    showDurationSection: boolean;
    ratioHint?: string;
    durationHint?: string;
    voiceOptions: Array<{ value: string; label: string }>;
    selectedVoices: string[];
    durationOptions: string[];
    selectedDuration: string;
    resolutionOptions: string[];
    selectedResolution: string;
    resolutionField: VideoResolutionField;
    showAudio: boolean;
    audioEnabled: boolean;
    audioField: VideoAudioField | null;
    /** 第三方 Wan 3.0：参数面板「模型版本」标准/快速 */
    showPrimeVersion?: boolean;
    primeEnabled?: boolean;
    /** Seedance 2.5：时长胶囊旁可手输秒数（4–30） */
    customDurationSeconds?: { min: number; max: number };
};

/** Seedance 系用「全能参考」，其余支持首尾帧的用「参考」 */
export function getVideoGenModeLabels(modelId: string): VideoGenModeLabels {
    if (flowVideoModel(modelId)) return { frames: '首尾帧', reference: '素材' };
    const seedanceFamily =
        isSeedanceModel(modelId) ||
        isJimengCliVideoModel(modelId) ||
        isJimengSeedanceModel(modelId) ||
        isSeedance25SdolsModel(modelId) ||
        isSeedance26SdolsModel(modelId) ||
        isSeedance20FalModel(modelId) ||
        isSeedance20MiniFalModel(modelId) ||
        isSeedance20FastFalModel(modelId) ||
        isSeedance25FlashFalModel(modelId) ||
        isSeedance25FalModel(modelId) ||
        isSeedance26FalModel(modelId) ||
        isSeedance26SoonModel(modelId) ||
        isWan30VideoFamily(modelId) ||
        isMetasoVideoModel(modelId) ||
        isMiniMaxH3MaxFalModel(modelId);
    return {
        frames: '首尾帧',
        reference: seedanceFamily ? '全能参考' : '参考',
    };
}

export function resolveVideoToolbarParamOptions(
    modelId: string,
    settings: Record<string, unknown>,
    context?: { hasReferenceVideo?: boolean; hasReferenceImage?: boolean },
): ResolvedVideoToolbarParams {
    if (isKling45Model(modelId)) {
        const mode = kling45Mode(settings, modelId);
        const replicate = isReplicateModel(modelId);
        const draft = mode === 'draft';
        const { duration, resolution } = kling45Params(settings, modelId);
        return {
            customMode: mode, showGenMode: true, modeLabels: null, framesMode: mode === 'frames',
            grok15WorkflowMode: null, grok15ModeOptions: kling45Modes(modelId), modeLayout: 'pills',
            showRatioSection: mode === 'auto' && !context?.hasReferenceImage,
            showResolutionSection: !draft, showDurationSection: !draft,
            ratioHint: draft ? '沿用草稿时长和比例，输出 1080p。仅支持同账号 14 天内的 480p 草稿'
                : mode === 'frames' ? kling45AllowsEndOnly(modelId)
                    ? '可只用首帧或尾帧，比例跟随图片。单图每边至少 300 px，最大 30 MB'
                    : '请连接首帧，尾帧可选。比例跟随首帧，单图每边至少 300 px，最大 30 MB'
                : replicate ? '请填写提示词，可连接首帧和尾帧。480p 与 1080p 分别生成，无法用草稿转高清。'
                : isKling45ComflyModel(modelId) ? '请填写提示词，无图时文生视频，连接一至两张图作为首帧、尾帧。480p 为草稿'
                : '无图时文生视频，连接一至两张图作为首帧、尾帧。480p 为草稿',
            durationHint: !kling45SupportsAdaptiveDuration(modelId) ? '3–45 秒 · 默认 5 秒' : '3–45 秒 · 自动按提示词，未识别时为 30 秒',
            voiceOptions: [], selectedVoices: [], durationOptions: [...KLING_45_FAL.durations],
            selectedDuration: duration, customDurationSeconds: { min: 3, max: 45 },
            resolutionOptions: draft ? ['1080p'] : [...kling45Resolutions(modelId)],
            selectedResolution: draft ? '1080p' : resolution, resolutionField: 'resolution',
            showAudio: false, audioEnabled: false, audioField: null,
        };
    }
    if (isMuseVideoModel(modelId)) {
        const vip = museVideoChannelGroup(settings) === 'vip';
        const mode = museVideoMode(settings);
        const seconds = Number(String(settings.duration || '10s').replace(/s$/i, ''));
        const duration = vip && Number.isInteger(seconds) && seconds >= 1 && seconds <= 60 ? seconds : 10;
        return {
            customMode: mode, showGenMode: vip, modeLabels: null, framesMode: vip && mode === 'frames',
            grok15WorkflowMode: null, grok15ModeOptions: [], modeLayout: 'pills',
            showRatioSection: true, showResolutionSection: true, showDurationSection: true,
            durationHint: vip ? mode === 'extend' ? '成片总时长须大于 10 秒，且至少比源视频长 1 秒' : 'VIP · 1–60 整数秒' : '默认组固定 10 秒',
            voiceOptions: [], selectedVoices: [], durationOptions: vip ? ['10s', '20s', '30s', '40s', '50s', '60s'] : ['10s'],
            selectedDuration: `${duration}s`, customDurationSeconds: vip ? { min: 1, max: 60 } : undefined,
            resolutionOptions: ['720p'], selectedResolution: '720p', resolutionField: 'resolution',
            showAudio: false, audioEnabled: true, audioField: null,
        };
    }
    if (isSandAiMagi2Model(modelId)) {
        const mode = sandAiMagi2Mode(settings);
        const duration = clampSandAiMagi2Duration(settings.duration as string | number | undefined);
        return {
            customMode: mode, showGenMode: true, modeLabels: null, framesMode: mode === 'frames',
            grok15WorkflowMode: null, grok15ModeOptions: [], modeLayout: 'pills',
            showRatioSection: true, showResolutionSection: true, showDurationSection: true,
            durationHint: '4–30 整数秒 · 1080p',
            voiceOptions: [], selectedVoices: [], durationOptions: [...SAND_AI_MAGI2_DURATION_PRESETS],
            selectedDuration: `${duration}s`, customDurationSeconds: { min: 4, max: 30 },
            resolutionOptions: ['1080p'], selectedResolution: '1080p', resolutionField: 'resolution',
            showAudio: true, audioEnabled: settings.customVideoAudio !== false, audioField: 'customVideoAudio',
        };
    }
    if (isSandAiMagi25Model(modelId)) {
        const mode = sandAiMagi25Mode(settings);
        const duration = clampSandAiMagi25Duration(settings.duration as string | number | undefined);
        return {
            customMode: mode, showGenMode: true, modeLabels: null, framesMode: false,
            grok15WorkflowMode: null, grok15ModeOptions: [], modeLayout: 'pills',
            showRatioSection: true, showResolutionSection: true, showDurationSection: true,
            ratioHint: mode === 'reference' ? '最多 50 图、10 视频、10 音频（不支持首尾帧）' : undefined,
            durationHint: '4–30 整数秒 · 1080p · 原生带声',
            voiceOptions: [], selectedVoices: [], durationOptions: [...SAND_AI_MAGI25_DURATION_PRESETS],
            selectedDuration: `${duration}s`, customDurationSeconds: { min: 4, max: 30 },
            resolutionOptions: ['1080p'], selectedResolution: '1080p', resolutionField: 'resolution',
            showAudio: false, audioEnabled: true, audioField: null,
        };
    }
    const kling = getKlingOfficialModel(modelId);
    if (kling?.type === 'Video') {
        const mode = resolveKlingOfficialMode(modelId, settings);
        const motion = kling.klingKind === 'motion';
        const edit = mode === 'edit';
        const v4 = kling.modelName.startsWith('kling-4.');
        const showAudio = motion || !!kling.nativeAudio && !edit && !context?.hasReferenceVideo;
        const audioEnabled = motion ? settings.customVideoAudio !== false : settings.customVideoAudio === true;
        const resolutionOptions = kling.modelName === 'kling-2.6' && !motion && (audioEnabled || mode === 'frames') ? ['1080p'] : kling.resolutions!;
        return {
            customMode: mode, showGenMode: !motion, modeLabels: null, framesMode: mode === 'frames',
            grok15WorkflowMode: null, grok15ModeOptions: klingOfficialModeOptions(modelId), modeLayout: 'list',
            showRatioSection: !motion && mode !== 'frames' && !(edit && !v4), showResolutionSection: true,
            showDurationSection: !motion && !(edit && !v4),
            durationHint: motion || edit && !v4 ? '时长跟随源视频' : undefined,
            voiceOptions: [], selectedVoices: [], durationOptions: kling.durations || [],
            selectedDuration: kling.durations?.includes(String(settings.duration)) ? String(settings.duration) : v4 ? '10s' : '5s',
            resolutionOptions,
            selectedResolution: resolutionOptions.find(r => r.toLowerCase() === String(settings.resolution).toLowerCase()) || (kling.modelName === 'kling-4.0' ? '1080p' : resolutionOptions[0]),
            resolutionField: 'resolution', showAudio, audioEnabled, audioField: showAudio ? 'customVideoAudio' : null,
        };
    }
    const custom = getCustomModelConfig(modelId);
    const isGrok15Official = isGrok15VideoModel(modelId);
    const isGrok15Fal = isGrok15VideoFalModel(modelId);
    const isGrokImagineFal = isGrokImagineVideoFalModel(modelId);
    const isGrok15 = isGrok15VideoUiModel(modelId);
    const isGeminiOmniFal = isGeminiOmniFlashCanvasModel(modelId);
    const isKlingNative4k = isKlingO3FalFamily(modelId);
    const isHappyHorse = isHappyHorseFalModel(modelId);
    const isKlingV4Fal = isKlingV4FalModel(modelId);
    const isFlux3 = isFlux3VideoFalModel(modelId);
    const isVeoOfficialMultiMode = googleVeoOfficialSupportsReferenceAndExtend(modelId);
    const isSeedance25Api = isSeedance25ApiWorkflowModel(modelId);
    const seedance25Mode = resolveSeedance25WorkflowMode(settings, !isSeedance25FalModel(modelId));
    const seedance25HasVideo = Boolean(context?.hasReferenceVideo) || (Array.isArray(settings.seedanceMaterials) && settings.seedanceMaterials.some((m) => m?.type === 'video'));
    const seedance25Constraints = seedance25WorkflowConstraints(seedance25Mode, seedance25HasVideo);
    const grok15WorkflowMode = isGrok15Fal
        ? resolveGrok15FalWorkflowMode(settings)
        : isGrokImagineFal
          ? resolveGrokImagineVideoFalWorkflowMode(settings)
        : isGrok15Official
          ? resolveGrok15WorkflowMode(settings)
          : null;
    const geminiOmniMode = isGeminiOmniFal ? resolveGeminiOmniFlashFalWorkflowMode(settings, modelId) : null;
    const klingNative4kMode = isKlingNative4k ? resolveKlingNative4kFalWorkflowMode(settings) : null;
    const happyHorseMode = isHappyHorse ? resolveHappyHorseFalWorkflowMode(settings) : null;
    const klingV4Mode = isKlingV4Fal ? resolveKlingV4FalWorkflowMode(settings) : null;
    const flux3Mode = isFlux3 ? resolveFlux3FalWorkflowMode(settings) : null;
    const veoOfficialMode = isVeoOfficialMultiMode ? resolveGeminiVeoOfficialWorkflowMode(settings, modelId) : null;
    const framesMode =
        (isSeedance25Api ? seedance25Mode === 'frames' : !!settings.veoFramesMode) &&
        !(isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalTurboEnabled(settings)) &&
        !(isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalDirectorEnabled(settings)) &&
        !(isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalReferenceDirectorEnabled(settings)) &&
        !(isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalCameraEnabled(settings)) &&
        !(isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalLipSyncEnabled(settings)) &&
        !(isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalReframeEnabled(settings)) &&
        supportsStartEndFrames(modelId) &&
        (!isGeminiOmniFal || geminiOmniMode === 't2v') &&
        (!isKlingNative4k || klingNative4kMode === 't2v') &&
        (!isFlux3 || flux3Mode === 't2v') &&
        (!isVeoOfficialMultiMode || veoOfficialMode === 't2v');
    const showGenMode = isSeedance25Api || supportsStartEndFrames(modelId) || isGrok15 || isGeminiOmniFal || isKlingNative4k || isHappyHorse || isKlingV4Fal || isFlux3 || isVeoOfficialMultiMode;
    const modeLabels = supportsStartEndFrames(modelId) ? getVideoGenModeLabels(modelId) : null;
    const grok15ModeOptions = isGrok15Fal
        ? GROK_15_VIDEO_FAL_WORKFLOW_MODE_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
              badge: o.badge,
          }))
        : isGrokImagineFal
        ? GROK_IMAGINE_VIDEO_FAL_WORKFLOW_MODE_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
              badge: o.badge,
          }))
        : isGrok15Official
        ? GROK_15_WORKFLOW_MODE_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
              badge: o.badge,
          }))
        : isGeminiOmniFal
          ? geminiOmniFlashFalWorkflowModeOptions(modelId).map((o) => ({
                value: o.value,
                label: o.label,
            }))
          : isKlingNative4k
            ? KLING_NATIVE_4K_WORKFLOW_MODE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: o.label,
              }))
            : isHappyHorse
              ? HAPPY_HORSE_WORKFLOW_MODE_OPTIONS.map((o) => ({
                    value: o.value,
                    label: o.label,
                }))
            : isKlingV4Fal
              ? KLING_V4_FAL_WORKFLOW_MODE_OPTIONS.map((o) => ({
                    value: o.value,
                    label: o.label,
                }))
            : isFlux3
              ? FLUX_3_WORKFLOW_MODE_OPTIONS.map((o) => ({
                    value: o.value,
                    label: o.label,
                }))
            : isVeoOfficialMultiMode
              ? GEMINI_VEO_OFFICIAL_WORKFLOW_MODE_OPTIONS.map((o) => ({
                    value: o.value,
                    label: o.label,
                }))
            : [];
    const modeLayout: 'pills' | 'list' = 'pills';
    const listWorkflowMode = grok15WorkflowMode || geminiOmniMode || klingNative4kMode || happyHorseMode || klingV4Mode || flux3Mode || veoOfficialMode;
    const showRatioSection = modelId === 'happyhorse-1.1-i2v-official' ? false : isGrokImagineFal
        ? grokImagineVideoFalWorkflowShowsRatio(grok15WorkflowMode || 't2v')
        : isGrok15
        ? grok15WorkflowShowsRatio(grok15WorkflowMode || 't2v')
        : isGeminiOmniFal
          ? geminiOmniFlashFalWorkflowShowsRatio(geminiOmniMode || 't2v')
          : isKlingNative4k
            ? klingNative4kFalWorkflowShowsRatio(klingNative4kMode || 't2v')
          : isHappyHorse
            ? happyHorseFalWorkflowShowsRatio(happyHorseMode || 't2v')
          : isKlingV4Fal
            ? klingV4FalWorkflowShowsRatio(klingV4Mode || 't2v')
          : isFlux3
            ? flux3FalWorkflowShowsRatio(flux3Mode || 't2v')
          : isVeoOfficialMultiMode && veoOfficialMode === 'extend'
            ? false
          : // 相机控制无 aspect_ratio，画幅跟随首帧；H3 Max Fal 指定比例会 letterbox 首/尾帧，仍展示比例。
            isMiniMaxH3MaxFalModel(modelId) &&
            (isMiniMaxH3MaxFalCameraEnabled(settings) || isMiniMaxH3MaxFalLipSyncEnabled(settings))
              ? false
              : !(framesMode && isMiniMaxH3MetasoModel(modelId)) &&
                !(framesMode && isViduQ4FalModel(modelId));
    const showResolutionSection = isGrokImagineFal
        ? grokImagineVideoFalWorkflowShowsResolution(grok15WorkflowMode || 't2v')
        : isGrok15
        ? grok15WorkflowShowsResolution(grok15WorkflowMode || 't2v')
        : isGeminiOmniFal
          ? geminiOmniFlashFalWorkflowShowsResolution(geminiOmniMode || 't2v')
          : isKlingNative4k
            ? false
          : isHappyHorse
            ? true
          : isKlingV4Fal
            ? true
          : isFlux3
            ? flux3FalWorkflowShowsResolution(flux3Mode || 't2v')
          : isVeoOfficialMultiMode && veoOfficialMode === 'extend'
            ? false
          : true;
    const showDurationSection = isMiniMaxH3MaxFalDirectorEnabled(settings) ||
        isMiniMaxH3MaxFalReferenceDirectorEnabled(settings) ||
        (isMiniMaxH3MaxFalModel(modelId) &&
            (isMiniMaxH3MaxFalLipSyncEnabled(settings) || isMiniMaxH3MaxFalReframeEnabled(settings)))
        ? false
        : isGrokImagineFal
        ? grokImagineVideoFalWorkflowShowsDuration(grok15WorkflowMode || 't2v')
        : isGrok15
        ? grok15WorkflowShowsDuration(grok15WorkflowMode || 't2v')
        : isGeminiOmniFal
          ? geminiOmniFlashFalWorkflowShowsDuration(geminiOmniMode || 't2v')
          : isKlingNative4k
            ? klingNative4kFalWorkflowShowsDuration(klingNative4kMode || 't2v')
          : isHappyHorse
            ? happyHorseFalWorkflowShowsDuration(happyHorseMode || 't2v')
          : isKlingV4Fal
            ? klingV4FalWorkflowShowsDuration(klingV4Mode || 't2v')
          : isFlux3
            ? flux3FalWorkflowShowsDuration(flux3Mode || 't2v')
          : isVeoOfficialMultiMode && (veoOfficialMode === 'extend' || veoOfficialMode === 'r2v')
            ? false
          : true;
    const metasoHappyWan = modelId === METASO_HAPPYWAN_MODEL.id;
    const ratioHint =
        metasoHappyWan
            ? framesMode ? '可单独使用首帧或尾帧' : '支持纯音频参考，最多 50 张图、10 段视频、10 段音频'
        : isSeedance25Api
            ? seedance25Mode === 'edit'
              ? '源视频 4–30 秒；比例和时长沿用原视频。请描述要修改的内容'
              : seedance25Mode === 'extend'
                ? '比例沿用原视频；时长为本次生成的延长片段，可多轮续写'
                : seedance25Mode === 'frames'
                  ? '连接首帧，可选尾帧；比例跟随首帧，仅支持 1–2 张图'
                  : seedance25Mode === 'auto' && seedance25HasVideo
                    ? '自动识别参考、编辑或延长；比例和时长自适应。固定参数请选「参考生成」'
                    : '支持纯音频参考；最多 30 张图、10 个视频、10 段音频（合计 50 个）'
        : isViduQ3MixFalModel(modelId)
              ? '参考生视频：需连接 1–4 张参考图'
            : isViduQ3VideoFalModel(modelId)
              ? framesMode
                ? '连线首帧、尾帧'
                : '无图走文生；一张图走图生，第二张为尾帧'
            : isViduQ4FalModel(modelId)
              ? framesMode
                ? '连线首帧（不支持尾帧）'
                : '最多 12 张参考图、3 段音色'
            : isGrok15 && grok15WorkflowMode === 't2v'
              ? '一张图走图生，多图走角色参考'
              : isGrok15 && grok15WorkflowMode === 'r2v'
                ? '输出最高720p'
                : (isGrok15Official || isGrokImagineFal) && (grok15WorkflowMode === 'edit' || grok15WorkflowMode === 'extend')
                  ? '继承原片'
                    : isGeminiOmniFal && geminiOmniMode === 't2v' && framesMode
                    ? isGeminiOmniFlash12WorkflowModel(modelId)
                      ? '连线首帧、尾帧；有尾帧时最长 10 秒'
                      : '连线首帧、尾帧'
                    : isGeminiOmniFal && geminiOmniMode === 't2v'
                      ? isGeminiOmniFlash12WorkflowModel(modelId)
                        ? `一张图走图生，多图走角色参考（最多 ${geminiOmniFlashFalMaxRefImages(modelId)} 张）`
                        : '一张图走图生，多图走角色参考'
                      : isGeminiOmniFal && geminiOmniMode === 'r2v'
                        ? isGeminiOmniFlash12WorkflowModel(modelId)
                          ? isGoogleOmniOfficialModel(modelId)
                            ? '可连最多 6 张参考图与 3 条参考视频（11–15 秒限 1 条视频）'
                            : '可连最多 10 张参考图与 3 条参考视频（每条不超过 15 秒）'
                          : '可连参考图与最多 3 条参考视频（每条不超过 3 秒）'
                        : isGeminiOmniFal && geminiOmniMode === 'edit'
                          ? isGeminiOmniFlash12WorkflowModel(modelId)
                            ? '源视频不超过 15 秒，继承原片时长与构图'
                            : '继承原片时长与构图'
                          : isGeminiOmniFal && geminiOmniMode === 'extend'
                            ? '按提示词续写 3–10 秒，参考原片最后 10 秒'
                            : isGeminiOmniFal && geminiOmniMode === 'upscale'
                              ? '源视频不超过 15 秒，目标分辨率须高于原片'
                  : isVeoOfficialMultiMode && veoOfficialMode === 'r2v'
                    ? '连接 1–3 张主体/风格资产参考图（Ingredients to Video，固定 8 秒）'
                  : isVeoOfficialMultiMode && veoOfficialMode === 'extend'
                    ? '连接一条源视频向后续写（固定 720P · 8 秒）'
                  : isFlux3 && flux3Mode === 't2v' && framesMode
                    ? '连线首帧、尾帧'
                    : isFlux3 && flux3Mode === 't2v'
                      ? '一张图走图生，多图按时间轴关键帧（最多 10 张）'
                      : isFlux3 && flux3Mode === 'edit'
                        ? '连接一条源视频（MP4，15 秒 / 50MB 内）。按提示词改画面，继承原片'
                        : isFlux3 && flux3Mode === 'extend'
                          ? '连接一条源视频，按提示词从末尾续写'
                  : isKlingNative4k && klingNative4kMode === 't2v' && framesMode
                    ? '连线首帧、尾帧'
                    : isKlingNative4k && klingNative4kMode === 't2v'
                      ? isKlingO1FalFamily(modelId)
                        ? '一张图走图生，多图走角色参考；需连接参考图或首帧'
                        : '一张图走图生，多图走角色参考'
                      : isKlingNative4k && klingNative4kMode === 'r2v'
                        ? '连参考图（最多 7 张），prompt 用 @Image1'
                        : isKlingNative4k && klingNative4kMode === 'edit'
                          ? '连接一条源视频；可选参考图'
                          : isKlingNative4k && klingNative4kMode === 'v2v-ref'
                            ? '连接一条参考视频；可选风格图'
                  : isHappyHorse && happyHorseMode === 't2v'
                    ? '一张图走图生，多图走角色参考'
                    : isHappyHorse && happyHorseMode === 'r2v'
                      ? '可连 1–9 张角色参考，prompt 用 character1'
                      : isHappyHorse && happyHorseMode === 'edit'
                        ? '连接一条源视频；可选最多 5 张参考图，prompt 用 @Image1'
                  : isKlingV4Fal && klingV4Mode === 't2v'
                    ? '一张图走图生，多图走参考生视频'
                    : isKlingV4Fal && klingV4Mode === 'r2v'
                      ? '可连参考图（最多 10 张）和参考视频（最多 5 条），prompt 用 @Image1 / @Video1'
                      : isKlingV4Fal && klingV4Mode === 'edit'
                        ? '连接一条源视频；可选参考图，prompt 用 @Video1 / @Image1'
                  : isMiniMaxH3MaxFalModel(modelId)
                    ? framesMode
                        ? '指定比例会适配首尾帧画幅；Auto 则跟随首帧'
                        : isMiniMaxH3MaxFalDirectorEnabled(settings)
                          ? '实时导演：可连一张图作为首帧。会话中发送新提示词继续导戏。比例仅 16:9 / 9:16 / 1:1。'
                          : isMiniMaxH3MaxFalReferenceDirectorEnabled(settings)
                          ? '参考导演：实时会话，可连最多 9 张参考图和 3 段音频。提示词用 Image 1 指代参考图。比例仅 16:9 / 9:16 / 1:1。'
                          : isMiniMaxH3MaxFalCameraEnabled(settings)
                          ? '相机控制：需连接一张参考图作为首帧。拖相机打关键帧，缩放改距离，最后 1 秒保持末帧。画幅跟随首帧，支持 1080P。'
                          : isMiniMaxH3MaxFalLipSyncEnabled(settings)
                          ? '口型同步：需连接一张参考图和一段音频（至少 5 秒，超过 15 秒截取前 15 秒）。时长跟随音频，画幅跟随图片，支持 1080P / 2K。'
                          : isMiniMaxH3MaxFalReframeEnabled(settings)
                          ? '画幅扩展：连接一条源视频（0.25–300 秒），按目标比例向外扩画。保留原片时间轴与音频，支持 480P / 768P / 1080P。'
                          : isMiniMaxH3MaxFalTurboEnabled(settings)
                          ? 'Turbo：无图走文生；连接参考图则走图生（首帧 image_url，第二张为尾帧）。Auto 文生比例为 16:9，图生跟随首帧。'
                          : '可连参考图、视频与音频（合计最多 12 个）。提示词用 @1/@2 引用。Auto 比例为自适应。'
                  : framesMode &&
                      (isSeedance26SoonModel(modelId) ||
                          isWan30VideoFamily(modelId))
                    ? '首尾帧输出比例跟随首帧图'
                          : undefined;
    const durationHint =
        (isGrok15Official || isGrokImagineFal) && grok15WorkflowMode === 'extend'
              ? '仅延长段'
              : (isGrok15Official || isGrokImagineFal) && grok15WorkflowMode === 'edit'
                ? '继承原片'
                : isGeminiOmniFal && (geminiOmniMode === 'edit' || geminiOmniMode === 'upscale')
                  ? '继承原片'
                  : isGeminiOmniFal && geminiOmniMode === 'extend'
                    ? '仅延长段'
                  : isFlux3 && flux3Mode === 'edit'
                    ? '继承原片'
                  : isKlingNative4k && klingNative4kMode === 'edit'
                    ? '继承原片'
                  : isHappyHorse && happyHorseMode === 'edit'
                    ? '继承原片（最长 15 秒）'
                  : undefined;
    const voiceOptions =
        isGrok15Official && grok15WorkflowShowsReferenceVoices(grok15WorkflowMode || 't2v')
            ? GROK_15_REFERENCE_VOICES.map((v) => ({ value: v.id, label: v.label }))
            : [];
    const selectedVoices = normalizeGrok15ReferenceVoices(settings[GROK_15_SETTINGS_VOICES_KEY]);

    const isViduFramesMode =
        framesMode &&
        ((isViduModel(modelId) && supportsViduStartEndFrames(modelId)) ||
            isViduQ3VideoFalModel(modelId));

    let durationOptions = isHailuoModel(modelId) || isMiniMaxH3MetasoModel(modelId)
        ? getDurationsForModel(modelId, (settings.resolution as string) || undefined)
        : isViduFramesMode
          ? getDurationsForModel(modelId, (settings.resolution as string) || undefined, {
                viduStartEndFrames: true,
            })
          : getDurationsForModel(modelId);

    // 视频扩展：延长段官方仅 1–10s；Imagine Fal 延长 2–10s，参考视频 1–10s
    if (isGrok15Official && grok15WorkflowMode === 'extend') {
        durationOptions = GROK_15_VIDEO_EXTEND_DURATIONS.slice();
    }
    if (isGrokImagineFal && grok15WorkflowMode === 'extend') {
        durationOptions = GROK_IMAGINE_VIDEO_FAL_EXTEND_DURATIONS.slice();
    }
    if (isGrokImagineFal && grok15WorkflowMode === 'r2v') {
        durationOptions = GROK_IMAGINE_VIDEO_FAL_R2V_DURATIONS.slice();
    }
    if (isGeminiOmniFlash12WorkflowModel(modelId) && geminiOmniMode === 'extend') {
        durationOptions = [...GEMINI_OMNI_FLASH_12_FAL_EXTEND_DURATIONS];
    }

    // Flux 3 首尾帧 / 关键帧必须给明确秒数
    if (isFlux3 && framesMode) {
        durationOptions = [...FLUX_3_FAL_FIXED_DURATIONS];
    }

    const flow = flowVideoOptions(modelId, settings);
    const defaultDuration = metasoHappyWan ? '5s' : durationOptions[0] || '5s';
    const rawDuration = String(flow?.duration || settings.duration || defaultDuration);
    const isSeedance25Duration = isSeedance25FamilyModel(modelId);
    const customDurationSeconds =
        isSeedance25Api && seedance25Constraints.inheritDuration ? undefined : isSeedance20FalModel(modelId)
            ? ({ min: 4, max: 15 } as const)
            : isSeedance25Duration
            ? ({ min: 4, max: 30 } as const)
            : undefined;
    const selectedDuration = durationOptions.includes(rawDuration)
          ? rawDuration
          : (() => {
                if (!customDurationSeconds) return defaultDuration;
                const n = parseInt(rawDuration.replace(/s$/i, ''), 10);
                if (!Number.isFinite(n) || n === -1) return defaultDuration;
                const clamped = Math.min(
                    customDurationSeconds.max,
                    Math.max(customDurationSeconds.min, Math.round(n)),
                );
                return `${clamped}s`;
            })();

    let resolutionField: VideoResolutionField = 'resolution';
    let resolutionOptions: string[] = [];
    let selectedResolution = '';

    if (isWan26Model(modelId)) {
        resolutionField = 'wan26Resolution';
        resolutionOptions = ['720P', '1080P'];
        const raw = String(settings.wan26Resolution || '720P');
        selectedResolution = resolutionOptions.includes(raw) ? raw : resolutionOptions[0];
    } else if (isKlingV3UiModel(modelId) || isKlingV3OmniModel(modelId)) {
        resolutionOptions = ['720P', '1080P', '4K'];
        const raw = String(settings.resolution || '720P');
        selectedResolution = resolutionOptions.includes(raw) ? raw : resolutionOptions[0];
    } else if (
        flow ||
        isGrokVideoUiModel(modelId) ||
        isVeoVideoUiModel(modelId) ||
        isViduModel(modelId) ||
        isViduQ3MixFalModel(modelId) ||
        isViduQ3VideoFalModel(modelId) ||
        isSeedanceModel(modelId) ||
        isJimengCliVideoModel(modelId) ||
        isHailuoModel(modelId) ||
        isMetasoVideoModel(modelId) ||
        isMiniMaxH3Model(modelId) ||
        isMiniMaxH3MaxFalModel(modelId) ||
        isWan30VideoFamily(modelId) ||
        isGeminiOmniFlashCanvasModel(modelId) ||
        isFlux3VideoFalModel(modelId) ||
        isHappyHorseFalModel(modelId) ||
        isHappyWanPrimeFalModel(modelId) ||
        isHappyWanExtendFalModel(modelId) ||
        isHappyWanComflyModel(modelId) ||
        isKlingV4FalModel(modelId) ||
        isKling40VideoModel(modelId) ||
        isMuseVideoModel(modelId) ||
        isSandAiMagi2Model(modelId) ||
        isSandAiMagi25Model(modelId) ||
        isSeedance26SoonModel(modelId) ||
        isOpenRouterVideoModel(modelId) ||
        getRunwareConfig(modelId)?.type === 'Video' ||
        (custom?.type === 'Video' && !!custom.resolutions?.length)
    ) {
        if (isViduModel(modelId) || isViduQ3VideoFalModel(modelId)) {
            resolutionOptions = getResolutionsForModel(
                modelId,
                selectedDuration,
                isViduFramesMode ? { viduStartEndFrames: true } : undefined,
            );
        } else {
            resolutionOptions = getResolutionsForModel(modelId);
        }

        if (isHailuoModel(modelId) && framesMode) {
            resolutionOptions = resolutionOptions.filter((res) => res === '768P' || res === '1080P');
        }
        // Grok 1.5 参考视频：官方最高 720p；Imagine Fal 剪辑另有 auto
        if (isGrok15 && grok15WorkflowMode === 'r2v') {
            resolutionOptions = resolutionOptions.filter((res) => !String(res).toLowerCase().includes('1080'));
        }
        if (isGrokImagineFal && grok15WorkflowMode === 'edit') {
            resolutionOptions = [...GROK_IMAGINE_VIDEO_FAL_EDIT_RESOLUTIONS];
        }
        if (isGeminiOmniFlash12WorkflowModel(modelId) && geminiOmniMode === 'upscale') {
            resolutionOptions = [...GEMINI_OMNI_FLASH_12_FAL_UPSCALE_RESOLUTIONS];
        }

        const rawRes = String(flow?.resolution || settings.resolution || '');
        if (isSeedanceSdolsUnifiedModel(modelId)) {
            const normalized = normalizeSeedanceSdolsUiResolution(
                rawRes || resolutionOptions[0] || '480p',
                modelId,
            );
            selectedResolution =
                resolutionOptions.find((r) => r.toLowerCase() === normalized.toLowerCase()) ||
                normalized;
        } else if (isSeedanceModel(modelId) || isJimengCliVideoModel(modelId)) {
            const normalized = normalizeSeedanceUiResolution(
                rawRes || resolutionOptions[0] || '480P',
                modelId,
            );
            selectedResolution =
                resolutionOptions.find((r) => r.toLowerCase() === normalized.toLowerCase()) ||
                normalized;
        } else if (isHappyWanPrimeFalModel(modelId) || isHappyWanExtendFalModel(modelId)) {
            // 选项是小写 480p/720p/1080p；旧节点可能存的是 1080P，默认取上游默认 1080p
            selectedResolution =
                resolutionOptions.find((r) => r.toLowerCase() === rawRes.toLowerCase()) ||
                resolutionOptions.find((r) => r === '1080p') ||
                resolutionOptions[0] || '';
        } else if (metasoHappyWan) {
            selectedResolution = resolutionOptions.find(r => r === rawRes.toLowerCase()) || '720p';
        } else if (isHappyWanComflyModel(modelId)) {
            selectedResolution =
                resolutionOptions.find((r) => r.toLowerCase() === rawRes.toLowerCase()) ||
                resolutionOptions.find((r) => r === '720P') ||
                resolutionOptions[0] || '';
        } else {
            // 大小写不同（节点存 1080P、选项为 1080p）也算同一档
            const sameRes = resolutionOptions.find((r) => r.toLowerCase() === rawRes.toLowerCase());
            selectedResolution = resolutionOptions.includes(rawRes)
                ? rawRes
                : sameRes ? sameRes : custom?.localComfy?.model === 'h3' ? '720P' : resolutionOptions[0] || '';
        }
    }

    if (isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalLipSyncEnabled(settings)) {
        resolutionOptions = [...MINIMAX_H3_MAX_FAL_LIPSYNC_RESOLUTIONS];
        const rawLipRes = String(settings.resolution || '');
        selectedResolution = resolutionOptions.includes(rawLipRes)
            ? rawLipRes
            : resolutionOptions[0] || '';
    } else if (isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalCameraEnabled(settings)) {
        resolutionOptions = [...MINIMAX_H3_MAX_FAL_CAMERA_RESOLUTIONS];
        const rawCameraRes = String(settings.resolution || '');
        selectedResolution = resolutionOptions.includes(rawCameraRes)
            ? rawCameraRes
            : resolutionOptions[0] || '';
    } else if (isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalReframeEnabled(settings)) {
        resolutionOptions = [...MINIMAX_H3_MAX_FAL_REFRAME_RESOLUTIONS];
        const rawReframeRes = String(settings.resolution || '');
        selectedResolution = resolutionOptions.includes(rawReframeRes)
            ? rawReframeRes
            : resolutionOptions[0] || '';
    } else if (isMiniMaxH3MaxFalModel(modelId) && isMiniMaxH3MaxFalReferenceDirectorEnabled(settings)) {
        resolutionOptions = [...MINIMAX_H3_MAX_FAL_REF_DIRECTOR_RESOLUTIONS];
        const rawRefDirectorRes = String(settings.resolution || '');
        selectedResolution = resolutionOptions.includes(rawRefDirectorRes)
            ? rawRefDirectorRes
            : resolutionOptions[0] || '';
    }

    let showAudio = false;
    let audioEnabled = false;
    let audioField: VideoAudioField | null = null;

    if (isSeedance15ProModel(modelId) || isSeedance25FamilyModel(modelId) || isSeedance20ArkOfficialModel(modelId) || isSeedance20FalModel(modelId) || isSeedance20MiniFalModel(modelId) || isSeedance20FastFalModel(modelId) || isSeedance25FalModel(modelId)) {
        // 1.5 Pro / Seedance 2.5 API / Fal：官方 generate_audio（默认 true）
        showAudio = true;
        audioField = 'seedanceGenerateAudio';
        audioEnabled = settings.seedanceGenerateAudio !== false;
    } else if (metasoHappyWan || isWan30VideoFamily(modelId) || isHappyWanPrimeFalModel(modelId) || isHappyWanExtendFalModel(modelId)) {
        showAudio = true;
        audioField = 'wanAudio';
        audioEnabled = settings.wanAudio !== false;
    } else if (isFlux3 && flux3FalWorkflowShowsAudio(flux3Mode || 't2v')) {
        showAudio = true;
        audioField = FLUX_3_SETTINGS_AUDIO_KEY;
        audioEnabled = settings[FLUX_3_SETTINGS_AUDIO_KEY] !== false;
    } else if (isViduQ3MixFalModel(modelId)) {
        showAudio = true;
        audioField = 'viduQ3MixAudio';
        audioEnabled = settings.viduQ3MixAudio !== false;
    } else if (isViduQ3VideoFalModel(modelId)) {
        showAudio = true;
        audioField = 'viduQ3FalAudio';
        audioEnabled = settings.viduQ3FalAudio !== false;
    } else if (isViduQ4FalModel(modelId) && !framesMode) {
        showAudio = true;
        audioField = 'viduQ4FalAudio';
        audioEnabled = settings.viduQ4FalAudio === true;
    }

    const showPrimeVersion = isWan30ApiVideoModel(modelId) || isWan30OfficialModel(modelId);
    const primeEnabled = showPrimeVersion
        ? isWan30ApiPrimeEnabled(modelId, settings)
        : false;

    const customControls = custom?.type === 'Video' && custom.customProtocol && !custom.localComfy
        ? resolveCustomVideoControls(custom.customProtocol, settings) : undefined;
    return {
        customMode: isSeedance25Api ? seedance25Mode : customControls?.options.length ? customControls.mode : undefined,
        showGenMode: customControls ? customControls.options.length > 1 : showGenMode,
        modeLabels,
        framesMode: customControls?.options.length ? customControls.mode !== 'reference' : framesMode,
        grok15WorkflowMode: (listWorkflowMode as Grok15WorkflowMode | null) ?? null,
        grok15ModeOptions,
        modeLayout,
        showRatioSection: showRatioSection && !(isSeedance25Api && seedance25Constraints.inheritRatio) && !(isMiniMaxH3MetasoModel(modelId) && settings.metasoRegenerationMode),
        showResolutionSection: showResolutionSection && !(isMiniMaxH3MetasoModel(modelId) && settings.metasoRegenerationMode),
        showDurationSection: showDurationSection && !(isSeedance25Api && seedance25Constraints.inheritDuration) && !(isMiniMaxH3MetasoModel(modelId) && settings.metasoRegenerationMode),
        ratioHint,
        durationHint: metasoHappyWan ? '2–45 秒' : isMiniMaxH3MetasoModel(modelId)
            ? (miniMaxH3MetasoDurationCap(selectedResolution) <= 15
                ? '4–15 秒'
                : '4–30 秒 · 超 15 秒双倍计费')
            : durationHint,
        voiceOptions,
        selectedVoices,
        durationOptions,
        selectedDuration,
        resolutionOptions,
        selectedResolution,
        resolutionField,
        showAudio: customControls ? customControls.audioDefault !== undefined : showAudio,
        audioEnabled: customControls ? customControls.audioEnabled ?? false : audioEnabled,
        audioField: customControls ? customControls.audioDefault !== undefined ? 'customVideoAudio' : null : audioField,
        showPrimeVersion,
        primeEnabled,
        customDurationSeconds,
    };
}

export function applyVideoDurationChange(
    modelId: string,
    settings: Record<string, unknown>,
    duration: string,
): Record<string, unknown> {
    const next: Record<string, unknown> = { ...settings, duration };
    if (modelId === 'vidu-2.0' && duration === '8s') {
        const framesMode = !!settings.veoFramesMode && supportsViduStartEndFrames(modelId);
        const resOpts = getResolutionsForModel(
            modelId,
            duration,
            framesMode ? { viduStartEndFrames: true } : undefined,
        );
        const curRes = String(settings.resolution || '');
        if (curRes && !resOpts.includes(curRes)) {
            next.resolution = '720p';
        }
    }
    return next;
}

export function applyVideoResolutionChange(
    modelId: string,
    settings: Record<string, unknown>,
    resolution: string,
    resolutionField: VideoResolutionField,
): Record<string, unknown> {
    if (resolutionField === 'wan26Resolution') {
        return { ...settings, wan26Resolution: resolution };
    }
    let picked = resolution;
    if (isSeedanceSdolsUnifiedModel(modelId)) {
        picked = normalizeSeedanceSdolsUiResolution(resolution, modelId);
    } else if (isSeedanceModel(modelId) || isJimengCliVideoModel(modelId)) {
        picked = normalizeSeedanceUiResolution(resolution, modelId);
    }
    const next: Record<string, unknown> = { ...settings, resolution: picked };

    // Hailuo / 秘塔 H3：分辨率变化可能影响可用时长
    if (isHailuoModel(modelId) || isMiniMaxH3MetasoModel(modelId)) {
        const durationOpts = getDurationsForModel(modelId, picked);
        const curDur = String(settings.duration || '');
        if (curDur && !durationOpts.includes(curDur)) {
            next.duration = durationOpts[0] || curDur;
        }
    }
    return next;
}

export function applyGrok15ToolbarWorkflowMode(
    settings: Record<string, unknown>,
    mode: string,
    modelId?: string,
): Record<string, unknown> {
    if (
        mode !== 't2v' &&
        mode !== 'i2v' &&
        mode !== 'r2v' &&
        mode !== 'edit' &&
        mode !== 'extend'
    ) {
        return settings;
    }
    if (modelId && isGrokImagineVideoFalModel(modelId) && isGrokImagineVideoFalMode(mode)) {
        return applyGrokImagineVideoFalWorkflowModeChange(settings, mode as GrokImagineVideoFalMode);
    }
    return applyGrok15WorkflowModeChange(settings, mode);
}

export function applyGeminiOmniFlashToolbarWorkflowMode(
    settings: Record<string, unknown>,
    mode: string,
    modelId?: string,
): Record<string, unknown> {
    if (!isGeminiOmniFlashFalMode(mode)) return settings;
    return applyGeminiOmniFlashFalWorkflowModeChange(settings, mode, modelId);
}

export function applyKlingNative4kToolbarWorkflowMode(
    settings: Record<string, unknown>,
    mode: string,
): Record<string, unknown> {
    if (!isKlingNative4kFalMode(mode)) return settings;
    return applyKlingNative4kFalWorkflowModeChange(settings, mode);
}

export function applyHappyHorseToolbarWorkflowMode(
    settings: Record<string, unknown>,
    mode: string,
): Record<string, unknown> {
    if (!isHappyHorseFalMode(mode)) return settings;
    return applyHappyHorseFalWorkflowModeChange(settings, mode);
}

export function applyKlingV4FalToolbarWorkflowMode(
    settings: Record<string, unknown>,
    mode: string,
): Record<string, unknown> {
    if (!isKlingV4FalMode(mode)) return settings;
    return applyKlingV4FalWorkflowModeChange(settings, mode);
}

export function applyFlux3ToolbarWorkflowMode(
    settings: Record<string, unknown>,
    mode: string,
): Record<string, unknown> {
    if (!isFlux3FalMode(mode)) return settings;
    return applyFlux3FalWorkflowModeChange(settings, mode);
}

export function applyGeminiVeoOfficialToolbarWorkflowMode(
    settings: Record<string, unknown>,
    mode: string,
    modelId?: string,
): Record<string, unknown> {
    if (!isGeminiVeoOfficialWorkflowMode(mode)) return settings;
    return applyGeminiVeoOfficialWorkflowModeChange(settings, mode, modelId);
}

export function applyGrok15ToolbarVoiceToggle(
    settings: Record<string, unknown>,
    voiceId: string,
): Record<string, unknown> {
    const id = String(voiceId || '')
        .trim()
        .toLowerCase();
    if (!id) return settings;
    const current = normalizeGrok15ReferenceVoices(settings[GROK_15_SETTINGS_VOICES_KEY]);
    const nextVoices = current.includes(id)
        ? current.filter((v) => v !== id)
        : current.length >= 3
          ? current
          : [...current, id];
    return {
        ...settings,
        [GROK_15_SETTINGS_VOICES_KEY]: nextVoices,
    };
}

export function applyVideoFramesModeChange(
    modelId: string,
    settings: Record<string, unknown>,
    framesMode: boolean,
): Record<string, unknown> {
    const currentResolution = String(settings.resolution || '768P');
    const next: Record<string, unknown> = {
        ...settings,
        veoFramesMode: framesMode,
    };

    if (framesMode && currentResolution === '512P' && isHailuoModel(modelId)) {
        next.resolution = '768P';
    }

    if (isViduModel(modelId) || isViduQ3VideoFalModel(modelId)) {
        const durationOpts = getDurationsForModel(
            modelId,
            (next.resolution as string) || currentResolution,
            framesMode ? { viduStartEndFrames: true } : undefined,
        );
        const curDur = String(settings.duration || '');
        if (!durationOpts.includes(curDur)) {
            next.duration = durationOpts.includes('5s') ? '5s' : durationOpts[0];
        }
        if (framesMode && (modelId === 'vidu-2.0' || isViduQ3VideoFalModel(modelId))) {
            const resOpts = getResolutionsForModel(
                modelId,
                (next.duration as string) || curDur || '4s',
                { viduStartEndFrames: true },
            );
            const curRes = String(settings.resolution || '');
            if (curRes && !resOpts.includes(curRes)) {
                next.resolution = resOpts[0] || '720p';
            }
        }
    }

    if (framesMode && isHailuoModel(modelId)) {
        const res = String(next.resolution || '');
        if (res !== '768P' && res !== '1080P') {
            next.resolution = '768P';
        }
    }

    return next;
}

export function buildGenVideoSettingsSummaryLabel(parts: {
    modeLabel?: string;
    ratio?: string;
    resolution?: string;
    duration?: string;
    /** 第三方 Wan 3.0 快速版 */
    primeLabel?: string;
}): string {
    const chunks: string[] = [];
    if (parts.modeLabel) chunks.push(parts.modeLabel);
    if (parts.primeLabel) chunks.push(parts.primeLabel);
    if (parts.ratio) {
        const r = String(parts.ratio).trim();
        chunks.push(!r || r === 'Auto' ? '自适应' : r);
    }
    if (parts.resolution) {
        // 底栏摘要不展示「（低价版）」「（标准版）」；弹层选项仍保留完整文案以区分档位
        const res = String(parts.resolution)
            .trim()
            .replace(/（(?:低价版|标准版)）/g, '')
            .replace(/\((?:低价版|标准版)\)/g, '')
            .replace(/（极速版、贵、慎用）/g, '（极速）')
            .trim();
        if (res) {
            chunks.push(/^\d+k$/i.test(res) ? res.toUpperCase() : res);
        }
    }
    if (parts.duration) chunks.push(parts.duration);
    return chunks.join(' · ');
}
