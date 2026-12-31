import type { CanvasAgentPayload } from './canvasAgentActionRuntime';
import { isGptImage2OfficialSizeUiModel, isGptImage2TieredChannelModel, resolveGptImage2Background } from '../../utils/gptImage2OfficialSize';
import { normalizeGptImage2AllNodeSettings, normalizeGptImage2NodeSettings } from '../../utils/modelSettingsMemory';
import { isAnyGptImageFalModel, normalizeAnyGptImageFalNodeSettings } from '../../utils/gptImage2Fal';
import { geminiMediaMode } from '../../config/geminiWebModels';
import { canvasAgentModelCapabilities } from '../../utils/canvasAgentModelCapabilities';

export function readCanvasAgentBackgroundRequest(
    payload: CanvasAgentPayload,
    extra?: Record<string, unknown>,
): 'transparent' | 'opaque' | 'auto' | undefined {
    const settings =
        extra
        || (payload.settings && typeof payload.settings === 'object' && !Array.isArray(payload.settings)
            ? payload.settings as Record<string, unknown>
            : {});
    const candidates = [
        payload.background,
        payload.gptImageBackground,
        payload.transparent === true ? 'transparent' : undefined,
        settings.nb3Background,
        settings.gptImageBackground,
        settings.background,
        settings.seedreamBackground,
    ];
    for (const value of candidates) {
        const raw = String(value || '').trim().toLowerCase();
        if (raw === 'transparent' || raw === 'opaque' || raw === 'auto') return raw;
    }
    return undefined;
}

function applyCanvasAgentBackgroundSetting(payload: CanvasAgentPayload, base: Record<string, unknown>) {
    const background = readCanvasAgentBackgroundRequest(payload, base);
    if (!background) return;
    base.gptImageBackground = resolveGptImage2Background(background);
    base.nb3Background = background;
    base.seedreamBackground = background;
    if (background === 'transparent') base.gptImageOutputFormat = 'png';
}

/** Translates action parameters into node settings without reading React state. */
export function buildCanvasAgentSettings(payload: CanvasAgentPayload, current: Record<string, unknown> = {}) {
    const base =
        payload.settings && typeof payload.settings === 'object' && !Array.isArray(payload.settings)
            ? { ...(payload.settings as Record<string, unknown>) }
            : {};
    applyCanvasAgentBackgroundSetting(payload, base);
    // Only restore the internal marker after public command validation, for preference merging.
    if (payload._recipeExactSettings === true) base._recipeExactSettings = true;
    if (typeof payload.model === 'string' && payload.model.trim()) {
        base.model = payload.model;
    }
    for (const [key, values] of Object.entries({
        threeDMaterial: ['geometry', 'texture', 'pbr'],
        threeDInputImageType: ['flat', 'pano'],
        threeDOutputType: ['asset', 'world'],
    })) {
        const value = payload[key] ?? base[key];
        if (value === undefined) continue;
        if (typeof value !== 'string' || !values.includes(value)) throw new Error(`invalid_3d_setting: ${key}`);
        base[key] = value;
    }
    const faceCount = payload.threeDFaceCount ?? base.threeDFaceCount;
    if (faceCount !== undefined) {
        base.threeDFaceCount = faceCount;
    }
    if (base.threeDInputImageType) base.isPano = base.threeDInputImageType === 'pano';
    if (typeof payload.ratio === 'string' && payload.ratio.trim()) {
        base.ratio = payload.ratio;
        base._agentExplicitRatio = true;
    }
    if (geminiMediaMode(String(base.model || current.model || ''))) {
        if (payload.geminiImageFormat === 'gif' || payload.geminiImageFormat === 'image') base.geminiImageFormat = payload.geminiImageFormat;
        if (['low', 'medium', 'high'].includes(String(payload.reasoningEffort))) base.reasoningEffort = payload.reasoningEffort;
    }
    if (typeof payload.resolution === 'string' && payload.resolution.trim()) {
        base.resolution = payload.resolution;
    }
    if (typeof payload.gptImage2Resolution === 'string' && payload.gptImage2Resolution.trim()) {
        base.gptImage2Resolution = payload.gptImage2Resolution;
    }
    if (typeof payload.gptImage2AspectRatio === 'string' && payload.gptImage2AspectRatio.trim()) {
        base.gptImage2AspectRatio = payload.gptImage2AspectRatio;
    }
    if (payload._agentExplicitGenPrefs === true) {
        base._agentExplicitGenPrefs = true;
    }
    if (typeof payload.duration === 'string' && payload.duration.trim()) {
        base.duration = payload.duration;
    } else if (typeof payload.duration === 'number' && Number.isFinite(payload.duration)) {
        // 节点 settings.duration 约定为 '10s' 形式的字符串，生成链路会对其调用 replace
        base.duration = `${payload.duration}s`;
    } else if (typeof base.duration === 'number' && Number.isFinite(base.duration)) {
        base.duration = `${base.duration}s`;
    }
    const booleanParamKeys = [
        'useOss',
        'ossUploadEnabled',
        'isAsync',
        'seedanceVolcIsUploadAsset',
        'seedanceVolcGenerateAudio',
        'seedanceGenerateAudio',
    ];
    for (const key of booleanParamKeys) {
        if (typeof payload[key] === 'boolean') {
            base[key] = payload[key];
        }
    }
    const explicitBatch =
        payload.batchCount != null
            ? payload.batchCount
            : payload.batchSize != null
              ? payload.batchSize
              : undefined;
    if (explicitBatch != null) {
        const batchCount =
            typeof explicitBatch === 'number'
                ? explicitBatch
                : Number(String(explicitBatch).trim());
        if (Number.isFinite(batchCount) && batchCount > 0) {
            base.batchCount = batchCount;
            base.batchSize = batchCount;
        }
    }
    const platformGroupRaw =
        typeof payload.platformGroup === 'string'
            ? payload.platformGroup
            : typeof base.platformGroup === 'string'
              ? base.platformGroup
              : '';
    if (platformGroupRaw.trim()) {
        base.platformGroup = platformGroupRaw.trim();
    }
    if (base._recipeExactSettings === true) return base;
    const ratio = typeof base.ratio === 'string' ? base.ratio.trim() : '';
    const model = String(base.model || current.model || '');
    if (ratio) {
        base.ratio = ratio;
        base._agentExplicitRatio = true;
    }
    const requestedAspect = ratio || String(base.gptImage2AspectRatio || '').trim();
    if (requestedAspect) {
        const supported = canvasAgentModelCapabilities(model).ratios;
        if (model && supported.length && !supported.includes(requestedAspect) &&
            !/^auto$/i.test(requestedAspect) && !/^\d+\s*[xX]\s*\d+$/.test(requestedAspect)) {
            throw new Error(`unsupported_ratio: ${model} 不支持 ${requestedAspect}；可选比例：${supported.join(', ')}`);
        }
    }
    if (isGptImage2OfficialSizeUiModel(model) &&
        (ratio || base.resolution || base.gptImage2AspectRatio || base.gptImage2Resolution)) {
        const next = { ...current, ...base };
        if (/^\d+:\d+$/.test(ratio)) next.gptImage2AspectRatio = ratio;
        if (base.gptImage2Resolution || base.resolution) {
            next.gptImage2Resolution = String(payload.gptImage2Resolution || payload.resolution ||
                base.gptImage2Resolution || base.resolution).toLowerCase();
        }
        if (/^auto$/i.test(ratio)) next.gptImage2Resolution = 'auto';
        else if (/^\d+:\d+$/.test(ratio) || base.gptImage2AspectRatio) {
            // Choosing a fixed ratio in the UI also leaves AUTO/custom size mode.
            if (!['1k', '2k', '4k'].includes(String(next.gptImage2Resolution).toLowerCase())) {
                next.gptImage2Resolution = '2k';
            }
        } else if (/^\d+\s*[xX]\s*\d+$/.test(ratio)) {
            delete next.gptImage2AspectRatio;
            delete next.gptImage2Resolution;
            delete next.gptImage2CustomSize;
        }
        if (isGptImage2TieredChannelModel(model)) normalizeGptImage2AllNodeSettings(next);
        else if (isAnyGptImageFalModel(model)) normalizeAnyGptImageFalNodeSettings(model, next);
        else normalizeGptImage2NodeSettings(next);
        for (const key of ['ratio', 'gptImage2AspectRatio', 'gptImage2Resolution', 'gptImage2CustomSize']) {
            if (next[key] !== undefined) base[key] = next[key];
        }
    }
    return base;
}
