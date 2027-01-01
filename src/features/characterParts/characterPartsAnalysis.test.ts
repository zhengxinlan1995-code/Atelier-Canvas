import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiConfig } from '../../config/api.types';
import { analyzeParts } from './characterPartsRuntime';
import { DEFAULT_LIVE2D_OPTIONS, planLive2dBlueprint } from './characterLive2dSplit';
import { postAgentChatRequest } from '../../utils/agentChatStream';
import { repairBlob } from '../cutoutRepair/repairMedia';

vi.mock('../../config', () => ({ apiConfigManager: { getResolvedModelBaseUrl: () => 'https://vision.test', getGlobalApiKey: () => '' } }));
vi.mock('../../config/api.manager', () => ({ apiConfigManager: {} }));
vi.mock('../../utils/nodeApiKeyResolver', () => ({ resolveNodeApiKey: () => 'test' }));
vi.mock('../../utils/agentAliyunOssMedia', () => ({ chatApiShouldUseOss: () => false, resolveAgentImageUrlForApi: async (url: string) => url }));
vi.mock('../cutoutRepair/repairMedia', () => ({ repairBlob: vi.fn(async () => new Blob(['reference'], { type: 'image/png' })) }));
vi.mock('../../services/imageGeneration', () => ({ blobToDataURL: async () => 'data:image/png;base64,reference' }));
vi.mock('../../utils/agentChatStream', async original => ({
    ...await original<typeof import('../../utils/agentChatStream')>(), postAgentChatRequest: vi.fn(),
}));

const model: ApiConfig = { id: 'openai:gpt-6.2-sol', modelName: 'gpt-6.2-sol', provider: 'OpenAI', type: 'Chat', chatProtocol: 'responses', key: '', url: '' };
const part = { id: 'tail', name: '尾巴', parent: null, pivot: [500, 500], polygon: [[500, 500], [700, 400], [600, 600]], detail: '蓬松' };
const plan = JSON.stringify({ parts: [part] });
const post = vi.mocked(postAgentChatRequest);
const source = { width: 2615, height: 1872, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray() }) }) } as unknown as HTMLCanvasElement;
const analyze = (config = model, controller = new AbortController(), retry = vi.fn()) =>
    analyzeParts(source, '尾巴单独摆动', config, 'auto', controller.signal, retry);

function reply(text: string, reason?: string, buffered = false) {
    const response = { status: reason ? 'incomplete' : 'completed', incomplete_details: reason ? { reason } : null,
        output: [{ type: 'message', content: [{ type: 'output_text', text }] }] };
    if (buffered) return Response.json(response);
    return new Response('data: ' + JSON.stringify({ type: 'response.' + response.status, response }) + '\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
}

beforeEach(() => {
    post.mockReset(); vi.mocked(repairBlob).mockClear();
    vi.stubGlobal('Worker', class {
        onmessage!: (e: unknown) => void;
        postMessage(job: { parts: unknown[] }) { queueMicrotask(() => this.onmessage({ data: { result: job.parts } })); }
        terminate() {}
    });
});
afterEach(() => vi.unstubAllGlobals());

describe('character part recognition output budget', () => {
    it('requests structured contour output with room for reasoning on the selected GPT model', async () => {
        post.mockResolvedValueOnce(reply(plan));
        await expect(analyze()).resolves.toEqual([part]);
        expect(post).toHaveBeenCalledTimes(1);
        expect(repairBlob).toHaveBeenCalledWith(source);
        expect(post.mock.calls[0][0].messages[0].content[1]).toMatchObject({ image_url: { url: 'data:image/png;base64,reference', detail: 'original' } });
        expect(post.mock.calls[0][0]).toMatchObject({ modelId: model.id, maxTokens: 16000, reasoningEffort: 'medium', jsonOutput: true });
    });

    it.each([false, true])('retries a length-limited Responses reply with the original image and instruction (buffered %s)', async buffered => {
        post.mockResolvedValueOnce(reply(buffered ? '' : '{"parts":[', 'max_output_tokens', buffered)).mockResolvedValueOnce(reply(plan));
        const retry = vi.fn();
        await expect(analyze(model, new AbortController(), retry)).resolves.toEqual([part]);
        expect(retry).toHaveBeenCalledTimes(1);
        expect(repairBlob).toHaveBeenCalledTimes(1);
        const [first, second] = post.mock.calls.map(([request]) => request);
        expect(second).toMatchObject({ modelId: first.modelId, reasoningEffort: 'low', maxTokens: 32000, signal: first.signal });
        const contents = [first, second].map(request => request.messages[0].content);
        for (const content of contents) {
            const prompt = JSON.stringify(content[0]);
            for (const rule of ['尾巴单独摆动', '可随形状增减', '逐段变色的描边', '误收邻件', '发尖', '延入遮挡区']) expect(prompt).toContain(rule);
        }
        expect(contents[1][1]).toEqual(contents[0][1]);
        expect(contents[1][0]).not.toEqual(contents[0][0]);
    });

    it('rejects an incomplete plan even if parseable, stops after one retry and observes the model limit', async () => {
        post.mockResolvedValueOnce(reply(plan, 'max_output_tokens')).mockResolvedValueOnce(reply('{"parts":[', 'max_output_tokens'));
        await expect(analyze({ ...model, chatCapabilities: { maxOutputTokens: 8192 } })).rejects.toThrow('拆件清单仍超出');
        expect(post.mock.calls.map(([request]) => request.maxTokens)).toEqual([8192, 8192]);
    });

    it('does not retry a filtered, malformed or rejected response', async () => {
        post.mockResolvedValueOnce(reply(plan, 'content_filter')).mockResolvedValueOnce(reply('invalid')).mockResolvedValueOnce(new Response('quota', { status: 429 }));
        await expect(analyze()).rejects.toThrow('内容限制');
        await expect(analyze()).rejects.toThrow('拆件清单格式');
        await expect(analyze()).rejects.toMatchObject({ status: 429 });
        expect(post).toHaveBeenCalledTimes(3);
    });

    it('reports an oversized source without substituting a downsized reference', async () => {
        post.mockResolvedValueOnce(new Response('Payload Too Large', { status: 413 }));
        await expect(analyze()).rejects.toThrow('原尺寸图片（413）');
        expect(post).toHaveBeenCalledTimes(1);
    });

    it('recovers chat-completions length limits without changing a custom model or forcing GPT options', async () => {
        const chat: ApiConfig = { ...model, id: 'custom-vision', modelName: 'my-vision', chatProtocol: 'chat' };
        const completion = (content: string, finish_reason: string) => Response.json({ choices: [{ message: { content }, finish_reason }] });
        post.mockResolvedValueOnce(completion('{"parts":[', 'length')).mockResolvedValueOnce(completion(plan, 'stop'));
        await expect(analyze(chat)).resolves.toEqual([part]);
        for (const [request] of post.mock.calls) {
            expect(request).toMatchObject({ modelName: chat.modelName, apiProtocol: 'chat' });
            expect(request.reasoningEffort).toBeUndefined();
            expect(request.jsonOutput).toBeUndefined();
            expect(request.messages[0].content[1]).toEqual({ type: 'image_url', image_url: { url: 'data:image/png;base64,reference' } });
        }
    });

    it('stops before retrying a cancelled request', async () => {
        const controller = new AbortController();
        post.mockImplementationOnce(async () => { controller.abort(); return reply('', 'max_output_tokens'); });
        await expect(analyze(model, controller)).rejects.toMatchObject({ name: 'AbortError' });
        expect(post).toHaveBeenCalledTimes(1);
    });

    it('planLive2dBlueprint uses 16K budget and retries compactly with 32K when truncated', async () => {
        const chat: ApiConfig = { ...model, id: 'custom-vision', modelName: 'gemini-3.5-flash', chatProtocol: 'chat' };
        const completion = (content: string, finish_reason: string) =>
            Response.json({ choices: [{ message: { content }, finish_reason }] });
        const bpJson = JSON.stringify({
            artStyle: '日系赛璐璐细黑线',
            bgColorHex: '#FFFFFF',
            landmarks: { midX: 500, headPivot: [500, 420], neckPivot: [500, 480], poseType: 'front' },
            sheets: [{ id: 'hair_bangs', name: '前发', category: 'hair', zOrder: 80, splitLR: false, prompt: 'bangs only' }],
        });
        const tinyCanvas = {
            width: 32,
            height: 32,
            getContext: () => ({
                getImageData: () => ({ data: new Uint8ClampedArray(32 * 32 * 4) }),
                drawImage: () => {},
            }),
        } as unknown as HTMLCanvasElement;
        post
            .mockResolvedValueOnce(completion('{"artStyle":"截断了', 'length'))
            .mockResolvedValueOnce(completion(bpJson, 'stop'));
        const bp = await planLive2dBlueprint({
            source: tinyCanvas,
            instruction: '',
            options: { ...DEFAULT_LIVE2D_OPTIONS },
            chat,
            chatGroup: 'auto',
            signal: new AbortController().signal,
        });
        expect(bp.artStyle).toBe('日系赛璐璐细黑线');
        expect(post).toHaveBeenCalledTimes(2);
        expect(post.mock.calls[0][0].maxTokens).toBe(16000);
        expect(post.mock.calls[1][0].maxTokens).toBe(32000);
    });
});
