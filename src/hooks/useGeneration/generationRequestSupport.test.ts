import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { CanvasNode } from '../../types';
import type { ApiConfig } from '../../config/api.types';
import { buildSeedreamJsonPayload, planSeedreamRequest } from './seedreamRequestAdapter';
import {
    assertEditsMultipartHasImageFiles,
    buildGenRefMetaByRawUrl,
    cloneFormDataForRetry,
    extractRemoteTaskIdFromData,
    resolveEditImageRequestModel,
    hashRequestBodyText,
    inferFileExtension,
    mergeReferenceImageUrlsForGeneration,
    pickChartBatchDefaultSourceImages,
    pickChartBatchMentionedSourceImages,
    stripChartBatchMentionTokens,
    parseHttpErrorBodyForUserMessage,
    formatCustomProviderAuthError,
    pickTaskIdField,
    CHART_BATCH_DEFAULT_MAX_REFS,
    CHART_BATCH_EMPTY_PROMPT,
    summarizeFormDataForRequestKey,
} from './generationRequestSupport';

function node(id: string, settings: Record<string, unknown> = {}): CanvasNode {
    return { id, type: 'gen-image', x: 0, y: 0, width: 200, height: 200, settings };
}

it('routes five-view Seedream edits by catalog ID and submits the configured wire model', () => {
    const config: ApiConfig = { id: 'seedream-4.5-api', modelName: 'doubao-seedream-4-5-251128', provider: 'Seedream', type: 'Image', key: '', url: 'https://ai.comfly.org' };
    const images = ['front', 'side', 'back', 'detail', 'box'];
    const currentModel = resolveEditImageRequestModel(config, config.url);
    const plan = planSeedreamRequest({ currentModel, baseUrl: config.url, modelName: config.modelName, prompt: '卖点图', ratio: '2:3', resolution: '2K', hasReferenceImage: true });
    expect(plan?.endpoint).toBe('https://ai.comfly.org/v1/images/generations');
    expect(buildSeedreamJsonPayload({ ...plan!, image: images })).toMatchObject({ model: config.modelName, image: images });
    expect(resolveEditImageRequestModel({ ...config, id: 'seedream-5.5-api' }, 'https://api.soonstudio.ai')).toBe('seedream-5.5-soon');
});

it('preserves Google, OpenAI, and Aliyun official catalog IDs in resolveEditImageRequestModel', () => {
    const nb3Google: ApiConfig = {
        id: 'gemini-nano-banana-3-official',
        modelName: 'gemini-nano-banana-3',
        provider: 'Nano Banana 3 · Google',
        type: 'Image',
        key: 'AIzaTest',
        url: 'https://generativelanguage.googleapis.com',
    };
    expect(resolveEditImageRequestModel(nb3Google, nb3Google.url)).toBe('gemini-nano-banana-3-official');
    expect(
        resolveEditImageRequestModel(
            { ...nb3Google, id: 'gemini-3.1-flash-image-official', modelName: 'gemini-3.1-flash-image' },
            nb3Google.url,
        ),
    ).toBe('gemini-3.1-flash-image-official');
    expect(
        resolveEditImageRequestModel(
            { ...nb3Google, id: 'gpt-image-2-official', modelName: 'gpt-image-2', url: 'https://api.openai.com' },
            'https://api.openai.com',
        ),
    ).toBe('gpt-image-2-official');
});

it('merges connection and settings refs and honors inputImageOrder, including stale slots', () => {
    const ordered = mergeReferenceImageUrlsForGeneration(
        node('n1', {
            referenceImages: ['b', 'undefined', ''],
            inputImageOrder: ['gone', 'a'],
        }),
        (id) => (id === 'n1' ? ['a', 'null', 'b'] : []),
    );
    expect(ordered).toEqual(['b', 'a']);

    expect(mergeReferenceImageUrlsForGeneration(node('n1'), () => [])).toEqual([]);
    expect(mergeReferenceImageUrlsForGeneration(node('n1', { referenceImages: ['x'] }), () => ['x'])).toEqual(['x']);
});

it('picks chart-batch @N refs in order, null when no mentions', () => {
    const refs = ['https://cdn.invalid/a.png', 'https://cdn.invalid/b.png', 'https://cdn.invalid/c.png'];
    expect(pickChartBatchMentionedSourceImages('@2 then @1', refs)).toEqual([refs[1], refs[0]]);
    expect(pickChartBatchMentionedSourceImages('@1 and @1', refs)).toEqual([refs[0], refs[0]]);
    expect(pickChartBatchMentionedSourceImages('@9 only', refs)).toEqual([]);
    expect(pickChartBatchMentionedSourceImages('no mentions', refs)).toBeNull();
    expect(pickChartBatchMentionedSourceImages('@1', [])).toBeNull();
});

it('strips chart-batch @N tokens and falls back when empty', () => {
    expect(stripChartBatchMentionTokens('a @1 cat @2')).toBe('a cat');
    expect(stripChartBatchMentionTokens('@1')).toBe(CHART_BATCH_EMPTY_PROMPT);
    expect(stripChartBatchMentionTokens('   @9   ')).toBe(CHART_BATCH_EMPTY_PROMPT);
    expect(stripChartBatchMentionTokens('keep this')).toBe('keep this');
});

it('picks chart-batch default refs capped at 14', () => {
    const refs = Array.from({ length: 16 }, (_, i) => `https://cdn.invalid/${i}.png`);
    expect(pickChartBatchDefaultSourceImages(refs)).toEqual(refs.slice(0, CHART_BATCH_DEFAULT_MAX_REFS));
    expect(pickChartBatchDefaultSourceImages([])).toEqual([]);
    expect(pickChartBatchDefaultSourceImages(refs.slice(0, 2))).toEqual(refs.slice(0, 2));
});

it('parses OpenAI, code+message, and Chinese gateway error bodies', () => {
    expect(parseHttpErrorBodyForUserMessage('{"error":{"message":"bad"}}')).toBe('bad');
    expect(parseHttpErrorBodyForUserMessage('{"error":"denied"}')).toBe('denied');
    expect(parseHttpErrorBodyForUserMessage('{"code":"RATE","message":"slow"}')).toBe('RATE: slow');
    expect(parseHttpErrorBodyForUserMessage('{"代码":"E1","消息":"超限"}')).toBe('E1: 超限');
    expect(parseHttpErrorBodyForUserMessage('{"msg":"oops"}')).toBe('oops');
    expect(parseHttpErrorBodyForUserMessage('not-json')).toBe('not-json');
    expect(parseHttpErrorBodyForUserMessage('')).toBe('');
    expect(formatCustomProviderAuthError(401, '{"error":"unauthorized","message":"unauthorized"}', true)).toContain('API 接入');
    expect(formatCustomProviderAuthError(400, '{"error":"bad"}', true)).toBe('bad');
});

it('hashes request bodies and summarizes FormData without copying blob bytes', () => {
    expect(hashRequestBodyText('abc')).toBe(hashRequestBodyText('abc'));
    expect(hashRequestBodyText('abc')).not.toBe(hashRequestBodyText('abd'));
    const fd = new FormData();
    fd.append('prompt', 'hello');
    fd.append('image', new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' }));
    expect(summarizeFormDataForRequestKey(fd)).toBe('prompt=s:5|image=b:a.png:3:image/png');
    const cloned = cloneFormDataForRetry(fd);
    expect(cloned.get('prompt')).toBe('hello');
    const clonedFile = cloned.get('image');
    expect(clonedFile).toBeInstanceOf(File);
    expect((clonedFile as File).name).toBe('a.png');
    expect(cloned).not.toBe(fd);
});

it('rejects empty edits multipart image fields and infers Seedance file extensions', () => {
    const empty = new FormData();
    empty.append('prompt', 'x');
    expect(() => assertEditsMultipartHasImageFiles(empty, '[test]')).toThrow('0 张');
    const ok = new FormData();
    ok.append('image', new File([new Uint8Array([1])], 'a.png', { type: 'image/png' }));
    expect(() => assertEditsMultipartHasImageFiles(ok, '[test]')).not.toThrow();
    expect(inferFileExtension('image/png', 'image', '')).toBe('.png');
    expect(inferFileExtension('audio/mpeg', 'audio', '')).toBe('.mp3');
    expect(inferFileExtension('video/mp4', 'video', '')).toBe('.mp4');
    expect(inferFileExtension('', 'image', 'clip.jpeg')).toBe('.jpeg');
    expect(inferFileExtension('application/octet-stream', 'other', 'noext')).toBe('');
});

it('accepts edits image[] files and still rejects an empty array upload', () => {
    const form = new FormData();
    form.append('image[]', new File([new Uint8Array([1])], 'ref.png', { type: 'image/png' }));
    expect(() => assertEditsMultipartHasImageFiles(form, '[test]')).not.toThrow();
    form.append('image[]', new File([], 'empty.png', { type: 'image/png' }));
    expect(() => assertEditsMultipartHasImageFiles(form, '[test]')).toThrow('第 2 张参考图为空');
});

it('maps connected ref metadata and extracts nested remote task ids', () => {
    const meta = buildGenRefMetaByRawUrl('n1', (id) => id === 'n1'
        ? [{ url: ' https://a.png ', type: 'image', assetId: 'aid' }, { url: '', type: 'video' }]
        : []);
    expect(meta.get('https://a.png')).toEqual({ assetId: 'aid', type: 'image' });
    expect(buildGenRefMetaByRawUrl('n1', undefined).size).toBe(0);
    expect(pickTaskIdField(12)).toBe('12');
    expect(pickTaskIdField('')).toBeNull();
    expect(extractRemoteTaskIdFromData({ task_id: 't1' })).toBe('t1');
    expect(extractRemoteTaskIdFromData({ data: { id: 'nested' } })).toBe('nested');
    expect(extractRemoteTaskIdFromData(null)).toBeNull();
});

it('support helpers do not write the canvas; host only assembles them', () => {
    const source = fs.readFileSync(path.resolve('src/hooks/useGeneration/generationRequestSupport.ts'), 'utf8');
    expect(source).not.toContain('setNodes');
    expect(source).not.toContain('updateNode');
    expect(source).not.toContain('beginGenerationRunWrites');
    expect(source).not.toContain('setHistory');
    expect(source).not.toContain("from '../../App'");
    expect(source).not.toContain('collectOmniCanvasMediaRefs');
    const host = fs.readFileSync(path.resolve('src/hooks/useGeneration/useGeneration.ts'), 'utf8');
    expect(host).toContain("from './generationRequestSupport'");
    expect(host).toContain('pickChartBatchDefaultSourceImages');
    expect(host).toContain('pickChartBatchMentionedSourceImages');
    expect(host).toContain('stripChartBatchMentionTokens');
    expect(host).not.toContain('prompt.match(/@(\\d+)/g)');
    expect(host).not.toContain("|| '自然风格图像'");
    expect(host).not.toContain('function parseHttpErrorBodyForUserMessage');
    expect(host).not.toContain('function mergeReferenceImageUrlsForGeneration');
    expect(host).not.toContain('function extractRemoteTaskIdFromData');
    expect(host).not.toContain('refImages.slice(0, 14)');
    expect(host).toContain("return { generate, generateMusic, generateSpeech, runExpandImage, runEditImage, generateChartBatch }");
});
