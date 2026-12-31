import type { ApiConfig } from '../config/api.types';
import { FLOW_WEB_MODELS } from '../config/flowWebModels';
import { workspaceBrowserBridge } from '../app/workspaceBrowser/workspaceBrowserBridge';
import { apiConfigManager } from '../config/api.manager';
import { resolveModelTemplateId } from '../config/customModelTemplates';
import {
    GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
    isSeedreamModel,
} from '../config/api.constants';
import {
    GOOGLE_OFFICIAL_IMAGE_CONFIGS,
    isGoogleImageOfficialModel,
} from '../config/googleOfficialModels';
import { isJimengCliImageModel, JIMENG_CLI_IMAGE_MODEL_IDS } from './jimengCliUrl';
import { getJimengCanvasModel } from './jimengCanvasModels';

/** 智能扩图 / 橡皮工具：Comfly 默认可见绘画模型 */
export const PAINT_TOOL_BASE_MODEL_IDS = [
    'nano-banana',
    'nano-banana-2',
    'gemini-3.1-flash-image-preview',
    'gemini-nano-banana-2.1',
    'gemini-nano-banana-3',
    'gemini-3.1-flash-lite-image',
    'gpt-image',
    'gpt-image-1.5',
    'gpt-image-2',
    'gpt-image-2.5-sunburst',
    'gpt-image-2.5-flare',
    'gpt-image-2.6-sunburst',
    'gpt-image-2.6-flare',
    'gpt-image-2-all',
] as const;

/** 智能扩图 / 橡皮工具：Google 官方图像模型 */
export const PAINT_TOOL_GOOGLE_OFFICIAL_MODEL_IDS = GOOGLE_OFFICIAL_IMAGE_CONFIGS.map((c) => c.id);

/** 智能扩图 / 橡皮工具：Fal 渠道（默认显示） */
export const PAINT_TOOL_FAL_MODEL_IDS = [
    'nano-banana-fal',
    'gemini-nano-banana-2.1-fal',
    'nano-banana-3-fal',
    'gemini-3.1-flash-image-preview-fal',
    'gemini-3.1-flash-lite-image-fal',
    'nano-banana-2-fal',
    'gpt-image-2-fal',
    'gpt-image-2.5-sunburst-fal',
    'gpt-image-2.5-flare-fal',
    'gpt-image-2.6-sunburst-fal',
    'gpt-image-2.6-flare-fal',
    'muse-image-fal',
    'mai-image-2.5-pro-fal',
    'grok-imagine-image-fal',
    'grok-imagine-image-quality-fal',
    'grok-imagine-image-2.0-fal',
    'seedream-5.0-lite-fal',
    'seedream-5.0-pro-fal',
    'seedream-5.0-pro-us-fal',
    'seedream-5.5-fal',
    'minimax-h3-image-fal',
] as const;

/** 智能扩图：即梦 Seedream 官方 + 第三方 API（不走蒙版，走原图 + 画框尺寸） */
export const PAINT_TOOL_JIMENG_API_MODEL_IDS = [
    'seedream-5.0-pro',
    'seedream-5.0-pro-api',
    'seedream-5.5-api',
    'seedream-5.0-api',
    'seedream-4.5',
    'seedream-4.5-api',
    'seedream-4.0',
    'seedream-4.0-api',
] as const;

/** 智能扩图：即梦 CLI 绘画模型 */
export const PAINT_TOOL_JIMENG_CLI_MODEL_IDS = JIMENG_CLI_IMAGE_MODEL_IDS.filter(id => !getJimengCanvasModel(id));

/** Nano Banana 2 / Lite 在部分配置卡上用 Gemini Flash Image id，不属于 Gemini 官款 */
const EDIT_IMAGE_GEMINI_BANANA_IDS = new Set([
    'gemini-3.1-flash-image-preview',
    'gemini-nano-banana-2.1',
    'gemini-nano-banana-2.1-fal',
    'gemini-nano-banana-3',
    'nano-banana-3-fal',
    'gemini-3.1-flash-image-preview-fal',
    GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
    'gemini-3.1-flash-lite-image-fal',
]);

export type ExpandToolImageConfigListFlags = {
    /** 扩图下拉加入即梦 CLI / Seedream API；橡皮工具保持原白名单 */
    includeJimengNative?: boolean;
};

/** 即梦原生扩图：原图 + 输出尺寸 / 四边比例，不发蒙版 */
export function isJimengNativeExpandModel(modelId: string | undefined | null): boolean {
    if (getJimengCanvasModel(modelId)) return false;
    const id = String(modelId || '').trim();
    if (!id) return false;
    if (isJimengCliImageModel(id)) return false;
    return isSeedreamModel(id);
}

/** 改图仅保留即梦 / GPT Image / Nano Banana / Muse-Image / MAI Image / Grok Imagine 2.0 Fal（含 Fal、CLI） */
export function isEditImageFamilyModelId(id: string | undefined | null): boolean {
    const s = String(id || '').trim().toLowerCase();
    if (!s) return false;
    if (s.includes('nano-banana')) return true;
    if (isGoogleImageOfficialModel(s)) return true;
    if (s.includes('gpt-image')) return true;
    if (s.includes('muse-image')) return true;
    if (s.includes('mai-image')) return true;
    if (s === 'grok-imagine-image-fal' || s === 'grok-imagine-image-quality-fal' || s === 'grok-imagine-image-2.0-fal') return true;
    if (s.includes('seedream')) return true;
    if (isJimengCliImageModel(s)) return true;
    return EDIT_IMAGE_GEMINI_BANANA_IDS.has(s);
}

/** 扩图白名单要从完整配置里取：画布下拉可能因「不常用」已经裁掉即梦 CLI */
function mergeExpandImageSources(imageConfigs: ApiConfig[]): ApiConfig[] {
    const byId = new Map<string, ApiConfig>();
    const add = (list: ApiConfig[]) => {
        for (const config of list) {
            if (config?.type === 'Image' && config.id && !byId.has(config.id)) {
                byId.set(config.id, config);
            }
        }
    };
    add(Array.isArray(imageConfigs) ? imageConfigs : []);
    try {
        add(apiConfigManager.getConfigs());
    } catch {
        /* 测试 / 启动早期没有管理器 */
    }
    return [...byId.values()];
}

/**
 * 智能扩图 / 绘画节点橡皮：白名单模型（Comfly + Fal + 可选即梦）。
 */
export function buildExpandToolImageConfigList(
    imageConfigs: ApiConfig[],
    flagsOrLegacy?: ExpandToolImageConfigListFlags | boolean,
    maybeFlags?: ExpandToolImageConfigListFlags,
): ApiConfig[] {
    const flags: ExpandToolImageConfigListFlags =
        typeof flagsOrLegacy === 'boolean' ? (maybeFlags ?? {}) : (flagsOrLegacy ?? {});
    const allImage = mergeExpandImageSources(imageConfigs);
    const includeJimeng = flags.includeJimengNative === true;
    const idGroups: readonly string[] = [
        ...allImage.filter((c) => c.localComfy && c.localComfy.model !== 'h3' && c.localComfy.model !== 'moss-image' && c.enabled !== false).map((c) => c.id),
        ...PAINT_TOOL_BASE_MODEL_IDS,
        ...PAINT_TOOL_GOOGLE_OFFICIAL_MODEL_IDS,
        ...PAINT_TOOL_FAL_MODEL_IDS,
        ...(includeJimeng ? PAINT_TOOL_JIMENG_API_MODEL_IDS : []),
        ...(includeJimeng ? PAINT_TOOL_JIMENG_CLI_MODEL_IDS : []),
    ];
    return idGroups
        .map((id) => allImage.find((c) => c.id === id))
        .filter(Boolean) as ApiConfig[];
}

/**
 * 画布和工具改图模型列表：内置家族、自定义请求模板及带参考图映射的 HTTP 模型。
 */
export function buildEditImageConfigList(
    imageConfigs: ApiConfig[],
    _legacyUnused?: boolean,
): ApiConfig[] {
    return withFlowEditImageModels(
        imageConfigs.filter((c) => {
            if (c.type !== 'Image' || c.enabled === false) return false;
            if (c.localComfy) return c.localComfy.model !== 'h3' && c.localComfy.model !== 'moss-image';
            if (c.customProtocol) return /"\$(images|imageParts|firstImage|lastImage)"/.test(JSON.stringify(c.customProtocol.body));
            return isEditImageFamilyModelId(resolveModelTemplateId(c, c.id));
        }),
    );
}

/** 桌面版：工具改图列表也带上内置浏览器里已登录 Flow 账号的图片模型（后台标签执行，无需 Key）。 */
export function withFlowEditImageModels(list: ApiConfig[]): ApiConfig[] {
    if (!workspaceBrowserBridge.native) return list;
    const flow = FLOW_WEB_MODELS.filter((m) => m.type === 'Image' && !list.some((c) => c.id === m.id));
    return flow.length ? [...list, ...flow] : list;
}
