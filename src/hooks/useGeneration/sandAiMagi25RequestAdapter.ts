/**
 * Sand AI MAGI-2.5（SoonStudio）请求适配器：
 * - 提交：POST {origin}/v1/videos
 *   - 文生视频：x-studio-request-model: sand-ai/magi-2.5/text-to-video
 *   - 全能参考：x-studio-request-model: sand-ai/magi-2.5/reference-to-video
 * - 轮询：GET {origin}/v1/videos/{request_id}（request_id 为 x-studio-client-task 的 UUID v4）
 * - 注意：MAGI-2.5 仅支持 1080p、4–30 整数秒、原生带声；不支持首尾帧，参考字段为
 *   reference_image_urls（≤50）/ reference_videos（≤10）/ reference_audios（≤10）。
 */

import { sharedEndpointId } from '../../config/endpointConnections';
import { soonVideoApiOrigin, soonVideoRequestHeaders, resolveSoonVideoApiKey } from '../../utils/soonVideoApi';
import {
    SAND_AI_MAGI25_MAX_AUDIOS,
    SAND_AI_MAGI25_MAX_IMAGES,
    SAND_AI_MAGI25_MAX_PROMPT_CHARS,
    SAND_AI_MAGI25_MAX_VIDEOS,
    SAND_AI_MAGI25_PAYLOAD_MODEL,
    clampSandAiMagi25Duration,
    isSandAiMagi25Model,
    resolveSandAiMagi25AspectRatio,
    type SandAiMagi25Mode,
} from '../../utils/sandAiMagi25Soon';

export const SAND_AI_MAGI25_NEED_SOON_KEY_ERROR = 'MAGI-2.5 走 Soon，请先在 Soon 端点配置 API Key';

export function sandAiMagi25ApiOrigin(submitUrl?: string): string {
    const raw = String(submitUrl || '').trim();
    if (/^https?:\/\//i.test(raw)) {
        try {
            const parsed = new URL(raw);
            if (sharedEndpointId(parsed.origin) === 'soonstudio') {
                return parsed.origin;
            }
        } catch {
            // fallback to configured Soon origin
        }
    }
    return soonVideoApiOrigin();
}

export function sandAiMagi25PollUrl(taskId: string, submitUrl?: string): string {
    return `${sandAiMagi25ApiOrigin(submitUrl)}/v1/videos/${encodeURIComponent(taskId)}`;
}

export function generateSandAiMagi25ClientTaskId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export function resolveSandAiMagi25ApiKey(currentKey: string | undefined | null): string {
    return resolveSoonVideoApiKey(currentKey, SAND_AI_MAGI25_NEED_SOON_KEY_ERROR);
}

export function sandAiMagi25RequestHeaders(
    requestModel: string,
    apiKey?: string,
    clientTaskId?: string,
    platformGroup?: unknown,
): Record<string, string> {
    return {
        ...soonVideoRequestHeaders(requestModel, apiKey, platformGroup),
        ...(clientTaskId ? { 'x-studio-client-task': clientTaskId } : {}),
    };
}

export function assertSandAiMagi25PublicHttps(url: string, label: string): string {
    const value = String(url || '').trim();
    if (!/^https:\/\//i.test(value)) {
        throw new Error(`${label}需要公网 HTTPS 地址`);
    }
    return value;
}

export type SandAiMagi25RequestPlan = {
    endpoint: string;
    apiKey: string;
    headers: Record<string, string>;
    clientTaskId: string;
    requestModel: string;
    effectiveMode: SandAiMagi25Mode;
    duration: number;
    aspectRatio?: string;
    resolution: '1080p';
    payload: Record<string, unknown>;
};

export function planSandAiMagi25Request(params: {
    currentModel: string;
    apiKey?: string | null;
    platformGroup?: unknown;
    mode: SandAiMagi25Mode;
    prompt: string;
    duration?: string | number;
    ratio?: string;
    referenceImages?: string[];
    referenceVideos?: string[];
    referenceAudios?: string[];
    clientTaskId?: string;
}): SandAiMagi25RequestPlan | null {
    if (!isSandAiMagi25Model(params.currentModel)) return null;
    const apiKey = resolveSandAiMagi25ApiKey(params.apiKey);
    const clientTaskId = String(params.clientTaskId || '').trim() || generateSandAiMagi25ClientTaskId();
    const duration = clampSandAiMagi25Duration(params.duration);
    const aspectRatio = resolveSandAiMagi25AspectRatio(params.ratio);
    const trimmedPrompt = String(params.prompt || '').trim();
    if (trimmedPrompt.length > SAND_AI_MAGI25_MAX_PROMPT_CHARS) {
        throw new Error(`MAGI-2.5 提示词最多支持 ${SAND_AI_MAGI25_MAX_PROMPT_CHARS} 个字符`);
    }
    const prompt = trimmedPrompt || '生成视频';
    const origin = soonVideoApiOrigin();
    const endpoint = `${origin}/v1/videos`;

    const images = (params.referenceImages || [])
        .map((url) => String(url || '').trim())
        .filter(Boolean)
        .slice(0, SAND_AI_MAGI25_MAX_IMAGES);
    const videos = (params.referenceVideos || [])
        .map((url) => String(url || '').trim())
        .filter(Boolean)
        .slice(0, SAND_AI_MAGI25_MAX_VIDEOS);
    const audios = (params.referenceAudios || [])
        .map((url) => String(url || '').trim())
        .filter(Boolean)
        .slice(0, SAND_AI_MAGI25_MAX_AUDIOS);
    const hasRefs = images.length > 0 || videos.length > 0 || audios.length > 0;

    if (params.mode === 'reference' && hasRefs) {
        images.forEach((url) => assertSandAiMagi25PublicHttps(url, '参考图'));
        videos.forEach((url) => assertSandAiMagi25PublicHttps(url, '参考视频'));
        audios.forEach((url) => assertSandAiMagi25PublicHttps(url, '参考音频'));
        const requestModel = 'sand-ai/magi-2.5/reference-to-video';
        return {
            endpoint,
            apiKey,
            headers: {
                Authorization: `Bearer ${apiKey}`,
                ...sandAiMagi25RequestHeaders(requestModel, apiKey, clientTaskId, params.platformGroup),
            },
            clientTaskId,
            requestModel,
            effectiveMode: 'reference',
            duration,
            aspectRatio,
            resolution: '1080p',
            payload: {
                model: SAND_AI_MAGI25_PAYLOAD_MODEL,
                prompt,
                duration,
                ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
                resolution: '1080p',
                ...(images.length ? { reference_image_urls: images } : {}),
                ...(videos.length ? { reference_videos: videos } : {}),
                ...(audios.length ? { reference_audios: audios } : {}),
            },
        };
    }

    const requestModel = 'sand-ai/magi-2.5/text-to-video';
    return {
        endpoint,
        apiKey,
        headers: {
            Authorization: `Bearer ${apiKey}`,
            ...sandAiMagi25RequestHeaders(requestModel, apiKey, clientTaskId, params.platformGroup),
        },
        clientTaskId,
        requestModel,
        effectiveMode: 'text',
        duration,
        aspectRatio,
        resolution: '1080p',
        payload: {
            model: SAND_AI_MAGI25_PAYLOAD_MODEL,
            prompt,
            duration,
            ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
            resolution: '1080p',
        },
    };
}
