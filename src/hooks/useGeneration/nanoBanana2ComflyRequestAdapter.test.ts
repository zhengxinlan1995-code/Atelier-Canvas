import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
    GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL,
    GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
    GEMINI_NANO_BANANA_21_MODEL_ID,
    GEMINI_NANO_BANANA_3_MODEL_ID,
    isComflyNanoBananaProImageBuildModel,
} from '../../config/api.constants';
import {
    buildNanoBanana2ComflyFormFields,
    buildNanoBanana2ComflyJsonPayload,
    isNanoBanana2ComflyModel,
    nanoBanana3ImageBaseUrl,
    pickNanoBanana2ComflySourceImages,
    planNanoBanana2ComflyRequest,
    resolveNanoBanana2ComflyImageSize,
} from './nanoBanana2ComflyRequestAdapter';
import { isBananaLikeComflyModel } from './bananaLikeRequestAdapter';

const planBase = {
    baseUrl: 'https://ai.comfly.invalid',
    ratio: '16:9',
    resolution: '2K',
    useAsyncMode: true,
    hasReferenceImage: false,
    useOssJson: false,
};

it('uses a single /v1 for Nano Banana 3 submission and task lookup on Comfly and T8Star', () => {
    const currentModel = GEMINI_NANO_BANANA_3_MODEL_ID;
    for (const origin of ['https://ai.comfly.chat', 'https://ai.comfly.org', 'https://ai.t8star.org', 'https://ai.t8star.cn']) {
        for (const suffix of ['/v1/', '/v1/images', '/v1/images/edits?async=true', '/v1/images/generations']) {
            const baseUrl = origin + suffix;
            const params = { ...planBase, currentModel, baseUrl };
            expect(planNanoBanana2ComflyRequest(params)?.endpoint).toBe(`${origin}/v1/images/generations?async=true`);
            expect(planNanoBanana2ComflyRequest({ ...params, hasReferenceImage: true, useAsyncMode: false })?.endpoint)
                .toBe(`${origin}/v1/images/edits`);
            expect(nanoBanana3ImageBaseUrl(currentModel, baseUrl)).toBe(origin);
        }
    }
});

it('keeps Soon task lookup on its API origin and leaves unrelated routes alone', () => {
    const model = GEMINI_NANO_BANANA_3_MODEL_ID;
    expect(nanoBanana3ImageBaseUrl(`${model}-soon`, 'https://soonstudio.ai')).toBe('https://api.soonstudio.ai');
    expect(nanoBanana3ImageBaseUrl(model, 'https://api-hk.soonstudio.ai/v1')).toBe('https://api-hk.soonstudio.ai');
    expect(nanoBanana3ImageBaseUrl(model, 'https://example.org/proxy/v1')).toBe('https://example.org/proxy/v1');
    expect(nanoBanana3ImageBaseUrl('nano-banana-3-fal', 'https://ai.comfly.org/v1')).toBe('https://ai.comfly.org/v1');
});

it('uploads Soon Nano Banana 2.1 reference files even with OSS enabled, without changing other routes', () => {
    const input = { ...planBase, currentModel: 'gemini-nano-banana-2.1', baseUrl: 'https://soonstudio.ai', hasReferenceImage: true, useOssJson: true };
    for (const baseUrl of ['https://soonstudio.ai', 'https://api.soonstudio.ai']) {
        expect(planNanoBanana2ComflyRequest({ ...input, baseUrl })).toMatchObject({ endpoint: `${baseUrl}/v1/images/edits?async=true`, useMultipart: true, model: input.currentModel, imageSize: '2K', aspectRatio: '16:9' });
    }
    expect(planNanoBanana2ComflyRequest({ ...input, hasReferenceImage: false })).toMatchObject({ endpoint: 'https://soonstudio.ai/v1/images/generations?async=true', useMultipart: false });
    expect(planNanoBanana2ComflyRequest({ ...input, baseUrl: planBase.baseUrl })).toMatchObject({ endpoint: `${planBase.baseUrl}/v1/images/generations?async=true`, useMultipart: false });
    expect(planNanoBanana2ComflyRequest({ ...input, currentModel: 'nano-banana-2', modelName: 'nano-banana-pro' })).toMatchObject({ useMultipart: false });
});

it('plans Comfly Nano Banana 2 generations vs edits and ignores Fal / official', () => {
    const t2i = planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: 'nano-banana-2',
        modelName: 'nano-banana-pro',
    });
    expect(t2i?.endpoint).toBe('https://ai.comfly.invalid/v1/images/generations?async=true');
    expect(t2i?.useMultipart).toBe(false);
    expect(t2i?.model).toBe('nano-banana-pro-2k');
    expect(t2i?.imageSize).toBe('2K');
    expect(t2i?.aspectRatio).toBe('16:9');
    expect(t2i?.logLabel).toBe('Nano Banana 2');
    expect('generate' in (t2i || {})).toBe(false);

    expect(planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: 'nano-banana-pro',
        configId: 'nano-banana-2',
        modelName: 'nano-banana-pro',
        hasReferenceImage: true,
    })).toMatchObject({ endpoint: 'https://ai.comfly.invalid/v1/images/edits?async=true', model: 'nano-banana-pro-2k' });

    const oss = planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: 'nano-banana-2',
        hasReferenceImage: true,
        useOssJson: true,
        ratio: 'Auto',
        resolution: '4K',
    });
    expect(oss?.endpoint).toContain('/v1/images/generations?async=true');
    expect(oss?.useMultipart).toBe(false);
    expect(oss?.aspectRatio).toBeUndefined();
    expect(oss?.imageSize).toBe('4K');

    const edits = planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: 'nano-banana-2',
        hasReferenceImage: true,
        useOssJson: false,
        useAsyncMode: false,
    });
    expect(edits?.endpoint).toBe('https://ai.comfly.invalid/v1/images/edits');
    expect(edits?.useMultipart).toBe(true);

    const lite = planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID,
        resolution: '4K',
    });
    expect(lite?.logLabel).toBe('Nano Banana 2 Lite');
    expect(lite?.model).toBe(GEMINI_31_FLASH_LITE_IMAGE_MODEL_ID);
    expect(lite?.imageSize).toBe('1K');

    const preview = planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: 'gemini-3.1-flash-image-preview',
        resolution: '512px',
    });
    expect(preview?.model).toBe(GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL);
    expect(preview?.imageSize).toBe('512px');

    const banana21 = planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: GEMINI_NANO_BANANA_21_MODEL_ID,
        modelName: GEMINI_NANO_BANANA_21_MODEL_ID,
        resolution: '4K',
    });
    expect(banana21?.logLabel).toBe('Nano Banana 2.1');
    expect(banana21?.model).toBe(GEMINI_NANO_BANANA_21_MODEL_ID);
    expect(banana21?.imageSize).toBe('4K');
    expect(planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: GEMINI_NANO_BANANA_21_MODEL_ID,
        resolution: '1K',
    })?.model).toBe(GEMINI_NANO_BANANA_21_MODEL_ID);
    expect(resolveNanoBanana2ComflyImageSize({
        currentModel: GEMINI_NANO_BANANA_21_MODEL_ID,
        resolution: 'Auto',
    })).toBe('2K');

    const banana3 = planNanoBanana2ComflyRequest({
        ...planBase,
        currentModel: GEMINI_NANO_BANANA_3_MODEL_ID,
        modelName: GEMINI_NANO_BANANA_3_MODEL_ID,
        resolution: '8K',
    });
    expect(banana3?.logLabel).toBe('Nano Banana 3');
    expect(banana3?.model).toBe(GEMINI_NANO_BANANA_3_MODEL_ID);
    expect(banana3?.imageSize).toBe('8K');
    for (const [resolution, expectedSize] of [
        ['Auto', '2K'],
        ['1K', '1K'],
        ['2K', '2K'],
        ['4K', '4K'],
        ['8K', '8K'],
    ] as const) {
        const planned = planNanoBanana2ComflyRequest({
            ...planBase,
            currentModel: GEMINI_NANO_BANANA_3_MODEL_ID,
            modelName: `${GEMINI_NANO_BANANA_3_MODEL_ID}-8k`,
            resolution,
        });
        expect(planned?.model).toBe(GEMINI_NANO_BANANA_3_MODEL_ID);
        expect(planned?.imageSize).toBe(expectedSize);
    }

    expect(planNanoBanana2ComflyRequest({ ...planBase, currentModel: 'nano-banana-2-fal' })).toBeNull();
    expect(planNanoBanana2ComflyRequest({ ...planBase, currentModel: 'gemini-nano-banana-2.1-fal' })).toBeNull();
    expect(planNanoBanana2ComflyRequest({ ...planBase, currentModel: 'nano-banana-3-fal' })).toBeNull();
    expect(planNanoBanana2ComflyRequest({ ...planBase, currentModel: 'gemini-3.1-flash-image-preview-fal' })).toBeNull();
    expect(planNanoBanana2ComflyRequest({ ...planBase, currentModel: 'gemini-3.1-flash-lite-image-fal' })).toBeNull();
    expect(planNanoBanana2ComflyRequest({ ...planBase, currentModel: 'nano-banana' })).toBeNull();
});

it('maps sizes and builds JSON / form fields without FormData', () => {
    expect(resolveNanoBanana2ComflyImageSize({
        currentModel: 'nano-banana-2',
        resolution: '512px',
    })).toBe('2K');

    const json = buildNanoBanana2ComflyJsonPayload({
        model: 'nano-banana-pro',
        prompt: 'a cat',
        imageSize: '2K',
        aspectRatio: '8:1',
        image: 'https://cdn.invalid/a.png',
    });
    expect(json).toMatchObject({
        model: 'nano-banana-pro',
        prompt: 'a cat',
        response_format: 'url',
        image_size: '2K',
        aspect_ratio: '8:1',
        image: 'https://cdn.invalid/a.png',
    });
    expect('setNodes' in json).toBe(false);
    expect('limit_generations' in json).toBe(false);

    expect(buildNanoBanana2ComflyFormFields({
        model: GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL,
        prompt: 'edit',
        imageSize: '1K',
    })).toEqual({
        model: GEMINI_31_FLASH_IMAGE_PREVIEW_API_MODEL,
        prompt: 'edit',
        response_format: 'url',
        image_size: '1K',
    });
});

it('picks Comfly Nano Banana 2 refs only when marked i2i, whole strip', () => {
    const refs = ['https://cdn.invalid/a.png', 'https://cdn.invalid/b.png'];
    expect(pickNanoBanana2ComflySourceImages({
        hasReferenceImage: true,
        refImages: refs,
    })).toEqual(refs);
    expect(pickNanoBanana2ComflySourceImages({
        hasReferenceImage: false,
        refImages: refs,
    })).toEqual([]);
    expect(pickNanoBanana2ComflySourceImages({
        hasReferenceImage: true,
        refImages: [],
    })).toEqual([]);
});

it('adapter stays protocol-only', () => {
    const source = fs.readFileSync(path.resolve('src/hooks/useGeneration/nanoBanana2ComflyRequestAdapter.ts'), 'utf8');
    expect(source).not.toContain('new FormData');
    expect(source).not.toContain('setNodes');
    expect(source).not.toContain('updateNode');
    expect(source).not.toContain('appendReferenceImagesViaPrepare');
    expect(source).not.toContain('fal-ai/nano-banana-2');
    expect(source).not.toContain('limit_generations');
    expect(source).not.toContain("from '../../App'");
    expect(source).not.toContain('pickBananaLikeSourceImages');
    expect(source).not.toContain('pickNanoBanana2FalSourceImages');
});

it('useGeneration wires Comfly Nano Banana 2 protocol helpers', () => {
    const source = fs.readFileSync(path.resolve('src/hooks/useGeneration/useGeneration.ts'), 'utf8');
    expect(source).toContain('planNanoBanana2ComflyRequest');
    expect(source).toContain('pickNanoBanana2ComflySourceImages');
    expect(source).toContain('buildNanoBanana2ComflyJsonPayload');
    expect(source).toContain('buildNanoBanana2ComflyFormFields');
    expect(source).toContain('nanoBanana2ComflyPayload');
});

it('never claims Google official image models in Comfly Nano Banana 2 adapter', () => {
    expect(isNanoBanana2ComflyModel('gemini-nano-banana-3-official')).toBe(false);
    expect(isNanoBanana2ComflyModel('gemini-nano-banana-2.1-official')).toBe(false);
    expect(isNanoBanana2ComflyModel('gemini-3.1-flash-image-official')).toBe(false);
    expect(isNanoBanana2ComflyModel('gemini-3.1-flash-lite-image-official')).toBe(false);
    expect(isComflyNanoBananaProImageBuildModel('gemini-nano-banana-3-official', 'gemini-nano-banana-3')).toBe(false);
    expect(isBananaLikeComflyModel('gemini-nano-banana-3-official')).toBe(false);
});
