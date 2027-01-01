/**
 * 视频节点首尾帧模式：连线 inputType 路由（default → veo_start / veo_end）
 */
import { supportsStartEndFrames, isMiniMaxH3MetasoModel } from '../config/api.constants';
import { resolveGeminiOmniFlashFalWorkflowMode } from './geminiOmniFlashFal';
import { isGeminiOmniFlashCanvasModel } from './geminiOmniFlashSoon';
import {
    isKlingO3FalFamily,
    resolveKlingNative4kFalWorkflowMode,
} from './klingNative4kFal';
import {
    isFlux3VideoFalModel,
    resolveFlux3FalWorkflowMode,
} from './flux3VideoFal';
import { googleVeoOfficialSupportsReferenceAndExtend } from '../config/googleOfficialModels';
import { resolveGeminiVeoOfficialWorkflowMode } from '../hooks/useGeneration/geminiVeoOfficialRequestAdapter';
import { isMiniMaxH3MaxFalModel } from './minimaxH3MaxFal';
import type { CanvasNode, Connection } from '../types';
import { getCustomModelConfig } from '../config/customModelTemplates';
import { resolveCustomVideoControls } from '../config/customVideoControls';
import { isMuseVideoModel, museVideoMode } from './museVideo';
import { isSandAiMagi2Model, sandAiMagi2Mode } from './sandAiMagi2Soon';
import { isSandAiMagi25Model } from './sandAiMagi25Soon';
import { isSeedance26SoonModel, resolveSeedance26SoonWorkflowMode } from './seedance26Soon';
import { museVideoChannelGroup } from './soonVideoApi';

const IMAGE_LIKE_SOURCE_TYPES = new Set([
    'input-image',
    'gen-image',
    'preview',
    // image-compare 无输出口，不能作为首尾帧素材
]);

export function isImageLikeSourceNode(node: CanvasNode | undefined): boolean {
    if (!node) return false;
    if (IMAGE_LIKE_SOURCE_TYPES.has(node.type)) return true;
    if (node.type === 'gen-video') return true; // 可用封面/输出作帧
    return false;
}

export function isGenVideoFramesMode(node: CanvasNode | undefined): boolean {
    if (!node || node.type !== 'gen-video') return false;
    const settings = node.settings as Record<string, unknown> | undefined;
    const model = String(settings?.model || '');
    if (isMuseVideoModel(model)) return museVideoChannelGroup(settings) === 'vip' && museVideoMode(settings || {}) === 'frames';
    if (isSandAiMagi2Model(model)) return sandAiMagi2Mode(settings || {}) === 'frames';
    if (isSandAiMagi25Model(model)) return false;
    if (isSeedance26SoonModel(model)) return resolveSeedance26SoonWorkflowMode(settings || {}) === 'frames';
    const custom = getCustomModelConfig(model);
    if (custom?.customProtocol && !custom.localComfy) {
        const controls = resolveCustomVideoControls(custom.customProtocol, settings);
        return controls.options.length > 0 && controls.mode !== 'reference';
    }
    if (!settings?.veoFramesMode || !supportsStartEndFrames(model)) return false;
    if (isGeminiOmniFlashCanvasModel(model)) {
        return resolveGeminiOmniFlashFalWorkflowMode(settings, model) === 't2v';
    }
    if (isKlingO3FalFamily(model)) {
        return resolveKlingNative4kFalWorkflowMode(settings) === 't2v';
    }
    if (isFlux3VideoFalModel(model)) {
        return resolveFlux3FalWorkflowMode(settings) === 't2v';
    }
    if (googleVeoOfficialSupportsReferenceAndExtend(model)) {
        return resolveGeminiVeoOfficialWorkflowMode(settings, model) === 't2v';
    }
    if (isMiniMaxH3MaxFalModel(model) && (Boolean(settings?.h3MaxFalTurbo) || Boolean(settings?.h3MaxFalDirector) || Boolean(settings?.h3MaxFalReferenceDirector) || Boolean(settings?.h3MaxFalCameraControls) || Boolean(settings?.h3MaxFalLipSync) || Boolean(settings?.h3MaxFalReframe))) {
        return false;
    }
    return true;
}

export function isGenVideoFirstFrameOnly(node: CanvasNode): boolean {
    const custom = getCustomModelConfig(String(node.settings?.model));
    if (node.type !== 'gen-video' || !custom?.customProtocol || custom.localComfy) return false;
    const controls = resolveCustomVideoControls(custom.customProtocol, node.settings);
    return controls.options.length > 0 && controls.mode === 'first';
}

/**
 * 首尾帧模式下，将「默认连线」解析为首帧/尾帧槽位。
 * 仅图片类源进帧槽；文字 / Agent 必须留在 default，才能一对多连到多个下游生成节点。
 */
export function resolveFramesInputTypeForGenVideo(opts: {
    targetNode: CanvasNode | undefined;
    connections: Connection[];
    preferred?: string | null;
    sourceNode?: CanvasNode | undefined;
}): 'veo_start' | 'veo_end' | 'default' | string {
    const preferred = opts.preferred || 'default';
    if (preferred === 'veo_start' || preferred === 'veo_end') return preferred;
    if (preferred !== 'default' && preferred) return preferred;
    if (opts.sourceNode && !isImageLikeSourceNode(opts.sourceNode)) {
        return preferred || 'default';
    }
    if (!isGenVideoFramesMode(opts.targetNode)) return preferred || 'default';

    const nodeId = opts.targetNode!.id;
    if (isGenVideoFirstFrameOnly(opts.targetNode!)) return 'veo_start';
    const hasStart = opts.connections.some(
        (c) => c.to === nodeId && c.inputType === 'veo_start',
    );
    const hasEnd = opts.connections.some(
        (c) => c.to === nodeId && c.inputType === 'veo_end',
    );
    if (!hasStart) return 'veo_start';
    if (!hasEnd) return 'veo_end';
    if (isMiniMaxH3MetasoModel(String(opts.targetNode?.settings?.model)) && opts.targetNode?.settings?.metasoMixedReferences) return 'default';
    // 两槽已满：替换首帧
    return 'veo_start';
}

/** 进入首尾帧：把前两条图片类 default 连线提升为 veo_start / veo_end */
export function migrateDefaultConnectionsToFrames(
    connections: Connection[],
    nodeId: string,
    nodes: CanvasNode[],
): Connection[] {
    const hasStart = connections.some((c) => c.to === nodeId && c.inputType === 'veo_start');
    const hasEnd = connections.some((c) => c.to === nodeId && c.inputType === 'veo_end');
    if (hasStart && hasEnd) {
        // 槽位已满：去掉会与帧重复显示的 default 图片连线（同 from）
        const frameFrom = new Set(
            connections
                .filter((c) => c.to === nodeId && (c.inputType === 'veo_start' || c.inputType === 'veo_end'))
                .map((c) => c.from),
        );
        return connections.filter((c) => {
            if (c.to !== nodeId || (c.inputType && c.inputType !== 'default')) return true;
            const src = nodes.find((n) => n.id === c.from);
            if (!isImageLikeSourceNode(src)) return true;
            return !frameFrom.has(c.from);
        });
    }

    const defaults = connections.filter((c) => {
        if (c.to !== nodeId || (c.inputType && c.inputType !== 'default')) return false;
        return isImageLikeSourceNode(nodes.find((n) => n.id === c.from));
    });
    if (defaults.length === 0) return connections;

    const promote: Connection[] = [];
    if (!hasStart && defaults[0]) promote.push(defaults[0]);
    if (!hasEnd && defaults[hasStart ? 0 : 1]) {
        const next = defaults[hasStart ? 0 : 1];
        if (next && next !== promote[0]) promote.push(next);
    }
    if (promote.length === 0) return connections;

    const promoteIds = new Set(promote.map((c) => c.id));
    let assignIdx = 0;
    const slots: Array<'veo_start' | 'veo_end'> = [];
    if (!hasStart) slots.push('veo_start');
    if (!hasEnd) slots.push('veo_end');

    return connections.map((c) => {
        if (!promoteIds.has(c.id)) return c;
        const slot = slots[assignIdx++];
        if (!slot) return c;
        return { ...c, inputType: slot };
    });
}

/** 退出首尾帧：veo_start / veo_end 改回 default */
export function migrateFramesConnectionsToDefault(
    connections: Connection[],
    nodeId: string,
): Connection[] {
    return connections.map((c) => {
        if (c.to !== nodeId) return c;
        if (c.inputType !== 'veo_start' && c.inputType !== 'veo_end') return c;
        const { inputType: _drop, ...rest } = c;
        return rest as Connection;
    });
}

/** 互换首尾帧连线的 inputType */
export function swapStartEndFrameConnections(
    connections: Connection[],
    nodeId: string,
): Connection[] {
    return connections.map((c) => {
        if (c.to !== nodeId) return c;
        if (c.inputType === 'veo_start') return { ...c, inputType: 'veo_end' as const };
        if (c.inputType === 'veo_end') return { ...c, inputType: 'veo_start' as const };
        return c;
    });
}

/** memo 穿透：首尾帧连线 from 签名（不依赖 dirty 延迟） */
export function getGenVideoFramesConnectionSignature(
    connections: Connection[] | undefined,
    nodeId: string,
): string {
    if (!connections?.length) return '|';
    let start = '';
    let end = '';
    for (const c of connections) {
        if (c.to !== nodeId) continue;
        if (c.inputType === 'veo_start') start = String(c.from);
        else if (c.inputType === 'veo_end') end = String(c.from);
    }
    return `${start}|${end}`;
}
