import Zip from 'jszip';
import type { ApiConfig } from '../../config/api.types';
import type { EditImageRunner } from '../../app/generation/editImage/editImageExecution';
import { isNanoBanana3OfficialModel } from '../../config/googleOfficialModels';
import { isGptImageBackgroundUiModel } from '../../utils/gptImage2OfficialSize';
import { isAnyGptImageFalModel } from '../../utils/gptImage2Fal';
import { isNanoBanana3FalModel } from '../../utils/nanoBanana3Fal';
import { resolveChatAgentImagePolicyControls } from '../../utils/chatAgentGenPrefs';
import { readLocalPreviewThumbnailAsUrl } from '../../utils/historyLocalAssetResolve';
import { loadLocalImage, localImageBlob } from '../localEdit/localEditRuntime';
import { clearDirectionBackground } from '../eightDirections/eightDirections';
import { cleanSequenceEdge, SEQUENCE_POST } from '../freeSequence/freeSequence';
import { encodeGifFrames } from '../videoToGif/encodeGifFrames';
import { MAX_TWEEN_EDGE } from '../frameTween/frameTween';
import { runFrameTween } from '../frameTween/frameTweenRuntime';
import { resizeProcessImage, type ProcessImage } from '../gameImageProcess/gameImageProcess';
import {
    buildSpriteHopPrompt,
    classifyActionMotion,
    computeNormalizationPlan,
    frameDisplayLabel,
    frameKeysForMode,
    hasNativeTransparency,
    measureAlphaBounds,
    packSpriteHopAtlas,
    resolveSpriteHopCellSize,
    sampleCornerRgb,
    walkCycleKeysForMode,
    type AlphaBounds,
    type SpriteHopAtlas,
    type SpriteHopDraft,
    type SpriteHopFrameKey,
    type SpriteHopFrameMode,
    type SpriteHopRecipe,
} from './spriteHop';

export type SpriteHopRawFrame = {
    key: SpriteHopFrameKey;
    rawBlob: Blob;
    rawWidth: number;
    rawHeight: number;
    cleanImage: ProcessImage;
    bounds: AlphaBounds;
    prompt: string;
    usedNativeAlpha: boolean;
};

export type SpriteHopPackedResult = {
    cellSize: number;
    sheetBlob: Blob;
    sheetWidth: number;
    sheetHeight: number;
    sheetThumbnail: Blob;
    atlas: SpriteHopAtlas;
    frames: Partial<Record<SpriteHopFrameKey, {
        key: SpriteHopFrameKey;
        label: string;
        normalizedBlob: Blob;
        previewBlob: Blob;
        normalizedImage: ProcessImage;
        bounds: AlphaBounds;
    }>>;
};

export type SpriteHopTweenWalkResult = {
    targetCount: 8 | 12;
    frameSize: number;
    frameBlobs: Blob[];
    sheetBlob: Blob;
    sheetWidth: number;
    sheetHeight: number;
    gifBlob: Blob;
    atlasJson: string;
};

export function supportsNativeTransparentModel(config: Pick<ApiConfig, 'id' | 'modelName'> | undefined): boolean {
    if (!config) return false;
    const id = String(config.id || '').trim();
    const modelName = String(config.modelName || '').trim();
    if (
        isNanoBanana3FalModel(id)
        || isNanoBanana3FalModel(modelName)
        || isNanoBanana3OfficialModel(id)
        || isNanoBanana3OfficialModel(modelName)
        || isAnyGptImageFalModel(id)
        || isGptImageBackgroundUiModel(id)
        || isGptImageBackgroundUiModel(modelName)
    ) {
        return true;
    }
    const policy = resolveChatAgentImagePolicyControls(id);
    if (policy.background?.options.some(option => option.value === 'transparent')) {
        return true;
    }
    return false;
}

export function buildSpriteHopModelSourceSettings(
    frameKey: SpriteHopFrameKey,
    useNativeTransparent: boolean,
    config: Pick<ApiConfig, 'id' | 'modelName'> | undefined,
): Record<string, unknown> {
    const thinking = frameKey === 'idle' ? 'medium' : 'minimal';
    const settings: Record<string, unknown> = {
        gptImageOutputFormat: 'png',
        nb3SoonOutputFormat: 'png',
        nb3ThinkingLevel: thinking,
        thinkingLevel: thinking,
    };
    if (useNativeTransparent) {
        settings.nb3Background = 'transparent';
        settings.gptImageBackground = 'transparent';
        settings.seedreamBackground = 'transparent';
        settings.background = 'transparent';
        const policyField = resolveChatAgentImagePolicyControls(config?.id).background?.field;
        if (policyField) settings[policyField] = 'transparent';
    } else {
        settings.nb3Background = 'opaque';
        settings.gptImageBackground = 'opaque';
        settings.seedreamBackground = 'opaque';
        settings.background = 'opaque';
    }
    return settings;
}

export function resolveSpriteHopNativeTransparent(
    draft: Pick<SpriteHopDraft, 'backgroundMode'>,
    config: Pick<ApiConfig, 'id' | 'modelName'> | undefined,
): boolean {
    if (draft.backgroundMode === 'native') return true;
    if (draft.backgroundMode === 'chroma') return false;
    return supportsNativeTransparentModel(config);
}

function hexToRgb(color: string): [number, number, number] {
    const clean = /^#[\da-f]{6}$/i.test(color) ? color : '#00ff00';
    return [
        parseInt(clean.slice(1, 3), 16),
        parseInt(clean.slice(3, 5), 16),
        parseInt(clean.slice(5, 7), 16),
    ];
}

function runFrameModel(
    sourceDataUrl: string,
    extraReferences: string[],
    prompt: string,
    frameKey: SpriteHopFrameKey,
    useNativeTransparent: boolean,
    draft: SpriteHopDraft,
    config: ApiConfig,
    run: EditImageRunner,
    signal: AbortSignal,
    progress: (n: number) => void,
): Promise<string[] | null> {
    signal.throwIfAborted();
    return new Promise<string[] | null>((resolve, reject) => {
        let task = '';
        let receiving = true;
        const cancelRemote = () => {
            if (task) window.dispatchEvent(new CustomEvent('cancelPolling', { detail: { taskId: task } }));
        };
        const stop = () => {
            receiving = false;
            cancelRemote();
            reject(new DOMException('已停止涂鸦精灵生成。', 'AbortError'));
        };
        signal.addEventListener('abort', stop, { once: true });
        const sourceSettings = buildSpriteHopModelSourceSettings(frameKey, useNativeTransparent, config);
        void Promise.resolve().then(() => {
            signal.throwIfAborted();
            return run(sourceDataUrl, prompt, { ...config }, '1:1', draft.resolution || 'Auto', {
                rawPrompt: true,
                preserveImageDimensions: true,
                refImages: extraReferences,
                platformGroup: draft.group || undefined,
                savedApiKeyId: draft.savedApiKeyId || undefined,
                sourceSettings,
                onRemoteTaskId: id => {
                    task = id;
                    if (signal.aborted) cancelRemote();
                },
                onProgress: n => {
                    if (receiving && !signal.aborted) progress(n);
                },
            });
        }).then(resolve, reject).finally(() => {
            receiving = false;
            signal.removeEventListener('abort', stop);
        });
    });
}

function cleanOpaqueBackdrop(image: ProcessImage, requestedKeyHex: string, usedNativePrompt: boolean): ProcessImage {
    const out: ProcessImage = { width: image.width, height: image.height, data: new Uint8ClampedArray(image.data) };
    const cornerRgb = sampleCornerRgb(out);
    const requestedRgb = hexToRgb(requestedKeyHex);
    const cornerDistToKey = Math.hypot(
        cornerRgb[0] - requestedRgb[0],
        cornerRgb[1] - requestedRgb[1],
        cornerRgb[2] - requestedRgb[2],
    );
    // If native transparent was requested (or the model ignored the exact chroma shade), trust the sampled corner color.
    const keyRgb = usedNativePrompt || cornerDistToKey > 64 ? cornerRgb : requestedRgb;
    clearDirectionBackground(out.data, out.width, out.height, keyRgb, 38);
    return cleanSequenceEdge(out, {
        ...SEQUENCE_POST,
        radius: 2,
        alpha: 20,
        strength: 55,
        clean: true,
    }, keyRgb);
}

export async function processRawSpriteFrameCanvas(
    canvas: HTMLCanvasElement,
    key: SpriteHopFrameKey,
    prompt: string,
    draft: Pick<SpriteHopDraft, 'chromaColor'>,
    usedNativePrompt: boolean,
): Promise<SpriteHopRawFrame> {
    const rawBlob = await localImageBlob(canvas);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('无法读取帧图像数据。');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const nativeAlpha = hasNativeTransparency(imageData.data, canvas.width, canvas.height);
    const cleanImage: ProcessImage = nativeAlpha
        ? { width: canvas.width, height: canvas.height, data: new Uint8ClampedArray(imageData.data) }
        : cleanOpaqueBackdrop({ width: canvas.width, height: canvas.height, data: new Uint8ClampedArray(imageData.data) }, draft.chromaColor, usedNativePrompt);
    const bounds = measureAlphaBounds(cleanImage.data, cleanImage.width, cleanImage.height);
    if (bounds.opaquePixels < 24 || bounds.width < 2 || bounds.height < 2) {
        throw new Error(`「${frameDisplayLabel(key, '动作')}」未检测到有效角色像素，请调整提示词、切换模型或换一种去背底色。`);
    }
    return {
        key,
        rawBlob,
        rawWidth: canvas.width,
        rawHeight: canvas.height,
        cleanImage,
        bounds,
        prompt,
        usedNativeAlpha: nativeAlpha,
    };
}

export function isTransientSpriteHopError(error: unknown): boolean {
    if (error instanceof DOMException && error.name === 'AbortError') return false;
    const message = error instanceof Error ? error.message : String(error || '');
    return /\b(429|502|503|504)\b|authentication_unavailable|temporarily\s+unavailable|service\s+unavailable|please\s+retry|overloaded|rate\s*limit/i.test(message);
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
        const onAbort = () => {
            clearTimeout(timer);
            reject(new DOMException('已停止涂鸦精灵生成。', 'AbortError'));
        };
        const timer = setTimeout(() => {
            signal.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        signal.addEventListener('abort', onAbort, { once: true });
    });
}

export async function generateSpriteHopFrame(
    frameKey: SpriteHopFrameKey,
    referenceCanvasOrUrl: HTMLCanvasElement | string,
    draft: SpriteHopDraft,
    config: ApiConfig,
    run: EditImageRunner,
    signal: AbortSignal,
    progress: (n: number) => void,
    startDelayMs = 0,
    extraReferences: string[] = [],
): Promise<SpriteHopRawFrame> {
    if (startDelayMs > 0) await waitWithAbort(startDelayMs, signal);
    const useNativeTransparent = resolveSpriteHopNativeTransparent(draft, config);
    const prompt = buildSpriteHopPrompt(frameKey, draft, useNativeTransparent, extraReferences.length > 0);
    const refDataUrl = typeof referenceCanvasOrUrl === 'string'
        ? referenceCanvasOrUrl
        : referenceCanvasOrUrl.toDataURL('image/png');
    const maxAttempts = 3;
    let urls: string[] | null = null;
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        signal.throwIfAborted();
        try {
            urls = await runFrameModel(refDataUrl, extraReferences, prompt, frameKey, useNativeTransparent, draft, config, run, signal, progress);
            lastError = undefined;
            break;
        } catch (error) {
            lastError = error;
            if (signal.aborted || attempt >= maxAttempts || !isTransientSpriteHopError(error)) {
                throw error;
            }
            progress(0);
            await waitWithAbort(1200 * attempt, signal);
        }
    }
    if (lastError) throw lastError;
    signal.throwIfAborted();
    if (!urls?.[0]) {
        throw new Error(`模型未返回「${frameDisplayLabel(frameKey, draft.actionLabel, draft.frameMode)}」帧图，请重试。`);
    }
    const loaded = await loadLocalImage({ url: urls[0] });
    try {
        signal.throwIfAborted();
        return await processRawSpriteFrameCanvas(loaded, frameKey, prompt, draft, useNativeTransparent);
    } finally {
        loaded.width = loaded.height = 1;
    }
}

export async function sourceMediaToDataUrl(draft: SpriteHopDraft): Promise<string> {
    if (!draft.source) throw new Error('请先添加角色图片或手绘涂鸦。');
    const img = await loadLocalImage(draft.source);
    try {
        const maxSide = 1024;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
        try {
            const ctx = canvas.getContext('2d')!;
            ctx.imageSmoothingEnabled = draft.style !== 'pixel';
            ctx.drawImage(img, 0, 0, w, h);
            return canvas.toDataURL('image/png');
        } finally {
            canvas.width = canvas.height = 1;
        }
    } finally {
        img.width = img.height = 1;
    }
}

export function processImageToDataUrl(image: ProcessImage): string {
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    try {
        const ctx = canvas.getContext('2d')!;
        const imgData = new ImageData(new Uint8ClampedArray(image.data), image.width, image.height);
        ctx.putImageData(imgData, 0, 0);
        return canvas.toDataURL('image/png');
    } finally {
        canvas.width = canvas.height = 1;
    }
}

export async function blobToProcessImage(blob: Blob): Promise<ProcessImage> {
    const url = URL.createObjectURL(blob);
    try {
        const canvas = await loadLocalImage({ url });
        try {
            const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            return { width: canvas.width, height: canvas.height, data: new Uint8ClampedArray(data) };
        } finally {
            canvas.width = canvas.height = 1;
        }
    } finally {
        URL.revokeObjectURL(url);
    }
}

export async function normalizeAndPackSpriteHop(
    rawFrames: Partial<Record<SpriteHopFrameKey, SpriteHopRawFrame>>,
    draft: SpriteHopDraft,
): Promise<SpriteHopPackedResult> {
    const idleFrame = rawFrames.idle;
    if (!idleFrame) throw new Error('缺少待机基准帧，无法打包精灵图集。');
    const keys = frameKeysForMode(draft.frameMode);
    const boundsByKey: Partial<Record<SpriteHopFrameKey, AlphaBounds>> = {};
    for (const key of keys) {
        const f = rawFrames[key];
        if (f) boundsByKey[key] = f.bounds;
    }
    const actionMotion = classifyActionMotion(draft.actionLabel);
    const cell = resolveSpriteHopCellSize(draft.cellSize, idleFrame.rawWidth, idleFrame.rawHeight, keys.length);
    const plan = computeNormalizationPlan(boundsByKey, cell, actionMotion, keys);
    const sheetWidth = cell * keys.length;
    const sheetHeight = cell;

    const allocated: HTMLCanvasElement[] = [];
    const makeCanvas = (w: number, h: number) => {
        const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
        allocated.push(c);
        return c;
    };

    try {
        const sheetCanvas = makeCanvas(sheetWidth, sheetHeight);
        const sheetCtx = sheetCanvas.getContext('2d')!;
        sheetCtx.imageSmoothingEnabled = draft.style !== 'pixel';

        const packedFrames: SpriteHopPackedResult['frames'] = {};

        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const sourceFrame = rawFrames[key] || idleFrame;
            const placement = plan.placements[key]!;

            const srcCanvas = makeCanvas(sourceFrame.cleanImage.width, sourceFrame.cleanImage.height);
            const srcCtx = srcCanvas.getContext('2d')!;
            srcCtx.putImageData(
                new ImageData(new Uint8ClampedArray(sourceFrame.cleanImage.data), sourceFrame.cleanImage.width, sourceFrame.cleanImage.height),
                0,
                0,
            );

            const cellCanvas = makeCanvas(cell, cell);
            const cellCtx = cellCanvas.getContext('2d', { willReadFrequently: true })!;
            cellCtx.imageSmoothingEnabled = draft.style !== 'pixel';
            cellCtx.imageSmoothingQuality = 'high';
            cellCtx.drawImage(
                srcCanvas,
                placement.bounds.minX,
                placement.bounds.minY,
                placement.bounds.width,
                placement.bounds.height,
                placement.drawX,
                placement.drawY,
                placement.drawW,
                placement.drawH,
            );

            if (rawFrames[key]) {
                sheetCtx.drawImage(cellCanvas, i * cell, 0);
            }

            const normalizedData = cellCtx.getImageData(0, 0, cell, cell);
            const normalizedBlob = await localImageBlob(cellCanvas);

            const previewSide = Math.min(512, cell);
            const thumbCanvas = makeCanvas(previewSide, previewSide);
            const thumbCtx = thumbCanvas.getContext('2d')!;
            thumbCtx.imageSmoothingEnabled = draft.style !== 'pixel';
            thumbCtx.drawImage(cellCanvas, 0, 0, previewSide, previewSide);
            const previewBlob = await localImageBlob(thumbCanvas);

            packedFrames[key] = {
                key,
                label: frameDisplayLabel(key, draft.actionLabel, draft.frameMode),
                normalizedBlob,
                previewBlob,
                normalizedImage: { width: cell, height: cell, data: new Uint8ClampedArray(normalizedData.data) },
                bounds: sourceFrame.bounds,
            };
        }

        const sheetBlob = await localImageBlob(sheetCanvas);
        const sheetThumbWidth = Math.min(768, keys.length * 128);
        const sheetThumbHeight = Math.round(sheetThumbWidth / keys.length);
        const sheetThumbCanvas = makeCanvas(sheetThumbWidth, sheetThumbHeight);
        const sheetThumbCtx = sheetThumbCanvas.getContext('2d')!;
        sheetThumbCtx.imageSmoothingEnabled = draft.style !== 'pixel';
        sheetThumbCtx.drawImage(sheetCanvas, 0, 0, sheetThumbWidth, sheetThumbHeight);
        const sheetThumbnail = await localImageBlob(sheetThumbCanvas);

        return {
            cellSize: cell,
            sheetBlob,
            sheetWidth,
            sheetHeight,
            sheetThumbnail,
            atlas: packSpriteHopAtlas(draft, 'sprite-hop-sheet.png', cell),
            frames: packedFrames,
        };
    } finally {
        for (const c of allocated) {
            c.width = c.height = 1;
        }
    }
}

async function resizeBlobSquare(blob: Blob, targetSide: number, pixelated: boolean): Promise<Blob> {
    const url = URL.createObjectURL(blob);
    try {
        const img = await loadLocalImage({ url });
        try {
            if (img.width === targetSide && img.height === targetSide) return blob;
            const canvas = Object.assign(document.createElement('canvas'), { width: targetSide, height: targetSide });
            try {
                const ctx = canvas.getContext('2d')!;
                ctx.imageSmoothingEnabled = !pixelated;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, targetSide, targetSide);
                return await localImageBlob(canvas);
            } finally {
                canvas.width = canvas.height = 1;
            }
        } finally {
            img.width = img.height = 1;
        }
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Local zero-API-cost optical-flow walk cycle interpolation reusing `frameTween` Web Worker.
 * Expands the 4-beat walk loop (`walk1->idle->walk2->idle` or `walk1->walk2->walk3->walk4`)
 * into a seamless 8-frame (1 in-between/gap) or 12-frame (2 in-betweens/gap) walk sequence.
 */
export async function buildOpticalFlowWalkCycle(params: {
    frameBlobs: Partial<Record<SpriteHopFrameKey, Blob>>;
    frameMode: SpriteHopFrameMode;
    cellSize: number;
    targetCount: 8 | 12;
    pixelated: boolean;
    signal: AbortSignal;
    onProgress?: (percent: number) => void;
}): Promise<SpriteHopTweenWalkResult> {
    const { frameBlobs, frameMode, cellSize, targetCount, pixelated, signal, onProgress } = params;
    const walkKeys = walkCycleKeysForMode(frameMode);
    const tweenSize = Math.min(MAX_TWEEN_EDGE, Math.max(64, cellSize));
    const inbetweensPerGap = targetCount === 12 ? 2 : 1;

    const preparedKeys: Blob[] = [];
    for (const key of walkKeys) {
        signal.throwIfAborted();
        const blob = frameBlobs[key] || frameBlobs.idle;
        if (!blob) throw new Error('缺少走路关键帧，无法执行本地光流补帧。');
        preparedKeys.push(await resizeBlobSquare(blob, tweenSize, pixelated));
    }

    const allBlobs: Blob[] = [];
    for (let i = 0; i < preparedKeys.length; i++) {
        signal.throwIfAborted();
        const start = preparedKeys[i];
        const end = preparedKeys[(i + 1) % preparedKeys.length];
        allBlobs.push(start);
        const generated = await runFrameTween(
            start,
            end,
            {
                count: inbetweensPerGap,
                quality: 'balanced',
                bothWays: true,
                smooth: true,
                hardEdge: pixelated,
                motionLimit: 35,
            },
            signal,
            sub => {
                onProgress?.(Math.round(((i + sub / 100) / preparedKeys.length) * 85));
            },
        );
        for (const frame of generated) {
            allBlobs.push(frame.blob);
        }
    }

    signal.throwIfAborted();
    onProgress?.(90);

    const sheetWidth = tweenSize * allBlobs.length;
    const sheetHeight = tweenSize;
    const sheetCanvas = Object.assign(document.createElement('canvas'), { width: sheetWidth, height: sheetHeight });
    const processFrames: ProcessImage[] = [];
    try {
        const ctx = sheetCanvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = !pixelated;
        for (let i = 0; i < allBlobs.length; i++) {
            signal.throwIfAborted();
            const img = await blobToProcessImage(allBlobs[i]);
            processFrames.push(img);
            const tmp = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
            try {
                tmp.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
                ctx.drawImage(tmp, i * tweenSize, 0);
            } finally {
                tmp.width = tmp.height = 1;
            }
        }
        const sheetBlob = await localImageBlob(sheetCanvas);
        const delayMs = Math.max(30, Math.round(540 / allBlobs.length));
        const gifBlob = encodeGifFrames(processFrames, {
            width: tweenSize,
            height: tweenSize,
            delays: processFrames.map(() => delayMs),
            repeat: 0,
            scale: tweenSize <= 128 ? 2 : 1,
            center: true,
        });

        const atlasFrames: Record<string, unknown> = {};
        for (let i = 0; i < allBlobs.length; i++) {
            atlasFrames[`walk_${String(i + 1).padStart(2, '0')}`] = {
                frame: { x: i * tweenSize, y: 0, w: tweenSize, h: tweenSize },
                rotated: false,
                trimmed: false,
                spriteSourceSize: { x: 0, y: 0, w: tweenSize, h: tweenSize },
                sourceSize: { w: tweenSize, h: tweenSize },
                anchor: { x: 0.5, y: Number((240 / 256).toFixed(4)) },
                pivot: { x: 0.5, y: Number((240 / 256).toFixed(4)) },
            };
        }
        const atlasJson = JSON.stringify({
            frames: atlasFrames,
            animations: { walk: Object.keys(atlasFrames) },
            meta: {
                app: 'atelier-sprite-hop-optical-flow',
                version: '1.0',
                image: `walk-tween-${targetCount}f.png`,
                format: 'RGBA8888',
                size: { w: sheetWidth, h: sheetHeight },
                frameCount: allBlobs.length,
                frameSize: tweenSize,
                fps: Math.round(1000 / delayMs),
            },
        }, null, 2);

        onProgress?.(100);
        return {
            targetCount,
            frameSize: tweenSize,
            frameBlobs: allBlobs,
            sheetBlob,
            sheetWidth,
            sheetHeight,
            gifBlob,
            atlasJson,
        };
    } finally {
        sheetCanvas.width = sheetCanvas.height = 1;
    }
}

export function buildSpriteHopGif(
    frames: Partial<Record<SpriteHopFrameKey, ProcessImage>>,
    cellSize: number,
    pixelated = false,
    frameMode: SpriteHopFrameMode = '4',
): Blob {
    const gifSize = Math.min(512, cellSize);
    const resizeIfNeeded = (img: ProcessImage) =>
        img.width === gifSize && img.height === gifSize
            ? img
            : resizeProcessImage(img, gifSize, gifSize, !pixelated, pixelated);
    const fallback = frames.idle!;
    const pick = (key: SpriteHopFrameKey) => resizeIfNeeded(frames[key] || fallback);
    const walkKeys = walkCycleKeysForMode(frameMode);
    const sequence = [
        ...walkKeys.map(pick),
        ...walkKeys.map(pick),
        pick('action'),
        pick('idle'),
    ];
    const delays = [135, 135, 135, 135, 135, 135, 135, 135, 360, 260];
    return encodeGifFrames(sequence, {
        width: gifSize,
        height: gifSize,
        delays,
        repeat: 0,
        scale: gifSize <= 128 ? 2 : 1,
        center: true,
    });
}

export async function buildSpriteHopZip(params: {
    sheetBlob: Blob;
    atlas: SpriteHopAtlas;
    frameBlobs: Partial<Record<SpriteHopFrameKey, Blob>>;
    prompts: Partial<Record<SpriteHopFrameKey, string>>;
    tweenWalk?: SpriteHopTweenWalkResult | null;
}): Promise<Blob> {
    const zip = new Zip();
    const keys = frameKeysForMode(params.atlas.meta.frameMode || '4');
    zip.file('sprite-hop-sheet.png', await params.sheetBlob.arrayBuffer());
    zip.file('sprite-hop-atlas.json', JSON.stringify(params.atlas, null, 2));
    for (const key of keys) {
        const blob = params.frameBlobs[key];
        if (blob) {
            zip.file(`frames/${key}.png`, await blob.arrayBuffer());
        }
    }
    if (params.tweenWalk) {
        zip.file(`tween/walk-tween-${params.tweenWalk.targetCount}f.png`, await params.tweenWalk.sheetBlob.arrayBuffer());
        zip.file(`tween/walk-tween-${params.tweenWalk.targetCount}f.json`, params.tweenWalk.atlasJson);
        zip.file(`tween/walk-tween-${params.tweenWalk.targetCount}f.gif`, await params.tweenWalk.gifBlob.arrayBuffer());
    }
    const readme = [
        `Atelier 涂鸦精灵（Sprite Hop）导出包`,
        ``,
        `图集尺寸：${params.atlas.meta.size.w} × ${params.atlas.meta.size.h}（${keys.length} 帧水平排列，每格 ${params.atlas.meta.cellSize} × ${params.atlas.meta.cellSize}）`,
        `相机视角：${params.atlas.meta.view}`,
        `自定义动作：${params.atlas.meta.actionLabel}（物理类型：${params.atlas.meta.actionMotion}）`,
        ``,
        `文件清单：`,
        `- sprite-hop-sheet.png ：标准 ${keys.length} 帧透明横条精灵表（${keys.join(' / ')}）`,
        `- sprite-hop-atlas.json：RGBA8888 图集元数据（含 frame / anchor / pivot / animations）`,
        `- frames/*.png         ：已统一缩放并脚底对齐的 ${keys.length} 张独立透明帧`,
        ...(params.tweenWalk ? [
            `- tween/walk-tween-${params.tweenWalk.targetCount}f.png ：本地光流补帧 ${params.tweenWalk.targetCount} 帧丝滑走路横条`,
            `- tween/walk-tween-${params.tweenWalk.targetCount}f.json：光流补帧走路图集元数据`,
            `- tween/walk-tween-${params.tweenWalk.targetCount}f.gif ：光流补帧走路循环 GIF`,
        ] : []),
        ``,
    ].join('\n');
    zip.file('README.txt', readme);
    if (Object.keys(params.prompts).length) {
        zip.file('prompts.json', JSON.stringify(params.prompts, null, 2));
    }
    return zip.generateAsync({ type: 'blob' });
}

export async function restoreSpriteHopPreviews(recipe: SpriteHopRecipe): Promise<SpriteHopRecipe> {
    const keys = frameKeysForMode(recipe.draft.frameMode);
    const frames: Partial<Record<SpriteHopFrameKey, typeof recipe.frames[SpriteHopFrameKey]>> = {};
    for (const key of keys) {
        const entry = recipe.frames[key];
        if (!entry) continue;
        const preview = entry.previewAssetId
            ? (await readLocalPreviewThumbnailAsUrl(entry.previewAssetId).catch(() => null)) || entry.preview
            : entry.preview;
        frames[key] = { ...entry, preview };
    }
    return { ...recipe, frames };
}
