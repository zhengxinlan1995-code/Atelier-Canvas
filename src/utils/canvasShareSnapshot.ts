/**
 * 画布公开分享快照：白名单构造 + 零密钥隐私闸门。
 *
 * 原则：
 * 1. 只读取当前画布项目数据，绝不读取生成历史（HistoryItem）。
 * 2. 严格按白名单输出渲染所需字段，绝不透传 apiConfig / apiKey / baseUrl /
 *    localFilePath / cleanupToken / photoCraftCloudProject / cacheDir 等隐私字段。
 * 3. 发布前执行静态扫描闸门，命中任意密钥、Bucket 或本地路径特征直接阻断。
 */

import type { CanvasNode, Connection, NodeGroup, NodeType, ViewState } from '../types';
import type { CanvasDoodleStroke, CanvasTextBox } from '../app/canvasDoodle';
import { repairQiniuPublicUrl } from './mediaHostingOss';

export const SHARED_CANVAS_SNAPSHOT_VERSION = 1 as const;

export type SharedMediaKind = 'image' | 'video' | 'video-poster' | 'audio';

export type SharedMediaItem = {
    kind: SharedMediaKind;
    url: string;
    /** 图片缩略图 或 视频首帧封面图 */
    thumbUrl?: string;
    width?: number;
    height?: number;
};

export type SharedCanvasNodeV1 = {
    id: string;
    type: NodeType;
    x: number;
    y: number;
    width: number;
    height: number;
    title?: string;
    prompt?: string;
    text?: string;
    previewType?: 'image' | 'video' | 'audio';
    ratio?: string;
    resolution?: string;
    videoMeta?: { duration: number; w: number; h: number };
    model?: string;
    videoMode?: string;
    videoResolution?: string;
    veoFramesMode?: boolean;
    quality?: string;
    duration?: string | number;
    displaySettings?: Record<string, string | boolean>;
    musicTitle?: string;
    lyrics?: string;
    media: SharedMediaItem[];
    selectedMediaIndex?: number;
};

export type SharedCanvasConnectionV1 = {
    id: string;
    from: string;
    to: string;
    inputType?: string;
    referenceRole?: string;
    fromGroupId?: string;
    fromGroupNodeIds?: string[];
};

export type SharedCanvasGroupV1 = {
    id: string;
    name: string;
    color: string;
    nodeIds: string[];
};

export type SharedCanvasSnapshotV1 = {
    version: 1;
    createdAt: number;
    updatedAt: number;
    projectName: string;
    view: ViewState;
    nodes: SharedCanvasNodeV1[];
    connections: SharedCanvasConnectionV1[];
    groups: SharedCanvasGroupV1[];
    textBoxes?: CanvasTextBox[];
    doodleStrokes?: CanvasDoodleStroke[];
};

export type CanvasShareSourceDocument = {
    projectName: string;
    nodes: CanvasNode[];
    connections: Connection[];
    groups: NodeGroup[];
    view: ViewState;
    canvasTextBoxes?: CanvasTextBox[];
    canvasDoodleStrokes?: CanvasDoodleStroke[];
};

export type PrivacyScanConfigHints = {
    bucket?: string;
    accessKeyId?: string;
    accessKeySecret?: string;
    qiniuDomain?: string;
};

export type BuildSharedSnapshotResult = {
    snapshot: SharedCanvasSnapshotV1;
    nodeCount: number;
    mediaCount: number;
    skippedLocalMediaCount: number;
    jsonBytes: Uint8Array;
};

function isPublicHttpMediaUrl(raw: unknown): raw is string {
    if (typeof raw !== 'string') return false;
    const u = repairQiniuPublicUrl(raw.trim());
    if (!/^https?:\/\//i.test(u)) return false;
    const lower = u.toLowerCase();
    // 排除私有/本地/临时无效协议与 S3 API 域名（匿名 GET 必失败）
    if (
        lower.includes('asset.localhost') ||
        lower.includes('tauri.localhost') ||
        lower.includes('qiniucs.com') ||
        lower.includes('localhost:') ||
        lower.includes('127.0.0.1')
    ) {
        return false;
    }
    return true;
}

function isLocalOnlyMediaValue(raw: unknown): boolean {
    if (typeof raw !== 'string') return false;
    const v = raw.trim().toLowerCase();
    if (!v) return false;
    return (
        v.startsWith('data:image/') ||
        v.startsWith('data:video/') ||
        v.startsWith('data:audio/') ||
        v.startsWith('blob:') ||
        v.startsWith('asset:') ||
        v.startsWith('file:') ||
        v.includes('asset.localhost')
    );
}

function isPlainTextContent(raw: unknown): raw is string {
    if (typeof raw !== 'string') return false;
    const trimmed = raw.trim();
    if (!trimmed) return false;
    if (isLocalOnlyMediaValue(trimmed)) return false;
    if (/^https?:\/\/\S+$/i.test(trimmed)) return false;
    return true;
}

function normalizeUrl(raw: string): string {
    return repairQiniuPublicUrl(raw.trim());
}

function pickString(value: unknown, maxLen = 12000): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

/** 仅保留纯像素分辨率文案（如 1440×2560），避免把任意字符串透传进公开快照 */
function sanitizeResolutionLabel(value: unknown, videoMeta?: { w?: number; h?: number }): string | undefined {
    if (typeof value === 'string') {
        const match = value.trim().match(/^(\d{2,5})\s*[×xX]\s*(\d{2,5})$/);
        if (match) return `${match[1]}×${match[2]}`;
    }
    if (videoMeta && typeof videoMeta.w === 'number' && typeof videoMeta.h === 'number' && videoMeta.w > 0 && videoMeta.h > 0) {
        return `${Math.round(videoMeta.w)}×${Math.round(videoMeta.h)}`;
    }
    return undefined;
}

/** 仅允许短且不含凭证/地址特征的展示型参数（用于还原原生节点底栏样式） */
function sanitizeSafeDisplayToken(value: unknown, maxLen = 80): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > maxLen) return undefined;
    if (/https?:\/\/|sk-|ak(?:ia)?|ltai|bearer|token|secret|password|apikey|api_key|localhost|127\.0\.0\.1|[\\/]{2}/i.test(trimmed)) {
        return undefined;
    }
    return trimmed;
}

const SAFE_DISPLAY_SETTINGS_STRING_KEYS = [
    'wan26Resolution',
    'wan27ThinkingMode',
    'customVideoMode',
    'seedance25WorkflowMode',
    'seedanceOutputFormat',
    'seedanceBitrateMode',
    'klingV25Resolution',
    'klingV26Resolution',
    'klingV3ShotType',
    'sandAiMagi2Mode',
    'sandAiMagi25Mode',
    'museVideoMode',
    'promptExpansionMode',
] as const;

const SAFE_DISPLAY_SETTINGS_BOOL_KEYS = [
    'wanAudio',
    'wanWatermark',
    'wan30Prime',
    'wan26MultiShot',
    'customVideoAudio',
    'promptExtend',
    'enableThinking',
    'seedanceVolcVideoEdit',
    'seedanceVolcGenerateAudio',
    'seedanceVolcCameraFixed',
    'seedanceVolcIsUploadAsset',
    'seedanceVolcMcpWebSearch',
    'seedanceVolcNsfw',
    'seedanceGenerateAudio',
    'seedanceReturnLastFrame',
    'klingV26Sound',
    'klingV3Sound',
    'klingV3MultiShot',
    'metasoRegenerationMode',
    'metasoMixedReferences',
    'metasoFastMode',
    'metasoGenerateTailFrame',
    'kling45FalDraftMode',
    'viduQ3FalAudio',
    'viduQ3MixAudio',
    'viduQ4FalAudio',
    'h3MaxFalCameraControls',
    'h3MaxFalDirector',
    'h3MaxFalLipSync',
    'h3MaxFalReferenceDirector',
    'h3MaxFalReframe',
    'h3MaxFalTurbo',
] as const;

/** 仅允许白名单内的模型展示型标量参数，绝不透传凭证、对象或 URL */
function sanitizeDisplaySettings(raw: unknown): Record<string, string | boolean> | undefined {
    if (!raw || typeof raw !== 'object') return undefined;
    const src = raw as Record<string, unknown>;
    const out: Record<string, string | boolean> = {};
    for (const key of SAFE_DISPLAY_SETTINGS_STRING_KEYS) {
        const val = sanitizeSafeDisplayToken(src[key], 40);
        if (val) out[key] = val;
    }
    for (const key of SAFE_DISPLAY_SETTINGS_BOOL_KEYS) {
        if (typeof src[key] === 'boolean') out[key] = src[key];
    }
    return Object.keys(out).length > 0 ? out : undefined;
}

/** 视频节点底栏 durationOptions 均带 s 后缀（如 '25s'），避免裸数字回落默认值 */
function normalizeVideoDurationLabel(raw: string | number | undefined): string | number | undefined {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
        return `${Math.round(raw)}s`;
    }
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed) return undefined;
        if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
            const n = Number(trimmed);
            if (Number.isFinite(n) && n > 0) return `${Math.round(n)}s`;
        }
        return trimmed;
    }
    return undefined;
}

function sanitizeVideoMeta(meta: unknown): { duration: number; w: number; h: number } | undefined {
    if (!meta || typeof meta !== 'object') return undefined;
    const m = meta as { duration?: unknown; w?: unknown; h?: unknown };
    const duration = typeof m.duration === 'number' && Number.isFinite(m.duration) && m.duration >= 0 ? Math.round(m.duration * 100) / 100 : 0;
    const w = typeof m.w === 'number' && Number.isFinite(m.w) && m.w > 0 ? Math.round(m.w) : 0;
    const h = typeof m.h === 'number' && Number.isFinite(m.h) && m.h > 0 ? Math.round(m.h) : 0;
    if (!duration && !w && !h) return undefined;
    return { duration, w, h };
}

function finiteOr(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export type BuildSharedSnapshotOptions = {
    createdAt?: number;
    updatedAt?: number;
    /** 可选：把 OSS thumbnails/ 封面反查为对应的原片 URL（如 videos/*.mp4） */
    resolveOriginalUrl?: (posterUrl: string) => string | null;
};

export function isOssVideoFrameUrl(url: string): boolean {
    const u = url.trim();
    if (!/^https?:\/\//i.test(u)) return false;
    return /(?:\?|&)vframe\/jpg\b/i.test(u) || /(?:\?|&)x-oss-process=video\/snapshot\b/i.test(u);
}

/** 剥离七牛 vframe / 阿里云 video/snapshot 截帧参数，保留 Expires/Signature，恢复可播放视频 URL */
export function recoverVideoUrlFromSnapshotProcess(url: string): string | null {
    const u = normalizeUrl(url);
    if (!isPublicHttpMediaUrl(u) || !isOssVideoFrameUrl(u)) return null;
    try {
        const parsed = new URL(u);
        const parts = parsed.search
            .replace(/^\?/, '')
            .split('&')
            .filter((part) => part && !/^vframe\/jpg\b/i.test(part) && !/^x-oss-process=/i.test(part));
        parsed.search = parts.length ? `?${parts.join('&')}` : '';
        const recovered = `${parsed.origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
        return isPublicHttpMediaUrl(recovered) && isVideoMediaUrl(recovered) ? recovered : null;
    } catch {
        const base = u.split(/[?#]/, 1)[0] || '';
        return isPublicHttpMediaUrl(base) && isVideoMediaUrl(base) ? base : null;
    }
}

export function isVideoMediaUrl(url: string): boolean {
    const clean = url.split(/[?#]/)[0] || '';
    if (isOssVideoFrameUrl(url) || /vframe\/jpg|video\/snapshot/i.test(url)) return false;
    if (/\.(png|jpe?g|webp|gif|bmp|svg|mp3|wav|m4a|aac|ogg|flac|opus|wma)$/i.test(clean)) return false;
    if (/\.(mp4|webm|mov|mkv|m4v|ogv)$/i.test(clean)) return true;
    if (/\/videos?\//i.test(clean)) return true;
    if (/[?&](?:response-content-type|content-type)=video(?:%2f|\/)/i.test(url)) return true;
    return false;
}

export function isAudioMediaUrl(url: string): boolean {
    const clean = url.split(/[?#]/)[0] || '';
    if (/\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(clean)) return false;
    if (/\.(mp3|wav|m4a|aac|ogg|flac|opus|wma)$/i.test(clean)) return true;
    return /\/music\//i.test(clean) && !isVideoMediaUrl(url);
}

function isImageMediaUrl(url: string): boolean {
    return !isVideoMediaUrl(url) && !isAudioMediaUrl(url);
}

function inferMediaKindFromUrl(url: string, fallback: SharedMediaKind): SharedMediaKind {
    if (isAudioMediaUrl(url)) return 'audio';
    if (isVideoMediaUrl(url)) return 'video';
    return fallback;
}

function collectNodeMedia(
    node: CanvasNode,
    resolveOriginalUrl?: (posterUrl: string) => string | null,
): {
    media: SharedMediaItem[];
    selectedMediaIndex?: number;
    skippedLocal: number;
} {
    const media: SharedMediaItem[] = [];
    const seen = new Set<string>();
    let skippedLocal = 0;

    const resolvePlayableVideoCandidate = (raw: unknown): string | null => {
        if (typeof raw !== 'string' || !raw.trim()) return null;
        if (!isPublicHttpMediaUrl(raw)) return null;
        const normalized = normalizeUrl(raw);
        if (isVideoMediaUrl(normalized)) return normalized;
        if (isOssVideoFrameUrl(normalized)) {
            const recovered = recoverVideoUrlFromSnapshotProcess(normalized);
            if (recovered) return recovered;
        }
        if (resolveOriginalUrl) {
            const mapped = resolveOriginalUrl(normalized);
            if (mapped && isPublicHttpMediaUrl(mapped)) {
                const normMapped = normalizeUrl(mapped);
                if (isVideoMediaUrl(normMapped)) return normMapped;
            }
        }
        return null;
    };

    const pushMedia = (
        rawUrl: unknown,
        rawThumb?: unknown,
        forcedKind?: SharedMediaKind,
        size?: { w?: number; h?: number },
    ) => {
        if (typeof rawUrl === 'string' && rawUrl.trim() && isLocalOnlyMediaValue(rawUrl) && !isPublicHttpMediaUrl(rawThumb)) {
            skippedLocal += 1;
            return;
        }
        const urlOk = isPublicHttpMediaUrl(rawUrl) ? normalizeUrl(rawUrl) : '';
        const thumbOk = isPublicHttpMediaUrl(rawThumb) ? normalizeUrl(rawThumb) : '';

        // 优先保留真实可播放的视频 / 音频 URL
        if (urlOk && isAudioMediaUrl(urlOk)) {
            if (seen.has(urlOk)) return;
            seen.add(urlOk);
            media.push({ kind: 'audio', url: urlOk });
            return;
        }
        if (urlOk && isVideoMediaUrl(urlOk)) {
            if (seen.has(urlOk)) return;
            seen.add(urlOk);
            const item: SharedMediaItem = { kind: 'video', url: urlOk };
            if (thumbOk && isImageMediaUrl(thumbOk) && thumbOk !== urlOk) {
                item.thumbUrl = thumbOk;
            }
            if (size?.w && size.w > 0) item.width = size.w;
            if (size?.h && size.h > 0) item.height = size.h;
            media.push(item);
            return;
        }

        // 若当前节点是音频节点但主 URL 不带后缀
        const isAudioNode = node.type === 'gen-music' || node.type === 'gen-speech' || node.previewType === 'audio';
        if (urlOk && (forcedKind === 'audio' || (isAudioNode && !isImageMediaUrl(urlOk)))) {
            if (seen.has(urlOk)) return;
            seen.add(urlOk);
            media.push({ kind: 'audio', url: urlOk });
            return;
        }

        const chosenUrl = urlOk && isImageMediaUrl(urlOk) ? urlOk : thumbOk && isImageMediaUrl(thumbOk) ? thumbOk : '';
        if (!chosenUrl) {
            if (typeof rawUrl === 'string' && rawUrl.trim() && isLocalOnlyMediaValue(rawUrl)) {
                skippedLocal += 1;
            }
            return;
        }
        if (seen.has(chosenUrl)) return;
        seen.add(chosenUrl);

        const isVideoNode = node.type === 'video-input' || node.type === 'gen-video' || node.previewType === 'video';
        const kind: SharedMediaKind = forcedKind ?? (isVideoNode ? 'video-poster' : isAudioNode ? 'audio' : 'image');
        const item: SharedMediaItem = {
            kind,
            url: chosenUrl,
        };
        if (thumbOk && thumbOk !== chosenUrl && isImageMediaUrl(thumbOk)) {
            item.thumbUrl = thumbOk;
        }
        if (size?.w && size.w > 0) item.width = size.w;
        if (size?.h && size.h > 0) item.height = size.h;
        media.push(item);
    };

    const settings = (node.settings ?? {}) as Record<string, unknown>;
    const isVideoNode = node.type === 'video-input' || node.type === 'gen-video' || node.previewType === 'video';
    const ossRemote = settings._ossRemoteUrl;
    const previewOssRemote = settings.previewOssRemoteUrl;
    const sourceRemoteResult = settings._sourceRemoteResultUrl;
    const ossThumb = settings._ossThumbnailUrl;
    const nodeThumb = node.thumbnailUrl ?? settings.thumbnailUrl;
    const poster = node.videoPosterUrl ?? settings.videoPosterUrl;
    const bestPoster = isPublicHttpMediaUrl(poster) && isImageMediaUrl(poster)
        ? normalizeUrl(poster)
        : isPublicHttpMediaUrl(ossThumb) && isImageMediaUrl(ossThumb)
          ? normalizeUrl(ossThumb)
          : isPublicHttpMediaUrl(nodeThumb) && isImageMediaUrl(nodeThumb)
            ? normalizeUrl(nodeThumb)
            : undefined;

    // 1. 音频节点优先取真实音频 URL（避免被当成图片）
    const isAudioNode = node.type === 'gen-music' || node.type === 'gen-speech' || node.previewType === 'audio';
    if (isAudioNode) {
        const audioCandidate = isPublicHttpMediaUrl(ossRemote)
            ? ossRemote
            : isPublicHttpMediaUrl(sourceRemoteResult)
              ? sourceRemoteResult
              : isPublicHttpMediaUrl(settings.audioUrl)
                ? settings.audioUrl
                : isPublicHttpMediaUrl(node.content)
                  ? node.content
                  : node.content;
        pushMedia(audioCandidate, undefined, 'audio');
        return { media, skippedLocal };
    }

    // 2. 预览节点 / 生成节点多视频列表
    if (Array.isArray(node.previewMjVideos) && node.previewMjVideos.length > 0) {
        for (const vid of node.previewMjVideos) {
            pushMedia(vid, bestPoster, 'video');
        }
    }
    if (isPublicHttpMediaUrl(node.selectedPreviewVideo)) {
        const playable = resolvePlayableVideoCandidate(node.selectedPreviewVideo);
        pushMedia(playable ?? node.selectedPreviewVideo, bestPoster, playable ? 'video' : undefined);
    }

    // 3. 生成结果列表（保留完整多图/多视频结果）
    const generatedImages = Array.isArray(settings.generatedImages) ? settings.generatedImages : [];
    for (const entry of generatedImages) {
        if (!entry || typeof entry !== 'object') continue;
        const g = entry as { fullUrl?: unknown; thumbUrl?: unknown; url?: unknown; originalUrl?: unknown; videoUrl?: unknown; type?: unknown };
        const full = g.fullUrl ?? g.videoUrl ?? g.originalUrl ?? g.url;
        const playable = (isVideoNode || g.type === 'video')
            ? [g.fullUrl, g.videoUrl, g.originalUrl, g.url, g.thumbUrl].map(resolvePlayableVideoCandidate).find(Boolean) ?? null
            : null;
        const thumb = g.thumbUrl ?? bestPoster ?? (
            playable && typeof full === 'string' && isPublicHttpMediaUrl(full) && isImageMediaUrl(normalizeUrl(full)) && normalizeUrl(full) !== playable
                ? normalizeUrl(full)
                : undefined
        );
        if (playable) {
            pushMedia(playable, thumb, 'video');
        } else {
            pushMedia(full, thumb, g.type === 'video' ? 'video-poster' : undefined);
        }
    }

    // 4. 预览节点多图（MJ / 批图；视频回传时 previewMjImages 亦可能保存 remoteUrls）
    let selectedMediaIndex: number | undefined;
    if (Array.isArray(node.previewMjImages) && node.previewMjImages.length > 0) {
        const selectedRaw = isPublicHttpMediaUrl(node.selectedPreviewImage)
            ? normalizeUrl(node.selectedPreviewImage)
            : '';
        for (const img of node.previewMjImages) {
            const beforeLen = media.length;
            const playable = isVideoNode ? resolvePlayableVideoCandidate(img) : null;
            pushMedia(playable ?? img, bestPoster, playable ? 'video' : undefined);
            if (selectedRaw && isPublicHttpMediaUrl(img) && normalizeUrl(img) === selectedRaw && media.length > beforeLen) {
                selectedMediaIndex = media.length - 1;
            }
        }
    }

    // 5. 平铺节点贴图
    if (Array.isArray(settings.tileScenes)) {
        for (const scene of settings.tileScenes) {
            if (!scene || typeof scene !== 'object') continue;
            const s = scene as { url?: unknown; thumbnailUrl?: unknown; width?: unknown; height?: unknown };
            pushMedia(s.url, s.thumbnailUrl, 'image', {
                w: typeof s.width === 'number' ? s.width : undefined,
                h: typeof s.height === 'number' ? s.height : undefined,
            });
        }
    }

    // 6. 主内容 / OSS 远端 / 封面兜底
    if (media.length === 0) {
        const primaryUrl = isPublicHttpMediaUrl(ossRemote)
            ? ossRemote
            : isPublicHttpMediaUrl(previewOssRemote)
              ? previewOssRemote
              : isPublicHttpMediaUrl(sourceRemoteResult)
                ? sourceRemoteResult
                : isPublicHttpMediaUrl(settings.videoUrl)
                  ? settings.videoUrl
                  : isPublicHttpMediaUrl(settings.klingVideoUrl)
                    ? settings.klingVideoUrl
                    : isPublicHttpMediaUrl(settings.remoteVideoUrl)
                      ? settings.remoteVideoUrl
                      : isPublicHttpMediaUrl(settings.originalResultUrl)
                        ? settings.originalResultUrl
                        : isPublicHttpMediaUrl(settings.audioUrl)
                          ? settings.audioUrl
                          : isPublicHttpMediaUrl(node.selectedPreviewImage)
                            ? node.selectedPreviewImage
                            : isPublicHttpMediaUrl(node.content)
                              ? node.content
                              : isPublicHttpMediaUrl(settings.imageUrl)
                                ? settings.imageUrl
                                : isPublicHttpMediaUrl(poster)
                                  ? poster
                                  : isPublicHttpMediaUrl(nodeThumb)
                                    ? nodeThumb
                                    : node.content;
        const playable = isVideoNode ? resolvePlayableVideoCandidate(primaryUrl) : null;
        const fallbackThumb = bestPoster ?? (
            playable && typeof primaryUrl === 'string' && isPublicHttpMediaUrl(primaryUrl) && isImageMediaUrl(normalizeUrl(primaryUrl)) && normalizeUrl(primaryUrl) !== playable
                ? normalizeUrl(primaryUrl)
                : undefined
        );
        pushMedia(playable ?? primaryUrl, fallbackThumb, playable ? 'video' : undefined);
    } else if (bestPoster && !media[0].thumbUrl && normalizeUrl(bestPoster) !== media[0].url && media[0].kind !== 'audio') {
        media[0].thumbUrl = normalizeUrl(bestPoster);
    }

    // 7. 视频节点或仅有 video-poster 时，从所有远端字段、版本历史、截帧原链与 OSS 索引尽力升级为真实可播 video
    if ((isVideoNode || media.some((m) => m.kind === 'video-poster')) && !media.some((m) => m.kind === 'video')) {
        const versionCandidates: unknown[] = [];
        if (Array.isArray(settings.generationVersions) && settings.generationVersions.length > 0) {
            const versions = settings.generationVersions as Array<Record<string, unknown>>;
            const activeIdx = Math.max(0, Math.min(Number(settings.activeGenerationVersionIndex ?? 0), versions.length - 1));
            const ordered = [versions[activeIdx], ...versions.filter((_, idx) => idx !== activeIdx)];
            for (const ver of ordered) {
                if (!ver || typeof ver !== 'object') continue;
                versionCandidates.push(ver._ossRemoteUrl, ver.videoUrl, ver.fullUrl, ver.url, ver.content);
            }
        }
        const rawCandidates: unknown[] = [
            ossRemote,
            previewOssRemote,
            sourceRemoteResult,
            settings.videoUrl,
            settings.klingVideoUrl,
            settings.remoteVideoUrl,
            settings._remoteVideoUrl,
            settings.originalResultUrl,
            settings._pendingRemoteResultUrl,
            node.selectedPreviewVideo,
            ...(Array.isArray(node.previewMjVideos) ? node.previewMjVideos : []),
            ...(Array.isArray(node.previewMjImages) ? node.previewMjImages : []),
            ...generatedImages.flatMap((entry) => {
                if (!entry || typeof entry !== 'object') return [];
                const g = entry as { fullUrl?: unknown; videoUrl?: unknown; originalUrl?: unknown; url?: unknown; thumbUrl?: unknown };
                return [g.fullUrl, g.videoUrl, g.originalUrl, g.url, g.thumbUrl];
            }),
            ...versionCandidates,
            ossThumb,
            node.videoPosterUrl,
            settings.videoPosterUrl,
            node.content,
            ...media.filter((m) => m.kind === 'video-poster').map((m) => m.url),
        ];
        let recoveredVideo: string | null = null;
        for (const candidate of rawCandidates) {
            recoveredVideo = resolvePlayableVideoCandidate(candidate);
            if (recoveredVideo) break;
        }
        if (recoveredVideo) {
            const posterIdx = media.findIndex((m) => m.kind === 'video-poster');
            if (posterIdx >= 0) {
                const prev = media[posterIdx];
                media[posterIdx] = {
                    kind: 'video',
                    url: recoveredVideo,
                    thumbUrl: prev.url !== recoveredVideo ? prev.url : bestPoster,
                    ...(prev.width ? { width: prev.width } : {}),
                    ...(prev.height ? { height: prev.height } : {}),
                };
                selectedMediaIndex = posterIdx;
            } else {
                media.unshift({
                    kind: 'video',
                    url: recoveredVideo,
                    ...(bestPoster && bestPoster !== recoveredVideo ? { thumbUrl: bestPoster } : {}),
                });
                selectedMediaIndex = 0;
            }
        }
    } else if (isVideoNode && media.some((m) => m.kind === 'video')) {
        const currentIdx = selectedMediaIndex ?? 0;
        if (media[currentIdx]?.kind === 'video-poster') {
            selectedMediaIndex = media.findIndex((m) => m.kind === 'video');
        }
    }

    // 8. 输入媒体数组（仅补充尚未收录的公网媒体）
    if (Array.isArray(settings.inputMedia) && media.length === 0) {
        for (const im of settings.inputMedia) {
            if (!im || typeof im !== 'object') continue;
            const m = im as { url?: unknown; type?: unknown };
            const isVid = m.type === 'video';
            const playable = isVid ? resolvePlayableVideoCandidate(m.url) : null;
            pushMedia(playable ?? m.url, bestPoster, playable ? 'video' : isVid ? 'video-poster' : 'image');
        }
    }

    if (isVideoNode && !media.some((m) => m.kind === 'video')) {
        const hasLocalVideo = [
            settings._localVideoPlaybackUrl,
            node.selectedPreviewVideo,
            node.content,
            ...generatedImages.flatMap((entry) => {
                if (!entry || typeof entry !== 'object') return [];
                const g = entry as { fullUrl?: unknown; url?: unknown };
                return [g.fullUrl, g.url];
            }),
        ].some((u) => isLocalOnlyMediaValue(u));
        if (hasLocalVideo) skippedLocal += 1;
    }

    if (media.length === 0 && skippedLocal === 0 && isLocalOnlyMediaValue(node.content)) {
        skippedLocal = 1;
    }

    return {
        media,
        ...(selectedMediaIndex !== undefined ? { selectedMediaIndex } : {}),
        skippedLocal,
    };
}

function sanitizeTextBoxes(boxes: CanvasTextBox[] | undefined): CanvasTextBox[] | undefined {
    if (!Array.isArray(boxes) || boxes.length === 0) return undefined;
    return boxes.slice(0, 500).map((box, idx) => ({
        id: `tb_${idx + 1}`,
        x: finiteOr(box.x, 0),
        y: finiteOr(box.y, 0),
        width: finiteOr(box.width, 220),
        height: finiteOr(box.height, 80),
        text: String(box.text ?? '').slice(0, 12000),
        fontSize: finiteOr(box.fontSize, 16),
        color: typeof box.color === 'string' ? box.color : '#f1f0eb',
        bold: Boolean(box.bold),
        italic: Boolean(box.italic),
        underline: Boolean(box.underline),
        strike: Boolean(box.strike),
        fontFamily: box.fontFamily,
        align: box.align === 'center' || box.align === 'right' ? box.align : 'left',
    }));
}

function sanitizeDoodleStrokes(strokes: CanvasDoodleStroke[] | undefined): CanvasDoodleStroke[] | undefined {
    if (!Array.isArray(strokes) || strokes.length === 0) return undefined;
    return strokes.slice(0, 800).map((stroke, idx) => ({
        id: `st_${idx + 1}`,
        color: typeof stroke.color === 'string' ? stroke.color : '#f1f0eb',
        width: finiteOr(stroke.width, 2),
        points: Array.isArray(stroke.points)
            ? stroke.points.slice(0, 4000).map((p) => ({
                  x: Math.round(finiteOr(p.x, 0) * 10) / 10,
                  y: Math.round(finiteOr(p.y, 0) * 10) / 10,
              }))
            : [],
    }));
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 静态隐私扫描闸门：确保导出的 JSON 中不含任何密钥、凭证或本机绝对路径。
 * 报错仅说明命中类别，绝不回显敏感值本身。
 */
export function assertSnapshotNoSecrets(jsonText: string, hints: PrivacyScanConfigHints = {}): void {
    const ak = hints.accessKeyId?.trim();
    if (ak && ak.length >= 6 && jsonText.includes(ak)) {
        throw new Error('隐私安全拦截：快照中检测到图床 AccessKey，已中止上传');
    }
    const sk = hints.accessKeySecret?.trim();
    if (sk && sk.length >= 6 && jsonText.includes(sk)) {
        throw new Error('隐私安全拦截：快照中检测到图床 SecretKey，已中止上传');
    }

    const bucket = hints.bucket?.trim();
    const domain = (hints.qiniuDomain ?? '').trim().toLowerCase();
    if (bucket && bucket.length >= 6 && !domain.includes(bucket.toLowerCase())) {
        const bucketRe = new RegExp(`(?<![a-zA-Z0-9-])${escapeRegExp(bucket)}(?![a-zA-Z0-9-])`);
        if (bucketRe.test(jsonText)) {
            throw new Error('隐私安全拦截：快照中检测到图床 Bucket 名称，已中止上传');
        }
    }

    const rules: Array<{ label: string; pattern: RegExp }> = [
        { label: 'API 密钥字段', pattern: /"(?:apiKey|api_key|accessKeyId|accessKeySecret|access_key_id|access_key_secret|secretKey|secret_key|cleanupToken|authorization|password|photoCraftCloudProject)"\s*:/i },
        { label: 'OpenAI/网关风格密钥', pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/ },
        { label: 'Bearer 鉴权凭证', pattern: /\bBearer\s+[A-Za-z0-9._-]{16,}/i },
        { label: '云厂商 AccessKey', pattern: /\b(?:AKIA[0-9A-Z]{16}|LTAI[A-Za-z0-9]{12,})\b/ },
        { label: '七牛 S3 管理域名', pattern: /qiniucs\.com/i },
        { label: '本机 Windows 路径', pattern: /(?<![a-zA-Z])[A-Za-z]:\\\\/ },
        { label: '本机 macOS/Linux 用户路径', pattern: /(?:\/Users\/|\/home\/)[^"'\s/]+\// },
        { label: '桌面本地资源协议', pattern: /(?:asset:\/\/localhost|https?:\/\/asset\.localhost|tauri:\/\/localhost|file:\/\/\/)/i },
    ];

    for (const rule of rules) {
        if (rule.pattern.test(jsonText)) {
            throw new Error(`隐私安全拦截：快照中检测到${rule.label}，已中止上传`);
        }
    }
}

/** 将当前画布项目构造为脱敏的 SharedCanvasSnapshotV1（不读取生成历史） */
export function buildSharedCanvasSnapshot(
    source: CanvasShareSourceDocument,
    privacyHints?: PrivacyScanConfigHints,
    options?: BuildSharedSnapshotOptions,
): BuildSharedSnapshotResult {
    const now = options?.updatedAt ?? Date.now();
    const createdAt = options?.createdAt ?? now;

    const nodeIdMap = new Map<string, string>();
    source.nodes.forEach((node, idx) => {
        nodeIdMap.set(node.id, `n${idx + 1}`);
    });

    const groupIdMap = new Map<string, string>();
    source.groups.forEach((group, idx) => {
        groupIdMap.set(group.id, `g${idx + 1}`);
    });

    let totalMedia = 0;
    let skippedLocalMediaCount = 0;

    const nodes: SharedCanvasNodeV1[] = source.nodes.map((node) => {
        const settings = (node.settings ?? {}) as Record<string, unknown>;
        const { media, selectedMediaIndex, skippedLocal } = collectNodeMedia(node, options?.resolveOriginalUrl);
        totalMedia += media.length;
        skippedLocalMediaCount += skippedLocal;

        const isTextNode = node.type === 'text-node' || node.type === 'novel-input' || node.type === 'character-description' || node.type === 'scene-description';
        const textCandidate = isTextNode
            ? pickString(settings.textNodeDisplayText) ?? (isPlainTextContent(node.content) ? pickString(node.content) : undefined) ?? pickString(settings.outputContent)
            : pickString(settings.outputContent);

        const promptCandidate =
            pickString(node.prompt) ??
            pickString(settings.userPrompt) ??
            undefined;

        const out: SharedCanvasNodeV1 = {
            id: nodeIdMap.get(node.id)!,
            type: node.type,
            x: Math.round(finiteOr(node.x, 0) * 10) / 10,
            y: Math.round(finiteOr(node.y, 0) * 10) / 10,
            width: Math.max(80, Math.round(finiteOr(node.width, 320) * 10) / 10),
            height: Math.max(60, Math.round(finiteOr(node.height, 240) * 10) / 10),
            media,
        };

        const title = pickString(node.nodeName, 200);
        if (title) out.title = title;
        if (promptCandidate) out.prompt = promptCandidate;
        if (textCandidate) out.text = textCandidate;
        if (node.previewType) out.previewType = node.previewType;
        const ratio = pickString(settings.ratio, 40);
        if (ratio) out.ratio = ratio;
        const resolution = sanitizeResolutionLabel(settings.previewActualSize ?? settings.previewSize, node.videoMeta);
        if (resolution) out.resolution = resolution;
        const videoMeta = sanitizeVideoMeta(node.videoMeta);
        if (videoMeta) out.videoMeta = videoMeta;
        const model = sanitizeSafeDisplayToken(settings.model);
        if (model) out.model = model;
        const videoMode = sanitizeSafeDisplayToken(settings.videoMode, 40);
        if (videoMode) out.videoMode = videoMode;
        const videoResolution = sanitizeSafeDisplayToken(settings.resolution, 24);
        if (videoResolution) out.videoResolution = videoResolution;
        if (typeof settings.veoFramesMode === 'boolean') out.veoFramesMode = settings.veoFramesMode;
        const quality = sanitizeSafeDisplayToken(settings.quality, 24);
        if (quality) out.quality = quality;
        if (typeof settings.duration === 'string' || typeof settings.duration === 'number') {
            out.duration = node.type === 'gen-video'
                ? (normalizeVideoDurationLabel(settings.duration) ?? settings.duration)
                : settings.duration;
        } else if (typeof node.videoMeta?.duration === 'number' && Number.isFinite(node.videoMeta.duration) && node.videoMeta.duration > 0) {
            out.duration = node.type === 'gen-video'
                ? `${Math.round(node.videoMeta.duration)}s`
                : Math.round(node.videoMeta.duration * 10) / 10;
        }
        const displaySettings = sanitizeDisplaySettings(settings);
        if (displaySettings) out.displaySettings = displaySettings;
        const musicTitle = pickString(settings.musicTitle, 200);
        if (musicTitle) out.musicTitle = musicTitle;
        const lyrics = pickString(settings.lyrics, 8000);
        if (lyrics) out.lyrics = lyrics;
        if (selectedMediaIndex !== undefined) out.selectedMediaIndex = selectedMediaIndex;

        return out;
    });

    const connections: SharedCanvasConnectionV1[] = [];
    source.connections.forEach((conn, idx) => {
        const from = nodeIdMap.get(conn.from);
        const to = nodeIdMap.get(conn.to);
        if (!from || !to) return;
        const item: SharedCanvasConnectionV1 = {
            id: `c${idx + 1}`,
            from,
            to,
        };
        if (conn.inputType) item.inputType = String(conn.inputType);
        if (conn.referenceRole) item.referenceRole = String(conn.referenceRole);
        if (conn.fromGroupId && groupIdMap.has(conn.fromGroupId)) {
            item.fromGroupId = groupIdMap.get(conn.fromGroupId);
        }
        if (Array.isArray(conn.fromGroupNodeIds) && conn.fromGroupNodeIds.length > 0) {
            const mapped = conn.fromGroupNodeIds
                .map((nid) => nodeIdMap.get(nid))
                .filter((nid): nid is string => Boolean(nid));
            if (mapped.length > 0) item.fromGroupNodeIds = mapped;
        }
        connections.push(item);
    });

    const groups: SharedCanvasGroupV1[] = source.groups.map((group) => ({
        id: groupIdMap.get(group.id)!,
        name: String(group.name || '分组').slice(0, 120),
        color: typeof group.color === 'string' ? group.color : '#676661',
        nodeIds: (group.nodeIds || [])
            .map((nid) => nodeIdMap.get(nid))
            .filter((nid): nid is string => Boolean(nid)),
    }));

    const textBoxes = sanitizeTextBoxes(source.canvasTextBoxes);
    const doodleStrokes = sanitizeDoodleStrokes(source.canvasDoodleStrokes);

    const snapshot: SharedCanvasSnapshotV1 = {
        version: SHARED_CANVAS_SNAPSHOT_VERSION,
        createdAt,
        updatedAt: now,
        projectName: pickString(source.projectName, 120) ?? '未命名画布',
        view: {
            x: Math.round(finiteOr(source.view?.x, 0) * 10) / 10,
            y: Math.round(finiteOr(source.view?.y, 0) * 10) / 10,
            zoom: Math.max(0.05, Math.min(4, finiteOr(source.view?.zoom, 1))),
        },
        nodes,
        connections,
        groups,
        ...(textBoxes ? { textBoxes } : {}),
        ...(doodleStrokes ? { doodleStrokes } : {}),
    };

    const jsonText = JSON.stringify(snapshot);
    assertSnapshotNoSecrets(jsonText, privacyHints);

    return {
        snapshot,
        nodeCount: nodes.length,
        mediaCount: totalMedia,
        skippedLocalMediaCount,
        jsonBytes: new TextEncoder().encode(jsonText),
    };
}

/** 解析并校验远端拉取的快照 JSON（兼容旧快照并自动识别音视频后缀） */
export function parseSharedCanvasSnapshot(rawJson: string): SharedCanvasSnapshotV1 {
    let parsed: unknown;
    try {
        parsed = JSON.parse(rawJson);
    } catch {
        throw new Error('分享内容格式异常，无法解析');
    }
    if (!parsed || typeof parsed !== 'object') {
        throw new Error('分享内容为空或格式无效');
    }
    const obj = parsed as Partial<SharedCanvasSnapshotV1>;
    if (obj.version !== 1 || !Array.isArray(obj.nodes)) {
        throw new Error('不支持的分享快照版本');
    }
    return {
        version: 1,
        createdAt: finiteOr(obj.createdAt, Date.now()),
        updatedAt: finiteOr(obj.updatedAt, Date.now()),
        projectName: pickString(obj.projectName, 120) ?? '分享画布',
        view: {
            x: finiteOr(obj.view?.x, 0),
            y: finiteOr(obj.view?.y, 0),
            zoom: Math.max(0.05, Math.min(4, finiteOr(obj.view?.zoom, 1))),
        },
        nodes: obj.nodes.filter((n): n is SharedCanvasNodeV1 => Boolean(n && typeof n === 'object' && typeof n.id === 'string')).map((n) => {
            const isVideoNode = n.type === 'video-input' || n.type === 'gen-video' || n.previewType === 'video';
            const media: SharedMediaItem[] = Array.isArray(n.media)
                ? n.media.filter((m): m is SharedMediaItem => Boolean(m && typeof m === 'object' && isPublicHttpMediaUrl(m.url)))
                    .map((m) => {
                        const url = normalizeUrl(m.url);
                        const rawKind: SharedMediaKind =
                            m.kind === 'video'
                                ? 'video'
                                : m.kind === 'audio'
                                  ? 'audio'
                                  : m.kind === 'video-poster'
                                    ? 'video-poster'
                                    : 'image';
                        const kind = inferMediaKindFromUrl(url, rawKind);
                        // 兼容旧快照：若视频封面本质是 vframe/video-snapshot 截帧 URL，剥参数恢复可播放视频
                        if ((kind === 'video-poster' || (isVideoNode && kind === 'image')) && isOssVideoFrameUrl(url)) {
                            const recovered = recoverVideoUrlFromSnapshotProcess(url);
                            if (recovered) {
                                return {
                                    kind: 'video' as const,
                                    url: recovered,
                                    thumbUrl: url,
                                    ...(typeof m.width === 'number' && m.width > 0 ? { width: m.width } : {}),
                                    ...(typeof m.height === 'number' && m.height > 0 ? { height: m.height } : {}),
                                };
                            }
                        }
                        return {
                            kind,
                            url,
                            ...(isPublicHttpMediaUrl(m.thumbUrl) && isImageMediaUrl(m.thumbUrl)
                                ? { thumbUrl: normalizeUrl(m.thumbUrl) }
                                : {}),
                            ...(typeof m.width === 'number' && m.width > 0 ? { width: m.width } : {}),
                            ...(typeof m.height === 'number' && m.height > 0 ? { height: m.height } : {}),
                        };
                    })
                : [];
            let selectedMediaIndex = typeof n.selectedMediaIndex === 'number' ? n.selectedMediaIndex : undefined;
            if (isVideoNode && media.some((m) => m.kind === 'video')) {
                const idx = selectedMediaIndex ?? 0;
                if (media[idx]?.kind === 'video-poster') {
                    selectedMediaIndex = media.findIndex((m) => m.kind === 'video');
                }
            }
            return {
                id: n.id,
                type: n.type,
                x: finiteOr(n.x, 0),
                y: finiteOr(n.y, 0),
                width: Math.max(80, finiteOr(n.width, 320)),
                height: Math.max(60, finiteOr(n.height, 240)),
                ...(typeof n.title === 'string' && n.title ? { title: n.title } : {}),
                ...(typeof n.prompt === 'string' && n.prompt ? { prompt: n.prompt } : {}),
                ...(typeof n.text === 'string' && n.text ? { text: n.text } : {}),
                ...(n.previewType ? { previewType: n.previewType } : {}),
                ...(typeof n.ratio === 'string' && n.ratio ? { ratio: n.ratio } : {}),
                ...(sanitizeResolutionLabel(n.resolution) ? { resolution: sanitizeResolutionLabel(n.resolution) } : {}),
                ...(sanitizeVideoMeta(n.videoMeta) ? { videoMeta: sanitizeVideoMeta(n.videoMeta) } : {}),
                ...(sanitizeSafeDisplayToken(n.model) ? { model: sanitizeSafeDisplayToken(n.model) } : {}),
                ...(sanitizeSafeDisplayToken(n.videoMode, 40) ? { videoMode: sanitizeSafeDisplayToken(n.videoMode, 40) } : {}),
                ...(sanitizeSafeDisplayToken(n.videoResolution, 24) ? { videoResolution: sanitizeSafeDisplayToken(n.videoResolution, 24) } : {}),
                ...(typeof n.veoFramesMode === 'boolean' ? { veoFramesMode: n.veoFramesMode } : {}),
                ...(sanitizeSafeDisplayToken(n.quality, 24) ? { quality: sanitizeSafeDisplayToken(n.quality, 24) } : {}),
                ...(typeof n.duration === 'string' || typeof n.duration === 'number' ? { duration: n.duration } : {}),
                ...(sanitizeDisplaySettings(n.displaySettings) ? { displaySettings: sanitizeDisplaySettings(n.displaySettings) } : {}),
                ...(typeof n.musicTitle === 'string' && n.musicTitle ? { musicTitle: n.musicTitle } : {}),
                ...(typeof n.lyrics === 'string' && n.lyrics ? { lyrics: n.lyrics } : {}),
                media,
                ...(selectedMediaIndex !== undefined ? { selectedMediaIndex } : {}),
            };
        }),
        connections: Array.isArray(obj.connections)
            ? obj.connections.filter((c): c is SharedCanvasConnectionV1 => Boolean(c && typeof c === 'object' && typeof c.from === 'string' && typeof c.to === 'string'))
            : [],
        groups: Array.isArray(obj.groups)
            ? obj.groups.filter((g): g is SharedCanvasGroupV1 => Boolean(g && typeof g === 'object' && typeof g.id === 'string'))
            : [],
        ...(Array.isArray(obj.textBoxes) ? { textBoxes: sanitizeTextBoxes(obj.textBoxes) } : {}),
        ...(Array.isArray(obj.doodleStrokes) ? { doodleStrokes: sanitizeDoodleStrokes(obj.doodleStrokes) } : {}),
    };
}

/**
 * 将快照节点的展示/模型配置字段还原为 Atelier 节点 settings。
 * 供「分享预览沙盒（hydrateSharedCanvasSnapshot）」与「保存副本/转存（importSharedCanvasProject）」共用，
 * 保证两处视频/图片模型参数完全一致且只放行白名单标量字段。
 */
export function buildSharedNodeSettings(
    sNode: SharedCanvasNodeV1,
    options?: { isSharedPreview?: boolean },
): Record<string, unknown> {
    const isTextNode =
        sNode.type === 'text-node' ||
        sNode.type === 'novel-input' ||
        sNode.type === 'character-description' ||
        sNode.type === 'scene-description';

    const settings: Record<string, unknown> = {
        ...(sanitizeDisplaySettings(sNode.displaySettings) ?? {}),
        ...(options?.isSharedPreview ? { _isSharedPreviewNode: true } : {}),
    };
    if (sNode.ratio) settings.ratio = sNode.ratio;
    if (sNode.resolution) settings.previewActualSize = sNode.resolution;
    if (sNode.model) settings.model = sNode.model;
    if (sNode.videoMode) settings.videoMode = sNode.videoMode;
    if (sNode.videoResolution) settings.resolution = sNode.videoResolution;
    if (typeof sNode.veoFramesMode === 'boolean') settings.veoFramesMode = sNode.veoFramesMode;
    if (sNode.quality) settings.quality = sNode.quality;
    if (sNode.duration !== undefined) {
        settings.duration = sNode.type === 'gen-video'
            ? (normalizeVideoDurationLabel(sNode.duration) ?? sNode.duration)
            : sNode.duration;
    }
    if (sNode.musicTitle) settings.musicTitle = sNode.musicTitle;
    if (sNode.lyrics) settings.lyrics = sNode.lyrics;
    if (isTextNode && sNode.text) settings.textNodeDisplayText = sNode.text;
    return settings;
}

/**
 * 将只读分享快照还原为真实 Atelier 画布文档（用于原生画布沙盒预览，零密钥零本地路径）。
 * 所有节点标记 `_isSharedPreviewNode: true`，以便本地缓存模式下也能直接播放公网视频。
 */
export function hydrateSharedCanvasSnapshot(snapshot: SharedCanvasSnapshotV1): {
    nodes: CanvasNode[];
    connections: Connection[];
    groups: NodeGroup[];
    view: ViewState;
    canvasTextBoxes: CanvasTextBox[];
    canvasDoodleStrokes: CanvasDoodleStroke[];
} {
    const now = snapshot.updatedAt || Date.now();
    const nodes: CanvasNode[] = snapshot.nodes.map((sNode) => {
        const primaryIndex = Math.min(
            Math.max(0, sNode.selectedMediaIndex ?? 0),
            Math.max(0, sNode.media.length - 1),
        );
        const primary = sNode.media[primaryIndex];
        const effectiveKind = primary
            ? (primary.kind === 'audio' || isAudioMediaUrl(primary.url)
                ? 'audio'
                : primary.kind === 'video' || isVideoMediaUrl(primary.url)
                  ? 'video'
                  : primary.kind)
            : null;
        const isTextNode =
            sNode.type === 'text-node' ||
            sNode.type === 'novel-input' ||
            sNode.type === 'character-description' ||
            sNode.type === 'scene-description';

        const settings = buildSharedNodeSettings(sNode, { isSharedPreview: true });

        const out: CanvasNode = {
            id: sNode.id,
            type: sNode.type,
            x: sNode.x,
            y: sNode.y,
            width: sNode.width,
            height: sNode.height,
            ...(sNode.title ? { nodeName: sNode.title } : {}),
            ...(sNode.prompt ? { prompt: sNode.prompt } : {}),
            ...(sNode.previewType ? { previewType: sNode.previewType } : {}),
            ...(sNode.videoMeta ? { videoMeta: sNode.videoMeta } : {}),
            settings,
        };

        if (isTextNode && sNode.text) {
            out.content = sNode.text;
        } else if (primary) {
            if (effectiveKind === 'audio') {
                out.content = primary.url;
                out.previewType = 'audio';
                settings.audioUrl = primary.url;
                settings._ossRemoteUrl = primary.url;
            } else if (effectiveKind === 'video') {
                out.content = primary.url;
                out.previewType = 'video';
                settings._ossRemoteUrl = primary.url;
                if (primary.thumbUrl) {
                    out.videoPosterUrl = primary.thumbUrl;
                    out.thumbnailUrl = primary.thumbUrl;
                    settings.videoPosterUrl = primary.thumbUrl;
                    settings._ossThumbnailUrl = primary.thumbUrl;
                }
                if (sNode.type === 'preview') {
                    out.selectedPreviewVideo = primary.url;
                    out.previewMjVideos = sNode.media
                        .filter((m) => m.kind === 'video' || isVideoMediaUrl(m.url))
                        .map((m) => m.url);
                }
            } else {
                const display = primary.thumbUrl || primary.url;
                out.content = primary.url;
                out.thumbnailUrl = display;
                settings._ossRemoteUrl = primary.url;
                settings._ossThumbnailUrl = display;
                if (effectiveKind === 'video-poster') {
                    out.videoPosterUrl = display;
                    settings.videoPosterUrl = display;
                }
                if (sNode.type === 'preview') {
                    out.selectedPreviewImage = primary.url;
                    const imgs = sNode.media.filter((m) => m.kind !== 'audio').map((m) => m.url);
                    if (imgs.length > 1) out.previewMjImages = imgs;
                }
            }

            if (sNode.type === 'gen-image' || sNode.type === 'gen-video') {
                settings.selectedMjImageIndex = primaryIndex;
                settings.generatedImages = sNode.media.map((m, idx) => ({
                    id: `${sNode.id}_m${idx}`,
                    fullUrl: m.url,
                    url: m.url,
                    thumbUrl: m.thumbUrl || m.url,
                    createdAt: now,
                    ...(m.kind === 'video' || m.kind === 'video-poster' || isVideoMediaUrl(m.url) ? { type: 'video' } : {}),
                }));
            }
        } else if (sNode.text) {
            out.content = sNode.text;
        }

        return out;
    });

    const connections: Connection[] = snapshot.connections.map((c) => ({
        id: c.id,
        from: c.from,
        to: c.to,
        ...(c.inputType ? { inputType: c.inputType as Connection['inputType'] } : {}),
        ...(c.referenceRole ? { referenceRole: c.referenceRole as Connection['referenceRole'] } : {}),
        ...(c.fromGroupId ? { fromGroupId: c.fromGroupId } : {}),
        ...(c.fromGroupNodeIds ? { fromGroupNodeIds: c.fromGroupNodeIds } : {}),
    }));

    const groups: NodeGroup[] = snapshot.groups.map((g) => ({
        id: g.id,
        name: g.name,
        color: g.color,
        nodeIds: g.nodeIds,
        createdAt: now,
        updatedAt: now,
    }));

    return {
        nodes,
        connections,
        groups,
        view: snapshot.view,
        canvasTextBoxes: snapshot.textBoxes ? [...snapshot.textBoxes] : [],
        canvasDoodleStrokes: snapshot.doodleStrokes ? [...snapshot.doodleStrokes] : [],
    };
}
