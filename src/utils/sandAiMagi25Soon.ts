/**
 * Sand AI MAGI-2.5（SoonStudio：https://soonstudio.ai/model/sand-ai/sand-ai-magi-2-5）
 * - 提交：POST /v1/videos（model: "magi-2.5"）
 *   - 文生视频：x-studio-request-model: sand-ai/magi-2.5/text-to-video
 *   - 全能参考：x-studio-request-model: sand-ai/magi-2.5/reference-to-video
 *     （最多 50 张参考图 reference_image_urls、10 条参考视频 reference_videos、10 条参考音频 reference_audios；不支持首尾帧）
 * - 轮询：GET /v1/videos/{request_id}（request_id 为 x-studio-client-task 的 UUID v4）
 */

export const SAND_AI_MAGI25_MODEL_ID = 'sand-ai-magi-2.5';
/** Soon 目录 / 价格表模型名（catalog-overrides 中登记为 sand-ai/magi-2.5，default 分组 6 积分/视频） */
export const SAND_AI_MAGI25_API_MODEL = 'sand-ai/magi-2.5';
/** POST /v1/videos 请求体中的 model 字段 */
export const SAND_AI_MAGI25_PAYLOAD_MODEL = 'magi-2.5';
export const SAND_AI_MAGI25_BASE_URL = 'https://api.soonstudio.ai';

export const SAND_AI_MAGI25_RATIOS = ['Auto', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] as const;
export const SAND_AI_MAGI25_RESOLUTIONS = ['1080p'] as const;
export const SAND_AI_MAGI25_DEFAULT_DURATION = '5s';
export const SAND_AI_MAGI25_DURATION_PRESETS = ['5s', '10s', '15s', '20s', '30s'] as const;
export const SAND_AI_MAGI25_DURATIONS: string[] = Array.from({ length: 27 }, (_, index) => `${index + 4}s`);

export const SAND_AI_MAGI25_MAX_PROMPT_CHARS = 20000;
export const SAND_AI_MAGI25_MAX_IMAGES = 50;
export const SAND_AI_MAGI25_MAX_VIDEOS = 10;
export const SAND_AI_MAGI25_MAX_AUDIOS = 10;

export type SandAiMagi25Mode = 'text' | 'reference';

export const SAND_AI_MAGI25_MODES: Array<{ value: SandAiMagi25Mode; label: string }> = [
    { value: 'text', label: '文生视频' },
    { value: 'reference', label: '全能参考' },
];

export function isSandAiMagi25Model(modelId: string | undefined | null): boolean {
    return String(modelId || '').trim() === SAND_AI_MAGI25_MODEL_ID;
}

export function sandAiMagi25Mode(settings?: Record<string, unknown> | null): SandAiMagi25Mode {
    const explicit = String(settings?.sandAiMagi25Mode || '').trim();
    if (explicit === 'text' || explicit === 'reference') {
        return explicit;
    }
    return 'reference';
}

export function clampSandAiMagi25Duration(raw: string | number | undefined): number {
    const seconds = Number.parseInt(String(raw ?? '').replace(/s$/i, '').trim(), 10);
    if (!Number.isFinite(seconds)) return 5;
    return Math.min(30, Math.max(4, seconds));
}

export function resolveSandAiMagi25AspectRatio(raw: string | undefined): string | undefined {
    const value = String(raw || '').trim();
    if (!value || value === 'Auto' || value.toLowerCase() === 'auto' || value.toLowerCase() === 'default') {
        return undefined;
    }
    if ((SAND_AI_MAGI25_RATIOS as readonly string[]).includes(value)) return value;
    return undefined;
}
