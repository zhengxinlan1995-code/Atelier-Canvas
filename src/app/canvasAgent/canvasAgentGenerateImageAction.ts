import type { CanvasAgentPayload } from './canvasAgentActionRuntime';
import { executeCanvasAgentCreateNode, type CanvasAgentCreateNodeRuntime } from './canvasAgentCreateNodeAction';
import { executeCanvasAgentRunGeneration, type CanvasAgentRunGenerationRuntime } from './canvasAgentRunGenerationAction';
import { pickCanvasAgentGenerationReferenceUrl, readCanvasAgentImageReferences, compileCanvasAgentImagePrompt, healCanvasAgentImageReferences, promoteGenImageRefsToRevision } from '../../utils/canvasAgentImageRequest';
import type { ChatAgentImageAssetHint } from '../../utils/codexImageBridge';
import type { CanvasAgentExecuteResult } from '../../services/canvasChatAgent.service';
import { isCanvasAgentConnectionAllowed } from '../../config/canvasAgentCapabilities';
import { canvasAgentImageRevision, compileCanvasAgentImageDesign, normalizeCanvasAgentImageDesign, readCanvasAgentImageRevision } from '../../utils/canvasAgentImageDesign';
import { collectReferenceUrlsFromSourceNode } from '../../utils/resolveNodeReferenceUrl';
import { lookupModelAssetCapability } from '../../utils/modelAssetTransport/modelAssetCapability';
import { canChainCanvasAgentGenLayout, resolveCanvasAgentNextFreeGenSlot } from '../../utils/canvasAgentAutoLayout';
import { planCanvasAgentTaskShape } from '../../utils/canvasAgentTaskShape';
import { isSafeMediaElementSrc } from '../../utils/compactGenVersions';
import { parseImageSizeString } from '../../utils/cropAspectRatioRecommend';
import { appendGptImage2TransparentPromptHint } from '../../utils/gptImage2OfficialSize';
import { readCanvasAgentBackgroundRequest } from './canvasAgentSettings';
import { resolveAgentGenerationRatio } from '../../utils/chatAgentRatioResolve';

type ReferenceBinding = { nodeId: string; role: 'primary' | 'style' | 'character' | 'supplementary'; refId?: string };

/** Write prompt + reference URLs onto a gen-image and dispatch. No canvas wiring. */
export async function executeCanvasAgentGenerateImage(
    payload: CanvasAgentPayload,
    createRuntime: CanvasAgentCreateNodeRuntime,
    production: CanvasAgentRunGenerationRuntime,
    assets: readonly ChatAgentImageAssetHint[],
    assertCurrent?: () => void,
): Promise<CanvasAgentExecuteResult> {
    const { mutations } = createRuntime;
    const sketch = payload.sketchUi as { title: string; layerName: string } | undefined;
    if (sketch !== undefined && (!sketch || typeof sketch.title !== 'string' || !sketch.title.trim()
        || typeof sketch.layerName !== 'string' || !sketch.layerName.trim())) throw new Error('精绘任务需要界面名称和图层名称。');
    const healedPayload = promoteGenImageRefsToRevision(
        Array.isArray(payload.references)
            ? {
                ...payload,
                references: healCanvasAgentImageReferences(payload.references, {
                    assets: assets.filter((asset) => asset.kind !== 'video'),
                    canvasNodeIds: mutations.getNodes().map((node) => node.id),
                }),
            }
            : payload,
        mutations.getNodes(),
    );
    const references = readCanvasAgentImageReferences(healedPayload);
    const revisionOf = readCanvasAgentImageRevision(healedPayload.revisionOf);
    const images = assets.filter((asset) => asset.kind !== 'video');
    const base = revisionOf ? mutations.getNodes().find((node) => node.id === revisionOf.nodeId) : undefined;
    const assertBaseCurrent = () => {
        assertCurrent?.();
        if (!revisionOf) return;
        const current = mutations.getNodes().find((node) => node.id === revisionOf.nodeId);
        if (!current || current.type !== 'gen-image' || current.isGenerating || canvasAgentImageRevision(current) !== revisionOf.imageRevision) {
            throw new Error('revision source changed or is unavailable; read its current imageRevision before retrying');
        }
    };
    assertBaseCurrent();
    const baseUrl = base ? collectReferenceUrlsFromSourceNode(base)[0] : undefined;
    if (base && !baseUrl) throw new Error('revision source has no usable image output');
    const design = normalizeCanvasAgentImageDesign(payload.design, normalizeCanvasAgentImageDesign(base?.settings?._agentDesign));
    const slots = base ? [{ nodeId: base.id, use: 'primary' as const }, ...references] : references;
    const visualPrompt = compileCanvasAgentImagePrompt(compileCanvasAgentImageDesign(String(payload.prompt || ''),
        design ? { ...design, texts: undefined } : undefined), slots);
    const promptRaw = compileCanvasAgentImageDesign(visualPrompt, design?.texts ? { texts: design.texts } : undefined);
    if (promptRaw.length < 8) return { ok: false, error: 'gen_image requires a final image prompt (at least 8 characters)' };
    const inheritedSettings: Record<string, unknown> = {};
    if (base) for (const key of ['model', 'ratio', 'resolution', 'gptImage2Resolution', 'gptImage2AspectRatio', 'quality', 'platformGroup', 'geminiImageFormat', 'reasoningEffort']) {
        if (base.settings?.[key] !== undefined) inheritedSettings[key] = base.settings[key];
    }
    let settingsFromPayload = payload.settings && typeof payload.settings === 'object' && !Array.isArray(payload.settings)
        ? payload.settings as Record<string, unknown>
        : {};
    const requestedBackground = readCanvasAgentBackgroundRequest(payload, settingsFromPayload);
    if (requestedBackground) {
        settingsFromPayload = {
            ...settingsFromPayload,
            gptImageBackground: requestedBackground,
            nb3Background: requestedBackground,
            seedreamBackground: requestedBackground,
            ...(requestedBackground === 'transparent' ? { gptImageOutputFormat: 'png' } : {}),
        };
    }
    const prompt = requestedBackground === 'transparent'
        ? appendGptImage2TransparentPromptHint(promptRaw)
        : promptRaw;
    const capability = lookupModelAssetCapability(String(
        createRuntime.mergeGenerationPreferences(createRuntime.buildSettings({
            ...payload, settings: { ...inheritedSettings, ...settingsFromPayload },
        })).model || '',
    ));
    if (capability?.supportsMultipleImages === false && slots.length > 1) {
        throw new Error('selected model does not support multiple reference images; keep the selected model and resolve the reference conflict');
    }

    type ResolvedSource = {
        ref: { use: ReferenceBinding['role']; refId?: string; facts?: string };
        asset?: ChatAgentImageAssetHint;
        nodeId?: string;
        generationUrl: string;
    };
    const resolved: ResolvedSource[] = [];
    if (base && baseUrl) {
        resolved.push({ ref: { use: 'primary' }, nodeId: base.id, generationUrl: baseUrl });
    }
    for (const ref of references) {
        if (ref.refId) {
            const imageIndex = Number(ref.refId.slice(1));
            const asset = images[imageIndex - 1];
            if (!asset) throw new Error(`attachment not found: ${ref.refId}`);
            if (ref.assetId && ref.assetId !== asset.assetId) throw new Error(`attachment set changed: ${ref.refId}`);
            const generationUrl = pickCanvasAgentGenerationReferenceUrl(asset);
            if (!generationUrl) throw new Error(`attachment has no usable url: ${ref.refId}`);
            resolved.push({ ref, asset, generationUrl });
            continue;
        }
        const node = mutations.getNodes().find((item) => item.id === ref.nodeId);
        if (!node || !['input-image', 'preview', 'gen-image'].includes(node.type)) {
            throw new Error(`unsupported or missing image reference node: ${ref.nodeId}`);
        }
        if (node.type !== 'gen-image' && !isCanvasAgentConnectionAllowed(node.type, 'gen-image')) {
            throw new Error(`unsupported or missing image reference node: ${ref.nodeId}`);
        }
        const generationUrl = collectReferenceUrlsFromSourceNode(node)[0];
        if (!generationUrl) throw new Error(`reference node has no usable url: ${ref.nodeId}`);
        resolved.push({ ref, nodeId: node.id, generationUrl });
    }
    if (resolved.some((item, index) => resolved.findIndex((other) => other.generationUrl === item.generationUrl) !== index)) {
        return { ok: false, error: 'multiple references resolve to the same asset; use one slot per asset' };
    }

    const existingRatio = String(
        inheritedSettings.ratio || settingsFromPayload.ratio || payload.ratio || '',
    ).trim();
    if (!existingRatio || existingRatio === '智能' || /^auto$/i.test(existingRatio)) {
        const sourceNode = resolved
            .map((item) => (item.nodeId ? mutations.getNodes().find((node) => node.id === item.nodeId) : undefined))
            .find((node) => node);
        const labeled = sourceNode ? parseImageSizeString(sourceNode.settings?.imageSize) : null;
        const sourceSize = labeled ? { width: labeled.w, height: labeled.h } : null;
        const snapped = resolveAgentGenerationRatio({
            prefsRatio: '智能',
            sourceSize,
            modelId: String(settingsFromPayload.model || inheritedSettings.model || payload.model || ''),
            geminiImageFormat: String(settingsFromPayload.geminiImageFormat || payload.geminiImageFormat || inheritedSettings.geminiImageFormat || ''),
            requireDefault: Boolean(sourceSize),
        });
        if (snapped.ratio) {
            settingsFromPayload = { ...settingsFromPayload, ratio: snapped.ratio };
        }
    }
    const referenceImages = resolved.map((item) => item.generationUrl);
    const bindings: ReferenceBinding[] = resolved.map((item, index) => ({
        nodeId: item.nodeId || item.asset?.assetId || `ref-${index + 1}`,
        role: item.ref.use,
        refId: item.ref.refId,
    }));
    const layoutSource = base || resolved
        .map((item) => (item.nodeId ? mutations.getNodes().find((node) => node.id === item.nodeId) : undefined))
        .find((node) => node && typeof node.x === 'number' && typeof node.y === 'number');
    const parallelIndex = Math.max(0, Math.floor(Number(payload.parallelIndex) || 0));
    const taskShape = planCanvasAgentTaskShape({
        referenceUrls: referenceImages,
        source: layoutSource,
        taskText: typeof payload.nodeName === 'string' && payload.nodeName.trim()
            ? payload.nodeName.trim()
            : undefined,
    });
    // Downstream of a reference: start beside it. Without one, keep following the previous agent card.
    const chainAfterPrevious = !layoutSource && canChainCanvasAgentGenLayout(createRuntime.layoutState, mutations.getNodes());
    const sketchNodeId = sketch ? `sketch-ui-${mutations.generateId()}` : undefined;
    if (sketchNodeId && sketch) {
        const { registerSketchImageSource } = await import('../../features/sketchUi/sketchHistory');
        await registerSketchImageSource(sketchNodeId, sketch.title, sketch.layerName);
        assertBaseCurrent();
    }
    const created = await executeCanvasAgentCreateNode('create_node', {
        ...payload,
        id: sketchNodeId,
        nodeId: undefined,
        type: 'gen-image',
        prompt,
        forceNew: true,
        skipAutoRun: true,
        run: false,
        agentForceRun: false,
        // First card sits beside the source, but never on top of an existing gen.
        // Later cards omit x/y and chain on the committed width + 32.
        ...(parallelIndex === 0 && !chainAfterPrevious && typeof taskShape.x === 'number' && typeof taskShape.y === 'number'
            ? (() => {
                const slot = resolveCanvasAgentNextFreeGenSlot({
                    preferred: { x: taskShape.x, y: taskShape.y },
                    nodes: mutations.getNodes(),
                });
                return { x: slot.x, y: slot.y };
            })()
            : {}),
        settings: {
            ...inheritedSettings,
            ...settingsFromPayload,
            ...(base ? { batchSize: 1, batchCount: 1 } : {}),
            referenceImages,
            inputImageOrder: referenceImages,
            _agentDirectReferenceImages: referenceImages,
            _agentReferenceBindings: bindings,
            _agentReferenceFacts: resolved.map((item) => item.ref.facts).filter(Boolean),
            _agentTaskKey: payload.taskKey,
            _agentDesign: design,
            _agentRevisionOf: revisionOf,
            _agentTaskCoverUrl: taskShape.coverImageUrl,
            _agentTaskText: taskShape.taskText,
            ...(isSafeMediaElementSrc(taskShape.coverImageUrl)
                ? { _canvasDisplayPreviewUrl: taskShape.coverImageUrl, _useCanvasPreviewDisplay: true }
                : {}),
        },
        ...(base ? { batchSize: 1, batchCount: 1 } : {}),
    }, createRuntime);
    assertBaseCurrent();
    if (!created.ok || !created.nodeId) return created;

    const dispatch = await dispatchCanvasAgentImageGeneration(created.nodeId, prompt, production, assertCurrent);
    return {
        ...dispatch,
        ok: dispatch.ok,
        nodeId: created.nodeId,
        referenceBindings: bindings,
        design,
        revisionOf,
    };
}

async function dispatchCanvasAgentImageGeneration(
    nodeId: string,
    prompt: string,
    production: CanvasAgentRunGenerationRuntime,
    assertCurrent?: () => void,
): Promise<CanvasAgentExecuteResult> {
    if (production.hasQueueDispatcher?.()) {
        const job = production.tryEnqueue(nodeId);
        if (job) {
            production.noteGenerationStarted(nodeId);
            production.setGeneratingVisual(nodeId, true);
            production.markNodeGenerating(nodeId);
            return { ok: true, nodeId, submittedNodeIds: [nodeId], workflowComplete: true, hint: '已进入本地生产队列，等待生成结果' };
        }
    }
    const result = await executeCanvasAgentRunGeneration({ nodeId, prompt }, {
        ...production, tryEnqueue: () => null, scheduleDelay: (callback) => { assertCurrent?.(); callback(); },
    });
    return { ...result, ok: result?.ok === true, nodeId };
}
