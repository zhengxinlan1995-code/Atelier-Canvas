import { isKlingOfficialModel, klingOfficialModeOptions } from '../../../config/klingOfficial';
import type { ModelSettings } from '../../../utils/modelSettingsMemory';
import { applyVideoFramesModeChange, applyGrok15ToolbarWorkflowMode,
    applyGeminiOmniFlashToolbarWorkflowMode, applyKlingNative4kToolbarWorkflowMode,
    applyHappyHorseToolbarWorkflowMode,
    applyKlingV4FalToolbarWorkflowMode,
    applyFlux3ToolbarWorkflowMode,
    applyGeminiVeoOfficialToolbarWorkflowMode,
    resolveVideoToolbarParamOptions } from '../../../utils/genVideoSettingsParams';
import { googleVeoOfficialSupportsReferenceAndExtend } from '../../../config/googleOfficialModels';
import { isGrok15VideoUiModel } from '../../../utils/grokImagineVideo15Fal';
import { isGeminiOmniFlashCanvasModel } from '../../../utils/geminiOmniFlashSoon';
import { isKlingO3FalFamily } from '../../../utils/klingNative4kFal';
import { isHappyHorseFalModel } from '../../../utils/happyHorseFal';
import { isReplicateModel } from '../../../utils/replicate';
import { isKling45Model, kling45Modes } from '../../../utils/kling45Fal';
import { isKlingV4FalModel } from '../../../utils/klingV4Fal';
import { isFlux3VideoFalModel } from '../../../utils/flux3VideoFal';
import { isMiniMaxH3MaxFalModel, applyMiniMaxH3MaxFalGenUiMode } from '../../../utils/minimaxH3MaxFal';
import { isMiniMaxH3MetasoModel, isSeedance25ApiWorkflowModel, isSeedance25FalModel } from '../../../config/api.constants';
import { getCustomModelConfig } from '../../../config/customModelTemplates';
import { resolveCustomVideoControls } from '../../../config/customVideoControls';
import { isMuseVideoModel, MUSE_VIDEO_VIP_MODES } from '../../../utils/museVideo';
import { isSandAiMagi2Model, SAND_AI_MAGI2_MODES } from '../../../utils/sandAiMagi2Soon';
import { isSandAiMagi25Model, SAND_AI_MAGI25_MODES } from '../../../utils/sandAiMagi25Soon';
import { museVideoChannelGroup } from '../../../utils/soonVideoApi';

type ModeChange = { settings: Record<string, unknown>; memoryUpdates: Partial<ModelSettings>[] };

/** 保持分辨率、时长分次保存的原顺序，不在计算层执行存储或文档写入。 */
function withFrameMemory(settings: Record<string, unknown>, memoryUpdates: Partial<ModelSettings>[] = []): ModeChange {
    if (typeof settings.resolution === 'string') memoryUpdates.push({ videoResolution: settings.resolution });
    if (typeof settings.duration === 'string') memoryUpdates.push({ videoDuration: parseInt(settings.duration, 10) });
    return { settings, memoryUpdates };
}

/** 与画布底栏同一份模式列表：首尾帧 / 全能参考，秘塔再加混合参考与 2K 再生成。 */
export function listVideoGenModeOptions(modelId: string, settings: Record<string, unknown> = {}): Array<{ value: string; label: string; badge?: string }> {
    if (isMuseVideoModel(modelId)) return museVideoChannelGroup(settings) === 'vip' ? MUSE_VIDEO_VIP_MODES : [];
    if (isSandAiMagi2Model(modelId)) return SAND_AI_MAGI2_MODES;
    if (isSandAiMagi25Model(modelId)) return SAND_AI_MAGI25_MODES;
    if (isKling45Model(modelId)) return kling45Modes(modelId);
    if (isSeedance25ApiWorkflowModel(modelId)) return [
        ...(!isSeedance25FalModel(modelId) ? [{ value: 'frames', label: '首尾帧' }] : []),
        { value: 'auto', label: '全能参考' },
        { value: 'reference', label: '参考生成' },
        { value: 'edit', label: '视频编辑' },
        { value: 'extend', label: '视频延长' },
    ];
    if (isKlingOfficialModel(modelId)) return klingOfficialModeOptions(modelId);
    const custom = getCustomModelConfig(modelId);
    if (custom?.customProtocol && !custom.localComfy) return resolveCustomVideoControls(custom.customProtocol).options;
    const params = resolveVideoToolbarParamOptions(modelId, {});
    const listed = isGrok15VideoUiModel(modelId) || isGeminiOmniFlashCanvasModel(modelId) || isKlingO3FalFamily(modelId) || isHappyHorseFalModel(modelId) || isKlingV4FalModel(modelId) || isFlux3VideoFalModel(modelId) || googleVeoOfficialSupportsReferenceAndExtend(modelId);
    if (listed) return params.grok15ModeOptions;
    if (!params.showGenMode || !params.modeLabels) return [];
    return [
        { value: 'frames', label: params.modeLabels.frames },
        { value: 'reference', label: params.modeLabels.reference },
        ...(isMiniMaxH3MetasoModel(modelId) ? [{ value: 'mixed', label: '混合参考' }, { value: 'regeneration', label: '2K再生成' }] : []),
        ...(isMiniMaxH3MaxFalModel(modelId) ? [
            { value: 'turbo', label: 'Turbo' },
            { value: 'director', label: '导演模式' },
            { value: 'camera', label: '相机控制' },
            { value: 'lipsync', label: '口型同步' },
            { value: 'reframe', label: '画幅扩展' },
            { value: 'ref-director', label: '参考导演' },
        ] : []),
    ];
}

export function prepareGenVideoFramesChange(model: string, settings: Record<string, unknown>, mode: string): ModeChange {
    return withFrameMemory(applyVideoFramesModeChange(model, settings, mode === 'frames'));
}

export function prepareGenVideoModeChange(model: string, settings: Record<string, unknown>, mode: string): ModeChange {
    if (isKling45Model(model)) {
        const draft = mode === 'draft' && !isReplicateModel(model);
        return { settings: { ...settings, veoFramesMode: mode === 'frames', kling45FalDraftMode: draft,
            kling45FalDraftInput: draft ? settings.kling45FalDraftInput : undefined }, memoryUpdates: [] };
    }
    if (isMuseVideoModel(model)) return { settings: { ...settings, museVideoMode: mode, veoFramesMode: mode === 'frames',
        ...(mode === 'extend' && Number.parseInt(String(settings.duration || '10')) <= 10 ? { duration: '20s' } : {}) }, memoryUpdates: [] };
    if (isSandAiMagi2Model(model)) return { settings: { ...settings, sandAiMagi2Mode: mode, veoFramesMode: mode === 'frames' }, memoryUpdates: [] };
    if (isSandAiMagi25Model(model)) return { settings: { ...settings, sandAiMagi25Mode: mode, veoFramesMode: false }, memoryUpdates: [] };
    if (isSeedance25ApiWorkflowModel(model)) {
        return { settings: { ...settings, seedance25WorkflowMode: mode,
            veoFramesMode: mode === 'frames' && !isSeedance25FalModel(model) }, memoryUpdates: [] };
    }
    if (isKlingOfficialModel(model)) return { settings: { ...settings, veoFramesMode: mode === 'frames', klingV4FalWorkflowMode: mode === 'frames' ? 't2v' : mode }, memoryUpdates: [] };
    const custom = getCustomModelConfig(model);
    if (custom?.customProtocol && !custom.localComfy) {
        const controls = resolveCustomVideoControls(custom.customProtocol, { ...settings, customVideoMode: mode });
        return { settings: { ...settings, customVideoMode: controls.mode, veoFramesMode: controls.mode !== 'reference' }, memoryUpdates: [{ customVideoMode: controls.mode }] };
    }
    if (isMiniMaxH3MetasoModel(model)) {
        return { settings: {
            ...settings,
            metasoRegenerationMode: mode === 'regeneration' ? 'task' : undefined,
            metasoMixedReferences: mode === 'mixed',
            veoFramesMode: mode === 'frames' || mode === 'mixed',
            ...(mode === 'regeneration' ? { resolution: '2K' } : {}),
        }, memoryUpdates: [] };
    }
    if (isGrok15VideoUiModel(model)) {
        const next = applyGrok15ToolbarWorkflowMode(settings, mode, model);
        return { settings: next, memoryUpdates: typeof next.resolution === 'string' ? [{ videoResolution: next.resolution }] : [] };
    }
    if (isGeminiOmniFlashCanvasModel(model)) {
        return { settings: applyGeminiOmniFlashToolbarWorkflowMode(settings, mode, model), memoryUpdates: [] };
    }
    if (isKlingO3FalFamily(model)) {
        return { settings: applyKlingNative4kToolbarWorkflowMode(settings, mode), memoryUpdates: [] };
    }
    if (isHappyHorseFalModel(model)) {
        return { settings: applyHappyHorseToolbarWorkflowMode(settings, mode), memoryUpdates: [] };
    }
    if (isKlingV4FalModel(model)) {
        return { settings: applyKlingV4FalToolbarWorkflowMode(settings, mode), memoryUpdates: [] };
    }
    if (isFlux3VideoFalModel(model)) {
        return { settings: applyFlux3ToolbarWorkflowMode(settings, mode), memoryUpdates: [] };
    }
    if (googleVeoOfficialSupportsReferenceAndExtend(model)) {
        return { settings: applyGeminiVeoOfficialToolbarWorkflowMode(settings, mode, model), memoryUpdates: [] };
    }
    if (isMiniMaxH3MaxFalModel(model)) {
        const uiMode = mode === 'frames' || mode === 'turbo' || mode === 'director' || mode === 'ref-director' || mode === 'camera' || mode === 'lipsync' || mode === 'reframe' ? mode : 'reference';
        return withFrameMemory(applyMiniMaxH3MaxFalGenUiMode(settings, uiMode), [{
            h3MaxFalTurbo: uiMode === 'turbo',
            h3MaxFalDirector: uiMode === 'director',
            h3MaxFalReferenceDirector: uiMode === 'ref-director',
            h3MaxFalCameraControls: uiMode === 'camera',
            h3MaxFalLipSync: uiMode === 'lipsync',
            h3MaxFalReframe: uiMode === 'reframe',
        }]);
    }
    return prepareGenVideoFramesChange(model, settings, mode);
}
