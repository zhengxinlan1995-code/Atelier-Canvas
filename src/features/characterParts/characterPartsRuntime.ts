import type { ApiConfig } from '../../config/api.types';
import { apiConfigManager } from '../../config';
import type { EditImageRunner } from '../../app/generation/editImage/editImageExecution';
import { encodeLayeredPsd } from '../../app/studioShell/toolboxPsd';
import { getResolutionsForModel } from '../../config/api.constants';
import { resolveModelTemplateId } from '../../config/customModelTemplates';
import { getGoogleOfficialChatEfforts, isNanoBanana3OfficialModel } from '../../config/googleOfficialModels';
import { getOpenAiOfficialEfforts } from '../../config/openAiOfficialModels';
import { isGptImage2ApiModel } from '../../utils/gptImage2OfficialSize';
import { isNanoBanana3FalModel } from '../../utils/nanoBanana3Fal';
import { DEFAULT_CHAT_MAX_TOKENS } from '../../utils/reasoningEffort';
import { blobToDataURL } from '../../services/imageGeneration';
import { requestCommerceVision, VisionOutputLimitError } from '../commerce/commerceAnalysis';
import { loadRepairImage, repairBlob, repairCanvas } from '../cutoutRepair/repairMedia';
import { inferSpineRole, SPINE_MAX_PIXELS } from '../spineLab/spineLab';
import { transparentizeLayer } from '../../services/oneClickLayerSplitRuntime';
import { applyPartFill, extendNarrowPart, partGuideMarker } from './characterPartsFill';
import { computeLocalExtractionCrop, findOccludingPartNames, spineRiggingRuleForPart } from './spinePartRules';
import { alphaBounds, hasPartArea, parsePartPlan, partPlanPrompt, REMAINDER, restorePartFill, sanitizePolygon, type Bounds, type CutLayer, type CharacterPart, type PartGroup, type PartPreset, type Point } from './characterParts';

export type PartImage = { cut: CutLayer; bounds: Bounds; canvas: HTMLCanvasElement; png: Blob; filled: boolean };
export async function partReference(source: HTMLCanvasElement, original?: Blob) {
    return blobToDataURL(original?.type === 'image/png' ? original : await repairBlob(source));
}
export async function analyzeParts(
    source: HTMLCanvasElement,
    instruction: string,
    chat: ApiConfig,
    group: string,
    signal: AbortSignal,
    onRetry?: () => void,
    original?: Blob,
    preset: PartPreset = 'auto',
) {
    signal.throwIfAborted();
    const config = { ...chat, url: apiConfigManager.getResolvedModelBaseUrl(chat.id) };
    const images = [await partReference(source, original)];
    const officialGpt = getOpenAiOfficialEfforts(chat.id).length > 0;
    for (const compact of [false, true]) {
        if (compact) onRetry?.();
        signal.throwIfAborted();
        const maxTokens = Math.min(chat.chatCapabilities?.maxOutputTokens || Infinity, DEFAULT_CHAT_MAX_TOKENS * (compact ? 2 : 1));
        try {
            const text = await requestCommerceVision(partPlanPrompt(instruction, compact, preset), images, config, group, signal, {
                maxTokens, ...(officialGpt ? { reasoningEffort: compact ? 'low' : 'medium', jsonOutput: true, imageDetail: 'original' } : {}),
            });
            return fitPartImages(source, parsePartPlan(text), signal);
        } catch (error) {
            if (error instanceof Error && 'status' in error && error.status === 413) throw new Error('看图接口拒绝了这张原尺寸图片（413）。可裁去透明留白，或更换支持大图的看图模型。');
            if (!(error instanceof VisionOutputLimitError)) throw error;
        }
    }
    throw new Error('拆件清单仍超出模型的输出上限。请在拆件要求中指定这次要拆的部件，然后重新识别。');
}

export function cutPartImages(source: HTMLCanvasElement, parts: CharacterPart[], groups: PartGroup[], signal: AbortSignal, legacyFills: string[] = [], jointOverlap = false): Promise<CutLayer[]> {
    return runPartWorker<CutLayer[]>(source, { parts, groups, legacyFills, jointOverlap }, signal);
}

export function fitPartImages(source: HTMLCanvasElement, parts: CharacterPart[], signal: AbortSignal, exteriorId?: string) {
    return runPartWorker<CharacterPart[]>(source, { parts, exteriorId }, signal);
}

function runPartWorker<T>(source: HTMLCanvasElement, job: { parts: CharacterPart[]; groups?: PartGroup[]; legacyFills?: string[]; exteriorId?: string; jointOverlap?: boolean }, signal: AbortSignal): Promise<T> {
    signal.throwIfAborted();
    const pixels = source.getContext('2d')!.getImageData(0, 0, source.width, source.height);
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./characterParts.worker.ts', import.meta.url), { type: 'module' });
        const end = () => { signal.removeEventListener('abort', abort); worker.terminate(); };
        const abort = () => { end(); reject(signal.reason); };
        signal.addEventListener('abort', abort, { once: true });
        worker.onerror = () => { end(); reject(new Error('拆件处理失败，请缩小原图后重试。')); };
        worker.onmessage = e => { end(); if (e.data.error) reject(new Error(e.data.error)); else resolve(e.data.result); };
        worker.postMessage({ pixels, ...job }, [pixels.data.buffer]);
    });
}

function raster(width: number, height: number, rgba: Uint8ClampedArray) {
    const { canvas, ctx } = repairCanvas(width, height);
    const image = ctx.createImageData(width, height); image.data.set(rgba); ctx.putImageData(image, 0, 0);
    return canvas;
}

export async function partImage(
    cut: CutLayer,
    filled?: HTMLCanvasElement,
    placement: Bounds & { overlap?: Uint8Array } = cut,
    method?: 'edge' | 'model' | 'extract',
): Promise<PartImage> {
    if (filled && method === 'extract') {
        const bounds: Bounds = { x: placement.x, y: placement.y, width: filled.width, height: filled.height };
        return { cut, bounds, canvas: filled, png: await repairBlob(filled), filled: true };
    }
    if (filled && (filled.width !== placement.width || filled.height !== placement.height)) throw new Error('已保存的补图尺寸不一致，请重补这一件。');
    const pixels = filled ? restorePartFill(cut, filled.getContext('2d')!.getImageData(0, 0, filled.width, filled.height).data, placement) : cut.rgba;
    const full = raster(cut.width, cut.height, pixels);
    const b = alphaBounds(pixels, cut.width, cut.height);
    let canvas = full;
    if (b.width !== cut.width || b.height !== cut.height) {
        const crop = repairCanvas(b.width, b.height); crop.ctx.drawImage(full, -b.x, -b.y); canvas = crop.canvas;
    }
    return { cut, bounds: { ...b, x: b.x + cut.x, y: b.y + cut.y }, canvas, png: await repairBlob(canvas), filled: !!filled };
}

export function partFillBlob(cut: CutLayer, painted: HTMLCanvasElement) {
    const image = painted.getContext('2d')!.getImageData(0, 0, cut.width, cut.height);
    for (let p = 0; p < cut.hidden.length; p++) if (!cut.hidden[p]) image.data.fill(0, p * 4, p * 4 + 4);
    const { canvas, ctx } = repairCanvas(cut.width, cut.height);
    ctx.putImageData(image, 0, 0);
    return repairBlob(canvas);
}

/** 固定并发度执行异步任务队列，支持 AbortSignal 随时中断。 */
export async function runWithConcurrency<T>(
    items: readonly T[],
    concurrency: number,
    worker: (item: T, index: number) => Promise<void>,
    signal: AbortSignal,
): Promise<void> {
    if (!items.length) return;
    const limit = Math.max(1, Math.min(concurrency, items.length));
    let nextIndex = 0;
    const runners = Array.from({ length: limit }, async () => {
        while (nextIndex < items.length) {
            signal.throwIfAborted();
            const currentIndex = nextIndex++;
            await worker(items[currentIndex], currentIndex);
        }
    });
    await Promise.all(runners);
}

/**
 * LLM 单件局部高清精修：
 * 将目标部件放大到 1:1 局部特写，让视觉模型按游戏 Spine 逻辑精准剔除误框的邻件（如腰包/躯干）、
 * 修正打结轮廓与转动关节点 pivot，再映射回整图坐标并解结清洗。
 */
export async function refinePartWithVision(
    source: HTMLCanvasElement,
    targetPart: CharacterPart,
    allParts: CharacterPart[],
    chat: ApiConfig,
    group: string,
    signal: AbortSignal,
): Promise<CharacterPart> {
    signal.throwIfAborted();
    const srcW = source.width, srcH = source.height;
    let minX = srcW, minY = srcH, maxX = 0, maxY = 0;
    for (const [px, py] of targetPart.polygon) {
        minX = Math.min(minX, (px * srcW) / 1000);
        minY = Math.min(minY, (py * srcH) / 1000);
        maxX = Math.max(maxX, (px * srcW) / 1000);
        maxY = Math.max(maxY, (py * srcH) / 1000);
    }
    const partBounds: Bounds = {
        x: Math.max(0, Math.floor(minX)),
        y: Math.max(0, Math.floor(minY)),
        width: Math.max(16, Math.ceil(maxX - minX)),
        height: Math.max(16, Math.ceil(maxY - minY)),
    };
    const crop = computeLocalExtractionCrop(partBounds, srcW, srcH, true);
    const outSize = Math.min(896, Math.max(512, crop.width));
    const scale = outSize / crop.width;

    const cleanLocal = repairCanvas(outSize, outSize);
    cleanLocal.ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, outSize, outSize);

    const markedLocal = repairCanvas(outSize, outSize);
    markedLocal.ctx.drawImage(cleanLocal.canvas, 0, 0);
    const ctx = markedLocal.ctx;
    // Draw subtle border coordinate ticks (200/400/600/800) so VLM can ground [0..1000] local coordinates accurately.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = `600 ${Math.max(11, Math.round(outSize * 0.016))}px sans-serif`;
    ctx.lineWidth = 1;
    for (const tick of [200, 400, 600, 800]) {
        const pos = (tick / 1000) * outSize;
        ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, outSize); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(outSize, pos); ctx.stroke();
        ctx.fillText(String(tick), pos + 3, 14);
        ctx.fillText(String(tick), 4, pos - 3);
    }
    ctx.restore();

    // Draw neighboring parts in subtle dashed gray for boundary awareness.
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    for (const other of allParts) {
        if (other.id === targetPart.id) continue;
        ctx.beginPath();
        other.polygon.forEach(([px, py], i) => {
            const lx = ((px * srcW) / 1000 - crop.x) * scale;
            const ly = ((py * srcH) / 1000 - crop.y) * scale;
            if (i === 0) ctx.moveTo(lx, ly);
            else ctx.lineTo(lx, ly);
        });
        ctx.closePath();
        ctx.stroke();
    }
    ctx.restore();

    // Draw current target outline in bright green and pivot as white-bordered green dot.
    ctx.strokeStyle = '#39e58c';
    ctx.lineWidth = Math.max(2, Math.round(outSize * 0.004));
    ctx.fillStyle = 'rgba(57, 229, 140, 0.14)';
    ctx.beginPath();
    targetPart.polygon.forEach(([px, py], i) => {
        const lx = ((px * srcW) / 1000 - crop.x) * scale;
        const ly = ((py * srcH) / 1000 - crop.y) * scale;
        if (i === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const jx = ((targetPart.pivot[0] * srcW) / 1000 - crop.x) * scale;
    const jy = ((targetPart.pivot[1] * srcH) / 1000 - crop.y) * scale;
    ctx.beginPath();
    ctx.arc(jx, jy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#00e676';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    const spineRule = spineRiggingRuleForPart(targetPart);
    const neighbors = allParts.filter(p => p.id !== targetPart.id).map(p => p.name).slice(0, 14).join('、');
    const prompt = `你是专业游戏 2D Spine 美术拆件师。现在对单个部件「${targetPart.name}」进行局部高清轮廓与关节点精修。
第一张图是放大后的干净局部原图；第二张图上绿色实线是当前待修正的轮廓，绿点是当前转动关节 pivot（白色虚线为其他相邻部件参考）。
${spineRule}
其他相邻部件包括：${neighbors || '无'}。
请对照第一张局部原图仔细复查并修正：
1. 严格剔除误框进来的相邻部件（例如手部误框到腰包/大腿/衣角、手臂误框到躯干/腰包），轮廓必须紧贴「${targetPart.name}」自身最外沿描边。
2. 消除任何折返、交叉打结或多余毛刺，按顺时针或逆时针有序输出 8 至 32 个简洁精准的轮廓顶点（上限 64 点）。
3. 将 pivot 放到最符合 Spine 骨骼旋转的真实关节圆心（例如肩、肘、腕、髋、膝、颈）。
4. 若本件被前景部件遮挡，轮廓在遮挡区按真实走势自然延入，并在 detail 简明写清遮挡走向与需补全的细节材质。
所有坐标均相对于【第一张局部图】的千分坐标 [x, y]（0 到 1000 整数，左上 [0,0]，右下 [1000,1000]）。
只返回紧凑单行 JSON，不要代码块和解释：{"pivot":[500,300],"polygon":[[200,100],[800,100],[800,900],[200,900]],"detail":"精准描述材质、描边与遮挡补全点"}`;

    const config = { ...chat, url: apiConfigManager.getResolvedModelBaseUrl(chat.id) };
    const officialGpt = getOpenAiOfficialEfforts(chat.id).length > 0;
    const officialGoogle = getGoogleOfficialChatEfforts(chat.id, chat.modelName).length > 0;
    const text = await requestCommerceVision(
        prompt,
        [cleanLocal.canvas.toDataURL('image/png'), markedLocal.canvas.toDataURL('image/png')],
        config,
        group,
        signal,
        {
            maxTokens: Math.min(chat.chatCapabilities?.maxOutputTokens || Infinity, DEFAULT_CHAT_MAX_TOKENS),
            ...(officialGpt ? { reasoningEffort: 'low', jsonOutput: true, imageDetail: 'high' } : {}),
            ...(!officialGpt && officialGoogle ? { reasoningEffort: 'low', jsonOutput: true } : {}),
        },
    );
    signal.throwIfAborted();

    let parsed: { pivot?: unknown; polygon?: unknown; detail?: unknown };
    try {
        const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
        parsed = JSON.parse(cleaned.slice(cleaned.indexOf('{'), cleaned.lastIndexOf('}') + 1));
    } catch {
        throw new Error(`「${targetPart.name}」局部精修返回格式无效，请重试。`);
    }
    if (!Array.isArray(parsed?.polygon) || parsed.polygon.length < 3 || parsed.polygon.length > 96) {
        throw new Error(`「${targetPart.name}」局部精修轮廓点数量无效。`);
    }
    const toGlobal = (value: unknown): Point => {
        if (!Array.isArray(value) || value.length !== 2 || !value.every(n => typeof n === 'number' && Number.isFinite(n))) {
            throw new Error(`「${targetPart.name}」局部精修坐标无效。`);
        }
        const lx = Math.max(0, Math.min(1000, value[0]));
        const ly = Math.max(0, Math.min(1000, value[1]));
        const gx = ((crop.x + (lx * crop.width) / 1000) / srcW) * 1000;
        const gy = ((crop.y + (ly * crop.height) / 1000) / srcH) * 1000;
        return [
            Math.max(0, Math.min(1000, Math.round(gx * 10) / 10)),
            Math.max(0, Math.min(1000, Math.round(gy * 10) / 10)),
        ];
    };
    const nextPolygon = sanitizePolygon(parsed.polygon.map(toGlobal));
    if (!hasPartArea(nextPolygon)) throw new Error(`「${targetPart.name}」局部精修后轮廓面积无效。`);
    const nextPivot = Array.isArray(parsed.pivot) && parsed.pivot.length === 2 ? toGlobal(parsed.pivot) : targetPart.pivot;
    const nextDetail = typeof parsed.detail === 'string' && parsed.detail.trim() ? parsed.detail.trim().slice(0, 600) : targetPart.detail;
    const updatedPart: CharacterPart = {
        ...targetPart,
        polygon: nextPolygon,
        pivot: nextPivot,
        detail: nextDetail,
        manualOutline: false,
        occlusionPolygon: undefined,
        editPoints: undefined,
    };
    // Run local pixel edge snapping so the refined polygon hugs the actual dark/colored ink stroke cleanly.
    const nextList = allParts.map(p => (p.id === updatedPart.id ? updatedPart : p));
    const fitted = await fitPartImages(source, nextList, signal);
    return fitted.find(p => p.id === updatedPart.id) || updatedPart;
}

export type StyleDirectorPlan = {
    artStyle: string;
    partPrompts: Record<string, string>;
};

/**
 * 补图/精拆前的 LLM 美术导演分析：
 * 一次性看懂整张立绘的画风、线稿粗细、着色质感与配色，按游戏 Spine 思维为每个部件写出防跑偏的精准补图提示词。
 */
export async function planStyleAndPartPrompts(
    source: HTMLCanvasElement,
    originalBlob: Blob | undefined,
    parts: CharacterPart[],
    groups: PartGroup[],
    targetGroupIds: string[],
    chat: ApiConfig,
    group: string,
    signal: AbortSignal,
): Promise<StyleDirectorPlan> {
    signal.throwIfAborted();
    const targets = targetGroupIds
        .map(id => {
            const g = groups.find(item => item.id === id);
            if (!g) return null;
            const occluders = findOccludingPartNames(id, parts, groups);
            const detail = parts.filter(p => g.members.includes(p.id)).map(p => p.detail).filter(Boolean).join('；');
            return { id, name: g.name, occluders, detail };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (!targets.length) return { artStyle: '', partPrompts: {} };

    const listText = targets.map(t =>
        `- id="${t.id}" 名称「${t.name}」${t.occluders.length ? `（被前景「${t.occluders.join('、')}」遮挡）` : ''}${t.detail ? `：${t.detail}` : ''}`,
    ).join('\n');

    const prompt = `你是资深游戏 2D Spine 美术总监。即将把以下角色部件交给 AI 绘画模型做遮挡补全与关节延展，请你先看原图，制定严格的【画风锁定说明】和【逐件补图指令】，严防绘画模型画风跑偏、改色、加多余配件或生硬截切。

需要处理的部件清单：
${listText}

请只返回紧凑 JSON，不要代码块和解释：
{"artStyle":"用一句高密度专业美术描述锁死原图画风：包括画风类型、外轮廓黑线/彩线粗细与质感、明暗赛璐璐/厚涂方式、主材质与主色调、禁止出现的违和风格","parts":{"部件id":"按游戏 Spine 拆件思维写给绘画模型的专属补全指令：1) 需要补全哪些被遮挡的具体衣物/皮肤/褶皱/阴影细节；2) 必须彻底移除哪些紧邻的干扰部件（如腰包、袖子、头发）；3) 哪一端关节必须画成圆弧闭合球头并延续原画描边；4) 禁止跑偏约束"}}`;

    const config = { ...chat, url: apiConfigManager.getResolvedModelBaseUrl(chat.id) };
    const officialGpt = getOpenAiOfficialEfforts(chat.id).length > 0;
    const officialGoogle = getGoogleOfficialChatEfforts(chat.id, chat.modelName).length > 0;
    const refUrl = await partReference(source, originalBlob);
    const text = await requestCommerceVision(prompt, [refUrl], config, group, signal, {
        maxTokens: Math.min(chat.chatCapabilities?.maxOutputTokens || Infinity, DEFAULT_CHAT_MAX_TOKENS),
        ...(officialGpt ? { reasoningEffort: 'low', jsonOutput: true, imageDetail: 'high' } : {}),
        ...(!officialGpt && officialGoogle ? { reasoningEffort: 'low', jsonOutput: true } : {}),
    });
    signal.throwIfAborted();
    try {
        const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
        const parsed = JSON.parse(cleaned.slice(cleaned.indexOf('{'), cleaned.lastIndexOf('}') + 1)) as {
            artStyle?: unknown;
            parts?: Record<string, unknown>;
        };
        const artStyle = typeof parsed?.artStyle === 'string' ? parsed.artStyle.trim().slice(0, 600) : '';
        const partPrompts: Record<string, string> = {};
        if (parsed?.parts && typeof parsed.parts === 'object') {
            for (const [k, v] of Object.entries(parsed.parts)) {
                if (typeof v === 'string' && v.trim()) partPrompts[k] = v.trim().slice(0, 800);
            }
        }
        return { artStyle, partPrompts };
    } catch {
        return { artStyle: '', partPrompts: {} };
    }
}

export async function fillPart(
    cut: CutLayer,
    name: string,
    detail: string,
    config: ApiConfig,
    group: string,
    run: EditImageRunner,
    signal: AbortSignal,
    forceModel = false,
    sourceReference?: string,
    occluders: string[] = [],
    director?: { artStyle?: string; partPrompt?: string },
) {
    signal.throwIfAborted();
    const { width, height } = cut;
    const extension = !forceModel && !cut.jointOverlap && extendNarrowPart(cut);
    if (extension) return { canvas: raster(width, height, extension), method: 'edge' as const };
    const side = Math.ceil(Math.max(width, height) * 1.12);
    const scale = Math.min(1024, Math.max(512, side)) / side;
    const size = Math.round(side * scale), x = (side - width) / 2, y = (side - height) / 2;
    const guide = repairCanvas(size, size), marked = cut.rgba.slice();
    const template = resolveModelTemplateId(config, config.id);
    const maskPixels = !config.customProtocol && (template.replace(/-official$/, '') === 'gpt-image-1.5' || isGptImage2ApiModel(template)) ? new Uint8ClampedArray(marked.length) : null;
    const marker = maskPixels ? null : partGuideMarker(cut.rgba);
    for (let i = 0; i < cut.hidden.length; i++) if (cut.hidden[i]) {
        if (marker) { marked.set(marker,i*4); marked[i*4+3] = 255; }
        if (maskPixels) maskPixels[i * 4 + 3] = 255;
    }
    if (marker) { guide.ctx.fillStyle = '#eeeeee'; guide.ctx.fillRect(0, 0, size, size); }
    guide.ctx.drawImage(raster(width, height, marked), x * scale, y * scale, width * scale, height * scale);
    const resolutions = getResolutionsForModel(config.id);
    const resolution = resolutions.find(r => r.toUpperCase() === '1K') || resolutions[0] || '1K';
    const maskInstruction = marker ? `标记色 RGB(${marker.join(',')}) 表示需要补全的遮挡/关节范围，请彻底清除标记色，浅灰底保持原样。` : '第一张图是单件透明裁片，蒙版内是可延伸补全的遮挡与关节范围。';
    const refInstruction = sourceReference ? '第二张图是完整角色立绘，仅用于参考整体画风、服饰纹理、配色、描边粗细和对称结构；输出构图必须严格锁定第一张方图，不要把其他部件画进来。' : '';
    const spineRule = spineRiggingRuleForPart({ id: cut.id, name });
    const occluderHint = occluders.length ? `该部件被前景的「${occluders.join('、')}」遮挡，请根据角色服饰与人体结构细致补全被遮挡处的纹理、褶皱和描边，严禁留白或生硬平切。` : '';
    const jointInstruction = cut.jointOverlap ? '关节连接端需自然收圆画成闭合圆弧球头（Joint Cap），为 Spine 骨骼旋转留出平滑的重叠余量。' : '';
    const styleAnchor = director?.artStyle ? `【严格画风锁定】${director.artStyle}` : '';
    const directorSpec = director?.partPrompt ? `【本件 Spine 补全导演指令】${director.partPrompt}` : '';
    const prompt = [
        `按游戏 2D Spine 美术标准，补全动画部件「${name}」被前景遮挡及关节连接处的部分。${maskInstruction}${refInstruction}`,
        styleAnchor,
        directorSpec,
        spineRule,
        `${occluderHint}${jointInstruction}`,
        `沿裁口接着可见笔画画出完整实体，使该部件单独移开或旋转后依然完整自然。续画黑色、彩色或渐变描边，严格匹配原画线宽与阴影。严禁更改画风、严禁添加原图没有的新装饰、严禁重画或偏移已有可见像素，输出相同构图的方图，只画这一件。${detail}`,
    ].filter(Boolean).join('\n');
    let markerMasks;
    if (maskPixels) {
        const mask = repairCanvas(size, size);
        mask.ctx.fillRect(0, 0, size, size); mask.ctx.globalCompositeOperation = 'destination-out';
        mask.ctx.drawImage(raster(width, height, maskPixels), x * scale, y * scale, width * scale, height * scale);
        markerMasks = [{ nodeId: `character-part-${cut.id}`, mask: mask.canvas.toDataURL('image/png').split(',')[1], width: size, height: size }];
    }
    const urls = await run(guide.canvas.toDataURL('image/png'), prompt, config, '1:1', resolution, {
        platformGroup: group,
        rawPrompt: true,
        preserveImageDimensions: true,
        markerMasks,
        refImages: sourceReference ? [sourceReference] : undefined,
        ...(maskPixels ? { sourceSettings: { gptImageBackground: 'transparent', gptImageOutputFormat: 'png' } } : {}),
    });
    signal.throwIfAborted();
    if (!urls?.[0]) throw new Error('补图模型没有返回图片。');
    const generated = await loadRepairImage({ url: urls[0] });
    signal.throwIfAborted();
    if (Math.abs(generated.width / generated.height - 1) > .03) throw new Error('补图比例与方形参考图不一致，请重试或更换图像模型。');
    const pad = Math.min(26, Math.floor(Math.min(x, y)));
    const aligned = repairCanvas(width + 2 * pad, height + 2 * pad);
    aligned.ctx.drawImage(generated, pad - x, pad - y, side, side);
    const pixels = applyPartFill(cut, aligned.ctx.getImageData(0, 0, aligned.canvas.width, aligned.canvas.height).data, marker, pad);
    return { canvas: raster(width, height, pixels), method: 'model' as const };
}

/**
 * 游戏 Spine 局部高清逐件精拆：
 * 1) 围绕部件裁出带 55% 关节安全留白的 1:1 局部高清图（保证小肢体细节清晰不糊）
 * 2) 传入三图引导：局部高清原图 + 轮廓/关节圆点标记图 + 完整角色立绘参考
 * 3) 注入 LLM 整体画风锁定 + 本件 Spine 补全导演指令 + 游戏规范与具体遮挡前件名单
 * 4) 回图自动透明化并 100% 精确映射回原图坐标系，导出 PSD 严丝合缝在原位
 */
export async function extractPartWithModel(
    source: HTMLCanvasElement,
    cut: CutLayer,
    name: string,
    detail: string,
    config: ApiConfig,
    group: string,
    run: EditImageRunner,
    signal: AbortSignal,
    jointOverlap = true,
    options?: {
        parts?: CharacterPart[];
        occluders?: string[];
        sourceReference?: string;
        artStyle?: string;
        directorPrompt?: string;
    },
): Promise<{ canvas: HTMLCanvasElement; bounds: Bounds; method: 'extract' }> {
    signal.throwIfAborted();
    const srcW = source.width, srcH = source.height;
    const crop = computeLocalExtractionCrop(cut, srcW, srcH, jointOverlap);
    const outSize = Math.min(1024, Math.max(512, crop.width));
    const scale = outSize / crop.width;

    // Image 1: Clean 1:1 high-res local crop of the source artwork.
    const localCanvas = repairCanvas(outSize, outSize);
    localCanvas.ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, outSize, outSize);

    // Image 2: Same 1:1 local crop with red target outline & green joint pivot marker.
    const guideCanvas = repairCanvas(outSize, outSize);
    guideCanvas.ctx.drawImage(localCanvas.canvas, 0, 0);
    const gctx = guideCanvas.ctx;
    const lw = Math.max(3, Math.round(outSize * 0.005));
    const matchedParts = options?.parts?.length ? options.parts : [];
    if (matchedParts.length) {
        gctx.strokeStyle = '#ff2424';
        gctx.lineWidth = lw;
        gctx.fillStyle = 'rgba(255, 36, 36, 0.12)';
        for (const p of matchedParts) {
            gctx.beginPath();
            p.polygon.forEach(([px, py], i) => {
                const lx = ((px * srcW) / 1000 - crop.x) * scale;
                const ly = ((py * srcH) / 1000 - crop.y) * scale;
                if (i === 0) gctx.moveTo(lx, ly);
                else gctx.lineTo(lx, ly);
            });
            gctx.closePath();
            gctx.fill();
            gctx.stroke();
            const jx = ((p.pivot[0] * srcW) / 1000 - crop.x) * scale;
            const jy = ((p.pivot[1] * srcH) / 1000 - crop.y) * scale;
            gctx.beginPath();
            gctx.arc(jx, jy, Math.max(6, outSize * 0.012), 0, Math.PI * 2);
            gctx.fillStyle = '#00e676';
            gctx.fill();
            gctx.strokeStyle = '#ffffff';
            gctx.lineWidth = 2;
            gctx.stroke();
            gctx.strokeStyle = '#ff2424';
            gctx.lineWidth = lw;
            gctx.fillStyle = 'rgba(255, 36, 36, 0.12)';
        }
    } else {
        gctx.strokeStyle = '#ff2424';
        gctx.lineWidth = lw;
        gctx.strokeRect((cut.x - crop.x) * scale, (cut.y - crop.y) * scale, cut.width * scale, cut.height * scale);
    }

    const fullRef = options?.sourceReference || await partReference(source);
    const localRef = localCanvas.canvas.toDataURL('image/png');
    const guideRef = guideCanvas.canvas.toDataURL('image/png');
    const template = resolveModelTemplateId(config, config.id);
    const nativeTransparentSettings: Record<string, unknown> | null =
        isNanoBanana3FalModel(config.id) ||
        isNanoBanana3FalModel(template) ||
        isNanoBanana3OfficialModel(config.id) ||
        isNanoBanana3OfficialModel(template)
            ? { nb3Background: 'transparent', gptImageOutputFormat: 'png', nb3ThinkingLevel: 'medium' }
            : !config.customProtocol && (template.replace(/-official$/, '') === 'gpt-image-1.5' || isGptImage2ApiModel(template))
              ? { gptImageBackground: 'transparent', gptImageOutputFormat: 'png' }
              : null;
    const resolutions = getResolutionsForModel(config.id);
    const resolution = resolutions.find(r => r.toUpperCase() === '1K') || resolutions[0] || '1K';

    const spineRule = spineRiggingRuleForPart({ id: cut.id, name });
    const occluders = options?.occluders?.length ? options.occluders : [];
    const prompt = [
        `任务：按专业游戏 2D Spine 动画拆件标准，从第一张局部原图中单独拆出并补全动画部件「${name}」。`,
        '【三张参考图说明】第一张是待编辑的局部原图（输出必须严格锁定第一张的构图、像素位置、比例与角度，严禁平移、缩放或重新构图）；第二张上的红线轮廓和绿点仅标示要保留的目标部件与转动关节位置（绝对不要把红线、红色半透明区域和绿点画进成图）；第三张是完整角色立绘，仅用于参考整体画风、配色、服饰纹理与描边风格。',
        options?.artStyle ? `【严格画风锁定】${options.artStyle}` : '',
        options?.directorPrompt ? `【本件 Spine 补全导演指令】${options.directorPrompt}` : '',
        spineRule,
        occluders.length
            ? `【遮挡细节补全】当前部件被前景的「${occluders.join('、')}」遮挡。请彻底移除这些前景遮挡物及其他无关身体部位，并沿着原画线条、布料褶皱、阴影和材质精细补全被遮挡的完整实体，绝对不要留下生硬的平直截切口或镂空洞。`
            : '请彻底去掉目标部件以外的所有其他身体部位、邻近衣角与背景，并对所有关节连接端做圆滑闭合补全，严禁生硬平切。',
        jointOverlap ? '【关节余量】在绿色关节圆点及肢体连接端自然向外延展圆弧球头（Joint Cap）并续画完整描边，确保 Spine 骨骼旋转 45 度也不会裂口穿帮。' : '',
        `【防跑偏铁律】严禁改变角色画风、颜色、比例或透视，严禁添加原图没有的装饰，只保留「${name}」这一件。输出带透明通道的 PNG（若不支持原生透明，请使用均匀纯白底，无阴影、无棋盘格、无多余杂点）。`,
        detail ? `补充细节：${detail}` : '',
    ].filter(Boolean).join('\n');

    const urls = await run(localRef, prompt, config, '1:1', resolution, {
        platformGroup: group,
        rawPrompt: true,
        preserveImageDimensions: true,
        refImages: [guideRef, fullRef],
        ...(nativeTransparentSettings ? { sourceSettings: nativeTransparentSettings } : {}),
    });
    signal.throwIfAborted();
    if (!urls?.[0]) throw new Error('精拆模型没有返回图片。');

    const raw = await loadRepairImage({ url: urls[0] });
    signal.throwIfAborted();
    const mapped = repairCanvas(crop.width, crop.height);
    mapped.ctx.drawImage(raw, 0, 0, crop.width, crop.height);
    const transparentBlob = await transparentizeLayer(await repairBlob(mapped.canvas), 'subject');
    signal.throwIfAborted();
    const transparentImg = await loadRepairImage(transparentBlob);
    signal.throwIfAborted();

    const cleanLocal = repairCanvas(crop.width, crop.height);
    cleanLocal.ctx.drawImage(transparentImg, 0, 0, crop.width, crop.height);
    const localRgba = cleanLocal.ctx.getImageData(0, 0, crop.width, crop.height).data;
    const b = alphaBounds(localRgba, crop.width, crop.height);
    if (b.width <= 0 || b.height <= 0) throw new Error('精拆结果为空，请重试或更换补图模型。');

    const cropped = repairCanvas(b.width, b.height);
    cropped.ctx.drawImage(cleanLocal.canvas, -b.x, -b.y);
    return {
        canvas: cropped.canvas,
        bounds: { x: crop.x + b.x, y: crop.y + b.y, width: b.width, height: b.height },
        method: 'extract',
    };
}

type ExportInput = { name: string; width: number; height: number; parts: CharacterPart[]; groups: PartGroup[]; images: PartImage[]; remainder: boolean };
export function partManifest(input: ExportInput) {
    const { width, height, groups, parts } = input;
    const entries = input.images.filter(im => im.cut.id !== REMAINDER || input.remainder);
    const byId = new Map(parts.map(p => [p.id, p]));
    const active = new Map(groups.filter(g => g.enabled).flatMap(g => g.members.map(m => [m, g.id] as const)));
    const rows = entries.map((im, depth) => {
        const id = im.cut.id, g = groups.find(group => group.id === id), part = byId.get(id);
        let ancestor = part?.parent, parent: string | null = null;
        while (ancestor) {
            const candidate = active.get(ancestor);
            if (candidate && candidate !== id) { parent = candidate; break; }
            ancestor = byId.get(ancestor)?.parent;
        }
        const pivot: Point = part ? [part.pivot[0] * width / 1000, part.pivot[1] * height / 1000] : [0, 0];
        return { id, name: g?.name.trim() || (part?.name ?? '未拆区域'), file: `images/part_${String(depth + 1).padStart(2, '0')}.png`, depth,
            parent, visible: g?.visible ?? true, bounds: im.bounds, pivot, localPivot: [pivot[0] - im.bounds.x, pivot[1] - im.bounds.y] as Point };
    });
    // Merging an ancestor into a descendant may contract a valid tree into a cycle.
    const rowsById = new Map(rows.map(row => [row.id, row]));
    for (const row of rows) {
        const seen = new Set([row.id]);
        for (let p = row.parent; p; p = rowsById.get(p)?.parent ?? null) {
            if (seen.has(p)) { row.parent = null; break; }
            seen.add(p);
        }
    }
    return { version: 1, name: input.name, width, height, origin: 'top-left', unit: 'px', drawOrder: 'back-to-front', parts: rows };
}

export async function exportParts(input: ExportInput, format: 'psd' | 'zip') {
    const manifest = partManifest(input);
    const images = new Map(input.images.map(im => [im.cut.id, im]));
    if (format === 'psd') {
        const { ctx } = repairCanvas(input.width, input.height);
        const records = manifest.parts.map(row => {
            const canvas = images.get(row.id)!.canvas, { x, y, width, height } = row.bounds;
            if (row.visible) ctx.drawImage(canvas, x, y);
            return { name: row.name, bounds: row.bounds, pixels: canvas.getContext('2d')!.getImageData(0, 0, width, height).data, opacity: 1, visible: row.visible };
        });
        return encodeLayeredPsd(input.width, input.height, records, ctx.getImageData(0, 0, input.width, input.height).data);
    }
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    zip.file('parts.json', JSON.stringify(manifest, null, 2));
    for (const row of manifest.parts) zip.file(row.file, await images.get(row.id)!.png.arrayBuffer());
    // 若包含 Live2D 精细拆件元数据，同时写入标准 rig.json（含 zIndex / clipBy / 归一化 pivot / 网格密度），Live2D 与 WebGL2 引擎可直接加载。
    const byId = new Map(input.parts.map(p => [p.id, p]));
    if (manifest.parts.some(row => Boolean(byId.get(row.id)?.live2d))) {
        const live2dParts = manifest.parts.map((row, idx) => {
            const meta = byId.get(row.id)?.live2d;
            return {
                id: row.id,
                name: row.name,
                group: meta?.group || 'body',
                zIndex: meta?.zIndex ?? idx,
                ...(meta?.clipBy ? { clipBy: meta.clipBy } : {}),
                parent: row.parent,
                pivot: [row.pivot[0] / Math.max(1, input.width), row.pivot[1] / Math.max(1, input.height)],
                meshCols: meta?.meshCols ?? 8,
                meshRows: meta?.meshRows ?? 8,
                src: `./${row.file}`,
                bounds: { x: row.bounds.x, y: row.bounds.y, w: row.bounds.width, h: row.bounds.height },
                visible: row.visible,
                opacity: 1,
            };
        });
        zip.file('rig.json', JSON.stringify({
            modelName: input.name || 'Live2D Character',
            version: '1.0.0-live2d-fine',
            canvasWidth: input.width,
            canvasHeight: input.height,
            parts: live2dParts,
        }, null, 2));
    }
    // Include the existing Spine lab's editable project when its import dimensions are supported.
    if ([input.width, input.height].every(n => n >= 32 && n <= 4096)
        && manifest.parts.every(p => Math.max(p.bounds.width, p.bounds.height) <= 4092)
        && manifest.parts.reduce((sum, p) => sum + p.bounds.width * p.bounds.height, 0) <= SPINE_MAX_PIXELS) {
        const rig = manifest.parts.map(p => {
            const parent = manifest.parts.find(row => row.id === p.parent);
            return { id: p.id, name: p.name, file: p.file, role: inferSpineRole(p.name), parent: p.parent, visible: p.visible,
                x: p.pivot[0] - (parent?.pivot[0] ?? 0), y: p.pivot[1] - (parent?.pivot[1] ?? 0),
                pivotX: p.localPivot[0], pivotY: p.localPivot[1], angle: 0, scale: 1, order: p.depth };
        });
        zip.file('project.json', JSON.stringify({ format: 'atelier-spine-lab', version: 1, project: { name: input.name, width: input.width, height: input.height, parts: rig, clips: [] } }));
    }
    return zip.generateAsync({ type: 'blob' });
}
