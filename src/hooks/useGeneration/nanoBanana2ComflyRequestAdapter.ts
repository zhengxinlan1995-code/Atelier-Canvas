import {
    GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL,
    GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
    GEMINI_NANO_BANANA_21_MODEL_ID,
    GEMINI_NANO_BANANA_3_MODEL_ID,
    isGeminiNanoBanana21Model,
    isGeminiNanoBanana3Model,
    isGeminiNanoBanana3SoonModel,
    isGemini31FlashImageFalModel,
    isGemini31FlashLiteImageFalModel,
    isGeminiNanoBanana21FalModel,
    isNanoBanana3FalModel,
    isGemini31FlashImagePreviewComflyModel,
    isGemini31FlashLiteImageModel,
    isGeminiImageOfficialModel,
    isGoogleOfficialModel,
    isNanoBanana2FalModel,
    resolveNanoBananaProComflyApiModelName,
} from '../../config/api.constants';
import { sharedEndpointId } from '../../config/endpointConnections';
import { soonAccountApiOrigin } from '../../utils/platformApi';

/** 旧配置可能保存了 /v1 或完整图片接口；提交和查任务都要从同一个 API 根地址拼接。 */
export function nanoBanana3ImageBaseUrl(modelId: string, baseUrl: string): string {
    if (!isGeminiNanoBanana3Model(modelId) && !isGeminiNanoBanana3SoonModel(modelId)) return baseUrl;
    const gateway = sharedEndpointId(baseUrl);
    if (gateway === 'soonstudio') return soonAccountApiOrigin(baseUrl);
    if (gateway !== 'comfly' && gateway !== 't8star') return baseUrl;
    const url = new URL(baseUrl);
    const path = url.pathname.replace(/\/+$/, '').toLowerCase();
    return ['', '/v1', '/v1/images', '/v1/images/edits', '/v1/images/generations', '/v1/images/generations/async'].includes(path)
        ? url.origin : baseUrl;
}

export type NanoBanana2ComflyRequestPlan = {
    endpoint: string;
    useMultipart: boolean;
    useAsyncMode: boolean;
    model: string;
    imageSize: string;
    aspectRatio?: string;
    logLabel: 'Nano Banana 2 Lite' | 'Nano Banana 2' | 'Nano Banana 2.1' | 'Nano Banana 3';
};

export function isNanoBanana2ComflyModel(modelId: string | undefined): boolean {
    const id = String(modelId || '');
    if (!id) return false;
    if (isGoogleOfficialModel(id) || isGeminiImageOfficialModel(id)) return false;
    if (isNanoBanana2FalModel(id) || isGeminiNanoBanana21FalModel(id) || isNanoBanana3FalModel(id) || isGemini31FlashImageFalModel(id) || isGemini31FlashLiteImageFalModel(id)) return false;
    return (
        id.includes('nano-banana-2') ||
        isGeminiNanoBanana3Model(id) ||
        /^nano-banana-pro(?:-(?:1k|2k|4k))?$/i.test(id) ||
        id.includes('gemini-3.1-flash-image-preview') ||
        isGemini31FlashLiteImageModel(id)
    );
}

export function resolveNanoBanana2ComflyImageSize(params: {
    currentModel: string;
    configId?: string;
    modelName?: string;
    resolution: string;
}): string {
    if (isGemini31FlashLiteImageModel(params.currentModel)) return '1K';
    const isGeminiImage = isGemini31FlashImagePreviewComflyModel(
        params.currentModel,
        params.configId,
        params.modelName,
    );
    if (isGeminiImage) {
        if (params.resolution === '512px') return '512px';
        if (params.resolution === '1K') return '1K';
        if (params.resolution === '4K') return '4K';
        return '2K';
    }
    const isNanoBanana3 =
        isGeminiNanoBanana3Model(params.currentModel) ||
        isGeminiNanoBanana3Model(params.configId) ||
        isGeminiNanoBanana3Model(params.modelName);
    if (isNanoBanana3) {
        if (params.resolution === '1K') return '1K';
        if (params.resolution === '4K') return '4K';
        if (params.resolution === '8K') return '8K';
        return '2K';
    }
    if (params.resolution === '1K') return '1K';
    if (params.resolution === '4K') return '4K';
    return '2K';
}

/**
 * 图生：取整条参考条。文生不选图。不读节点、不上传。
 * 不与 Fal Pro / 基础 Banana Like 混用。
 */
export function pickNanoBanana2ComflySourceImages(params: {
    hasReferenceImage: boolean;
    refImages: string[];
}): string[] {
    if (!params.hasReferenceImage || params.refImages.length === 0) return [];
    return params.refImages.slice();
}

export function resolveNanoBanana2ComflyApiModel(params: {
    currentModel: string;
    configId?: string;
    modelName?: string;
    resolution: string;
}): string {
    if (isGemini31FlashLiteImageModel(params.currentModel)) return GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID;
    if (
        isGeminiNanoBanana21Model(params.currentModel) ||
        isGeminiNanoBanana21Model(params.configId) ||
        isGeminiNanoBanana21Model(params.modelName)
    ) {
        return GEMINI_NANO_BANANA_21_MODEL_ID;
    }
    if (
        isGeminiNanoBanana3Model(params.currentModel) ||
        isGeminiNanoBanana3Model(params.configId) ||
        isGeminiNanoBanana3Model(params.modelName)
    ) {
        return GEMINI_NANO_BANANA_3_MODEL_ID;
    }
    if (isGemini31FlashImagePreviewComflyModel(params.currentModel, params.configId, params.modelName)) {
        return GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL;
    }
    return resolveNanoBananaProComflyApiModelName(params.modelName, params.resolution);
}

/**
 * Comfly Nano Banana 2 `/v1/images/generations|edits`。
 * 不写节点、不走 generate()。不与 Fal Pro/Flash、基础 Banana 合并。
 */
export function planNanoBanana2ComflyRequest(params: {
    currentModel: string;
    configId?: string;
    modelName?: string;
    baseUrl: string;
    ratio: string;
    resolution: string;
    useAsyncMode: boolean;
    hasReferenceImage: boolean;
    useOssJson: boolean;
}): NanoBanana2ComflyRequestPlan | null {
    if (!isNanoBanana2ComflyModel(params.currentModel)) return null;
    const asyncParam = params.useAsyncMode ? '?async=true' : '';
    const model = resolveNanoBanana2ComflyApiModel(params);
    const baseUrl = nanoBanana3ImageBaseUrl(model, params.baseUrl);
    // Soon 2.1 reference requests use image bytes instead of relying on upstream OSS URL fetching.
    const uploadReferenceFiles = sharedEndpointId(params.baseUrl) === 'soonstudio' && model === GEMINI_NANO_BANANA_21_MODEL_ID;
    const useMultipart = Boolean(params.hasReferenceImage && (uploadReferenceFiles || !params.useOssJson));
    return {
        endpoint: `${baseUrl}/v1/images/${useMultipart ? 'edits' : 'generations'}${asyncParam}`,
        useMultipart,
        useAsyncMode: params.useAsyncMode,
        model,
        imageSize: resolveNanoBanana2ComflyImageSize(params),
        aspectRatio: params.ratio !== 'Auto' ? params.ratio : undefined,
        logLabel: isGemini31FlashLiteImageModel(params.currentModel)
            ? 'Nano Banana 2 Lite'
            : isGeminiNanoBanana3Model(params.currentModel) ||
                isGeminiNanoBanana3Model(params.configId) ||
                isGeminiNanoBanana3Model(params.modelName)
              ? 'Nano Banana 3'
            : isGeminiNanoBanana21Model(params.currentModel) ||
                isGeminiNanoBanana21Model(params.configId) ||
                isGeminiNanoBanana21Model(params.modelName)
              ? 'Nano Banana 2.1'
              : 'Nano Banana 2',
    };
}

/** generations JSON。OSS image 与导演相机 denoising 仍由装配层写入。 */
export function buildNanoBanana2ComflyJsonPayload(params: {
    model: string;
    prompt: string;
    imageSize: string;
    aspectRatio?: string;
    image?: string | string[];
}): Record<string, unknown> {
    return {
        model: params.model,
        prompt: params.prompt,
        response_format: 'url',
        image_size: params.imageSize,
        ...(params.aspectRatio ? { aspect_ratio: params.aspectRatio } : {}),
        ...(params.image !== undefined ? { image: params.image } : {}),
    };
}

/**
 * 仅组 edits 文本字段。参考图 / 蒙版 / 导演相机日志仍由装配层处理。
 * 不返回 FormData。
 */
export function buildNanoBanana2ComflyFormFields(params: {
    model: string;
    prompt: string;
    imageSize: string;
    aspectRatio?: string;
}): Record<string, string> {
    const fields: Record<string, string> = {
        model: params.model,
        prompt: params.prompt,
        response_format: 'url',
        image_size: params.imageSize,
    };
    if (params.aspectRatio) fields.aspect_ratio = params.aspectRatio;
    return fields;
}
