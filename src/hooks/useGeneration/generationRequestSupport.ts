import type { CanvasNode } from '../../types';
import type { ApiConfig } from '../../config/api.types';
import { isAnyFalImageModel, isGeminiImageOfficialModel, isSeedreamModel } from '../../config/api.constants';
import {
    isAliyunImageOfficialModel,
    isGoogleImageOfficialModel,
    isOpenAiImageOfficialModel,
} from '../../config/officialImageModels';
import { resolveModelTemplateId } from '../../config/customModelTemplates';
import { isSeedreamSoonModel } from '../../utils/seedreamSoonIds';
import { resolveSeedreamGatewayModel } from '../../utils/seedreamSoon';
import { isGeminiNanoBanana3SoonModel, resolveNanoBanana3GatewayModel } from '../../utils/nanoBanana3Soon';
import { isSoonGptImageModel } from '../../utils/gptImage26Soon';
import { assertNonEmptyMultipartImageBlobs } from '../../services/generation/imageRequestAssets';
import {
    applyReferenceStripOrder,
    dedupeReferenceStripUrls,
} from '../../utils/connectedReferenceStripUtils';

export type ConnectedInputItemForGen = {
    url: string;
    type: 'image' | 'video' | 'audio';
    assetId?: string;
};

export function resolveEditImageRequestModel(config: ApiConfig, baseUrl: string): string {
    const id = config.id;
    if (
        isGoogleImageOfficialModel(id) ||
        isGeminiImageOfficialModel(id) ||
        isOpenAiImageOfficialModel(id) ||
        isAliyunImageOfficialModel(id)
    ) {
        return resolveModelTemplateId(config, id);
    }
    const useCatalogId = isSeedreamModel(id) || isSeedreamSoonModel(id) || isSoonGptImageModel(id)
        || isGeminiNanoBanana3SoonModel(id)
        || isAnyFalImageModel(id);
    const template = resolveModelTemplateId(config, useCatalogId ? id : config.modelName || id);
    return resolveNanoBanana3GatewayModel(resolveSeedreamGatewayModel(template, baseUrl), baseUrl);
}

/** 连线参考图 + 节点 settings.referenceImages 合并；顺序必须与节点参考图条一致。 */
export function mergeReferenceImageUrlsForGeneration(
    node: CanvasNode,
    getConnectedInputImages: (id: string) => string[]
): string[] {
    const filt = (url: string) => {
        if (!url) return false;
        const trimmed = String(url).trim();
        if (!trimmed || trimmed.length === 0) return false;
        if (trimmed === 'undefined' || trimmed === 'null') return false;
        return true;
    };
    const fromConn = (getConnectedInputImages(node.id) || []).filter(filt);
    const fromSettings = ((node.settings?.referenceImages as string[] | undefined) || []).filter(filt);
    const out = dedupeReferenceStripUrls([...fromConn, ...fromSettings]);

    // 参考图条支持拖拽排序并将结果写入 inputImageOrder。生成侧此前忽略该字段，
    // 会在 image2video（仅取第 1 张）时发送旧连线图而不是界面中排在首位的图。
    // 换图后旧 URL 失效时仍按原槽位填入，与 UI 参考条一致。
    const order = ((node.settings?.inputImageOrder as string[] | undefined) || [])
        .map((url) => String(url || '').trim())
        .filter(Boolean);
    return applyReferenceStripOrder(out, order);
}

export const CHART_BATCH_DEFAULT_MAX_REFS = 50;

/** 分镜默认参考条：无 @N 时取已连图最多 50 张。不解析 @N。不与全能条混用。 */
export function pickChartBatchDefaultSourceImages(refImages: string[]): string[] {
    if (refImages.length === 0) return [];
    return refImages.slice(0, CHART_BATCH_DEFAULT_MAX_REFS);
}

/**
 * 分镜 @N：按 prompt 的 @1… 取对应下标，可重复。越界丢掉。
 * 有 @N 且有参考条时返回数组（可空）；否则 null 表示走默认条。
 * 不清洗 prompt。
 */
export function pickChartBatchMentionedSourceImages(
    prompt: string,
    refImages: string[],
): string[] | null {
    if (refImages.length === 0) return null;
    const matches = prompt.match(/@(\d+)/g);
    if (!matches) return null;
    const refs: string[] = [];
    for (const m of matches) {
        const num = parseInt(m.slice(1), 10);
        if (num >= 1 && num <= refImages.length) refs.push(refImages[num - 1]);
    }
    return refs;
}

export const CHART_BATCH_EMPTY_PROMPT = '自然风格图像';

/** 分镜：去掉 @N 后压空白；空则回退默认文案。不选图。 */
export function stripChartBatchMentionTokens(prompt: string): string {
    return prompt.replace(/@\d+/g, '').replace(/\s+/g, ' ').trim() || CHART_BATCH_EMPTY_PROMPT;
}

/** 从 HTTP 错误响应体中提取用户可读文案（OpenAI 风格、根级 code+message、中文网关 `{ 代码, 消息 }`） */
export function parseHttpErrorBodyForUserMessage(errorText: string): string {
    const raw = String(errorText ?? '').trim();
    if (!raw) return raw;
    try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (typeof parsed !== 'object' || parsed === null) return raw;
        if (typeof parsed.error === 'string') return parsed.error;
        const nestedErr = parsed.error;
        if (nestedErr && typeof nestedErr === 'object' && typeof (nestedErr as { message?: string }).message === 'string') {
            return String((nestedErr as { message: string }).message);
        }
        if (typeof parsed.message === 'string') {
            const code = parsed.code;
            if (typeof code === 'string' && code.length > 0) {
                return `${code}: ${parsed.message}`;
            }
            return parsed.message;
        }
        const zhMsg = parsed['消息'];
        if (typeof zhMsg === 'string') {
            const zhCode = parsed['代码'];
            return typeof zhCode === 'string' && zhCode ? `${zhCode}: ${zhMsg}` : zhMsg;
        }
        if (typeof parsed.msg === 'string') return parsed.msg;
    } catch {
        /* 非 JSON，沿用原文 */
    }
    return raw;
}

/** 自定义独立域名 401/403：把网关的 unauthorized 说清楚 */
export function formatCustomProviderAuthError(status: number, errorText: string, isCustomProvider: boolean): string {
    const parsed = parseHttpErrorBodyForUserMessage(errorText) || `API 错误: ${status}`;
    if (!isCustomProvider || (status !== 401 && status !== 403 && !/unauthorized/i.test(parsed))) return parsed;
    return `${parsed}。当前密钥未被该服务商接受，或未开通此模型。请到「API 接入」填写该服务商自己的 Key（不要用全局/Comfly Key），并以 Key 的 /v1/models 为准；官网目录里的模型不一定能调用。`;
}

/** 请求体非加密哈希（FNV-1a，用于 POST 去重键，避免 key 引用巨型 base64 字符串） */
export function hashRequestBodyText(input: string): string {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i += 1) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
}

/** FormData 摘要：仅含 key + 值类型/长度/名称/大小，不引用 Blob 内容，供去重键使用 */
export function summarizeFormDataForRequestKey(fd: FormData): string {
    const parts: string[] = [];
    fd.forEach((value, key) => {
        if (typeof value === 'string') {
            parts.push(`${key}=s:${value.length}`);
        } else if (value instanceof Blob) {
            const fileName = value instanceof File ? value.name : '';
            parts.push(`${key}=b:${fileName}:${value.size}:${value.type || ''}`);
        } else {
            parts.push(`${key}=?:${String(value).length}`);
        }
    });
    return parts.join('|');
}

/** WebView 下 FormData 可能只能消费一次；重试前浅拷贝字段，避免第二次请求空 body → NextPart: EOF */
export function cloneFormDataForRetry(fd: FormData): FormData {
    const next = new FormData();
    fd.forEach((value, key) => {
        if (typeof value === 'string') {
            next.append(key, value);
        } else if (value instanceof File) {
            next.append(key, value, value.name);
        }
    });
    return next;
}

/** /v1/images/edits 必须带非空 image 文件字段，否则网关 multipart: NextPart: EOF */
export function assertEditsMultipartHasImageFiles(fd: FormData, label: string): void {
    const images: Blob[] = [];
    fd.forEach((value, key) => {
        if ((key === 'image' || key === 'image[]') && value instanceof Blob) images.push(value);
    });
    assertNonEmptyMultipartImageBlobs(images, label);
}

/**
 * 根据 blob MIME 类型、素材类型和原始文件名推断文件扩展名
 * 用于 Jimeng Seedance 2.0 多素材 FormData 上传（图片/视频/音频）
 */
export function inferFileExtension(blobType: string, materialType: string, name: string): string {
    if (name.includes('.')) {
        const ext = name.slice(name.lastIndexOf('.'));
        if (ext.length >= 2 && ext.length <= 5) return ext;
    }
    const lower = blobType.toLowerCase();
    if (materialType === 'audio' || lower.startsWith('audio/')) {
        if (lower.includes('mpeg') || lower.includes('mp3')) return '.mp3';
        if (lower.includes('wav')) return '.wav';
        if (lower.includes('ogg')) return '.ogg';
        if (lower.includes('m4a') || lower.includes('mp4') && lower.includes('audio')) return '.m4a';
        if (lower.includes('aac')) return '.aac';
        if (lower.includes('flac')) return '.flac';
        return '.mp3'; // 即梦 Seedance 2.0 推荐 MP3
    }
    if (materialType === 'video' || lower.startsWith('video/')) {
        if (lower.includes('mp4')) return '.mp4';
        if (lower.includes('quicktime') || lower.includes('mov')) return '.mov';
        if (lower.includes('webm')) return '.webm';
        return '.mp4';
    }
    if (materialType === 'image' || lower.startsWith('image/')) {
        if (lower.includes('png')) return '.png';
        if (lower.includes('jpeg') || lower.includes('jpg')) return '.jpg';
        if (lower.includes('webp')) return '.webp';
        if (lower.includes('gif')) return '.gif';
        if (lower.includes('bmp')) return '.bmp';
        return '.jpg';
    }
    return '';
}

/** 建立「连线/设置中的原始 url → assetId、类型」映射，供 OSS 上传前对齐（content_ref 解析后 url 会变） */
export function buildGenRefMetaByRawUrl(
    nodeId: string,
    getConnectedInputItems: ((id: string) => ConnectedInputItemForGen[]) | undefined,
): Map<string, { assetId?: string; type: 'image' | 'video' | 'audio' }> {
    const map = new Map<string, { assetId?: string; type: 'image' | 'video' | 'audio' }>();
    if (!getConnectedInputItems) return map;
    for (const item of getConnectedInputItems(nodeId) || []) {
        const u = String(item?.url || '').trim();
        if (!u) continue;
        map.set(u, { assetId: item.assetId, type: item.type });
    }
    return map;
}

export function pickTaskIdField(value: unknown): string | null {
    if (typeof value === 'string' && value.length > 0) return value;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    return null;
}

export function extractRemoteTaskIdFromData(data: unknown): string | null {
    if (!data || typeof data !== 'object') return null;
    const record = data as Record<string, unknown>;
    for (const key of ['id', 'task_id', 'taskId'] as const) {
        const picked = pickTaskIdField(record[key]);
        if (picked) return picked;
    }
    const nested = record.data;
    if (nested && typeof nested === 'object') {
        const nestedRecord = nested as Record<string, unknown>;
        for (const key of ['id', 'task_id', 'taskId'] as const) {
            const picked = pickTaskIdField(nestedRecord[key]);
            if (picked) return picked;
        }
    }
    return null;
}
