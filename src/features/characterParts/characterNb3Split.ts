/**
 * 角色拆件 · NB3 直接拆：Nano Banana 3（Fal / Flow）先整图拆层（不合格的图层继续拆），
 * 再由看图模型分析部件、骨骼和缺失位置，最后只在缺失位置补画。
 */
import type { ApiConfig } from '../../config/api.types';
import { apiConfigManager } from '../../config';
import type { EditImageRunner } from '../../app/generation/editImage/editImageExecution';
import { getResolutionsForModel } from '../../config/api.constants';
import { DEFAULT_CHAT_MAX_TOKENS } from '../../utils/reasoningEffort';
import { requestCommerceVision } from '../commerce/commerceAnalysis';
import { createNb3Splitter, runIterativeLayerSplit, type IterativeSplitChannel } from '../../services/iterativeLayerSplit';
import { transparentizeLayer } from '../../services/oneClickLayerSplitRuntime';
import { flowImageOptions, isFlowWebModel } from '../../config/flowWebModels';
import { generateInFlow } from '../../app/workspaceBrowser/flowWebGeneration';
import { getBlobFromUrl } from '../../hooks/useGeneration/helpers';
import { detectCanvasAlpha } from '../imageExtract/imageExtractEngine';

/** 检测拆出的前景层是否与整张原图几乎完全一致（过滤 Flow 偶发返回的原图重影层） */
function isDuplicateOfOriginalCanvas(
    layerCanvas: HTMLCanvasElement,
    sourceCanvas: HTMLCanvasElement,
): boolean {
    const s = 64;
    const a = repairCanvas(s, s);
    const b = repairCanvas(s, s);
    a.ctx.drawImage(layerCanvas, 0, 0, s, s);
    b.ctx.drawImage(sourceCanvas, 0, 0, s, s);
    const da = a.ctx.getImageData(0, 0, s, s).data;
    const db = b.ctx.getImageData(0, 0, s, s).data;
    let opaqueCount = 0;
    let diffSum = 0;
    const total = s * s;
    for (let i = 0; i < total; i++) {
        const p = i * 4;
        if (da[p + 3] > 235) opaqueCount++;
        diffSum += (Math.abs(da[p] - db[p]) + Math.abs(da[p + 1] - db[p + 1]) + Math.abs(da[p + 2] - db[p + 2])) / 3;
    }
    return opaqueCount / total > 0.94 && diffSum / total < 14;
}
import { loadRepairImage, repairBlob, repairCanvas } from '../cutoutRepair/repairMedia';
import { alphaBounds, type Bounds, type CharacterPart, type Point } from './characterParts';
import { computeLocalExtractionCrop } from './spinePartRules';
import { breakParentCycles, buildLayerAnalysisPrompt, LAYER_ANALYSIS_BATCH, parseLayerAnalysis, type LayerAnalysis } from './characterSplitAnalysis';
import { resolveNativeTransparentSettings } from './characterLive2dSplit';

export type SplitLayer = { id: string; name: string; canvas: HTMLCanvasElement; bounds: Bounds; png: Blob };

function grayThumb(canvas: HTMLCanvasElement, max = 384): string {
    const scale = Math.min(1, max / Math.max(canvas.width, canvas.height, 1));
    const out = repairCanvas(Math.max(1, Math.round(canvas.width * scale)), Math.max(1, Math.round(canvas.height * scale)));
    out.ctx.fillStyle = '#808080';
    out.ctx.fillRect(0, 0, out.canvas.width, out.canvas.height);
    out.ctx.drawImage(canvas, 0, 0, out.canvas.width, out.canvas.height);
    return out.canvas.toDataURL('image/jpeg', 0.85);
}

const thousandths = (b: Bounds, w: number, h: number): [number, number, number, number] => {
    const x1 = Math.round((b.x / w) * 1000), y1 = Math.round((b.y / h) * 1000);
    return [x1, y1, Math.min(1000, Math.max(x1 + 1, Math.round(((b.x + b.width) / w) * 1000))), Math.min(1000, Math.max(y1 + 1, Math.round(((b.y + b.height) / h) * 1000)))];
};

async function analyzeLayers(source: HTMLCanvasElement, layers: SplitLayer[], instruction: string, chat: ApiConfig, group: string, signal: AbortSignal) {
    const boxes = layers.map(l => ({ name: l.name, bbox: thousandths(l.bounds, source.width, source.height) }));
    const sourceRef = grayThumb(source, 1024);
    const config = { ...chat, url: apiConfigManager.getResolvedModelBaseUrl(chat.id) };
    const rows: (LayerAnalysis | undefined)[] = new Array(layers.length);
    let failed = 0;
    for (let start = 0; start < layers.length; start += LAYER_ANALYSIS_BATCH) {
        signal.throwIfAborted();
        const from = start + 1, to = Math.min(layers.length, start + LAYER_ANALYSIS_BATCH);
        try {
            const text = await requestCommerceVision(buildLayerAnalysisPrompt(boxes, from, to, instruction),
                [sourceRef, ...layers.slice(start, to).map(l => grayThumb(l.canvas))], config, group, signal,
                { maxTokens: Math.min(chat.chatCapabilities?.maxOutputTokens || Infinity, DEFAULT_CHAT_MAX_TOKENS) });
            for (const row of parseLayerAnalysis(text, layers.length, from, to)) rows[row.index - 1] = row;
        } catch (error) {
            if (signal.aborted) throw error;
            failed++;
        }
    }
    return { rows, failed };
}

export async function splitCharacterWithNb3(input: {
    source: HTMLCanvasElement; blob?: Blob; channel: IterativeSplitChannel; rounds: number; instruction: string;
    chat: ApiConfig; chatGroup: string; signal: AbortSignal; onStatus: (message: string) => void;
}) {
    const { source, signal } = input;
    const image = input.blob?.type === 'image/png' ? input.blob : await repairBlob(source);
    const result = await runIterativeLayerSplit({ image, instruction: input.instruction, splitOnce: createNb3Splitter(input.channel),
        chat: input.chat, chatGroup: input.chatGroup, maxRounds: input.rounds, signal, onProgress: (_p, message) => input.onStatus(message) });
    input.onStatus('正在整理拆出的图层…');
    const W = source.width, H = source.height, layers: SplitLayer[] = [];
    for (let i = 1; i < result.blobs.length; i++) {
        signal.throwIfAborted();
        const img = await loadRepairImage(result.blobs[i]);
        const full = repairCanvas(W, H); full.ctx.drawImage(img, 0, 0, W, H);
        let b: Bounds;
        try { b = alphaBounds(full.ctx.getImageData(0, 0, W, H).data, W, H); } catch { continue; }
        const crop = repairCanvas(b.width, b.height); crop.ctx.drawImage(full.canvas, -b.x, -b.y);
        layers.push({ id: `layer_${layers.length + 1}`, name: result.names[i] || `部件 ${layers.length + 1}`, canvas: crop.canvas, bounds: b, png: await repairBlob(crop.canvas) });
    }
    if (!layers.length) throw new Error('拆层结果没有可用的前景图层，请重试或换一个拆层渠道。');
    input.onStatus(`看图模型正在分析 ${layers.length} 个图层的部件、骨骼和缺失位置…`);
    const warnings = [...result.warnings];
    const { rows, failed } = await analyzeLayers(source, layers, input.instruction, input.chat, input.chatGroup, signal);
    if (failed) warnings.push('部分图层的部件分析失败，已保留拆层名称和中心关节点。');
    const parents = breakParentCycles(layers.map((_, i) => rows[i]?.parent ?? null));
    const gaps: Record<string, string> = {};
    const parts: CharacterPart[] = layers.map((layer, i) => {
        const a = rows[i];
        if (a?.name) layer.name = a.name;
        if (a?.missing) gaps[layer.id] = a.missing;
        const [x1, y1, x2, y2] = thousandths(layer.bounds, W, H);
        const polygon: Point[] = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
        const parent = parents[i];
        return { id: layer.id, name: layer.name, parent: parent ? layers[parent - 1].id : null,
            pivot: a?.pivot ?? [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)], polygon, detail: a?.missing || '' };
    });
    return { parts, layers, gaps, warnings, rounds: result.rounds, splits: result.splits };
}

/**
 * 首次拆层：整张原图只送一次 Nano Banana 3（Fal / Flow），不加约束、不评审、不分析。
 * 约束只在用户对单个图层二次拆分时才带上。
 */
export async function splitCharacterOnce(input: {
    source: HTMLCanvasElement; blob?: Blob; channel: IterativeSplitChannel; signal: AbortSignal; onStatus: (message: string) => void;
}): Promise<{ parts: CharacterPart[]; layers: SplitLayer[] }> {
    const { source, signal } = input;
    const image = input.blob?.type === 'image/png' ? input.blob : await repairBlob(source);
    input.onStatus(
        input.channel === 'flow'
            ? 'Flow 正在按原图拆层（约 40 秒）…'
            : input.channel === 'nb3-google'
              ? 'Nano Banana 3 · Google 正在按原图拆层…'
              : 'Nano Banana 3 正在按原图拆层…',
    );
    const blobs = await createNb3Splitter(input.channel)(image, '', 6, signal);
    signal.throwIfAborted();
    input.onStatus('正在整理拆出的图层…');
    const W = source.width, H = source.height, layers: SplitLayer[] = [];
    // 第 0 层是补全后的背景，角色拆件只要前景图层；同时过滤掉 Flow 偶发返回的整张原图重影，并对非透明层自动去背。
    for (let i = 1; i < blobs.length; i++) {
        signal.throwIfAborted();
        let layerBlob = blobs[i];
        let img = await loadRepairImage(layerBlob);
        const full = repairCanvas(W, H); full.ctx.drawImage(img, 0, 0, W, H);
        // 若层数 > 2 且与原图几乎完全一致，跳过原图重影层
        if (blobs.length > 2 && isDuplicateOfOriginalCanvas(full.canvas, source)) {
            continue;
        }
        // 若该前景层没有透明通道（如整块黑底/纯色底），自动去背提取干净透明主体
        if (!detectCanvasAlpha(full.ctx, W, H)) {
            input.onStatus(`正在自动清理第 ${i} 层的非透明背景…`);
            layerBlob = await transparentizeLayer(layerBlob, 'subject');
            signal.throwIfAborted();
            img = await loadRepairImage(layerBlob);
            full.ctx.clearRect(0, 0, W, H);
            full.ctx.drawImage(img, 0, 0, W, H);
        }
        let b: Bounds;
        try { b = alphaBounds(full.ctx.getImageData(0, 0, W, H).data, W, H); } catch { continue; }
        const crop = repairCanvas(b.width, b.height); crop.ctx.drawImage(full.canvas, -b.x, -b.y);
        layers.push({ id: `layer_${crypto.randomUUID().slice(0, 8)}`, name: `图层 ${layers.length + 1}`, canvas: crop.canvas, bounds: b, png: await repairBlob(crop.canvas) });
    }
    if (!layers.length) throw new Error('拆层结果没有可用的前景图层，请重试或换一个拆层渠道。');
    const parts: CharacterPart[] = layers.map(layer => {
        const [x1, y1, x2, y2] = thousandths(layer.bounds, W, H);
        return { id: layer.id, name: layer.name, parent: null, pivot: [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)],
            polygon: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]], detail: '' };
    });
    return { parts, layers };
}

/** 只补分析指出的缺失位置：保留图层原有像素，补画内容按原图画风延续。 */
export async function completeLayerGap(input: {
    source: HTMLCanvasElement; layer: HTMLCanvasElement; bounds: Bounds; name: string; missing: string;
    config: ApiConfig; group: string; run: EditImageRunner; signal: AbortSignal; sourceReference?: string;
}): Promise<{ canvas: HTMLCanvasElement; bounds: Bounds }> {
    const { source, layer, bounds, signal } = input;
    signal.throwIfAborted();
    const crop = computeLocalExtractionCrop(bounds, source.width, source.height, true);
    const outSize = Math.min(1024, Math.max(512, crop.width)), scale = outSize / crop.width;
    const ox = bounds.x - crop.x, oy = bounds.y - crop.y;
    const local = repairCanvas(outSize, outSize);
    local.ctx.fillStyle = '#ffffff'; local.ctx.fillRect(0, 0, outSize, outSize);
    local.ctx.drawImage(layer, ox * scale, oy * scale, layer.width * scale, layer.height * scale);
    const original = repairCanvas(outSize, outSize);
    original.ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, outSize, outSize);
    const resolutions = getResolutionsForModel(input.config.id);
    const resolution = resolutions.find(r => r.toUpperCase() === '1K') || resolutions[0] || '1K';
    const prompt = [
        `任务：按游戏 2D Spine 拆件标准，补全动画部件「${input.name}」缺失的部分。`,
        '第一张是这个部件当前的图层（白底），输出必须严格保持第一张的构图、位置、比例和角度；第二张是原图同一位置的局部，第三张是完整角色立绘，只用于参考画风、配色、纹理和描边。',
        `需要补画的位置：${input.missing}。`,
        '只在缺失处沿原有线条、布料褶皱、阴影和材质自然补全，关节连接端画成圆滑闭合的球头并续上描边；已有像素保持不变，不要画进其他部件，不要添加原图没有的装饰。输出均匀纯白底，无阴影、无棋盘格。',
    ].join('\n');
    const urls = await input.run(local.canvas.toDataURL('image/png'), prompt, input.config, '1:1', resolution, {
        platformGroup: input.group, rawPrompt: true, preserveImageDimensions: true,
        refImages: [original.canvas.toDataURL('image/png'), ...(input.sourceReference ? [input.sourceReference] : [])],
    });
    signal.throwIfAborted();
    if (!urls?.[0]) throw new Error('补图模型没有返回图片。');
    const raw = await loadRepairImage({ url: urls[0] });
    const mapped = repairCanvas(crop.width, crop.height); mapped.ctx.drawImage(raw, 0, 0, crop.width, crop.height);
    const cut = await loadRepairImage(await transparentizeLayer(await repairBlob(mapped.canvas), 'subject'));
    signal.throwIfAborted();
    const merged = repairCanvas(crop.width, crop.height);
    merged.ctx.drawImage(cut, 0, 0, crop.width, crop.height);
    merged.ctx.drawImage(layer, ox, oy);
    const b = alphaBounds(merged.ctx.getImageData(0, 0, crop.width, crop.height).data, crop.width, crop.height);
    const out = repairCanvas(b.width, b.height); out.ctx.drawImage(merged.canvas, -b.x, -b.y);
    return { canvas: out.canvas, bounds: { x: crop.x + b.x, y: crop.y + b.y, width: b.width, height: b.height } };
}

/** 单独 AI 编辑当前图层（支持 Flow 渠道与全生图模型），编辑后自动保持原位与透明通道，可直接继续二次拆图 */
export async function editSingleCharacterLayer(input: {
    source: HTMLCanvasElement;
    layer: HTMLCanvasElement;
    bounds: Bounds;
    name: string;
    instruction: string;
    config: ApiConfig;
    group: string;
    run: EditImageRunner;
    signal: AbortSignal;
    onStatus?: (message: string) => void;
}): Promise<{ canvas: HTMLCanvasElement; bounds: Bounds }> {
    const { source, layer, bounds, signal } = input;
    signal.throwIfAborted();
    const crop = computeLocalExtractionCrop(bounds, source.width, source.height, true);
    const outSize = Math.min(1024, Math.max(512, crop.width));
    const scale = outSize / crop.width;
    const ox = bounds.x - crop.x;
    const oy = bounds.y - crop.y;
    const local = repairCanvas(outSize, outSize);
    local.ctx.drawImage(layer, ox * scale, oy * scale, layer.width * scale, layer.height * scale);
    const localBlob = await repairBlob(local.canvas);

    const prompt = [
        `Edit ONLY this isolated character layer ("${input.name}") according to the instruction: ${input.instruction.trim()}.`,
        'Keep the exact canvas framing, scale, pose, and art style consistent with the input layer.',
        'Output on a completely transparent background (PNG alpha channel), no backdrop, no ground shadow, clean crisp edges.',
    ].join(' ');

    let resultUrl = '';
    if (isFlowWebModel(input.config.id)) {
        input.onStatus?.(`正在通过 Flow 渠道编辑图层「${input.name}」…`);
        const opts = flowImageOptions(input.config.id, { ratio: '1:1', resolution: '1K', reasoningEffort: 'low' });
        resultUrl = await generateInFlow({
            scope: 'default',
            kind: 'image',
            prompt,
            image: opts,
            references: async () => [localBlob],
            check: () => { signal.throwIfAborted(); },
            progress: (msg) => input.onStatus?.(`Flow 渠道：${msg}`),
        });
    } else {
        input.onStatus?.(`正在编辑图层「${input.name}」…`);
        const transparentSettings = resolveNativeTransparentSettings(input.config);
        const resolutions = getResolutionsForModel(input.config.id);
        const resolution = resolutions.find(r => r.toUpperCase() === '1K') || resolutions[0] || '1K';
        const urls = await input.run(local.canvas.toDataURL('image/png'), prompt, input.config, '1:1', resolution, {
            platformGroup: input.group,
            rawPrompt: true,
            ...(transparentSettings ? { sourceSettings: transparentSettings } : {}),
        });
        resultUrl = urls?.find(Boolean) || '';
    }
    signal.throwIfAborted();
    if (!resultUrl) throw new Error('模型未返回编辑后的图层图片。');

    let rawBlob = await getBlobFromUrl(resultUrl, { compressForApi: false });
    let rawImg = await loadRepairImage(rawBlob);
    const mapped = repairCanvas(crop.width, crop.height);
    mapped.ctx.drawImage(rawImg, 0, 0, crop.width, crop.height);
    if (!detectCanvasAlpha(mapped.ctx, crop.width, crop.height)) {
        input.onStatus?.('正在清理编辑后图层的背景…');
        rawBlob = await transparentizeLayer(await repairBlob(mapped.canvas), 'subject');
        rawImg = await loadRepairImage(rawBlob);
        mapped.ctx.clearRect(0, 0, crop.width, crop.height);
        mapped.ctx.drawImage(rawImg, 0, 0, crop.width, crop.height);
    }
    const b = alphaBounds(mapped.ctx.getImageData(0, 0, crop.width, crop.height).data, crop.width, crop.height);
    const out = repairCanvas(b.width, b.height);
    out.ctx.drawImage(mapped.canvas, -b.x, -b.y);
    return { canvas: out.canvas, bounds: { x: crop.x + b.x, y: crop.y + b.y, width: b.width, height: b.height } };
}
