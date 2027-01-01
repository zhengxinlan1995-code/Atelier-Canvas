import { PROMPT_REFERENCE_TOKEN_REGEX, parsePromptReferenceTokenPosition, normalizePromptReferenceTags } from '../../utils/referenceStripAtTag';
import { touchLibrarySource } from './contentLibrarySource';
import { isTeachingVisible, teachingTag } from '../../utils/teachingMode';
import type { ApiConfig } from '../../config/api.types';
import type { CanvasNode, Connection } from '../../types';
import { DEFAULT_API_CONFIGS, METASO_HAPPYWAN_MODEL, getDurationsForModel, getRatiosForModel, isMidjourneyImageModel, supportsStartEndFrames } from '../../config/api.constants';
import { geminiImageMode, geminiVideoMode, GEMINI_WEB_VIDEO_RATIOS, geminiImageSettings } from '../../config/geminiWebModels';
import { flowImageModel, flowVideoModel, isFlowWebModel } from '../../config/flowWebModels';
import { GEMINI_WEB_MUSIC_MODEL, geminiMusicControls } from '../../config/geminiWebMusic';
import { getChatAgentResolutionOptions } from '../../utils/chatAgentGenPrefs';
import { GPT_IMAGE_2_ASPECT_RATIO_CHOICES, isGptImage2OfficialSizeUiModel } from '../../utils/gptImage2OfficialSize';
import { createNode } from '../../utils/nodeFactory';
import { prepareGenModelSelection } from '../../components/nodes/genImageVideo/prepareGenModelSelection';
import { listVideoGenModeOptions, prepareGenVideoModeChange } from '../../components/nodes/genImageVideo/prepareGenVideoModeChange';
import { isReplicateModel } from '../../utils/replicate';
import { isKling45Model, kling45Params, KLING_45_FAL, kling45AllowsEndOnly, kling45RequiresPrompt } from '../../utils/kling45Fal';
import { lookupModelAssetCapability } from '../../utils/modelAssetTransport/modelAssetCapability';
import { getJimengCanvasModel, getJimengCanvasQuality } from '../../utils/jimengCanvasModels';
import { applyMiniMaxH3MaxFalGenUiMode, isMiniMaxH3MaxFalModel } from '../../utils/minimaxH3MaxFal';
import { buildCompactGenResultApplyNode } from '../../utils/compactGenVersions';
import { getModelSettings } from '../../utils/modelSettingsMemory';
import { PLATFORM_GROUP_AUTO } from '../../utils/platformGroupTokens';
import { sanitizeGenerationApiErrorMessage } from '../../utils/apiGenerationErrorMessage';
import { buildMusicLyricModeSettingsPatch, type MusicLyricMode } from '../../utils/audioNodeScene';
import { isElevenlabsMusicFalModel } from '../../utils/elevenlabsMusicFal';
import { isMinimaxMusicFalModel } from '../../utils/minimaxMusicFal';
import { defaultOutputType, showsThreeDInputImageType, showsThreeDMaterial, type ThreeDInputImageType, type ThreeDMaterial } from '../../features/threeD/threeDModel';

export type StudioGenerationKind = 'image' | 'video' | 'music' | '3d';
const STUDIO_MODEL_TYPE = { image: 'Image', video: 'Video', music: 'Music', '3d': '3D' } as const;
export function studioGenerationModelType(kind: StudioGenerationKind) { return STUDIO_MODEL_TYPE[kind]; }
export function studioGenerationKindFromModel(model?: ApiConfig): StudioGenerationKind {
    if (model?.type === 'Video') return 'video';
    if (model?.type === 'Music') return 'music';
    if (model?.type === '3D') return '3d';
    return 'image';
}
export function studioGenerationNodeType(kind: StudioGenerationKind): 'gen-image' | 'gen-video' | 'gen-music' | 'gen-3d' {
    if (kind === 'video') return 'gen-video';
    if (kind === 'music') return 'gen-music';
    if (kind === '3d') return 'gen-3d';
    return 'gen-image';
}
export function studioGenerationKindFromNode(node: CanvasNode): StudioGenerationKind {
    return node.type === 'gen-video' ? 'video' : node.type === 'gen-music' ? 'music' : node.type === 'gen-3d' ? '3d' : 'image';
}
export type StudioGenerationReference = { nodeId: string; label: number; port: 'default' | 'veo_start' | 'veo_end' };
export type StudioGenerationDraft = {
    kind: StudioGenerationKind;
    prompt: string;
    model: string;
    ratio: string;
    resolution: string;
    quality?: string;
    geminiImageFormat?: string;
    reasoningEffort?: string;
    geminiMusicDuration?: string;
    geminiMusicVocals?: string;
    geminiMusicGenre?: string;
    duration: string;
    count: number;
    /** Credential routing only; never persist a key value in a draft or recipe. */
    platformGroup?: string;
    references: StudioGenerationReference[];
    /** 与画布音乐节点同一套：自动 / 自定义歌词 / 纯音乐 */
    lyricMode: MusicLyricMode;
    musicTags: string;
    musicTitle: string;
    musicStyleCustom: boolean;
    /** 未设置时走模型默认时长 */
    musicLengthSec: number | null;
    threeDMaterial: ThreeDMaterial;
    threeDInputImageType: ThreeDInputImageType;
    /** 参考图改走 Base64。视频仍按原链接发送。 */
    ossImageBase64: boolean;
    /** 画布同一套生成方式：首尾帧 / 全能参考 / 混合参考 / 2K再生成 等 */
    videoMode: string;
};
export type StudioGenerationMeta = {
    sessionId: string;
    roundId: string;
    createdAt: number;
    prompt: string;
    references: StudioGenerationReference[];
    requestKey?: string;
    draft?: StudioGenerationDraft;
};

export function studioGenerationMeta(node: CanvasNode): StudioGenerationMeta | null {
    const raw = node.settings?.studioGeneration;
    if (!raw || typeof raw !== 'object') return null;
    const meta = raw as StudioGenerationMeta;
    return typeof meta.sessionId === 'string' && typeof meta.roundId === 'string' && Number.isFinite(meta.createdAt) ? meta : null;
}

export function studioGenerationFailure(raw: string): { title: string; hint: string; detail: string } {
    const detail = raw.trim();
    if (/x509|certificate has expired|certificate.*not yet valid|certificate verify failed|tls: failed to verify/i.test(detail)) {
        return { title: '远程地址的 HTTPS 证书异常', hint: '模型服务无法安全读取该地址。请检查图床或接口域名的证书；若来自参考图，可更换素材链接，或切换本地缓存后重新导入原图。', detail };
    }
    if (/could not generate images with the given prompts and images/i.test(detail)) {
        return { title: '模型未能生成本次图片', hint: '服务端未说明具体原因。请先调整提示词或减少参考图，也可选择其他模型后再试。', detail };
    }
    if (/\b(401|403)\b|invalid api.?key|unauthorized|authentication failed/i.test(detail)) {
        return { title: '模型 Key 或访问权限不可用', hint: '请检查下方的模型 Key / 平台分组，以及设置中该模型的密钥和接口地址。', detail };
    }
    return { title: '生成未完成', hint: sanitizeGenerationApiErrorMessage(detail), detail };
}

export function buildStudioGenerationReference(params: Parameters<typeof buildCompactGenResultApplyNode>[0]): CanvasNode {
    const node = buildCompactGenResultApplyNode(params);
    // The copied recipe belongs to the source round, not to this input material.
    if (node.settings) {
        delete node.settings.studioGeneration;
        delete node.settings.studioGenerationFavorite;
        delete node.settings.studioGenerationFavoriteIds;
        delete node.settings.studioGenerationSettled;
        delete node.settings.studioImageTool;
        delete node.settings.studioImageToolHistoryId;
        delete node.settings.studioImageToolRequestId;
        delete node.settings.studioImageToolSourceId;
        delete node.settings.studioImageToolSource;
        delete node.settings.studioImageToolAux;
        delete node.settings.studioImageToolProgress;
    }
    return node;
}

const builtinImageIds = new Set(DEFAULT_API_CONFIGS.filter(model => model.type === 'Image').map(model => model.id));

export function studioGenerationOptions(model: ApiConfig, draft?: { geminiImageFormat?: string }, source: 'canvas' | 'configured' = 'canvas') {
    if (model.type === 'Image' && (flowImageModel(model.id) || (source === 'canvas' && builtinImageIds.has(model.id) && !geminiImageMode(model.id)))) {
        const ratios = isGptImage2OfficialSizeUiModel(model.id) ? [...GPT_IMAGE_2_ASPECT_RATIO_CHOICES] : getRatiosForModel(model.id);
        const resolutions = isMidjourneyImageModel(model.id) || model.id === 'wan-2.6-image-official' ? [] : getChatAgentResolutionOptions(model.id);
        return { ratios, resolutions, durations: [], frames: false, modes: [] };
    }
    if (geminiVideoMode(model.id)) return { ratios: GEMINI_WEB_VIDEO_RATIOS, resolutions: [], durations: [], frames: false, modes: [] };
    return {
        ratios: geminiImageMode(model.id) ? geminiImageSettings({ ...draft }).ratios : model.id === GEMINI_WEB_MUSIC_MODEL ? [] : model.ratios?.length ? model.ratios : isGptImage2OfficialSizeUiModel(model.id) ? [...GPT_IMAGE_2_ASPECT_RATIO_CHOICES] : getRatiosForModel(model.id),
        resolutions: model.id === GEMINI_WEB_MUSIC_MODEL ? [] : flowVideoModel(model.id)?.resolutions ?? (model.resolutions?.length ? model.resolutions : getChatAgentResolutionOptions(model.id)),
        durations: model.type === 'Video' ? (model.durations?.length ? model.durations : getDurationsForModel(model.id)) : [],
        frames: model.type === 'Video' && supportsStartEndFrames(model.id),
        modes: model.type === 'Video' ? listVideoGenModeOptions(model.id) : [],
    };
}

export const STUDIO_MUSIC_STYLE_OPTIONS = [
    { value: 'Pop', label: '流行（Pop）' },
    { value: 'Rock', label: '摇滚（Rock）' },
    { value: 'Electronic', label: '电子（Electronic）' },
    { value: 'Cinematic', label: '电影（Cinematic）' },
    { value: 'Jazz', label: '爵士（Jazz）' },
    { value: 'Classical', label: '古典（Classical）' },
    { value: 'Hip-Hop', label: '嘻哈（Hip-Hop）' },
    { value: 'Country', label: '乡村（Country）' },
    { value: 'R&B', label: '节奏蓝调（R&B）' },
    { value: 'Folk', label: '民谣（Folk）' },
] as const;

export function studioMusicHidesStyle(modelId: string) {
    return (
        isElevenlabsMusicFalModel(modelId) ||
        isMinimaxMusicFalModel(modelId)
    );
}

export function studioGenerationDraft(model?: ApiConfig): StudioGenerationDraft {
    const draft: StudioGenerationDraft = {
        kind: studioGenerationKindFromModel(model), prompt: '', model: model?.id || '', ratio: '', resolution: '', duration: '', count: 1, references: [],
        lyricMode: 'auto', musicTags: '', musicTitle: '', musicStyleCustom: false, musicLengthSec: null, threeDMaterial: 'texture', threeDInputImageType: 'flat', ossImageBase64: false, videoMode: '',
    };
    return model ? changeStudioGenerationModel(draft, model) : draft;
}

export function changeStudioGenerationModel(draft: StudioGenerationDraft, model: ApiConfig): StudioGenerationDraft {
    const options = studioGenerationOptions(model, draft);
    const pick = (values: string[], value: string, fallback?: string) => values.includes(value) ? value : fallback || values[0] || '';
    const happyWan = model.id === METASO_HAPPYWAN_MODEL.id;
    const kind = studioGenerationKindFromModel(model);
    const lyricMode: MusicLyricMode = model.id === GEMINI_WEB_MUSIC_MODEL
        ? 'auto'
        : kind === 'music' && isElevenlabsMusicFalModel(model.id) && draft.lyricMode === 'custom'
            ? 'auto'
            : draft.lyricMode;
    const videoMode = kind === 'video' ? studioVideoMode(draft, options.modes) : '';
    const keepFramePorts = videoMode === 'frames' || videoMode === 'mixed';
    return { ...draft, model: model.id, kind, lyricMode, videoMode,
        quality: getJimengCanvasQuality(model.id, draft.quality),
        platformGroup: isFlowWebModel(model.id) ? undefined : draft.model === model.id && draft.platformGroup ? draft.platformGroup : String(getModelSettings(model.id)?.platformGroup || PLATFORM_GROUP_AUTO),
        ...(isKling45Model(model.id) ? kling45Params(draft, model.id) : {
            ratio: pick(options.ratios, draft.ratio), resolution: pick(options.resolutions, draft.resolution, happyWan ? '720p' : undefined),
            duration: pick(options.durations, draft.duration, happyWan ? '5s' : undefined),
        }),
        references: keepFramePorts || (options.frames && !videoMode) ? draft.references : draft.references.map(ref => ref.port === 'default' ? ref : { ...ref, port: 'default' }) };
}

export function studioVideoMode(draft: Pick<StudioGenerationDraft, 'videoMode' | 'references'>, modes: ReadonlyArray<{ value: string }>): string {
    const framed = draft.references.some(ref => ref.port !== 'default');
    if (framed && (draft.videoMode === 'reference' || !draft.videoMode) && modes.some(mode => mode.value === 'frames')) return 'frames';
    if (modes.some(mode => mode.value === draft.videoMode)) return draft.videoMode;
    if (framed && modes.some(mode => mode.value === 'frames')) return 'frames';
    return modes.find(mode => mode.value === 'reference')?.value || modes[0]?.value || '';
}

/** 切到全能参考等非帧模式时，参考端口收回普通参考，避免和画布模式含义不一致。 */
export function applyStudioVideoMode(draft: StudioGenerationDraft, mode: string): StudioGenerationDraft {
    const keepPorts = mode === 'frames' || mode === 'mixed';
    return { ...draft, videoMode: mode, references: keepPorts ? draft.references : draft.references.map(ref => ({ ...ref, port: 'default' })) };
}

/** Keep stable labels when a material is removed; clear only its own inline mentions. */
export function removeStudioGenerationReference(draft: StudioGenerationDraft, nodeId: string, nodes: readonly CanvasNode[]): StudioGenerationDraft {
    const reference = draft.references.find(item => item.nodeId === nodeId);
    if (!reference) return draft;
    const slots = studioPromptReferenceSlots(draft.references, nodes);
    const prompt = normalizePromptReferenceTags(draft.prompt, slots);
    return { ...draft, references: draft.references.filter(item => item.nodeId !== nodeId),
        prompt: prompt.replace(PROMPT_REFERENCE_TOKEN_REGEX, token => parsePromptReferenceTokenPosition(token, slots) === reference.label ? '' : token) };
}

function studioPromptReferenceSlots(references: readonly StudioGenerationReference[], nodes: readonly CanvasNode[]) {
    return references.flatMap(ref => {
        const node = nodes.find(node => node.id === ref.nodeId);
        return node ? [{ position1Based: ref.label, mediaType: studioReferenceKind(node) }] : [];
    });
}

export function studioReferenceKind(node: CanvasNode): 'image' | 'video' | 'audio' {
    if (node.type === 'gen-video' || node.type === 'video-input' || node.settings?.mediaType === 'video' || node.previewType === 'video') return 'video';
    if (node.type === 'gen-music' || node.type === 'gen-speech' || node.settings?.mediaType === 'audio' || node.previewType === 'audio') return 'audio';
    return 'image';
}

export function studioGenerationHasInput(draft: StudioGenerationDraft): boolean {
    return !!draft.prompt.trim() || ((draft.kind === '3d' || (isKling45Model(draft.model) && (draft.videoMode === 'draft' || !kling45RequiresPrompt(draft.model)))) && draft.references.length > 0)
        || (draft.kind === 'music' && draft.lyricMode === 'instrumental' && !!draft.musicTags.trim());
}

export function validateStudioGeneration(draft: StudioGenerationDraft, model: ApiConfig | undefined, nodes: readonly CanvasNode[]): string | null {
    if (!studioGenerationHasInput(draft)) {
        return draft.kind === 'music' ? '先写下你想创作的音乐。' : draft.kind === '3d' ? '先写下要生成的物体，或添加一张参考图。' : draft.kind === 'video' ? '先写下你想创作的镜头。' : '先写下你想创作的画面。';
    }
    if (!model || model.enabled === false) return '请选择一个已启用的模型。';
    if (model.type !== studioGenerationModelType(draft.kind)) return '模型类型与当前创作模式不一致，请重新选择。';
    if (![1, 2, 4].includes(draft.count)) return '每轮支持 1、2 或 4 个作品。';
    const options = studioGenerationOptions(model, draft);
    const canvasAdaptive = (value: string) => value === 'Auto' || value === 'auto' || value === '自适应' || value === '-1';
    for (const [value, values, label] of [[draft.ratio, options.ratios, '比例'], [draft.resolution, options.resolutions, '分辨率'], [draft.duration, options.durations, '时长']] as const) {
        if (values.length && !values.includes(value) && (!canvasAdaptive(value) || flowImageModel(model.id) || isReplicateModel(model.id))) return `${label}不适用于当前模型，请重新选择。`;
    }
    const capability = lookupModelAssetCapability(model.id);
    const refs = draft.references.map(ref => nodes.find(node => node.id === ref.nodeId));
    if (refs.some(ref => !ref)) return '有参考素材已不可用，请移除后重试。';
    if (refs.some(ref => ref?.isGenerating || ref?.settings?.isGenerating)) return '参考作品仍在生成，请等待完成。';
    if (draft.kind === 'music' && model.id !== GEMINI_WEB_MUSIC_MODEL && draft.references.length) return '音乐创作先用文字描述，请移除参考素材。';
    if (draft.kind === 'music' && draft.lyricMode === 'custom' && !studioMusicHidesStyle(model.id) && !draft.musicTags.trim()) return '自定义歌词请先选择风格。';
    if (draft.kind === 'music' && draft.lyricMode === 'instrumental' && !studioMusicHidesStyle(model.id) && !draft.prompt.trim() && !draft.musicTags.trim()) return '纯音乐请填写风格或音乐描述。';
    if (draft.kind === '3d' && refs.some(ref => ref && studioReferenceKind(ref) !== 'image')) return '3D 创作只接受图片参考。';
    if (draft.kind === 'image' && refs.some(ref => ref && studioReferenceKind(ref) !== 'image')) return '图片创作仅接受图片参考，请移除视频或音频。';
    if (isKling45Model(model.id)) {
        if (draft.videoMode === 'draft') {
            if (isReplicateModel(model.id)) return 'Replicate 不支持草稿转高清，请选择常规生产或首尾帧。';
            const source = refs[0];
            if (refs.length !== 1 || source?.settings?.model !== model.id || !source.settings.kling45FalDraft?.id || (source.settings.kling45FalDraft.model || KLING_45_FAL.id) !== model.id) {
                return '草稿转高清需要一条可灵 4.5 的 480p 草稿。';
            }
            return null;
        }
        if (refs.length > 2) return '可灵 4.5 最多支持两张图片。';
        if (draft.videoMode === 'frames' && !refs.length) return kling45AllowsEndOnly(model.id) ? '请添加首帧或尾帧图片。' : '请添加首帧图片。';
    }
    if (capability?.supportsVideo === false && refs.some(ref => ref && studioReferenceKind(ref) === 'video')) return '当前模型不支持视频参考，请更换模型或移除该素材。';
    // These models accept video only in a separate edit/extend workflow, selected on the canvas.
    if (refs.some(ref => ref && studioReferenceKind(ref) === 'video') && ['gemini-omni-flash', 'gemini-omini-flash-fal', 'gemini-omini-flash-1.2-fal', 'kling-native-4k-fal', 'kling-o3-fal', 'kling-o3-standard-fal', 'kling-o1-fal', 'kling-o1-standard-fal', 'kling-4.0-fal', 'happy-horse-fal', 'flux-3-fal', 'grok-imagine-video-fal'].includes(capability?.modelId || '')) return '此模型的视频输入需要专用编辑模式，请在画布节点中设置，或选择支持全能参考的模型。';
    const audioReferenceModels = ['seedance-2.0-sdols', 'seedance-2.0-fal', 'seedance-2.5-fal', 'seedance-2.5-fal-draft', 'seedance-2.5-flash-fal', 'seedance-2.6-fal', 'seedance-2.6-soon', 'seedance-2.6-flash-soon', 'seedance-2.0-mini-fal', 'seedance-2.0-fast-fal', 'minimax-h3', 'minimax-h3-metaso', METASO_HAPPYWAN_MODEL.id, 'minimax-h3-max-fal', 'wan-3.0', 'wan-3.0-fal', 'happy-wan-prime-fal', 'sand-ai-magi-2.5'];
    const canvasModel = getJimengCanvasModel(model.id);
    const supportsAudioReference = model.id === GEMINI_WEB_MUSIC_MODEL || (canvasModel ? canvasModel.limits[2] > 0 : audioReferenceModels.includes(capability?.modelId || ''));
    if (refs.some(ref => ref && studioReferenceKind(ref) === 'audio') && !supportsAudioReference) return '当前模型未配置音频参考能力，请更换模型或移除音频。';
    if (capability?.supportsMultipleImages === false && refs.filter(ref => ref && studioReferenceKind(ref) === 'image').length > 1 && !draft.references.some(ref => ref.port !== 'default')) return '当前模型仅支持单张图片参考。';
    const framed = draft.references.filter(ref => ref.port !== 'default');
    if (framed.length && !options.frames) return '当前模型不支持首尾帧，请将参考用途改为普通参考。';
    if (framed.some(ref => studioReferenceKind(nodes.find(node => node.id === ref.nodeId)!) !== 'image')) return '首尾帧必须使用图片。';
    if (['veo_start', 'veo_end'].some(port => framed.filter(ref => ref.port === port).length > 1)) return '首帧和尾帧各只能选择一张图片。';
    if (model.id !== METASO_HAPPYWAN_MODEL.id && !kling45AllowsEndOnly(model.id) && framed.some(ref => ref.port === 'veo_end') && !framed.some(ref => ref.port === 'veo_start')) return '使用尾帧时请同时指定首帧。';
    if (framed.length && framed.length !== draft.references.length && draft.videoMode !== 'mixed') return '首尾帧和普通参考请分开使用，避免模型忽略其中一组素材。';
    const labels = new Set(draft.references.map(ref => ref.label));
    const slots = studioPromptReferenceSlots(draft.references, nodes);
    for (const match of draft.prompt.matchAll(PROMPT_REFERENCE_TOKEN_REGEX)) if (!labels.has(parsePromptReferenceTokenPosition(match[0], slots)!)) return `提示词中的 ${match[0]} 已没有对应素材，请修改引用。`;
    return null;
}

/** Reuse the generation data contract inside the independently persisted workspace. */
export function buildStudioGenerationRound(input: {
    draft: StudioGenerationDraft; model: ApiConfig; nodes: readonly CanvasNode[];
    sessionId: string; id: () => string; now?: number;
}): { nodes: CanvasNode[]; connections: Connection[] } {
    const { draft, model, nodes, sessionId, id } = input;
    const error = validateStudioGeneration(draft, model, nodes);
    if (error) throw new Error(error);
    const roundId = id(), createdAt = input.now ?? Date.now();
    const meta: StudioGenerationMeta = { sessionId, roundId, createdAt, prompt: draft.prompt, references: draft.references.map(ref => ({ ...ref })), requestKey: JSON.stringify(draft), draft: { ...draft, references: draft.references.map(ref => ({ ...ref })) } };
    const slots = studioPromptReferenceSlots(draft.references, nodes);
    const prompt = draft.prompt.replace(PROMPT_REFERENCE_TOKEN_REGEX, token => `@${draft.references.findIndex(ref => ref.label === parsePromptReferenceTokenPosition(token, slots)) + 1}`);
    const nodeType = studioGenerationNodeType(draft.kind);
    const base = nodeType === 'gen-image' || nodeType === 'gen-video'
        ? prepareGenModelSelection(nodeType, {}, model.id)
        : { model: model.id, platformGroup: String(getModelSettings(model.id)?.platformGroup || PLATFORM_GROUP_AUTO) };
    const musicTitle = draft.musicTitle.trim() || (draft.lyricMode === 'auto' ? '' : draft.prompt.trim().split(/\r?\n/).map(line => line.trim()).find(line => line && !/^\[[^\]]+\]$/.test(line))?.slice(0, 40) || '未命名音乐');
    const settings = { ...base, model: model.id, ratio: draft.ratio, resolution: draft.resolution, duration: draft.duration,
        ...(geminiImageMode(model.id) && { geminiImageFormat: draft.geminiImageFormat, reasoningEffort: draft.reasoningEffort }),
        ...(geminiVideoMode(model.id) && { reasoningEffort: draft.reasoningEffort }),
        ...(model.id === GEMINI_WEB_MUSIC_MODEL && Object.fromEntries(geminiMusicControls.map(({ key, options }) => [key, draft[key] || options[0][0]]))),
        ...(draft.kind === 'music' ? { ...buildMusicLyricModeSettingsPatch(draft.lyricMode), audioScene: 'music', tags: draft.musicTags, title: musicTitle, lyrics: draft.lyricMode === 'custom' ? draft.prompt : '', instrumentalDescription: draft.lyricMode === 'instrumental' ? draft.prompt : '', ...(draft.musicLengthSec ? { musicLengthSec: draft.musicLengthSec } : {}) } : {}),
        ...(draft.kind === '3d' ? { threeDMaterial: showsThreeDMaterial(model.id) ? draft.threeDMaterial : 'texture', threeDInputImageType: showsThreeDInputImageType(model.id) ? draft.threeDInputImageType : 'flat', threeDOutputType: defaultOutputType(model.id) } : {}),
        platformGroup: isFlowWebModel(model.id) ? undefined : draft.platformGroup || base.platformGroup || PLATFORM_GROUP_AUTO,
        ...(getJimengCanvasModel(model.id)?.qualities ? { gptImageQuality: getJimengCanvasQuality(model.id, draft.quality) || 'auto' } : {}),
        gptImage2AspectRatio: draft.ratio, gptImage2Resolution: draft.resolution,
        batchCount: 1, batchSize: 1, useAsyncMode: true, veoFramesMode: draft.references.some(ref => ref.port !== 'default'),
        ossImageBase64: (draft.kind === 'image' || draft.kind === 'video') && draft.ossImageBase64 === true,
        _agentExplicitGenPrefs: true, _agentExplicitRatio: true, studioGeneration: meta };
    const videoMode = draft.kind === 'video' ? studioVideoMode(draft, studioGenerationOptions(model).modes) : '';
    const roundSettings = videoMode ? { ...settings, ...prepareGenVideoModeChange(model.id, settings, videoMode).settings } : settings;
    const y = Math.max(80, ...nodes.map(node => node.y + node.height + 100));
    const outputs = Array.from({ length: draft.count }, (_, index) => {
        const node = createNode(id(), nodeType, 120 + index * (draft.kind === 'video' ? 500 : 310), y, undefined, roundSettings, [...nodes]);
        // createNode 会再次套用模型记忆；这里用当前模式盖掉导演/口型等隐藏开关。
        if (draft.kind === 'video' && isMiniMaxH3MaxFalModel(model.id)) {
            const remembered = videoMode === 'frames' || videoMode === 'turbo' || videoMode === 'director' || videoMode === 'ref-director' || videoMode === 'camera' || videoMode === 'lipsync' || videoMode === 'reframe' || videoMode === 'reference' ? videoMode : (roundSettings.veoFramesMode ? 'frames' : 'reference');
            node.settings = applyMiniMaxH3MaxFalGenUiMode(node.settings || {}, remembered);
        }
        return { ...node, prompt };
    });
    return { nodes: outputs, connections: outputs.flatMap(node => draft.references.map(ref => ({ id: id(), from: ref.nodeId, to: node.id, inputType: ref.port }))) };
}

const draftKey = (projectId: string, sessionId: string) => `qiaodoumayi_generation_draft:${projectId}:${sessionId}`;
const hiddenKey = (projectId: string) => `qiaodoumayi_generation_hidden_sessions:${projectId}`;
export function readStudioGenerationSessions(projectId: string, includeHidden = false): Array<{ id: string; title: string; time: number; teaching?: boolean }> {
    try {
        const raw = JSON.parse(localStorage.getItem(`qiaodoumayi_generation_sessions:${projectId}`) || '[]');
        return Array.isArray(raw) ? raw.filter(item => item && (includeHidden || isTeachingVisible(item)) && typeof item.id === 'string' && typeof item.title === 'string' && Number.isFinite(item.time)) : [];
    } catch { return []; }
}
export function readStudioGenerationDraft(projectId: string, sessionId: string): StudioGenerationDraft | null {
    try {
        const raw = JSON.parse(localStorage.getItem(draftKey(projectId, sessionId)) || 'null');
        if (!raw || !['image', 'video', 'music', '3d'].includes(raw.kind) || typeof raw.prompt !== 'string' || typeof raw.model !== 'string') return null;
        const lyricMode: MusicLyricMode = raw.lyricMode === 'custom' || raw.lyricMode === 'instrumental' ? raw.lyricMode : 'auto';
        const material: ThreeDMaterial = raw.threeDMaterial === 'geometry' || raw.threeDMaterial === 'pbr' ? raw.threeDMaterial : 'texture';
        const length = typeof raw.musicLengthSec === 'number' && raw.musicLengthSec > 0 ? Math.round(raw.musicLengthSec) : null;
        return { ...studioGenerationDraft(), ...raw, platformGroup: typeof raw.platformGroup === 'string' && raw.platformGroup.trim() ? raw.platformGroup : String(getModelSettings(raw.model)?.platformGroup || PLATFORM_GROUP_AUTO), count: [1, 2, 4].includes(raw.count) ? raw.count : 1,
            lyricMode, musicTags: typeof raw.musicTags === 'string' ? raw.musicTags : '', musicTitle: typeof raw.musicTitle === 'string' ? raw.musicTitle : '', musicStyleCustom: raw.musicStyleCustom === true, musicLengthSec: length, threeDMaterial: material, threeDInputImageType: raw.threeDInputImageType === 'pano' ? 'pano' : 'flat', ossImageBase64: raw.ossImageBase64 === true,
            references: Array.isArray(raw.references) ? raw.references.filter((ref: StudioGenerationReference) => ref && typeof ref.nodeId === 'string' && Number.isInteger(ref.label) && ref.label > 0 && ['default', 'veo_start', 'veo_end'].includes(ref.port)) : [] };
    } catch { return null; }
}
export function readHiddenStudioGenerationSessions(projectId: string): string[] {
    try {
        const raw = JSON.parse(localStorage.getItem(hiddenKey(projectId)) || '[]');
        return Array.isArray(raw) ? [...new Set(raw.filter((id): id is string => typeof id === 'string' && id.length > 0))] : [];
    } catch { return []; }
}
/** Drop a page from the switcher only. Drafts and generated nodes stay where they are. */
export function hideStudioGenerationSession(projectId: string, sessionId: string): void {
    const hidden = readHiddenStudioGenerationSessions(projectId);
    if (!hidden.includes(sessionId)) localStorage.setItem(hiddenKey(projectId), JSON.stringify([...hidden, sessionId]));
}
export function saveStudioGenerationDraft(projectId: string, sessionId: string, draft: StudioGenerationDraft): void {
    const serialized = JSON.stringify(draft);
    if (localStorage.getItem(draftKey(projectId, sessionId)) !== serialized) touchLibrarySource('generation', `${projectId}:${sessionId}`);
    localStorage.setItem(draftKey(projectId, sessionId), JSON.stringify(draft));
    if (draft.prompt.trim() || draft.references.length) {
        const all = readStudioGenerationSessions(projectId, true);
        const existing = all.find(item => item.id === sessionId);
        const sessions = all.filter(item => item.id !== sessionId);
        sessions.push({ id: sessionId, title: draft.prompt.slice(0, 24) || '素材草稿', time: Date.now(), ...(existing ? { teaching: existing.teaching } : teachingTag()) });
        localStorage.setItem(`qiaodoumayi_generation_sessions:${projectId}`, JSON.stringify(sessions));
    }
}
