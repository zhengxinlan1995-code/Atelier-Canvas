import { describe, expect, it } from 'vitest';
import {
    planSandAiMagi25Request,
    sandAiMagi25PollUrl,
} from './sandAiMagi25RequestAdapter';
import {
    DEFAULT_API_CONFIGS,
    getDefaultDurationForModel,
    getDurationsForModel,
    getRatiosForModel,
    getResolutionsForModel,
    supportsStartEndFrames,
} from '../../config/api.constants';
import { DEFAULT_API_CONFIGS as LEGACY_API_CONFIGS } from '../../config/api.config';
import {
    SAND_AI_MAGI25_API_MODEL,
    SAND_AI_MAGI25_MAX_AUDIOS,
    SAND_AI_MAGI25_MAX_IMAGES,
    SAND_AI_MAGI25_MAX_PROMPT_CHARS,
    SAND_AI_MAGI25_MAX_VIDEOS,
    SAND_AI_MAGI25_MODEL_ID,
    clampSandAiMagi25Duration,
    isSandAiMagi25Model,
    sandAiMagi25Mode,
} from '../../utils/sandAiMagi25Soon';
import { resolveGenModelChannel } from '../../utils/genModelChannel';
import { getVideoModelLogoUrl } from '../../utils/videoModelLogo';
import { resolveVideoToolbarParamOptions } from '../../utils/genVideoSettingsParams';
import { listVideoGenModeOptions, prepareGenVideoModeChange } from '../../components/nodes/genImageVideo/prepareGenVideoModeChange';
import { normalizeGenVideoModelSelection } from '../../components/nodes/genImageVideo/normalizeGenVideoModelSelection';
import { isGenVideoFramesMode } from '../../utils/genVideoFramesConnection';
import { lookupModelAssetCapability } from '../../utils/modelAssetTransport/modelAssetCapability';
import { extractModelFamilyAndVariant } from '../../utils/modelFamilyGrouping';
import type { CanvasNode } from '../../types';

describe('sandAiMagi25RequestAdapter', () => {
    it('registers MAGI-2.5 in DEFAULT_API_CONFIGS under platform (Soon) channel without start/end frames', () => {
        expect(isSandAiMagi25Model(SAND_AI_MAGI25_MODEL_ID)).toBe(true);
        const entry = DEFAULT_API_CONFIGS.find((c) => c.id === SAND_AI_MAGI25_MODEL_ID);
        expect(entry?.provider).toBe('MAGI-2.5');
        expect(entry?.modelName).toBe(SAND_AI_MAGI25_API_MODEL);
        expect(entry?.type).toBe('Video');
        expect(entry?.url).toBe('https://api.soonstudio.ai');
        expect(entry?.followGlobalBaseUrl).toBe(false);
        expect(LEGACY_API_CONFIGS.find((c) => c.id === SAND_AI_MAGI25_MODEL_ID)).toMatchObject({
            provider: 'MAGI-2.5',
            modelName: SAND_AI_MAGI25_API_MODEL,
            type: 'Video',
            url: 'https://api.soonstudio.ai',
            followGlobalBaseUrl: false,
        });
        expect(resolveGenModelChannel(entry)).toBe('platform');
        expect(getRatiosForModel(SAND_AI_MAGI25_MODEL_ID)).toEqual(['Auto', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9']);
        expect(getResolutionsForModel(SAND_AI_MAGI25_MODEL_ID)).toEqual(['1080p']);
        expect(getDurationsForModel(SAND_AI_MAGI25_MODEL_ID)).toHaveLength(27);
        expect(getDefaultDurationForModel(SAND_AI_MAGI25_MODEL_ID)).toBe('5s');
        expect(supportsStartEndFrames(SAND_AI_MAGI25_MODEL_ID)).toBe(false);
        expect(getVideoModelLogoUrl(SAND_AI_MAGI25_MODEL_ID, true)).toContain('sand-ai-bai.svg');
        expect(getVideoModelLogoUrl(SAND_AI_MAGI25_MODEL_ID, false)).toContain('sand-ai.svg');
        expect(listVideoGenModeOptions(SAND_AI_MAGI25_MODEL_ID).map((m) => m.value)).toEqual(['text', 'reference']);
        expect(lookupModelAssetCapability(SAND_AI_MAGI25_MODEL_ID)).toMatchObject({
            modelId: SAND_AI_MAGI25_MODEL_ID,
            inputType: 'url',
            supportsMultipleImages: true,
            supportsVideo: true,
            requiresPublicUrl: true,
        });
        expect(extractModelFamilyAndVariant('MAGI-2')).toEqual({ family: 'MAGI', variant: '2' });
        expect(extractModelFamilyAndVariant('MAGI-2.5')).toEqual({ family: 'MAGI', variant: '2.5' });
    });

    it('plans text-to-video request on POST /v1/videos with magi-2.5 model and omits aspect_ratio on Auto', () => {
        const plan = planSandAiMagi25Request({
            currentModel: SAND_AI_MAGI25_MODEL_ID,
            apiKey: 'sk-soon_test',
            mode: 'text',
            prompt: 'The camera slowly approaches a lighthouse at dusk.',
            duration: '35s',
            ratio: 'Auto',
            clientTaskId: '11111111-2222-4333-8444-555555555555',
        });
        expect(plan).not.toBeNull();
        expect(plan!.endpoint).toBe('https://api.soonstudio.ai/v1/videos');
        expect(plan!.headers['x-studio-request-model']).toBe('sand-ai/magi-2.5/text-to-video');
        expect(plan!.headers['x-studio-channel-group']).toBe('default');
        expect(plan!.headers['x-studio-client-task']).toBe('11111111-2222-4333-8444-555555555555');
        expect(plan!.headers.Authorization).toBe('Bearer sk-soon_test');
        expect(plan!.payload).toEqual({
            model: 'magi-2.5',
            prompt: 'The camera slowly approaches a lighthouse at dusk.',
            duration: 30,
            resolution: '1080p',
        });
        expect(plan!.payload).not.toHaveProperty('aspect_ratio');
        expect(plan!.payload).not.toHaveProperty('generate_audio');
        expect(plan!.payload).not.toHaveProperty('seed');
    });

    it('plans reference-to-video request with reference_image_urls/reference_videos/reference_audios and falls back to text when empty', () => {
        const refPlan = planSandAiMagi25Request({
            currentModel: SAND_AI_MAGI25_MODEL_ID,
            apiKey: 'sk-soon_test',
            mode: 'reference',
            prompt: 'Keep the lighthouse in the image, follow the camera motion in the video and use the sound of the waves.',
            duration: '2s',
            ratio: '16:9',
            referenceImages: Array.from({ length: 55 }, (_, i) => `https://cdn.example/i${i}.png`),
            referenceVideos: Array.from({ length: 12 }, (_, i) => `https://cdn.example/v${i}.mp4`),
            referenceAudios: Array.from({ length: 12 }, (_, i) => `https://cdn.example/a${i}.mp3`),
        })!;
        expect(refPlan.endpoint).toBe('https://api.soonstudio.ai/v1/videos');
        expect(refPlan.headers['x-studio-request-model']).toBe('sand-ai/magi-2.5/reference-to-video');
        expect(refPlan.effectiveMode).toBe('reference');
        expect(refPlan.duration).toBe(4);
        expect(refPlan.payload.model).toBe('magi-2.5');
        expect(refPlan.payload.aspect_ratio).toBe('16:9');
        expect(refPlan.payload.resolution).toBe('1080p');
        expect((refPlan.payload.reference_image_urls as string[])).toHaveLength(SAND_AI_MAGI25_MAX_IMAGES);
        expect((refPlan.payload.reference_videos as string[])).toHaveLength(SAND_AI_MAGI25_MAX_VIDEOS);
        expect((refPlan.payload.reference_audios as string[])).toHaveLength(SAND_AI_MAGI25_MAX_AUDIOS);
        expect(refPlan.payload).not.toHaveProperty('images');
        expect(refPlan.payload).not.toHaveProperty('videos');
        expect(refPlan.payload).not.toHaveProperty('audios');

        const fallbackPlan = planSandAiMagi25Request({
            currentModel: SAND_AI_MAGI25_MODEL_ID,
            apiKey: 'sk-soon_test',
            mode: 'reference',
            prompt: 'Pure text prompt',
        })!;
        expect(fallbackPlan.endpoint).toBe('https://api.soonstudio.ai/v1/videos');
        expect(fallbackPlan.headers['x-studio-request-model']).toBe('sand-ai/magi-2.5/text-to-video');
        expect(fallbackPlan.effectiveMode).toBe('text');
    });

    it('rejects non-HTTPS references and prompts exceeding 20,000 characters', () => {
        expect(() =>
            planSandAiMagi25Request({
                currentModel: SAND_AI_MAGI25_MODEL_ID,
                apiKey: 'sk-soon_test',
                mode: 'reference',
                prompt: 'Test',
                referenceImages: ['http://insecure.example/a.png'],
            }),
        ).toThrow('参考图需要公网 HTTPS 地址');

        expect(() =>
            planSandAiMagi25Request({
                currentModel: SAND_AI_MAGI25_MODEL_ID,
                apiKey: 'sk-soon_test',
                mode: 'text',
                prompt: 'a'.repeat(SAND_AI_MAGI25_MAX_PROMPT_CHARS + 1),
            }),
        ).toThrow(`MAGI-2.5 提示词最多支持 ${SAND_AI_MAGI25_MAX_PROMPT_CHARS} 个字符`);
    });

    it('builds poll URL safely and disables frames/audio toggle in toolbar and selection normalization', () => {
        expect(sandAiMagi25PollUrl('req-123', 'https://api-hk.soonstudio.ai/v1/videos')).toBe(
            'https://api-hk.soonstudio.ai/v1/videos/req-123',
        );
        expect(sandAiMagi25PollUrl('req-123', 'https://ai.comfly.org/v1')).toBe(
            'https://api.soonstudio.ai/v1/videos/req-123',
        );
        expect(clampSandAiMagi25Duration('12s')).toBe(12);
        expect(sandAiMagi25Mode({ veoFramesMode: true })).toBe('reference');
        expect(sandAiMagi25Mode({ sandAiMagi25Mode: 'text' })).toBe('text');

        const settings: Record<string, unknown> = { veoFramesMode: true, ratio: 'invalid', duration: '99s' };
        normalizeGenVideoModelSelection(settings, SAND_AI_MAGI25_MODEL_ID);
        expect(settings.ratio).toBe('Auto');
        expect(settings.duration).toBe('5s');
        expect(settings.resolution).toBe('1080p');
        expect(settings.sandAiMagi25Mode).toBe('reference');
        expect(settings.veoFramesMode).toBe(false);

        const changed = prepareGenVideoModeChange(SAND_AI_MAGI25_MODEL_ID, { veoFramesMode: true }, 'text');
        expect(changed.settings.sandAiMagi25Mode).toBe('text');
        expect(changed.settings.veoFramesMode).toBe(false);

        const mockNode = {
            id: 'n1',
            type: 'gen-video',
            settings: { model: SAND_AI_MAGI25_MODEL_ID, veoFramesMode: true },
        } as unknown as CanvasNode;
        expect(isGenVideoFramesMode(mockNode)).toBe(false);

        const toolbar = resolveVideoToolbarParamOptions(SAND_AI_MAGI25_MODEL_ID, {
            sandAiMagi25Mode: 'reference',
            duration: '8s',
        });
        expect(toolbar.framesMode).toBe(false);
        expect(toolbar.selectedDuration).toBe('8s');
        expect(toolbar.customDurationSeconds).toEqual({ min: 4, max: 30 });
        expect(toolbar.showAudio).toBe(false);
        expect(toolbar.audioField).toBeNull();
        expect(toolbar.resolutionOptions).toEqual(['1080p']);
    });
});
