import { getMetasoFixedDurationModel, METASO_HAPPYWAN_MODEL, getRatiosForModel, getResolutionsForModel, getDurationsForModel, isSeedanceModel, isWan30VideoFamily, isWan30ApiVideoModel, isWan30PrimeFalModel, isSeedanceSdolsUnifiedModel, isSeedance25SdolsModel, isSeedance26SdolsModel, isSeedance20FalModel, isSeedance20MiniFalModel, isSeedance20FastFalModel, isSeedance25FlashFalModel, isSeedance25FalModel, isSeedance26FalModel, isViduQ3MixFalModel, isViduQ3VideoFalModel, isViduQ4FalModel, isKling40VideoModel, normalizeSeedanceSdolsUiResolution, normalizeSeedanceUiResolution, normalizeSeedanceVideoDuration } from '../../../config/api.constants';
import { isJimengCliVideoModel } from '../../../utils/jimengCliUrl';
import { isMuseVideoModel, MUSE_VIDEO_VIP_DURATIONS } from '../../../utils/museVideo';
import { isSandAiMagi2Model, sandAiMagi2Mode } from '../../../utils/sandAiMagi2Soon';
import { isSandAiMagi25Model, sandAiMagi25Mode } from '../../../utils/sandAiMagi25Soon';
import { isSeedance26SoonModel, normalizeSeedance26SoonNodeSettings } from '../../../utils/seedance26Soon';
import { museVideoChannelGroup } from '../../../utils/soonVideoApi';
import { normalizeSeedance20FalNodeSettings } from '../../../utils/seedance20Fal';
import { normalizeSeedance20MiniFalNodeSettings } from '../../../utils/seedance20MiniFal';
import { normalizeSeedance20FastFalNodeSettings } from '../../../utils/seedance20FastFal';
import { normalizeSeedance25FlashFalNodeSettings } from '../../../utils/seedance25FlashFal';
import { isSeedance25FalDraftModel, normalizeSeedance25FalNodeSettings } from '../../../utils/seedance25Fal';
import { normalizeSeedance26FalNodeSettings } from '../../../utils/seedance26Fal';
import { normalizeViduQ3MixFalNodeSettings } from '../../../utils/viduQ3MixFal';
import { normalizeViduQ3FalNodeSettings } from '../../../utils/viduQ3Fal';
import { normalizeViduQ4FalNodeSettings } from '../../../utils/viduQ4Fal';
import type { ModelSettings } from '../../../utils/modelSettingsMemory';
import { getCustomModelConfig } from '../../../config/customModelTemplates';
import { resolveCustomVideoControls } from '../../../config/customVideoControls';

/** 规范化模型选择时的独立 settings 草稿；不读取存储或提交文档。 */
export function normalizeGenVideoModelSelection(newSettings: Record<string, unknown>, modelId: string, modelMemory?: ModelSettings | null) {
    const metaso = getMetasoFixedDurationModel(modelId);
    if (metaso) {
        if (modelId === METASO_HAPPYWAN_MODEL.id) {
            newSettings.wanAudio = modelMemory?.wanAudio ?? true;
            newSettings.wanWatermark = modelMemory?.wanWatermark ?? false;
            newSettings.metasoGenerateTailFrame = modelMemory?.metasoGenerateTailFrame ?? false;
        }
        const resolutions = metaso.resolutions;
        newSettings.resolution = resolutions.find(value => value === String(newSettings.resolution || '').toLowerCase()) || '720p';
        if (!getDurationsForModel(modelId).includes(String(newSettings.duration))) newSettings.duration = '5s';
        if (!getRatiosForModel(modelId).includes(String(newSettings.ratio))) newSettings.ratio = 'Auto';
        return;
    }
    const custom = getCustomModelConfig(modelId);
    if (custom?.customProtocol && !custom.localComfy) {
        const controls = resolveCustomVideoControls(custom.customProtocol, { ...modelMemory });
        if (controls.options.length) {
            newSettings.customVideoMode = controls.mode;
            newSettings.veoFramesMode = controls.mode !== 'reference';
        }
        if (controls.audioDefault !== undefined) newSettings.customVideoAudio = controls.audioEnabled;
        if (controls.promptExtendDefault !== undefined) newSettings.promptExtend = controls.promptExtendEnabled;
    }
    if (isWan30VideoFamily(modelId)) {
        const nextRatios = getRatiosForModel(modelId);
        if (!newSettings.ratio || !nextRatios.includes(String(newSettings.ratio))) {
            newSettings.ratio = '16:9';
        }
        const nextDurations = getDurationsForModel(modelId);
        if (!newSettings.duration || !nextDurations.includes(String(newSettings.duration))) {
            newSettings.duration = '5s';
        }
        const nextRes = getResolutionsForModel(modelId);
        if (!newSettings.resolution || !nextRes.includes(String(newSettings.resolution))) {
            newSettings.resolution = '1080P';
        }
        if (newSettings.wanAudio == null) newSettings.wanAudio = true;
        if (newSettings.promptExtend == null) newSettings.promptExtend = false;
        if (newSettings.wanWatermark == null) newSettings.wanWatermark = false;
        if (isWan30ApiVideoModel(modelId) && newSettings.wan30Prime == null) {
            newSettings.wan30Prime = Boolean(modelMemory?.wan30Prime);
        }
        if (isWan30PrimeFalModel(modelId) && newSettings.enableThinking == null) {
            newSettings.enableThinking = false;
        }
    } else if (isKling40VideoModel(modelId) || isMuseVideoModel(modelId) || isSandAiMagi2Model(modelId) || isSandAiMagi25Model(modelId)) {
        const vip = isMuseVideoModel(modelId) && museVideoChannelGroup(newSettings) === 'vip';
        const nextRatios = getRatiosForModel(modelId);
        if (!newSettings.ratio || (!vip && !nextRatios.includes(String(newSettings.ratio)))) {
            newSettings.ratio = (isSandAiMagi2Model(modelId) || isSandAiMagi25Model(modelId)) ? 'Auto' : '16:9';
        }
        const nextDurations = vip ? MUSE_VIDEO_VIP_DURATIONS : getDurationsForModel(modelId);
        if (!newSettings.duration || !nextDurations.includes(String(newSettings.duration))) {
            newSettings.duration = isMuseVideoModel(modelId) ? '10s' : '5s';
        }
        const nextRes = getResolutionsForModel(modelId);
        if (!newSettings.resolution || !nextRes.includes(String(newSettings.resolution))) {
            newSettings.resolution = nextRes[0];
        }
        if (isSandAiMagi2Model(modelId)) {
            if (newSettings.customVideoAudio == null) newSettings.customVideoAudio = true;
            newSettings.sandAiMagi2Mode = sandAiMagi2Mode(newSettings);
            newSettings.veoFramesMode = newSettings.sandAiMagi2Mode === 'frames';
        } else if (isSandAiMagi25Model(modelId)) {
            newSettings.sandAiMagi25Mode = sandAiMagi25Mode(newSettings);
            newSettings.veoFramesMode = false;
        }
    } else if (isJimengCliVideoModel(modelId)) {
        const nextDurations = getDurationsForModel(modelId);
        const rememberedDuration = modelMemory?.videoDuration ? `${modelMemory.videoDuration}s` : '';
        const rawDuration = String(newSettings.duration || rememberedDuration || '');
        newSettings.duration = nextDurations.includes(rawDuration)
            ? rawDuration
            : (nextDurations[0] || '5s');
        const nextResolutions = getResolutionsForModel(modelId);
        const rawResolution = String(newSettings.resolution || modelMemory?.videoResolution || '');
        newSettings.resolution = nextResolutions.find((res) => res.toLowerCase() === rawResolution.toLowerCase())
            || nextResolutions[0]
            || '720P';
        const nextRatios = getRatiosForModel(modelId);
        if (!newSettings.ratio || !nextRatios.includes(String(newSettings.ratio))) {
            newSettings.ratio = '16:9';
        }
    } else if (isSeedance20FalModel(modelId)) {
        normalizeSeedance20FalNodeSettings(newSettings);
        newSettings.duration = normalizeSeedanceVideoDuration(
            modelId,
            String(newSettings.duration || ''),
        );
        if (newSettings.seedanceGenerateAudio == null) {
            newSettings.seedanceGenerateAudio = true;
        }
    } else if (isSeedance20MiniFalModel(modelId)) {
        normalizeSeedance20MiniFalNodeSettings(newSettings);
        newSettings.duration = normalizeSeedanceVideoDuration(
            modelId,
            String(newSettings.duration || ''),
        );
        if (newSettings.seedanceGenerateAudio == null) {
            newSettings.seedanceGenerateAudio = true;
        }
    } else if (isSeedance20FastFalModel(modelId)) {
        normalizeSeedance20FastFalNodeSettings(newSettings);
        newSettings.duration = normalizeSeedanceVideoDuration(
            modelId,
            String(newSettings.duration || ''),
        );
        if (newSettings.seedanceGenerateAudio == null) {
            newSettings.seedanceGenerateAudio = true;
        }
    } else if (isSeedance25FlashFalModel(modelId)) {
        normalizeSeedance25FlashFalNodeSettings(newSettings);
        newSettings.duration = normalizeSeedanceVideoDuration(
            modelId,
            String(newSettings.duration || ''),
        );
        if (newSettings.seedanceGenerateAudio == null) {
            newSettings.seedanceGenerateAudio = true;
        }
    } else if (isSeedance25FalModel(modelId)) {
        normalizeSeedance25FalNodeSettings(newSettings, { draft: isSeedance25FalDraftModel(modelId) });
        newSettings.duration = normalizeSeedanceVideoDuration(
            modelId,
            String(newSettings.duration || ''),
        );
        if (newSettings.seedanceGenerateAudio == null) {
            newSettings.seedanceGenerateAudio = true;
        }
    } else if (isSeedance26SoonModel(modelId)) {
        normalizeSeedance26SoonNodeSettings(modelId, newSettings);
    } else if (isSeedance26FalModel(modelId)) {
        normalizeSeedance26FalNodeSettings(newSettings);
        newSettings.duration = normalizeSeedanceVideoDuration(
            modelId,
            String(newSettings.duration || ''),
        );
        if (newSettings.seedanceGenerateAudio == null) {
            newSettings.seedanceGenerateAudio = true;
        }
    } else if (isSeedanceSdolsUnifiedModel(modelId)) {
        if (isSeedance25SdolsModel(modelId) || isSeedance26SdolsModel(modelId)) {
            const nextRatios = getRatiosForModel(modelId);
            if (!newSettings.ratio || !nextRatios.includes(String(newSettings.ratio))) {
                newSettings.ratio = 'Auto';
            }
            newSettings.duration = normalizeSeedanceVideoDuration(
                modelId,
                String(newSettings.duration || ''),
            );
            if (!newSettings.seedanceOutputFormat) newSettings.seedanceOutputFormat = 'mp4';
            if (newSettings.seedanceGenerateAudio == null) {
                newSettings.seedanceGenerateAudio = true;
            }
        } else if (!newSettings.duration) {
            newSettings.duration = '5s';
        }
        newSettings.resolution = normalizeSeedanceSdolsUiResolution(
            String(newSettings.resolution || modelMemory?.videoResolution || getResolutionsForModel(modelId)[0] || '480p'),
            modelId,
        );
    } else if (
        isSeedanceModel(modelId) &&
        !isSeedanceSdolsUnifiedModel(modelId) &&
        !isSeedance20FalModel(modelId) &&
        !isSeedance20MiniFalModel(modelId) &&
        !isSeedance20FastFalModel(modelId) &&
        !isSeedance25FlashFalModel(modelId) &&
        !isSeedance25FalModel(modelId) &&
        !isSeedance26FalModel(modelId)
    ) {
        newSettings.duration = normalizeSeedanceVideoDuration(
            modelId,
            String(newSettings.duration || (modelMemory?.videoDuration ? `${modelMemory.videoDuration}s` : '')),
        );
        newSettings.resolution = normalizeSeedanceUiResolution(
            String(newSettings.resolution || modelMemory?.videoResolution || ''),
            modelId,
        );
    } else if (isViduQ3MixFalModel(modelId)) {
        normalizeViduQ3MixFalNodeSettings(newSettings);
    } else if (isViduQ3VideoFalModel(modelId)) {
        normalizeViduQ3FalNodeSettings(newSettings, modelId);
    } else if (isViduQ4FalModel(modelId)) {
        normalizeViduQ4FalNodeSettings(newSettings);
    }
}
