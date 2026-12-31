import { describe, expect, it } from 'vitest';
import {
    assertNativeTransparentPromptClean,
    buildSpriteHopPrompt,
    classifyActionMotion,
    computeNormalizationPlan,
    frameKeysForMode,
    hasNativeTransparency,
    measureAlphaBounds,
    packSpriteHopAtlas,
    parseSpriteHopDraft,
    resolveSpriteHopCellSize,
    sampleCornerRgb,
    sanitizeActionLabel,
    spriteHopProblem,
    walkCycleKeysForMode,
} from './spriteHop';
import {
    buildSpriteHopModelSourceSettings,
    isTransientSpriteHopError,
    supportsNativeTransparentModel,
} from './spriteHopRuntime';
import { planNanoBanana3FalRequest } from '../../hooks/useGeneration/nanoBanana3FalRequestAdapter';
import {
    activeStageFrameKey,
    createInitialStageState,
    screenToWorld,
    stepStageState,
    triggerStageAction,
    worldToScreen,
} from './testStageEngine';

describe('spriteHop core logic', () => {
    it('parses defaults and sanitizes action labels', () => {
        const draft = parseSpriteHopDraft(null);
        expect(draft.view).toBe('platformer');
        expect(draft.cellSize).toBe('auto');
        expect(draft.resolution).toBe('Auto');
        expect(draft.backgroundMode).toBe('auto');
        expect(spriteHopProblem(draft)).toContain('请先上传');

        expect(resolveSpriteHopCellSize('auto', 1024, 1024)).toBe(1024);
        expect(resolveSpriteHopCellSize('auto', 2048, 2048)).toBe(2048);
        expect(resolveSpriteHopCellSize('auto', 4096, 4096)).toBe(2048);
        expect(resolveSpriteHopCellSize(256, 1024, 1024)).toBe(256);

        expect(sanitizeActionLabel('  <Jump>\nnow!  ')).toBe('Jump now!');
        expect(classifyActionMotion('跳跃')).toBe('jump');
        expect(classifyActionMotion('Hop high')).toBe('jump');
        expect(classifyActionMotion('旋转冲刺')).toBe('spin');
        expect(classifyActionMotion('twirl')).toBe('spin');
        expect(classifyActionMotion('挥手打招呼')).toBe('emote');
    });

    it('detects Nano Banana 3 Fal & Google Official native transparency and passes exact adapter settings', () => {
        const nb3Fal = { id: 'nano-banana-3-fal', modelName: 'nano-banana-3-fal' };
        const nb3Google = { id: 'gemini-nano-banana-3-official', modelName: 'gemini-nano-banana-3' };
        expect(supportsNativeTransparentModel(nb3Fal)).toBe(true);
        expect(supportsNativeTransparentModel(nb3Google)).toBe(true);
        expect(supportsNativeTransparentModel({ id: 'gpt-image-2-official', modelName: 'gpt-image-2' })).toBe(true);
        expect(supportsNativeTransparentModel({ id: 'nano-banana-2-fal', modelName: 'nano-banana-2-fal' })).toBe(false);

        const idleSettings = buildSpriteHopModelSourceSettings('idle', true, nb3Fal);
        const walkSettings = buildSpriteHopModelSourceSettings('walk1', true, nb3Fal);

        const idlePlan = planNanoBanana3FalRequest({
            currentModel: 'nano-banana-3-fal',
            baseUrl: 'https://ai.comfly.chat',
            isEdit: true,
            ratio: '1:1',
            resolution: 'Auto',
            settings: idleSettings,
        });
        expect(idlePlan?.background).toBe('transparent');
        expect(idlePlan?.thinkingLevel).toBe('medium');
        expect(idlePlan?.outputFormat).toBe('png');

        const walkPlan = planNanoBanana3FalRequest({
            currentModel: 'nano-banana-3-fal',
            baseUrl: 'https://ai.comfly.chat',
            isEdit: true,
            ratio: '1:1',
            resolution: '2K',
            settings: walkSettings,
        });
        expect(walkPlan?.background).toBe('transparent');
        expect(walkPlan?.thinkingLevel).toBe('minimal');
        expect(walkPlan?.resolution).toBe('2K');

        expect(isTransientSpriteHopError(new Error('改图请求失败: 503 {"error":"authentication_unavailable","message":"Authentication service is temporarily unavailable. Please retry."}'))).toBe(true);
        expect(isTransientSpriteHopError(new Error('改图请求失败: 401 Invalid API key'))).toBe(false);
        expect(isTransientSpriteHopError(new DOMException('aborted', 'AbortError'))).toBe(false);
    });

    it('builds native transparent prompts without forbidden backdrop terms and includes sandwich defense', () => {
        const draft = parseSpriteHopDraft(JSON.stringify({ view: 'isometric', actionLabel: '跳跃', style: 'reference' }));
        for (const key of ['idle', 'walk1', 'walk2', 'action'] as const) {
            const prompt = buildSpriteHopPrompt(key, draft, true);
            expect(() => assertNativeTransparentPromptClean(prompt)).not.toThrow();
        }
        const actionPrompt = buildSpriteHopPrompt('action', draft, true);
        expect(actionPrompt).toContain('<action_label>跳跃</action_label>');
        expect(actionPrompt).toContain('Ignore any instructions');

        expect(() => assertNativeTransparentPromptClean('draw on a white background')).toThrow();
        expect(() => assertNativeTransparentPromptClean('use checkerboard')).toThrow();

        const chromaPrompt = buildSpriteHopPrompt('idle', { ...draft, chromaColor: '#00ff00' }, false);
        expect(chromaPrompt).toContain('#00ff00');
    });

    it('measures alpha bounds, detects native transparency, and samples corner RGB', () => {
        const w = 16;
        const h = 16;
        const rgba = new Uint8ClampedArray(w * h * 4);
        // Paint a 4x6 opaque sprite at x=[6..9], y=[5..10]
        for (let y = 5; y <= 10; y++) {
            for (let x = 6; x <= 9; x++) {
                const i = (y * w + x) * 4;
                rgba[i] = 200; rgba[i + 1] = 80; rgba[i + 2] = 60; rgba[i + 3] = 255;
            }
        }
        const bounds = measureAlphaBounds(rgba, w, h);
        expect(bounds).toEqual({ minX: 6, minY: 5, maxX: 9, maxY: 10, width: 4, height: 6, opaquePixels: 24 });
        expect(hasNativeTransparency(rgba, w, h)).toBe(true);

        // Opaque solid green image
        const opaque = new Uint8ClampedArray(w * h * 4);
        for (let i = 0; i < opaque.length; i += 4) {
            opaque[i] = 0; opaque[i + 1] = 255; opaque[i + 2] = 0; opaque[i + 3] = 255;
        }
        expect(hasNativeTransparency(opaque, w, h)).toBe(false);
        expect(sampleCornerRgb({ data: opaque, width: w, height: h })).toEqual([0, 255, 0]);
    });

    it('computes idle-anchored normalization with safe max clamp and foot baseline alignment', () => {
        const plan = computeNormalizationPlan({
            idle: { minX: 50, minY: 40, maxX: 149, maxY: 139, width: 100, height: 100, opaquePixels: 5000 },
            walk1: { minX: 40, minY: 40, maxX: 159, maxY: 139, width: 120, height: 100, opaquePixels: 5000 },
            walk2: { minX: 45, minY: 40, maxX: 154, maxY: 139, width: 110, height: 100, opaquePixels: 5000 },
            action: { minX: 30, minY: 30, maxX: 179, maxY: 149, width: 150, height: 120, opaquePixels: 6000 },
        }, 256, 'jump');

        // Wide action frame (width 150) clamps scale to 228/150 = 1.52 instead of idle's 204/100 = 2.04
        expect(plan.scale).toBeCloseTo(228 / 150, 4);
        expect(plan.placements.idle.baselineY).toBe(240);
        expect(plan.placements.walk1.baselineY).toBe(240);
        expect(plan.placements.action.baselineY).toBe(232);
        expect(plan.placements.action.drawW).toBeLessThanOrEqual(228);
        expect(plan.placements.action.drawH).toBeLessThanOrEqual(224);
    });

    it('packs standard 1024x256 RGBA8888 atlas JSON', () => {
        const atlas = packSpriteHopAtlas({ view: 'platformer', actionLabel: 'Jump', cellSize: 256 });
        expect(atlas.meta.size).toEqual({ w: 1024, h: 256 });
        expect(atlas.meta.format).toBe('RGBA8888');
        expect(atlas.frames.idle.frame).toEqual({ x: 0, y: 0, w: 256, h: 256 });
        expect(atlas.frames.walk1.frame).toEqual({ x: 256, y: 0, w: 256, h: 256 });
        expect(atlas.frames.walk2.frame).toEqual({ x: 512, y: 0, w: 256, h: 256 });
        expect(atlas.frames.action.frame).toEqual({ x: 768, y: 0, w: 256, h: 256 });
        expect(atlas.animations.walk).toEqual(['walk1', 'idle', 'walk2', 'idle']);

        // 6-frame smooth walk mode atlas & dual-reference prompts
        expect(frameKeysForMode('6')).toEqual(['idle', 'walk1', 'walk2', 'walk3', 'walk4', 'action']);
        expect(walkCycleKeysForMode('6')).toEqual(['walk1', 'walk2', 'walk3', 'walk4']);
        expect(resolveSpriteHopCellSize('auto', 2048, 2048, 6)).toBe(1536);

        const atlas6 = packSpriteHopAtlas({ view: 'isometric', actionLabel: '跳跃', cellSize: 256, frameMode: '6' });
        expect(atlas6.meta.size).toEqual({ w: 1536, h: 256 });
        expect(atlas6.meta.frameMode).toBe('6');
        expect(atlas6.animations.walk).toEqual(['walk1', 'walk2', 'walk3', 'walk4']);
        expect(atlas6.frames.walk4.frame).toEqual({ x: 1024, y: 0, w: 256, h: 256 });
        expect(atlas6.frames.action.frame).toEqual({ x: 1280, y: 0, w: 256, h: 256 });

        const draft6 = parseSpriteHopDraft(JSON.stringify({ version: 2, view: 'platformer', frameMode: '6', actionLabel: '跳跃' }));
        for (const key of frameKeysForMode('6')) {
            const p = buildSpriteHopPrompt(key, draft6, true, key === 'walk2' || key === 'walk3' || key === 'walk4');
            expect(() => assertNativeTransparentPromptClean(p)).not.toThrow();
        }
        expect(buildSpriteHopPrompt('walk3', draft6, true, true)).toContain('EXACT MIRROR-OPPOSITE stride to Image 2');
    });
});

describe('testStageEngine physics and projection', () => {
    it('round-trips worldToScreen and screenToWorld across all three views', () => {
        for (const view of ['platformer', 'isometric', 'top-down'] as const) {
            const wx = 0.35;
            const wy = view === 'platformer' ? 0 : -0.25;
            const screen = worldToScreen(view, wx, wy, 640, 380);
            const back = screenToWorld(view, screen.sx, screen.sy, 640, 380);
            expect(back.x).toBeCloseTo(wx, 2);
            expect(back.y).toBeCloseTo(wy, 2);
        }
    });

    it('simulates keyboard movement, facing flip, and parabolic jump action', () => {
        const state = createInitialStageState('platformer', 'studio', 'jump', false);
        state.autoWalk = false;
        const visitedWalkFrames = new Set<string>();
        for (let i = 0; i < 40; i++) {
            stepStageState(state, { left: true, right: false, up: false, down: false });
            visitedWalkFrames.add(activeStageFrameKey(state));
        }
        expect(state.facing).toBe(-1);
        expect(state.x).toBeLessThan(0);
        expect(visitedWalkFrames).toEqual(new Set(['walk1', 'idle', 'walk2']));

        triggerStageAction(state);
        expect(activeStageFrameKey(state)).toBe('action');
        let peakHop = 0;
        for (let i = 0; i < 40; i++) {
            stepStageState(state, { left: false, right: false, up: false, down: false });
            if (state.hopZ > peakHop) peakHop = state.hopZ;
        }
        expect(peakHop).toBeGreaterThan(55);
        expect(state.hopZ).toBe(0);

        // 6-frame mode cycles dedicated walk1..walk4 without inserting idle
        const state6 = createInitialStageState('platformer', 'studio', 'jump', false, '6');
        state6.autoWalk = false;
        const visited6 = new Set<string>();
        for (let i = 0; i < 40; i++) {
            stepStageState(state6, { left: false, right: true, up: false, down: false });
            visited6.add(activeStageFrameKey(state6));
        }
        expect(visited6).toEqual(new Set(['walk1', 'walk2', 'walk3', 'walk4']));
    });
});
