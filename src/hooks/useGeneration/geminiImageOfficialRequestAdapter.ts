import { getOfficialImageConfig } from '../../config/officialImageModels';
import {
    googleImageOfficialSupportsImageSearch,
    googleImageOfficialSupportsThinking,
    googleImageOfficialSupportsVideoInput,
    googleImageOfficialSupportsWebSearch,
    isNanoBanana3OfficialModel,
    normalizeGoogleOfficialBaseUrl,
} from '../../config/googleOfficialModels';
import { isGeminiImageOfficialModel } from '../../config/api.constants';

export const GEMINI_IMAGE_OFFICIAL_DEFAULT_MODEL = 'gemini-3.1-flash-image';
export const GEMINI_IMAGE_OFFICIAL_MAX_REFERENCE_IMAGES = 14;
export const GEMINI_25_FLASH_IMAGE_OFFICIAL_MODEL_ID = 'gemini-2.5-flash-image-official';

export type GeminiImageOfficialThinkingLevel = 'MINIMAL' | 'MEDIUM' | 'HIGH';
export type GeminiImageOfficialBackground = 'AUTO' | 'TRANSPARENT' | 'OPAQUE';
export type GeminiImageOfficialTask = 'UPSCALE' | 'SVG_LAYERING';

export type GeminiImageOfficialInlineDataPart = {
    inline_data: { mime_type: string; data: string };
    imageMetadata?: { referenceType: 'BASE_IMAGE' | 'MASK' };
};

export type GeminiImageOfficialFileDataPart = {
    file_data: { file_uri: string; mime_type?: string };
    video_metadata?: { fps?: number };
};

export type GeminiImageOfficialContentPart =
    | { text: string }
    | GeminiImageOfficialInlineDataPart
    | GeminiImageOfficialFileDataPart;

export type GeminiImageOfficialRequestPlan = {
    endpoint: string;
    model: string;
    aspectRatio?: string;
    imageSize: string;
    includeImageSize: boolean;
    maxRefs: number;
    background?: GeminiImageOfficialBackground;
    thinkingLevel?: GeminiImageOfficialThinkingLevel;
    task?: GeminiImageOfficialTask;
    enableWebSearch?: boolean;
    enableImageSearch?: boolean;
    supportsVideoInput?: boolean;
    supportsHardMask?: boolean;
};

export function resolveGeminiImageOfficialAspectRatio(ratio: string): string | undefined {
    return !ratio || ratio === 'Auto' ? undefined : ratio;
}

/** 官方 imageSize：512 | 1K | 2K | 4K | 8K。Auto / 未选默认 2K。 */
export function resolveGeminiImageOfficialImageSize(resolution: string): string {
    if (resolution === '8K') return '8K';
    if (resolution === '4K') return '4K';
    if (resolution === '2K') return '2K';
    if (resolution === '1K') return '1K';
    if (resolution === '512px') return '512';
    return '2K';
}

export function resolveGeminiImageOfficialUpscaleSize(resolution: string): '2K' | '4K' | '8K' {
    if (resolution === '8K') return '8K';
    if (resolution === '4K') return '4K';
    return '2K';
}

export function shouldOmitGeminiImageOfficialImageSize(currentModel: string): boolean {
    return currentModel === GEMINI_25_FLASH_IMAGE_OFFICIAL_MODEL_ID;
}

export function resolveGeminiImageOfficialBackground(
    raw: unknown,
): GeminiImageOfficialBackground | undefined {
    const v = String(raw ?? '').trim().toLowerCase();
    if (v === 'transparent') return 'TRANSPARENT';
    if (v === 'opaque') return 'OPAQUE';
    if (v === 'auto') return 'AUTO';
    return undefined;
}

export function resolveGeminiImageOfficialThinkingLevel(
    raw: unknown,
): GeminiImageOfficialThinkingLevel | undefined {
    const v = String(raw ?? '').trim().toLowerCase();
    if (v === 'minimal' || v === 'low') return 'MINIMAL';
    if (v === 'medium') return 'MEDIUM';
    if (v === 'high' || v === 'xhigh' || v === 'max') return 'HIGH';
    return undefined;
}

/**
 * 图生：按 maxRefs 截参考条。文生不选图。不读节点、不上传。
 */
export function pickGeminiImageOfficialSourceImages(params: {
    hasReferenceImage: boolean;
    refImages: string[];
    maxRefs: number;
}): string[] {
    if (!params.hasReferenceImage || params.refImages.length === 0) return [];
    return params.refImages.slice(0, params.maxRefs);
}

/** 把 data URL 拆成官方 inline_data。blob 读取仍由装配层完成。 */
export function toGeminiImageOfficialInlineData(
    dataUrl: string,
    referenceType?: 'BASE_IMAGE' | 'MASK',
): GeminiImageOfficialInlineDataPart {
    const commaIdx = dataUrl.indexOf(',');
    const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1).trim() : dataUrl;
    let mimeType = 'image/png';
    if (dataUrl.startsWith('data:')) {
        const match = dataUrl.match(/data:([^;]+)/);
        if (match) mimeType = match[1];
    }
    return referenceType
        ? { inline_data: { mime_type: mimeType, data: b64 }, imageMetadata: { referenceType } }
        : { inline_data: { mime_type: mimeType, data: b64 } };
}

/**
 * 谷歌 Gemini 官方 generateContent 出图。
 */
export function planGeminiImageOfficialRequest(params: {
    currentModel: string;
    baseUrl: string;
    modelName?: string;
    ratio: string;
    resolution: string;
    settings?: Record<string, unknown> | null;
    hasReferenceImage?: boolean;
}): GeminiImageOfficialRequestPlan | null {
    if (!isGeminiImageOfficialModel(params.currentModel)) return null;
    const config = getOfficialImageConfig(params.currentModel);
    const model = params.modelName || config?.modelName || GEMINI_IMAGE_OFFICIAL_DEFAULT_MODEL;
    const settings = params.settings || undefined;
    const isNb3 = isNanoBanana3OfficialModel(params.currentModel);

    let task: GeminiImageOfficialTask | undefined;
    if (isNb3 && settings) {
        if (settings.nb3OfficialTask === 'upscale' && params.hasReferenceImage) {
            task = 'UPSCALE';
        } else if (Boolean(settings.nb3SvgLayering)) {
            task = 'SVG_LAYERING';
        }
    }

    const validResolution = config?.resolutions?.includes(params.resolution) ? params.resolution : 'Auto';
    const imageSize =
        params.currentModel === 'gemini-3.1-flash-lite-image-official'
            ? '1K'
            : task === 'UPSCALE'
              ? resolveGeminiImageOfficialUpscaleSize(validResolution)
              : resolveGeminiImageOfficialImageSize(validResolution);

    const rawBackground =
        settings?.nb3Background !== undefined
            ? settings.nb3Background
            : settings?.gptImageBackground === 'transparent'
              ? 'transparent'
              : undefined;
    const background =
        isNb3 && !task && rawBackground !== undefined
            ? resolveGeminiImageOfficialBackground(rawBackground)
            : undefined;

    const rawThinking = settings?.nb3ThinkingLevel ?? settings?.reasoningEffort;
    const thinkingLevel =
        googleImageOfficialSupportsThinking(params.currentModel) && rawThinking !== undefined
            ? resolveGeminiImageOfficialThinkingLevel(rawThinking)
            : undefined;

    const enableWebSearch =
        googleImageOfficialSupportsWebSearch(params.currentModel) && !task
            ? Boolean(settings?.falEnableWebSearch || settings?.googleEnableWebSearch)
            : false;
    const enableImageSearch =
        googleImageOfficialSupportsImageSearch(params.currentModel) && !task
            ? Boolean(settings?.nb3EnableImageSearch)
            : false;

    return {
        endpoint: `${normalizeGoogleOfficialBaseUrl(params.baseUrl)}/v1beta/models/${model}:generateContent`,
        model,
        aspectRatio:
            task === 'UPSCALE'
                ? undefined
                : resolveGeminiImageOfficialAspectRatio(config?.ratios?.includes(params.ratio) ? params.ratio : 'Auto'),
        imageSize,
        includeImageSize: !shouldOmitGeminiImageOfficialImageSize(params.currentModel),
        maxRefs:
            params.currentModel === GEMINI_25_FLASH_IMAGE_OFFICIAL_MODEL_ID
                ? 3
                : GEMINI_IMAGE_OFFICIAL_MAX_REFERENCE_IMAGES,
        ...(background && background !== 'AUTO' ? { background } : {}),
        ...(thinkingLevel ? { thinkingLevel } : {}),
        ...(task ? { task } : {}),
        ...(enableWebSearch ? { enableWebSearch: true } : {}),
        ...(enableImageSearch ? { enableImageSearch: true } : {}),
        supportsVideoInput: googleImageOfficialSupportsVideoInput(params.currentModel),
        supportsHardMask: isNb3,
    };
}

/** 仅 camelCase imageConfig，避免与 aspect_ratio 混发触发 oneof。 */
export function buildGeminiImageOfficialPayload(params: {
    prompt: string;
    aspectRatio?: string;
    imageSize: string;
    includeImageSize: boolean;
    inlineDataParts?: GeminiImageOfficialInlineDataPart[];
    videoParts?: GeminiImageOfficialContentPart[];
    maskPart?: GeminiImageOfficialInlineDataPart;
    background?: GeminiImageOfficialBackground;
    thinkingLevel?: GeminiImageOfficialThinkingLevel;
    task?: GeminiImageOfficialTask;
    enableWebSearch?: boolean;
    enableImageSearch?: boolean;
}): Record<string, unknown> {
    const isUpscale = params.task === 'UPSCALE' && (params.inlineDataParts?.length ?? 0) > 0;
    let parts: GeminiImageOfficialContentPart[];

    if (isUpscale) {
        parts = [...(params.inlineDataParts || [])];
    } else if (params.maskPart && params.inlineDataParts && params.inlineDataParts.length > 0) {
        const [firstImage, ...restImages] = params.inlineDataParts;
        const basePart: GeminiImageOfficialInlineDataPart = {
            inline_data: firstImage.inline_data,
            imageMetadata: { referenceType: 'BASE_IMAGE' },
        };
        const hardMaskPart: GeminiImageOfficialInlineDataPart = {
            inline_data: params.maskPart.inline_data,
            imageMetadata: { referenceType: 'MASK' },
        };
        parts = [
            basePart,
            hardMaskPart,
            ...restImages,
            ...(params.videoParts || []),
            { text: params.prompt },
        ];
    } else {
        parts = [
            ...(params.videoParts || []),
            { text: params.prompt },
            ...(params.inlineDataParts || []),
        ];
    }

    const imageConfig: Record<string, unknown> = {};
    if (params.task) {
        imageConfig.task = params.task;
    }
    if (params.aspectRatio !== undefined && !isUpscale) {
        imageConfig.aspectRatio = params.aspectRatio;
    } else if (!params.task && !params.background) {
        imageConfig.aspectRatio = params.aspectRatio;
    }
    if (params.includeImageSize) {
        imageConfig.imageSize = params.imageSize;
    }
    if (params.background && params.background !== 'AUTO' && !params.task) {
        imageConfig.background = params.background;
    }

    const generationConfig: Record<string, unknown> = {
        responseModalities: isUpscale ? ['IMAGE'] : ['TEXT', 'IMAGE'],
        imageConfig,
    };
    if (params.thinkingLevel && !isUpscale) {
        generationConfig.thinkingConfig = {
            thinkingLevel: params.thinkingLevel,
        };
    }

    const payload: Record<string, unknown> = {
        contents: [{ role: 'user', parts }],
        generationConfig,
    };

    if ((params.enableWebSearch || params.enableImageSearch) && !isUpscale && params.task !== 'SVG_LAYERING') {
        payload.tools = [
            params.enableImageSearch
                ? { google_search: { searchTypes: { webSearch: {}, imageSearch: {} } } }
                : { google_search: {} },
        ];
    }

    return payload;
}

export type ExtractedGeminiImageOfficialOutput = {
    imageDataUrls: string[];
    svgDataUrl?: string;
    primaryIndex: number;
};

/**
 * 解析 Gemini 官方 generateContent 返回的图像与分层 SVG：
 * 1. 自动过滤 thought: true 的思考草稿图（若全部都是 thought 图则兜底保留最后一张）。
 * 2. 拆分 image/svg+xml（分层 SVG 源文件）与光栅图像（PNG / JPEG / WebP）。
 * 3. 多图层输出（如图层分解 layer_0..N）保持原始顺序，主图展示首张合成/背景或单图结果。
 */
export function extractGeminiImageOfficialOutput(
    result: unknown,
    opts?: { preserveLayerOrder?: boolean },
): ExtractedGeminiImageOfficialOutput {
    const candidates = (result as { candidates?: Array<{ content?: { parts?: Array<Record<string, unknown>> } }> } | null)?.candidates;
    if (!Array.isArray(candidates) || candidates.length === 0) {
        return { imageDataUrls: [], primaryIndex: 0 };
    }
    const rawParts = candidates[0]?.content?.parts;
    if (!Array.isArray(rawParts) || rawParts.length === 0) {
        return { imageDataUrls: [], primaryIndex: 0 };
    }

    const finalRasterUrls: string[] = [];
    const thoughtRasterUrls: string[] = [];
    let svgDataUrl: string | undefined;

    for (const part of rawParts) {
        if (!part || typeof part !== 'object') continue;
        const isThought = Boolean(part.thought);
        const inline = (part.inline_data ?? part.inlineData) as
            | { data?: string; mime_type?: string; mimeType?: string }
            | undefined;
        if (!inline || typeof inline.data !== 'string' || !inline.data.trim()) continue;
        const mime = String(inline.mime_type ?? inline.mimeType ?? 'image/png').trim() || 'image/png';
        const dataUrl = `data:${mime};base64,${inline.data.trim()}`;
        if (!isThought && mime.toLowerCase().includes('svg')) {
            svgDataUrl = dataUrl;
            continue;
        }
        if (isThought) {
            thoughtRasterUrls.push(dataUrl);
        } else {
            finalRasterUrls.push(dataUrl);
        }
    }

    const imageDataUrls =
        finalRasterUrls.length > 0
            ? finalRasterUrls
            : thoughtRasterUrls.length > 0
              ? [thoughtRasterUrls[thoughtRasterUrls.length - 1]]
              : [];

    const primaryIndex =
        imageDataUrls.length <= 1
            ? 0
            : opts?.preserveLayerOrder
              ? 0
              : imageDataUrls.length - 1;

    return {
        imageDataUrls,
        ...(svgDataUrl ? { svgDataUrl } : {}),
        primaryIndex,
    };
}
