import {
    isGemini31FlashImageFalModel,
    isGemini31FlashLiteImageFalModel,
    isGeminiNanoBanana21FalModel,
    isGeminiNanoBanana3Model,
    isNanoBanana3FalModel,
    isGemini31FlashLiteImageModel,
    isGeminiImageOfficialModel,
    isGoogleOfficialModel,
    isGrsaiModel,
    isMuseImageFalModel,
    isMaiImage25ProFalModel,
    isFibo2GenerateFalModel,
    isGrokImagineImage20FalModel,
    isGrokImagineImageFalModel,
    isQwenImage3FalModel,
    isMiniMaxH3ImageFalModel,
    isKlingV4ImageFalModel,
    isKlingV4LongImageFalModel,
    isZImageTurboFalModel,
    isMossImageFalModel,
    isSeedream50LiteFalModel,
    isSeedream50ProFalModel,
    isSeedream55FalModel,
    isNanoBanana2FalModel,
    isNanoBananaFalModel,
} from '../../config/api.constants';

export const BANANA_LIKE_HD_MODEL = 'nano-banana-hd';
export const BANANA_LIKE_EMPTY_PROMPT = 'enhance';

export type BananaLikeRequestPlan = {
    endpoint: string;
    useMultipart: boolean;
    useAsyncMode: boolean;
    model: string;
    aspectRatio?: string;
};

/**
 * Comfly 基础 Banana / 含 banana|edit|qwen 的兜底出图。
 * 不含 Fal Pro/Flash/基础、Muse、MAI Image、Banana 2、Qwen Image Edit、Grsai。
 */
export function isBananaLikeComflyModel(modelId: string | undefined): boolean {
    const id = String(modelId || '');
    if (!id) return false;
    if (
        isGoogleOfficialModel(id) ||
        isGeminiImageOfficialModel(id) ||
        isNanoBananaFalModel(id) ||
        isNanoBanana2FalModel(id) ||
        isGemini31FlashImageFalModel(id) ||
        isGemini31FlashLiteImageFalModel(id) ||
        isGeminiNanoBanana21FalModel(id) ||
        isNanoBanana3FalModel(id) ||
        isMuseImageFalModel(id) ||
        isMaiImage25ProFalModel(id) ||
        isFibo2GenerateFalModel(id) ||
        isGrokImagineImageFalModel(id) ||
        isGrokImagineImage20FalModel(id) ||
        isQwenImage3FalModel(id) ||
        isMiniMaxH3ImageFalModel(id) ||
        isKlingV4ImageFalModel(id) ||
        isKlingV4LongImageFalModel(id) ||
        isZImageTurboFalModel(id) ||
        isMossImageFalModel(id) ||
        isSeedream50LiteFalModel(id) ||
        isSeedream50ProFalModel(id) ||
        isSeedream55FalModel(id) ||
        isGrsaiModel(id)
    ) {
        return false;
    }
    if (
        id.includes('nano-banana-2') ||
        isGeminiNanoBanana3Model(id) ||
        id.includes('gemini-3.1-flash-image-preview') ||
        isGemini31FlashLiteImageModel(id) ||
        id.includes('qwen-image-edit') ||
        id.includes('qwen-image-3')
    ) {
        return false;
    }
    return id.includes('banana') || id.includes('edit') || id.includes('qwen');
}

/**
 * 图生：取整条参考条。文生不选图。不读节点、不上传。
 * 不与 Fal Banana / Qwen Image Edit 混用。
 */
export function pickBananaLikeSourceImages(params: {
    hasReferenceImage: boolean;
    refImages: string[];
}): string[] {
    if (!params.hasReferenceImage || params.refImages.length === 0) return [];
    return params.refImages.slice();
}

export function resolveBananaLikeApiModel(params: {
    currentModel: string;
    modelName?: string;
    resolution: string;
}): string {
    if (params.resolution === 'HD') return BANANA_LIKE_HD_MODEL;
    return params.modelName || params.currentModel;
}

/**
 * 基础 Nano Banana `/v1/images/generations|edits`。
 * 不写节点、不调用公开生成入口。不发分辨率档位字段，避免网关拼成 2K 模型名。
 */
export function planBananaLikeRequest(params: {
    currentModel: string;
    baseUrl: string;
    modelName?: string;
    ratio: string;
    resolution: string;
    useAsyncMode: boolean;
    hasReferenceImage: boolean;
    useOssJson: boolean;
}): BananaLikeRequestPlan | null {
    if (!isBananaLikeComflyModel(params.currentModel)) return null;
    const asyncParam = params.useAsyncMode ? '?async=true' : '';
    const useMultipart = Boolean(params.hasReferenceImage && !params.useOssJson);
    return {
        endpoint: `${params.baseUrl}/v1/images/${useMultipart ? 'edits' : 'generations'}${asyncParam}`,
        useMultipart,
        useAsyncMode: params.useAsyncMode,
        model: resolveBananaLikeApiModel(params),
        aspectRatio: params.ratio !== 'Auto' ? params.ratio : undefined,
    };
}

/** 文生图 JSON。不发 n。分镜 JSON 仍由装配层 Object.assign。 */
export function buildBananaLikeT2iPayload(params: {
    model: string;
    prompt: string;
    aspectRatio?: string;
}): Record<string, unknown> {
    return {
        model: params.model,
        prompt: params.prompt,
        response_format: 'url',
        ...(params.aspectRatio ? { aspect_ratio: params.aspectRatio } : {}),
    };
}

/** 全局 OSS 直链 JSON。n:1；空提示词回落 enhance。image 仍由装配层写入。 */
export function buildBananaLikeOssPayload(params: {
    model: string;
    prompt: string;
    aspectRatio?: string;
    image: string | string[];
}): Record<string, unknown> {
    return {
        model: params.model,
        prompt: params.prompt || BANANA_LIKE_EMPTY_PROMPT,
        n: 1,
        response_format: 'url',
        ...(params.aspectRatio ? { aspect_ratio: params.aspectRatio } : {}),
        image: params.image,
    };
}

/**
 * 仅组 edits 文本字段。参考图 / 蒙版 / 导演相机仍由装配层处理。
 * 不返回 FormData。
 */
export function buildBananaLikeFormFields(params: {
    model: string;
    prompt: string;
    aspectRatio?: string;
}): Record<string, string> {
    const fields: Record<string, string> = {
        model: params.model,
        prompt: params.prompt || BANANA_LIKE_EMPTY_PROMPT,
        n: '1',
        response_format: 'url',
    };
    if (params.aspectRatio) fields.aspect_ratio = params.aspectRatio;
    return fields;
}
