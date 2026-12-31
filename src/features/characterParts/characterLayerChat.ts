/**
 * 角色拆件 · 单图层对话式二次拆分：用户选中一个图层，用自然语言描述怎么拆，
 * 只把这个图层送去 Nano Banana 3（Fal / Flow）再拆一次，结果按原位替换为子图层。
 */
import { createNb3Splitter, type IterativeSplitChannel } from '../../services/iterativeLayerSplit';
import { canvasPng, projectLayers, subSplitInput } from '../../services/layerSplitIterativeImage';
import { buildSubSplitRequest, ITERATIVE_SPLIT_MAX_PARTS } from '../../utils/layerSplitReview';
import type { Bounds } from './characterParts';

export type LayerChatTurn = { id: string; role: 'user' | 'assistant'; text: string; at: number; failed?: boolean };
export type LayerChatPiece = { canvas: HTMLCanvasElement; bounds: Bounds; name: string };

const CN_DIGITS: Record<string, number> = { 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };

/** 从一句拆分要求里读出要拆几块、每块叫什么（读不出时默认拆两块）。 */
export function planLayerSplit(instruction: string, layerName: string): { count: number; names: string[] } {
    const text = instruction.trim();
    const num = /(\d+|[两二三四五六])\s*(?:个|块|层|件|部分|份|段)/.exec(text);
    const explicit = num ? Number(num[1]) || CN_DIGITS[num[1]] || 0 : 0;
    let names: string[] = [];
    const listed = /(?:拆成|拆出|拆为|分成|分为|分出|拆开成?)\s*[：:]?\s*(.+)$/.exec(text);
    if (listed) {
        const items = listed[1].replace(/[。.!！]+$/, '').split(/[、，,／/]|和|及|与|跟/).map(s => s.trim())
            .map(s => s.replace(/^(?:\d+|[两二三四五六])\s*(?:个|块|层|件|部分|份|段)\s*[：:]?/, '').trim())
            .filter(Boolean);
        if (items.length >= 2 && items.every(s => s.length <= 10)) names = items;
    }
    const count = Math.max(2, Math.min(ITERATIVE_SPLIT_MAX_PARTS, explicit || names.length || 2));
    names = names.slice(0, count);
    for (let i = names.length; i < count; i++) names.push(`${layerName} · ${i + 1}`);
    return { count, names };
}

/** 只拆当前图层：留白 + 父层蒙版，丢掉子拆的背景层，回图映射回原图坐标。 */
export async function resplitLayer(input: {
    layer: LayerChatPiece; instruction: string; channel: IterativeSplitChannel;
    keyChoice?: string; browserScope?: string; signal: AbortSignal; onStatus?: (message: string) => void;
}): Promise<LayerChatPiece[]> {
    const { layer, signal } = input;
    const effectiveInstruction = input.instruction.trim() || `将「${layer.name}」自动拆成独立的子部件`;
    const plan = planLayerSplit(effectiveInstruction, layer.name);
    const request = buildSubSplitRequest(layer.name, plan.names, effectiveInstruction);
    const sub = subSplitInput({ canvas: layer.canvas, x: layer.bounds.x, y: layer.bounds.y, name: layer.name, done: false });
    const splitOnce = createNb3Splitter(input.channel, { keyChoice: input.keyChoice, browserScope: input.browserScope });
    input.onStatus?.(
        `正在把「${layer.name}」送入 ${input.channel === 'flow' ? 'Flow' : input.channel === 'nb3-google' ? 'Google' : 'Fal'} 二次拆分为 ${plan.count} 块…`,
    );
    const blobs = await splitOnce(await canvasPng(sub.canvas), request.prompt, request.numLayers, signal);
    signal.throwIfAborted();
    input.onStatus?.('正在把子图层对回原位…');
    const pieces = await projectLayers(blobs.slice(1), sub.region, sub.mask);
    signal.throwIfAborted();
    if (pieces.length < 2) throw new Error(`「${layer.name}」没有拆出两块以上的子图层，换个说法再试一次，比如「拆成上臂和前臂」。`);
    return pieces.map((p, i) => ({
        canvas: p.canvas,
        bounds: { x: p.x, y: p.y, width: p.canvas.width, height: p.canvas.height },
        name: plan.names[i] || `${layer.name} · ${i + 1}`,
    }));
}
