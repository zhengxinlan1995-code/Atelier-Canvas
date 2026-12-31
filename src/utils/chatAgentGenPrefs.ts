/**
 * Chat Agent 生成偏好：默认值注入 execute_canvas_action payload
 */
import { FLOW_WEB_MODELS, isFlowWebModel } from '../config/flowWebModels';
import type { ApiConfig } from '../config/api.types';
import { GEMINI_WEB_IMAGE_MODELS, GEMINI_WEB_VIDEO_MODELS, GEMINI_WEB_VIDEO_RATIOS, geminiVideoMode, geminiVideoSettings, geminiMediaMode, geminiImageMode, geminiImageSettings } from '../config/geminiWebModels';
import { isTauriEnvironment } from './tauriProxy';
import { getDurationsForModel, getRatiosForModel, getResolutionsForModel } from '../config/api.constants';
import { resolveVideoToolbarParamOptions } from './genVideoSettingsParams';
import { PLATFORM_GROUP_AUTO } from './platformGroupTokens';
import { getCustomModelConfig } from '../config/customModelTemplates';
import { GPT_IMAGE_26_SOON_MODEL_ID, GPT_IMAGE_26_1K_SOON_MODEL_ID, GPT_IMAGE_25_1K_SOON_MODEL_ID } from './gptImage26SoonIds';
import { resolveGenQualityControls } from '../components/nodes/genImageVideo/resolveGenQualityControls';
import { isNanoBanana3OfficialModel } from '../config/googleOfficialModels';
import { isNanoBanana3FalModel, resolveNanoBanana3FalBackground } from './nanoBanana3Fal';
import { isAnyGptImageFalModel, normalizeAnyGptImageFalNodeSettings } from './gptImage2Fal';
import {
    isGptImage2OfficialSizeUiModel,
    isGptImage2TieredChannelModel,
    isGptImageBackgroundUiModel,
    normalizeGptImage2AspectRatio,
    normalizeGptImage2Resolution,
    resolveGptImage2Background,
} from './gptImage2OfficialSize';
import {
    normalizeGptImage2AllNodeSettings,
    normalizeGptImage2NodeSettings,
} from './modelSettingsMemory';

export type ChatAgentMediaType = 'image' | 'video';
/** 运行策略：全自动能定就定；问询在平局、缺信息或高成本时弹卡 */
export type ChatAgentAskMode = 'auto' | 'inquire';

export interface ChatAgentGenPrefs {
    /** true = 由 Agent 根据任务自行选择 model/ratio 等 */
    auto: boolean;
    /** 全自动 / 问询。与 auto（模型池）正交 */
    askMode?: ChatAgentAskMode;
    /** 本轮运行时写入，不落盘 */
    resolvedModelId?: string;
    /** 本轮算出的比例（源图吸附 / 原话 / 提问 / 模型默认），不落盘 */
    resolvedRatio?: string;
    mediaType: ChatAgentMediaType;
    modelId?: string;
    /** 「智能」表示不强制写入 ratio */
    ratio?: string;
    resolution?: string;
    /** 视频时长。「智能」表示由 AI 选择；「自适应」与画布节点一致。 */
    duration?: string;
    /** 用户单独锁定了分辨率或时长，即使模型仍由 AI 选择也要沿用。 */
    sizeLocked?: boolean;
    /** 「智能」或未设置时由 AI 选择；与服务商的 auto 档位区分。 */
    quality?: string;
    /** 背景与审核；未设置时沿用模型默认参数。 */
    background?: string;
    moderation?: string;
    geminiImageFormat?: string;
    reasoningEffort?: string;
    platformGroup?: string;
    /** 从画布 Skill 库选中的工作流 Skill id */
    activeSkillId?: string | null;
}

export const CHAT_AGENT_GEN_PREFS_LS_KEY = 'qiaodoumayi_chat_agent_gen_prefs';
export const CHAT_AGENT_VIDEO_PREFS_LS_KEY = 'qiaodoumayi_chat_agent_video_gen_prefs';
export const CHAT_AGENT_MODEL_KEY_MEMORY_LS_KEY = 'qiaodoumayi_chat_agent_model_key_memory';

function readChatAgentModelKeyMemory(): Record<string, string> {
    try {
        const raw = localStorage.getItem(CHAT_AGENT_MODEL_KEY_MEMORY_LS_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
        return parsed as Record<string, string>;
    } catch {
        return {};
    }
}

export function getRememberedChatAgentModelPlatformGroup(modelId: string | undefined): string | undefined {
    const id = String(modelId || '').trim();
    if (!id) return undefined;
    const stored = readChatAgentModelKeyMemory()[id];
    return typeof stored === 'string' && stored.trim() ? stored.trim() : undefined;
}

export function rememberChatAgentModelPlatformGroup(modelId: string | undefined, platformGroup: string | undefined): void {
    const id = String(modelId || '').trim();
    if (!id) return;
    try {
        const memory = readChatAgentModelKeyMemory();
        const group = String(platformGroup || '').trim();
        if (!group) delete memory[id];
        else memory[id] = group;
        localStorage.setItem(CHAT_AGENT_MODEL_KEY_MEMORY_LS_KEY, JSON.stringify(memory));
    } catch {
        /* ignore storage failures */
    }
}

export const CHAT_AGENT_RATIO_OPTIONS = [
    '智能',
    '1:1',
    '16:9',
    '9:16',
    '4:3',
    '3:4',
    '3:2',
    '2:3',
    '5:4',
    '4:5',
    '21:9',
] as const;

/** @deprecated 请用 getChatAgentResolutionOptions(modelId) 与绘画节点 getResolutionsForModel 对齐 */
export const CHAT_AGENT_RESOLUTION_OPTIONS = ['1K', '2K', '4K'] as const;

/** GPT Image 2 官方系：绘画节点走 GptImage2SizeControls，getResolutionsForModel 为空，Agent 面板补 1K/2K/4K */
export const CHAT_AGENT_GPT_IMAGE_2_RESOLUTION_OPTIONS = ['1K', '2K', '4K'] as const;

export function conversationMediaModels(configs: ApiConfig[], media: 'image' | 'video' | 'all'): ApiConfig[] {
    if (!isTauriEnvironment()) return configs;
    const catalog = [
        ...(media !== 'video' ? GEMINI_WEB_IMAGE_MODELS : []),
        ...(media !== 'image' ? GEMINI_WEB_VIDEO_MODELS : []),
        ...FLOW_WEB_MODELS.filter(model => media === 'all' || model.type === (media === 'video' ? 'Video' : 'Image')),
    ];
    const missing = catalog.filter(model => !configs.some(config => config.id === model.id));
    return missing.length ? [...configs, ...missing] : configs;
}

export function conversationImageModels(configs: ApiConfig[], media: 'image' | 'video' = 'image') {
    return conversationMediaModels(configs, media);
}

/** 与绘画节点底栏一致：按当前模型 id 返回可选分辨率 */
export function getChatAgentResolutionOptions(modelId: string | undefined): string[] {
    if (geminiMediaMode(modelId)) return [];
    const fromModel = getResolutionsForModel(modelId);
    if (fromModel.length > 0) return fromModel;
    if (isGptImage2OfficialSizeUiModel(modelId)) {
        return [...CHAT_AGENT_GPT_IMAGE_2_RESOLUTION_OPTIONS];
    }
    return [];
}

/** 「智能」由 Agent 选择比例；Auto 是模型支持的原生自适应，二者独立。 */
export function getChatAgentRatioOptions(modelId: string | undefined, geminiImageFormat?: string): string[] {
    if (geminiVideoMode(modelId)) return GEMINI_WEB_VIDEO_RATIOS;
    if (geminiImageMode(modelId)) return geminiImageSettings({ geminiImageFormat }).ratios;
    const modelRatios = getRatiosForModel(modelId);
    const fallback = CHAT_AGENT_RATIO_OPTIONS.filter((r) => r !== '智能');
    const unique = [...new Set(modelRatios.length > 0 ? modelRatios : fallback)];
    return ['智能', ...unique];
}

export function getChatAgentQualityControls(modelId: string | undefined) {
    return resolveGenQualityControls('gen-image', modelId || '');
}

/** Bot 与 Harness 视频偏好共用画布的分辨率、时长及联动约束。 */
export function getChatAgentVideoOptions(modelId: string | undefined, settings: Pick<ChatAgentGenPrefs, 'resolution' | 'duration'> = {}) {
    if (geminiVideoMode(modelId)) return { durations: [], resolutions: [], showDuration: false, showResolution: false };
    const concrete = (value?: string) => value && value !== '智能' ? value : '';
    const params = modelId ? resolveVideoToolbarParamOptions(modelId, {
        resolution: concrete(settings.resolution), duration: concrete(settings.duration),
    }) : undefined;
    const durations = params?.durationOptions.length ? params.durationOptions : getDurationsForModel(modelId);
    const resolutions = params?.resolutionOptions.length ? params.resolutionOptions : getResolutionsForModel(modelId);
    return {
        durations: ['智能', ...new Set(durations.filter(value => value !== '智能'))],
        resolutions: ['智能', ...new Set(resolutions.filter(value => value !== '智能'))],
        showDuration: params?.showDurationSection ?? true,
        showResolution: params?.showResolutionSection ?? true,
    };
}

const GPT_IMAGE_TRANSPARENT_BACKGROUND_OPTIONS = [
    { value: 'auto', label: '默认' },
    { value: 'transparent', label: '透明底' },
] as const;

const SOON_GPT_IMAGE_BACKGROUND_OPTIONS = [
    { value: 'auto', label: '背景自动' },
    { value: 'opaque', label: '不透明' },
    { value: 'transparent', label: '透明底' },
] as const;

function gptImageProtocolAllowsBackground(modelId: string): boolean {
    const protocol = getCustomModelConfig(modelId)?.customProtocol;
    return !protocol || JSON.stringify(protocol.body ?? '').includes('"$background"');
}

export type ChatAgentImagePolicyControl = {
    field: 'gptImageBackground' | 'nb3Background' | 'seedreamBackground' | 'gptImageModeration';
    options: Array<{ value: string; label: string }>;
    selected: string;
};

export type ChatAgentImagePolicyControls = {
    background?: ChatAgentImagePolicyControl;
    moderation?: ChatAgentImagePolicyControl;
};

/** 画布已有透明底的 GPT / Nano Banana 3 模型，聊天偏好和生图工具共用同一组选项。 */
export function resolveChatAgentImagePolicyControls(
    modelId: string | undefined,
    settings: Record<string, unknown> = {},
): ChatAgentImagePolicyControls {
    const id = String(modelId || '').trim();
    if (!id || !gptImageProtocolAllowsBackground(id)) return {};
    if (isNanoBanana3OfficialModel(id) || isNanoBanana3FalModel(id)) {
        const selected = resolveNanoBanana3FalBackground(settings.nb3Background);
        return {
            background: {
                field: 'nb3Background' as const,
                options: SOON_GPT_IMAGE_BACKGROUND_OPTIONS.map(option => ({ ...option })),
                selected,
            },
        };
    }
    if (id === GPT_IMAGE_26_SOON_MODEL_ID || id === GPT_IMAGE_26_1K_SOON_MODEL_ID || id === GPT_IMAGE_25_1K_SOON_MODEL_ID) {
        const selected = resolveGptImage2Background(settings.gptImageBackground as string | undefined);
        return {
            background: {
                field: 'gptImageBackground' as const,
                options: SOON_GPT_IMAGE_BACKGROUND_OPTIONS.map(option => ({ ...option })),
                selected,
            },
        };
    }
    if (id === 'codex-image' || isGptImageBackgroundUiModel(id)) {
        const selected = resolveGptImage2Background(settings.gptImageBackground as string | undefined);
        return {
            background: {
                field: 'gptImageBackground' as const,
                options: GPT_IMAGE_TRANSPARENT_BACKGROUND_OPTIONS.map(option => ({ ...option })),
                selected: selected === 'opaque' ? 'auto' : selected,
            },
        };
    }
    return {};
}

export function getChatAgentImagePolicySettings(prefs: ChatAgentGenPrefs, modelId = prefs.modelId): Record<string, string> {
    const settings: Record<string, string> = {};
    if (geminiVideoMode(modelId) && prefs.mediaType === 'video') return { reasoningEffort: geminiVideoSettings({ ...prefs }).effort };
    if (prefs.mediaType !== 'image') return settings;
    if (geminiImageMode(modelId)) {
        const { format, effort } = geminiImageSettings({ ...prefs });
        return { geminiImageFormat: format, ...(geminiImageMode(modelId) !== 'auto' && { reasoningEffort: effort }) };
    }
    const controls = resolveChatAgentImagePolicyControls(modelId);
    for (const key of ['background', 'moderation'] as const) {
        const control = controls[key], value = prefs[key];
        if (value && value !== '智能' && control?.options.some(option => option.value === value)) settings[control.field] = value;
    }
    if (settings.gptImageBackground === 'transparent' || settings.nb3Background === 'transparent') settings.gptImageOutputFormat = 'png';
    return settings;
}

/** 用户锁了背景就照做；没锁时告诉模型可以自己传 transparent。 */
export function describeChatAgentBackgroundDirective(prefs: ChatAgentGenPrefs, modelId = prefs.resolvedModelId || prefs.modelId): string {
    if (prefs.mediaType === 'video') return '';
    const control = resolveChatAgentImagePolicyControls(modelId).background;
    if (!control) return '';
    const locked = prefs.background && prefs.background !== '智能'
        ? control.options.find(option => option.value === prefs.background)
        : undefined;
    if (locked) return `背景: ${locked.label}（payload.background 必须为 ${locked.value}）`;
    const values = control.options.map(option => `${option.value}=${option.label}`).join('、');
    return `背景可由你设置：用户要求透明底、透明 PNG 或去背景时，payload.background 填 transparent。可选 ${values}。没有这项要求时不要传 background。`;
}

/** 将比例/分辨率约束到当前模型支持的档位（与分镜图表 clampStoryboardChartImageSettings 同思路） */
export function clampChatAgentGenPrefsFields(
    prefs: ChatAgentGenPrefs,
): Partial<ChatAgentGenPrefs> {
    const patch: Partial<ChatAgentGenPrefs> = {};
    const modelId = prefs.modelId;
    if (!prefs.auto && isFlowWebModel(modelId)) patch.platformGroup = undefined;

    const video = prefs.mediaType === 'video' ? getChatAgentVideoOptions(modelId, prefs) : undefined;
    const resOpts = video?.resolutions || getChatAgentResolutionOptions(modelId);
    const curRes = (prefs.resolution || '').trim();
    const adaptiveRes = resOpts.find(value => value.toLowerCase() === 'auto');
    if (resOpts.length > 0) {
        if (adaptiveRes && /^(auto|自适应)$/i.test(curRes)) {
            if (curRes !== adaptiveRes) patch.resolution = adaptiveRes;
        } else if (!curRes || !resOpts.includes(curRes)) {
            // GPT Image 2 绘画节点默认输出档为 2K
            patch.resolution =
                isGptImage2OfficialSizeUiModel(modelId) && resOpts.includes('2K')
                    ? '2K'
                    : resOpts[0];
        }
    } else if (curRes) {
        patch.resolution = undefined;
    }
    if (video && (!prefs.duration || !video.durations.includes(prefs.duration))) patch.duration = '智能';

    const ratioOpts = getChatAgentRatioOptions(modelId, prefs.geminiImageFormat);
    const curRatio = prefs.ratio || '智能';
    const adaptiveRatio = ratioOpts.find(value => value.toLowerCase() === 'auto');
    if (adaptiveRatio && /^(auto|自适应|智适应)$/i.test(curRatio)) {
        if (curRatio !== adaptiveRatio) patch.ratio = adaptiveRatio;
    } else if (!ratioOpts.includes(curRatio)) {
        patch.ratio = geminiMediaMode(modelId) ? ratioOpts[0] : '智能';
    }

    if (prefs.quality && prefs.quality !== '智能' &&
        (prefs.mediaType !== 'image' || !getChatAgentQualityControls(modelId).options?.some(option => option.value === prefs.quality))) {
        patch.quality = '智能';
    }

    const controls = resolveChatAgentImagePolicyControls(modelId);
    for (const key of ['background', 'moderation'] as const) {
        const value = prefs[key];
        if (!value) continue;
        if (key === 'background' && value === '智能') {
            if (prefs.mediaType !== 'image' || !controls.background) patch.background = undefined;
            continue;
        }
        if (prefs.mediaType !== 'image' || !controls[key]?.options.some(option => option.value === value)) {
            patch[key] = undefined;
        }
    }
    return patch;
}

export function mergeChatAgentGenPrefs(
    prefs: ChatAgentGenPrefs,
    patch: Partial<ChatAgentGenPrefs>,
): ChatAgentGenPrefs {
    const merged = { ...prefs, ...patch };
    merged.askMode = merged.askMode === 'auto' ? 'auto' : 'inquire';
    return { ...merged, ...clampChatAgentGenPrefsFields(merged) };
}

const GEN_PREF_ACTIONS = new Set([
    'create_node',
    'create_gen_image',
    'create_image_series',
    'gen_image',
    'gen_video',
    'update_node',
    'run_generation',
]);

function injectResolvedAutoFields(
    action: string,
    payload: Record<string, unknown>,
    prefs: ChatAgentGenPrefs,
): Record<string, unknown> {
    const modelId = String(prefs.resolvedModelId || '').trim();
    const ratio = String(prefs.resolvedRatio || '').trim();
    if (!modelId && !ratio) return payload;
    const next = { ...payload };
    if (action === 'batch_actions' && Array.isArray(next.actions)) {
        next.actions = next.actions.map((raw) => {
            if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
            const sub = raw as Record<string, unknown>;
            const subAction = String(sub.action || '').trim();
            if (!subAction || subAction === 'batch_actions') return sub;
            const nested =
                sub.payload && typeof sub.payload === 'object' && !Array.isArray(sub.payload)
                    ? { ...(sub.payload as Record<string, unknown>) }
                    : { ...sub };
            delete nested.action;
            return { ...sub, payload: injectResolvedAutoFields(subAction, nested, prefs) };
        });
        return next;
    }
    if (!GEN_PREF_ACTIONS.has(action)) return next;
    return applyResolvedAutoModelSettings(next, prefs);
}

/** Auto 选中的画布模型仍走该模型自己的官方/第三方通道设置（Fal、Key 分组、清晰度）。 */
function applyResolvedAutoModelSettings(
    target: Record<string, unknown>,
    prefs: ChatAgentGenPrefs,
): Record<string, unknown> {
    const modelId = String(prefs.resolvedModelId || target.model || '').trim();
    const ratio = String(prefs.resolvedRatio || target.ratio || '').trim();
    const next = { ...target };
    if (modelId) next.model = modelId;
    if (ratio) next.ratio = ratio;
    if (prefs.platformGroup && prefs.platformGroup !== PLATFORM_GROUP_AUTO) {
        next.platformGroup = prefs.platformGroup;
    }
    if (!modelId) return next;
    Object.assign(next, getChatAgentImagePolicySettings(prefs, modelId));
    if (
        isGptImage2OfficialSizeUiModel(modelId) ||
        isAnyGptImageFalModel(modelId) ||
        isGptImage2TieredChannelModel(modelId)
    ) {
        applyGptImage2AgentPrefsToPayload(next, {
            ...prefs,
            modelId,
            ratio: ratio && ratio !== '智能' ? ratio : prefs.ratio || '智能',
        }, modelId);
    } else if (prefs.resolution) {
        const resOpts = getChatAgentResolutionOptions(modelId);
        if (resOpts.includes(prefs.resolution)) next.resolution = prefs.resolution;
    }
    return next;
}

export const DEFAULT_CHAT_AGENT_GEN_PREFS: ChatAgentGenPrefs = {
    auto: true,
    askMode: 'inquire',
    mediaType: 'image',
    ratio: '智能',
    resolution: '1K',
    platformGroup: PLATFORM_GROUP_AUTO,
};

export function loadChatAgentGenPrefs(): ChatAgentGenPrefs {
    try {
        const raw = localStorage.getItem(CHAT_AGENT_GEN_PREFS_LS_KEY);
        if (!raw) return { ...DEFAULT_CHAT_AGENT_GEN_PREFS };
        const parsed = JSON.parse(raw) as Partial<ChatAgentGenPrefs>;
        return mergeChatAgentGenPrefs(DEFAULT_CHAT_AGENT_GEN_PREFS, {
            ...parsed,
        });
    } catch {
        return { ...DEFAULT_CHAT_AGENT_GEN_PREFS };
    }
}

export function saveChatAgentGenPrefs(prefs: ChatAgentGenPrefs): void {
    try {
        const { resolvedModelId: _omitModel, resolvedRatio: _omitRatio, ...persist } = prefs;
        localStorage.setItem(CHAT_AGENT_GEN_PREFS_LS_KEY, JSON.stringify({
            ...persist,
            askMode: persist.askMode === 'auto' ? 'auto' : 'inquire',
        }));
    } catch {
        /* ignore */
    }
}

const DEFAULT_CHAT_AGENT_VIDEO_PREFS: ChatAgentGenPrefs = {
    auto: true, askMode: 'inquire', mediaType: 'video', ratio: '智能', resolution: '智能', duration: '智能', platformGroup: PLATFORM_GROUP_AUTO,
};

export function loadChatAgentVideoPrefs(): ChatAgentGenPrefs {
    try {
        const raw = localStorage.getItem(CHAT_AGENT_VIDEO_PREFS_LS_KEY);
        return raw ? mergeChatAgentGenPrefs(DEFAULT_CHAT_AGENT_VIDEO_PREFS, { ...JSON.parse(raw), mediaType: 'video' }) : { ...DEFAULT_CHAT_AGENT_VIDEO_PREFS };
    } catch { return { ...DEFAULT_CHAT_AGENT_VIDEO_PREFS }; }
}

export function saveChatAgentVideoPrefs(prefs: ChatAgentGenPrefs): void {
    try {
        const { resolvedModelId: _omitModel, resolvedRatio: _omitRatio, ...persist } = prefs;
        localStorage.setItem(CHAT_AGENT_VIDEO_PREFS_LS_KEY, JSON.stringify({ ...persist, mediaType: 'video', askMode: prefs.askMode === 'auto' ? 'auto' : 'inquire' }));
    } catch { /* ignore */ }
}

export function summarizeChatAgentGenPrefs(prefs: ChatAgentGenPrefs, activeSkillName?: string): string {
    const skillPart = activeSkillName ? `Skill=${activeSkillName}` : '';
    const runPart = prefs.askMode === 'auto' ? '全自动' : '问询';
    if (prefs.auto) {
        return skillPart
            ? `${skillPart} · ${runPart} · 自动选模`
            : `${runPart}（从当前画布可见模型里按任务匹配）`;
    }
    const parts = [
        skillPart,
        prefs.mediaType === 'video' ? '视频' : '图片',
        prefs.modelId ? `模型=${prefs.modelId}` : '',
        `比例=${prefs.ratio && prefs.ratio !== '智能' ? prefs.ratio : '由模型决定'}`,
        prefs.resolution ? `清晰度=${prefs.resolution}` : '',
        prefs.mediaType === 'image' && getChatAgentQualityControls(prefs.modelId).options?.length
            ? `质量=${getChatAgentQualityControls(prefs.modelId).options?.find(option => option.value === prefs.quality)?.label || '由 AI 决定'}` : '',
        prefs.mediaType === 'image' && resolveChatAgentImagePolicyControls(prefs.modelId).background
            ? `背景=${resolveChatAgentImagePolicyControls(prefs.modelId).background?.options.find(option => option.value === prefs.background)?.label || '由 AI 决定'}` : '',
        prefs.platformGroup && prefs.platformGroup !== PLATFORM_GROUP_AUTO
            ? `Key分组=${prefs.platformGroup}`
            : '',
    ].filter(Boolean);
    return parts.join(' · ') || '手动偏好';
}

/** GPT Image 2：写入 gptImage2AspectRatio / gptImage2Resolution 并规范化官方 WxH */
function applyGptImage2AgentPrefsToPayload(
    next: Record<string, unknown>,
    prefs: ChatAgentGenPrefs,
    modelId: string,
): void {
    if (prefs.ratio && prefs.ratio !== '智能') {
        next.gptImage2AspectRatio = normalizeGptImage2AspectRatio(prefs.ratio.replace(/\s/g, ''));
        next.ratio = prefs.ratio;
    }
    if (prefs.resolution) {
        const g2 = normalizeGptImage2Resolution(prefs.resolution.toLowerCase());
        if (g2 === '1k' || g2 === '2k' || g2 === '4k') {
            next.gptImage2Resolution = g2;
            next.resolution = prefs.resolution;
        }
    } else if (prefs.ratio && prefs.ratio !== '智能') {
        next.gptImage2Resolution = '2k';
        next.resolution = '2K';
    }
    if (isGptImage2TieredChannelModel(modelId)) {
        normalizeGptImage2AllNodeSettings(next);
    } else if (isAnyGptImageFalModel(modelId)) {
        normalizeAnyGptImageFalNodeSettings(modelId, next);
    } else {
        normalizeGptImage2NodeSettings(next);
    }
}

/** 将偏好中的 resolution/ratio 映射到节点 settings（含 GPT Image 2 的 gptImage2Resolution） */
export function mapAgentPrefsFieldsToNodePayload(
    payload: Record<string, unknown>,
    prefs: ChatAgentGenPrefs,
): Record<string, unknown> {
    if (
        payload._recipeExactSettings === true ||
        (payload.settings && typeof payload.settings === 'object' &&
            (payload.settings as Record<string, unknown>)._recipeExactSettings === true)
    ) return payload;
    if (prefs.auto) {
        return injectResolvedAutoFields('create_node', payload, prefs);
    }
    const next = { ...payload };
    next._agentExplicitGenPrefs = true;
    const modelId = String(next.model || prefs.modelId || '').trim();

    if (prefs.modelId) next.model = prefs.modelId;

    const isGptImage2Ui = isGptImage2OfficialSizeUiModel(modelId || prefs.modelId);

    if (isGptImage2Ui) {
        applyGptImage2AgentPrefsToPayload(next, prefs, modelId || String(prefs.modelId || ''));
    } else {
        if (prefs.ratio && prefs.ratio !== '智能') {
            next.ratio = prefs.ratio;
        }
        if (prefs.resolution) {
            const resOpts = getChatAgentResolutionOptions(modelId || prefs.modelId);
            if (resOpts.length > 0 && resOpts.includes(prefs.resolution)) {
                next.resolution = prefs.resolution;
            }
        }
    }

    if (prefs.platformGroup && prefs.platformGroup !== PLATFORM_GROUP_AUTO) {
        next.platformGroup = prefs.platformGroup;
    }
    if (prefs.mediaType === 'image') {
        const quality = getChatAgentQualityControls(String(next.model || ''));
        if (quality.options?.some(option => option.value === prefs.quality)) next[quality.field] = prefs.quality;
    }
    Object.assign(next, getChatAgentImagePolicySettings(prefs, String(next.model || '')));
    return next;
}

/** 将用户生成偏好合并进 action payload；auto=false 时强制覆盖 ratio/model 等 */
export function applyChatAgentGenPrefsToPayload(
    action: string,
    payload: Record<string, unknown>,
    prefs: ChatAgentGenPrefs,
): Record<string, unknown> {
    if (
        payload._recipeExactSettings === true ||
        (payload.settings && typeof payload.settings === 'object' &&
            (payload.settings as Record<string, unknown>)._recipeExactSettings === true)
    ) return payload;
    if (prefs.auto) {
        return injectResolvedAutoFields(action, payload, prefs);
    }

    const next = { ...payload };
    if (action === 'batch_actions' && Array.isArray(next.actions)) {
        next.actions = next.actions.map((raw) => {
            if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
            const sub = raw as Record<string, unknown>;
            const subAction = String(sub.action || '').trim();
            if (!subAction || subAction === 'batch_actions') return sub;
            const nested =
                sub.payload && typeof sub.payload === 'object' && !Array.isArray(sub.payload)
                    ? { ...(sub.payload as Record<string, unknown>) }
                    : { ...sub };
            delete nested.action;
            const applied = applyChatAgentGenPrefsToPayload(subAction, nested, prefs);
            return { ...sub, payload: applied };
        });
        return next;
    }

    const genActions = new Set([
        'create_node',
        'create_gen_image',
        'create_image_series',
        'gen_image',
        'gen_video',
        'update_node',
        'run_generation',
    ]);
    if (!genActions.has(action)) return next;

    const nodeType = String(next.type || '').trim();
    const isVideoNode = nodeType === 'gen-video' || prefs.mediaType === 'video';
    const isImageNode =
        !isVideoNode &&
        (nodeType === 'gen-image' ||
            nodeType === '' ||
            action === 'create_image_series' ||
            action === 'create_gen_image' ||
            action === 'run_generation' ||
            action === 'update_node');

    if (isImageNode || isVideoNode || action === 'run_generation' || action === 'update_node') {
        return mapAgentPrefsFieldsToNodePayload(next, prefs);
    }

    if (action === 'create_image_series' && Array.isArray(next.prompts)) {
        return mapAgentPrefsFieldsToNodePayload(next, prefs);
    }

    return next;
}

/** 把生成偏好写进节点 settings，避免 item 覆盖或模型记忆把 3:4/2K 打回自适应 */
export function mergeChatAgentGenPrefsIntoSettings(
    settings: Record<string, unknown>,
    prefs: ChatAgentGenPrefs,
): Record<string, unknown> {
    if (settings._recipeExactSettings === true) return settings;
    if (prefs.auto) {
        const modelId = String(prefs.resolvedModelId || '').trim();
        const ratio = String(prefs.resolvedRatio || '').trim();
        if (!modelId && !ratio) return settings;
        return applyResolvedAutoModelSettings(settings, prefs);
    }
    const mapped = mapAgentPrefsFieldsToNodePayload(
        {
            ...settings,
            model: settings.model,
            ratio: settings.ratio,
            resolution: settings.resolution,
        },
        prefs,
    );
    const next = { ...settings, ...mapped };
    delete next.nodeId;
    delete next.prompt;
    delete next.type;
    return next;
}

/** run_generation 前同步到目标节点的偏好字段 */
export function buildChatAgentNodePrefsPatch(
    nodeId: string,
    prefs: ChatAgentGenPrefs,
): Record<string, unknown> | null {
    if (!nodeId.trim()) return null;
    if (prefs.auto) {
        const modelId = String(prefs.resolvedModelId || '').trim();
        const ratio = String(prefs.resolvedRatio || '').trim();
        if (!modelId && !ratio) return null;
        const patch = applyResolvedAutoModelSettings({ nodeId }, prefs);
        return Object.keys(patch).length > 1 ? patch : null;
    }
    const patch = mapAgentPrefsFieldsToNodePayload({ nodeId }, prefs);
    return Object.keys(patch).length > 1 ? patch : null;
}
