import { describe, expect, it, vi } from 'vitest';
import { applyChatAgentGenPrefsToPayload, describeChatAgentBackgroundDirective, mergeChatAgentGenPrefs, mergeChatAgentGenPrefsIntoSettings, getChatAgentQualityControls, getChatAgentRatioOptions, getChatAgentResolutionOptions, loadChatAgentGenPrefs, saveChatAgentGenPrefs, loadChatAgentVideoPrefs, saveChatAgentVideoPrefs, getChatAgentVideoOptions, resolveChatAgentImagePolicyControls, type ChatAgentGenPrefs } from '../chatAgentGenPrefs';

const prefs: ChatAgentGenPrefs = {
    auto: false,
    mediaType: 'image',
    modelId: 'gpt-image-2',
    ratio: '3:4',
    resolution: '2K',
};

describe('applyChatAgentGenPrefsToPayload', () => {
    it('uses webpage GIF ratios and forwards the Gemini image choices to Chat actions', () => {
        const modelId = 'gemini-web-image:neon';
        const web = mergeChatAgentGenPrefs(prefs, { modelId, geminiImageFormat: 'gif', reasoningEffort: 'high' });
        expect(getChatAgentRatioOptions(modelId, 'gif')).toEqual(['16:9', '9:16']);
        expect(web).toMatchObject({ ratio: '16:9', resolution: undefined });
        const action = applyChatAgentGenPrefsToPayload('create_gen_image', { model: 'ignored' }, web);
        expect(action).toMatchObject({ model: modelId, ratio: '16:9', geminiImageFormat: 'gif', reasoningEffort: 'high' });
        expect(mergeChatAgentGenPrefsIntoSettings({}, web)).toMatchObject({ geminiImageFormat: 'gif', reasoningEffort: 'high' });
        expect(applyChatAgentGenPrefsToPayload('gen_image', {}, { ...web, modelId: 'gemini-web-image:auto' })).not.toHaveProperty('reasoningEffort');
    });
    it('stores video model and size choices independently of image preferences', () => {
        const storage = new Map<string, string>();
        vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
        try {
            saveChatAgentGenPrefs(prefs);
            saveChatAgentVideoPrefs({ auto: false, mediaType: 'video', modelId: 'minimax-h3-metaso', ratio: '智能', resolution: '480p', duration: '30s' });
            expect(loadChatAgentGenPrefs()).toMatchObject({ modelId: prefs.modelId, resolution: '2K' });
            expect(loadChatAgentVideoPrefs()).toMatchObject({ mediaType: 'video', modelId: 'minimax-h3-metaso', duration: '30s', resolution: '480p' });
            const next = mergeChatAgentGenPrefs(loadChatAgentVideoPrefs(), { resolution: '2K' });
            expect(next.duration).toBe('智能');
            expect(getChatAgentVideoOptions('minimax-h3-metaso', { resolution: '2K' }).durations).not.toContain('30s');
            expect(mergeChatAgentGenPrefs(next, { resolution: '智能', duration: '智能' })).toMatchObject({ resolution: '智能', duration: '智能' });
        } finally { vi.unstubAllGlobals(); }
    });
    it('exposes GPT transparent backgrounds and lets an unlocked model choice survive', () => {
        const modelId = 'gpt-image-2.6-flare';
        expect(resolveChatAgentImagePolicyControls(modelId).background?.options.map(option => option.value)).toEqual(['auto', 'transparent']);
        expect(resolveChatAgentImagePolicyControls('gpt-image-2-fal').background).toBeUndefined();
        const locked = { ...prefs, modelId, background: 'transparent' };
        expect(mergeChatAgentGenPrefsIntoSettings({ model: modelId, gptImageBackground: 'auto' }, locked))
            .toMatchObject({ gptImageBackground: 'transparent', gptImageOutputFormat: 'png' });
        expect(mergeChatAgentGenPrefsIntoSettings({ model: modelId, gptImageBackground: 'transparent' }, { ...locked, background: '智能' }).gptImageBackground).toBe('transparent');
        expect(mergeChatAgentGenPrefs(locked, { modelId: 'nano-banana-2' }).background).toBeUndefined();
        expect(describeChatAgentBackgroundDirective(locked)).toContain('transparent');
        expect(describeChatAgentBackgroundDirective({ ...locked, background: '智能' })).toContain('可由你设置');
    });
    it('uses the shared quality capabilities, manual override and AI selection without leaking unsupported values', () => {
        const modelId = 'gpt-image-2.5-flare-fal';
        expect(getChatAgentQualityControls(modelId).options?.map(option => option.label)).toEqual(['自动', '最高', '超高', '高', '中', '低']);
        const manual = { ...prefs, modelId, quality: 'max' };
        expect(applyChatAgentGenPrefsToPayload('create_node', { type: 'gen-image', gptImageQuality: 'low' }, manual).gptImageQuality).toBe('max');
        expect(mergeChatAgentGenPrefsIntoSettings({ model: modelId, gptImageQuality: 'low' }, manual).gptImageQuality).toBe('max');
        expect(applyChatAgentGenPrefsToPayload('create_node', { type: 'gen-image', gptImageQuality: 'xhigh' }, { ...manual, quality: '智能' }).gptImageQuality).toBe('xhigh');
        expect(mergeChatAgentGenPrefs(manual, { modelId: 'gpt-image-2' }).quality).toBe('智能');
        expect(getChatAgentQualityControls('seedream-4.5').options).toBeUndefined();
        expect(mergeChatAgentGenPrefs(manual, { modelId: 'seedream-4.5' }).quality).toBe('智能');
    });
    it.each(['gpt-image-2', 'gpt-image-2.5-flare-fal'])('preserves the agent ratio with a fixed %s model and model-decided ratio', (modelId) => {
        const next = applyChatAgentGenPrefsToPayload('create_node', { type: 'gen-image', prompt: '横版海报', ratio: '16:9' }, { ...prefs, modelId, ratio: '智能' });
        expect(next.model).toBe(modelId);
        expect(next.gptImage2AspectRatio).toBe('16:9');
        expect(next.gptImage2Resolution).toBe('2k');
    });

    it('injects GPT Image 2 3:4 / 2K and marks prefs as explicit', () => {
        const next = applyChatAgentGenPrefsToPayload(
            'create_node',
            { type: 'gen-image', prompt: '变体1' },
            prefs,
        );
        expect(next.model).toBe('gpt-image-2');
        expect(next.gptImage2AspectRatio).toBe('3:4');
        expect(next.gptImage2Resolution).toBe('2k');
        expect(String(next.ratio)).toMatch(/1728x2304|3:4/i);
        expect(next._agentExplicitGenPrefs).toBe(true);
    });

    it('applies the same prefs to nested batch_actions create_node payloads', () => {
        const next = applyChatAgentGenPrefsToPayload(
            'batch_actions',
            {
                actions: [
                    { action: 'create_node', type: 'gen-image', prompt: '变体1' },
                ],
            },
            prefs,
        );
        const nested = (next.actions as Array<{ payload: Record<string, unknown> }>)[0].payload;
        expect(nested.gptImage2AspectRatio).toBe('3:4');
        expect(nested.gptImage2Resolution).toBe('2k');
        expect(nested._agentExplicitGenPrefs).toBe(true);
    });

    it('keeps GPT Image 2 3:4 / 2K when series items try to reset ratio to auto', () => {
        const next = applyChatAgentGenPrefsToPayload(
            'create_image_series',
            {
                type: 'gen-image',
                ratio: 'auto',
                gptImage2Resolution: 'auto',
                prompts: [{ prompt: '变体1', ratio: 'auto' }],
            },
            prefs,
        );
        expect(next.gptImage2AspectRatio).toBe('3:4');
        expect(next.gptImage2Resolution).toBe('2k');
        const settings = mergeChatAgentGenPrefsIntoSettings(
            { model: 'gpt-image-2', ratio: 'auto', gptImage2Resolution: 'auto' },
            prefs,
        );
        expect(settings.gptImage2AspectRatio).toBe('3:4');
        expect(settings.gptImage2Resolution).toBe('2k');
        expect(String(settings.ratio).toLowerCase()).not.toBe('auto');
    });

    it('injects only the resolved canvas model when prefs.auto is on', () => {
        const next = applyChatAgentGenPrefsToPayload(
            'create_node',
            { type: 'gen-image', prompt: '海报' },
            { auto: true, askMode: 'auto', mediaType: 'image', resolvedModelId: 'seedream-4.5' },
        );
        expect(next.model).toBe('seedream-4.5');
        expect(next.ratio).toBeUndefined();
        expect(next._agentExplicitGenPrefs).toBeUndefined();
    });

    it('writes the snapped ratio even when prefs.auto is on', () => {
        const next = applyChatAgentGenPrefsToPayload(
            'create_node',
            { type: 'gen-image', prompt: '海报' },
            {
                auto: true,
                askMode: 'auto',
                mediaType: 'image',
                resolvedModelId: 'seedream-4.5',
                resolvedRatio: '9:16',
            },
        );
        expect(next.model).toBe('seedream-4.5');
        expect(next.ratio).toBe('9:16');
    });

    it('writes Fal / official size fields when auto picks a GPT Image channel', () => {
        const settings = mergeChatAgentGenPrefsIntoSettings(
            {},
            {
                auto: true,
                askMode: 'auto',
                mediaType: 'image',
                resolvedModelId: 'gpt-image-2.5-flare-fal',
                resolvedRatio: '3:4',
                resolution: '2K',
            },
        );
        expect(settings.model).toBe('gpt-image-2.5-flare-fal');
        expect(settings.gptImage2AspectRatio).toBe('3:4');
        expect(settings.gptImage2Resolution).toBe('2k');
    });

    it('exposes nb3Background transparent control for Nano Banana 3 Google Official and Fal', () => {
        const googleControls = resolveChatAgentImagePolicyControls('gemini-nano-banana-3-official', {
            nb3Background: 'transparent',
        });
        expect(googleControls.background?.field).toBe('nb3Background');
        expect(googleControls.background?.selected).toBe('transparent');
        expect(googleControls.background?.options.some((o) => o.value === 'transparent')).toBe(true);

        const falControls = resolveChatAgentImagePolicyControls('nano-banana-3-fal', {});
        expect(falControls.background?.field).toBe('nb3Background');
        expect(falControls.background?.selected).toBe('auto');
    });
});
