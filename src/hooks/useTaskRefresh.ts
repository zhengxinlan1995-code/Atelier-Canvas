import { isAliyunVideoOfficialModel, aliyunVideoPollUrl } from '../utils/aliyunVideoOfficial';
// 任务刷新逻辑 Hook
// 提取视频和音频任务的刷新逻辑，减少 App.tsx 的代码量

import { useCallback } from 'react';
import { flattenMiniMaxH3MetasoPoll } from './useGeneration/minimaxH3MetasoRequestAdapter';
import {
    isSoonMiniMaxH3BaseUrl,
    isSoonMiniMaxH3Url,
    soonMiniMaxH3PollUrl,
    soonMiniMaxH3RequestHeaders,
} from './useGeneration/minimaxH3RequestAdapter';
import { resolveHailuoBaseUrl } from './useGeneration/hailuoRequestAdapter';
import { mjImaginePollUrl, mjImagineRoute } from './useGeneration/midjourneyImagineRequestAdapter';
import {
    SOON_MJ_V9_API_MODEL,
    soonMjV9PollUrl,
    soonMjV9RequestHeaders,
} from '../utils/midjourneyV9Soon';
import { nanoBanana3ImageBaseUrl } from './useGeneration/nanoBanana2ComflyRequestAdapter';
import { generationHtmlErrorMessage } from '../utils/apiGenerationErrorMessage';
import { kling40PollUrl, kling40RequestHeaders, resolveKling40ApiKey } from './useGeneration/kling40RequestAdapter';
import { isMuseVideoModel } from '../utils/museVideo';
import { museVideoPollUrl } from './useGeneration/museVideoRequestAdapter';
import { isSandAiMagi2Model } from '../utils/sandAiMagi2Soon';
import {
    resolveSandAiMagi2ApiKey,
    sandAiMagi2PollUrl,
    sandAiMagi2RequestHeaders,
} from './useGeneration/sandAiMagi2RequestAdapter';
import { isSandAiMagi25Model, SAND_AI_MAGI25_API_MODEL } from '../utils/sandAiMagi25Soon';
import {
    resolveSandAiMagi25ApiKey,
    sandAiMagi25PollUrl,
    sandAiMagi25RequestHeaders,
} from './useGeneration/sandAiMagi25RequestAdapter';
import { isSeedance26SoonModel } from '../utils/seedance26Soon';
import {
    resolveSeedance26SoonApiKey,
    seedance26SoonPollUrl,
    seedance26SoonRequestHeaders,
} from './useGeneration/seedance26SoonRequestAdapter';
import { isGeminiOmniFlashSoonModel } from '../utils/geminiOmniFlashSoon';
import { isGoogleOmniOfficialModel, normalizeGoogleOfficialBaseUrl } from '../config/googleOfficialModels';
import { downloadGoogleOfficialFileBlob } from '../utils/googleOfficialFilesApi';
import { extractGeminiOmniOfficialVideoResult } from './useGeneration/geminiOmniOfficialRequestAdapter';
import {
    geminiOmniFlashSoonPollUrl,
    geminiOmniFlashSoonRequestHeaders,
} from '../utils/geminiOmniFlashSoonRequest';
import { resolveSoonVideoApiKey, soonVideoRequestHeaders } from '../utils/soonVideoApi';
import {
    getOpenRouterVideoModel,
    isOpenRouterVideoModel,
    openRouterVideoOutputUrls,
    openRouterVideoPollUrl,
    openRouterVideoRequestHeaders,
} from '../config/openRouterVideoModels';
import {
    isSoonHappyWanUrl,
    resolveSoonHappyWanApiKey,
    soonHappyWanPollUrl,
    soonHappyWanRequestHeaders,
} from './useGeneration/happyWanComflyRequestAdapter';
import { customMediaPollRequest } from '../config/customMediaProtocol';
import { resolveCustomMediaPollResponse } from '../utils/customMediaPolling';
import type { HistoryItem, CanvasNode } from '../types';
import type { ApiConfig } from '../config/api.types';
import { apiService } from '../services/api.service';
import { DEFAULT_BASE_URL } from '../services/api.service';
import {
    commitCanvasHistoryUpdate,
    commitCanvasNodesUpdate,
    mergeTerminalHistoryCommitOpts,
    mergeTerminalNodesCommitOpts,
} from '../utils/canvasTaskStateCommit';
import { awaitCanvasViewportGestureIdle } from '../utils/canvasDragState';
import { releaseTransientBlobUrlIfUnprotected } from '../utils/helpers';
import {
    isVeoModel,
    isGrokVideoModel,
    isGrokImageModel,
    isGrok15VideoModel,
    isHailuoModel,
    isWan26Model,
    isHappyWanComflyModel,
    isKlingOmniVideoModel,
    isKlingV25TurboModel,
    isKlingV26Model,
    isKlingV3Model,
    isViduModel,
    isSeedanceModel,
    isMjVideoModel,
    isMidjourneyImageModel,
    isGeminiVeoOfficialModel,
    getSeedanceArkContentsGenerationsPath,
    isOminiVideoModel,
    isMiniMaxH3Model,
    isMetasoVideoModel,
    isWan30ApiVideoModel,
    isKling40VideoModel,
    normalizeProviderBrandLabel,
    isSora2VideoFalModel,
} from '../config';
import {
    extractResultUrls,
    parseProgress,
    isPollTaskFailed,
    isPollTaskPendingStatus,
    isPollResponseStillInFlight,
    isPollTaskTerminalFailureStatus,
    isTerminalSuccessStatus,
    parseErrorMessage,
    parseStatus,
} from './useGeneration/helpers';
import { isGenerationSessionAlive } from './useGeneration/generationTaskLifecycle';
import { captureRefreshCanvasWrites } from '../app/generation/generationDocumentCanvasWrites';
import { applyKlingCanvasCompletion, klingCompletionTargetIds } from '../app/generation/klingCompletionWrites';
import { notifyPreviewGenerateFailed } from '../app/generation/generationCanvasEffects';
import type { GenerationDocumentSession } from '../app/generation/generationDocumentSession';
import { parseSeedanceVideoTaskPoll } from '../utils/seedancePoll';
import { materializeSeedanceLastFrameNode } from '../utils/seedanceLastFrameNode';
import { ensureBuiltinArkProxy, isVolcArkOfficialBuiltinModel, resolveModelRequestBaseUrl } from '../utils/seedanceArkUrl';
import { resolveNodeApiKey } from '../utils/nodeApiKeyResolver';
import { resolveModelConfigApiKey } from '../utils/savedApiKeys';
import { resolveEffectivePlatformGroup } from '../utils/platformGroupTokens';
import {
    grok15IsOpenAiCompatUrl,
    grok15UsesOpenAiCompatPath,
    grok15VideoPollPath,
} from '../utils/grokImagineVideo15';
import { ensureHistoryItemAssetsDownloaded, getViduVideoAssetId } from '../utils/assetDownloader';
import { isGlobalOssUploadEnabled } from '../utils/mediaHostingOss';
import { keepRefreshedHistoryVisible, keepStoredVideoHistoryUrl } from '../utils/globalOssMaterial';
import { fetchWithTauriProxy } from '../utils/tauriProxy';
import {
    queryTaskOutputs,
    queryTaskStatus,
    extractRhOutputItemsFromData,
    RH_COMFY_EMPTY_OUTPUT_MESSAGE,
} from '../services/runningHub.service';
import { STORAGE_KEYS } from '../config/nodeDefaults';
import { tUi } from '../i18n/uiLanguage';


/**
 * 【内存】本地缓存模式下为「视频完成」新建的播放 blob URL（整段视频进堆，单条可达数十 MB）。
 * 同一 taskId 重复刷新会再新建一份，旧 URL 从不 revoke → 用模块级映射记录并替换时释放旧值。
 * 条目上限 512，防极端会话无限膨胀；历史冷压缩（demoteHistoryEphemeralBlobUrls）也会兜底 revoke。
 */
const MAX_PLAYBACK_BLOB_TRACKED = 512;
const playbackBlobByTaskId = new Map<string, string>();

function trackPlaybackBlobUrl(taskId: string, url: string | null | undefined): void {
    const id = String(taskId || '').trim();
    if (!id) return;
    const prev = playbackBlobByTaskId.get(id);
    if (prev) {
        releaseTransientBlobUrlIfUnprotected(prev);
        playbackBlobByTaskId.delete(id);
    }
    const u = String(url || '').trim();
    if (!u.startsWith('blob:')) return;
    playbackBlobByTaskId.set(id, u);
    if (playbackBlobByTaskId.size > MAX_PLAYBACK_BLOB_TRACKED) {
        const oldestKey = playbackBlobByTaskId.keys().next().value as string | undefined;
        if (oldestKey) {
            const oldestUrl = playbackBlobByTaskId.get(oldestKey);
            playbackBlobByTaskId.delete(oldestKey);
            if (oldestUrl) releaseTransientBlobUrlIfUnprotected(oldestUrl);
        }
    }
}

/** 历史条目 modelName 常为 provider，需解析为 config.id */
function historyProviderRefMatches(config: ApiConfig, ref: string | undefined | null): boolean {
    if (!ref || !config.provider) return false;
    const normalizedRef = normalizeProviderBrandLabel(ref);
    return (
        config.provider === ref ||
        normalizeProviderBrandLabel(config.provider) === normalizedRef
    );
}

function resolveHistoryVideoModelContext(
    item: HistoryItem,
    apiConfigs: ApiConfig[],
): { modelId: string; config: ApiConfig | undefined } {
    const rawRef = String(item.apiConfig?.modelId || item.modelName || '').trim();

    let config =
        apiConfigs.find((c) => c.id === rawRef) ||
        apiConfigs.find((c) => historyProviderRefMatches(c, rawRef)) ||
        (item.modelName ? apiConfigs.find((c) => historyProviderRefMatches(c, item.modelName)) : undefined);

    const modelId =
        config?.id ||
        item.apiConfig?.modelId ||
        rawRef ||
        'sora-2';
    if (!config) {
        config = apiConfigs.find((c) => c.id === modelId || historyProviderRefMatches(c, item.modelName));
    }
    return { modelId, config };
}

interface UseTaskRefreshProps {
    apiConfigs: ApiConfig[];
    globalApiKey: string;
    setHistory: React.Dispatch<React.SetStateAction<HistoryItem[]>>;
    setNodes: React.Dispatch<React.SetStateAction<CanvasNode[]>>;
    connections: Array<{ id: string; from: string; to: string }>;
    documentSession?: GenerationDocumentSession;
}

export function useTaskRefresh({
    apiConfigs,
    globalApiKey,
    setHistory: setHistoryRaw,
    setNodes: setNodesRaw,
    connections,
    documentSession,
}: UseTaskRefreshProps) {
    // 轮询/刷新写节点与历史必须走统一 commit：拖动/框选交互中 defer，避免 API 回传
    // 同步 setNodes 重挂外壳盖掉 DOM 直驱 transform（框选有任务时拖动漂移主因之一）。
    const commitSetNodes = useCallback<React.Dispatch<React.SetStateAction<CanvasNode[]>>>(
        (action) => {
            commitCanvasNodesUpdate(
                setNodesRaw,
                action,
                mergeTerminalNodesCommitOpts(action),
            );
        },
        [setNodesRaw],
    );
    const setHistory = useCallback<React.Dispatch<React.SetStateAction<HistoryItem[]>>>(
        (action) => {
            const publish = (next: React.SetStateAction<HistoryItem[]>, source: React.SetStateAction<HistoryItem[]> = next) => {
                commitCanvasHistoryUpdate(setHistoryRaw, next, mergeTerminalHistoryCommitOpts(source));
            };
            publish((previous) => {
                const raw = typeof action === 'function' ? action(previous) : action;
                const { items, uploads } = keepRefreshedHistoryVisible(
                    previous,
                    raw,
                    isGlobalOssUploadEnabled(),
                );
                for (const job of uploads) {
                    void import('../utils/globalOssMaterial').then(async (material) => {
                        const pack = job.video
                            ? await material.adoptRemoteVideoResultToGlobalOss(job.url, job.id)
                            : await material.tryResolveGenResultForGlobalOss([job.url], job.id, false);
                        if (!pack) return;
                        const playback = job.video
                            ? material.pickGenVideoPlaybackUrl(pack, job.url, null)
                            : '';
                        publish((current) => current.map((item) => String(item.id) === job.id
                            ? {
                                ...item,
                                progress: 100,
                                _assetId: undefined,
                                ...(job.video
                                    ? material.historyPatchFromAdoptedVideo(pack, job.url)
                                    : material.buildHistoryItemPatchFromGlobalOss(pack, { type: 'image' })),
                            }
                            : item));
                        if (!job.video || !playback || playback === job.url) return;
                        commitSetNodes((nodes) => nodes.map((node) => {
                            if (String(node.content || '') !== job.url) return node;
                            return {
                                ...node,
                                content: playback,
                                isGenerating: false,
                                settings: {
                                    ...(node.settings || {}),
                                    isGenerating: false,
                                    progress: 100,
                                    error: null,
                                    ...(pack.ossSettings || {}),
                                    _ossRemoteUrl: playback,
                                },
                            };
                        }));
                    });
                }
                return items;
            }, action);
        },
        [setHistoryRaw],
    );

    // Gemini operation.name 形如 "operations/xxx"。URL 中需要保留 "/"，不能整体 encodeURIComponent
    const encodeOperationNameForPath = (name: string): string =>
        String(name || '')
            .replace(/^\/+/, '')
            .split('/')
            .map((seg) => encodeURIComponent(seg))
            .join('/');

    // 刷新视频任务状态（重新查询API获取视频链接）
    const handleRefreshVideo = useCallback(async (item: HistoryItem) => {
        const { setNodes, updateNode } = captureRefreshCanvasWrites(commitSetNodes, documentSession);
        const dispatchPreviewGenerateFailed = (failed: HistoryItem) => {
            notifyPreviewGenerateFailed(updateNode, failed.targetPreviewId);
        };
        if (item.apiConfig?.modelId?.startsWith('jimeng-cli-') && item.remoteTaskId) {
            try {
                const { refreshJimengCliHistory } = await import('../services/jimengCliHistory');
                await refreshJimengCliHistory(item, setHistory, setNodes, connections);
            } catch (error) { alert(error instanceof Error ? tUi(error.message) : tUi(String(error))); }
            return;
        }
        if (!item.remoteTaskId) {
            alert(tUi("无法刷新：缺少任务ID（remoteTaskId）\n\n该历史记录可能是旧版本生成的，请重新生成视频。"));
            return;
        }

        const { modelId, config } = resolveHistoryVideoModelContext(item, apiConfigs);
        const customProtocol = item.apiConfig?.customProtocol;
        if (isVolcArkOfficialBuiltinModel(modelId)) {
            await ensureBuiltinArkProxy();
        }
        const effectiveBaseUrl = resolveModelRequestBaseUrl(
            modelId,
            item.apiConfig?.baseUrl || config?.url || DEFAULT_BASE_URL,
        ).replace(/\/+$/, '');
        const effectiveApiKey =
            item.apiConfig?.apiKey ||
            resolveNodeApiKey(config?.key, globalApiKey, undefined, {
                modelId,
                modelName: config?.modelName || modelId,
                baseUrl: effectiveBaseUrl,
                modelSavedApiKeyId: config?.savedApiKeyId,
            });
        
        if (!effectiveApiKey && customProtocol?.auth !== 'none') {
            alert(tUi("无法刷新：缺少API Key"));
            return;
        }

        console.log('[RefreshVideo] Config:', {
            modelId,
            modelName: item.modelName,
            effectiveBaseUrl,
            hasKey: !!effectiveApiKey,
            taskId: item.remoteTaskId,
        });

        // 更新状态为刷新中
        setHistory(prev => prev.map(h => 
            h.id === item.id
                ? {
                      ...h,
                      status: 'generating' as const,
                      progress: 0,
                  }
                : h
        ));

        try {
            // 根据模型类型构建正确的轮询URL
            let pollUrl: string;
            const customPoll = customProtocol ? customMediaPollRequest(customProtocol, effectiveBaseUrl, effectiveApiKey, item.remoteTaskId, config?.requestHeaders) : undefined;
            
            // 【MJ Video】使用 MJ 专用查询端点（mode 须与提交一致，默认 fast）
            if (customPoll) {
                pollUrl = customPoll.url;
            } else if (isOpenRouterVideoModel(modelId)) {
                pollUrl = openRouterVideoPollUrl(effectiveBaseUrl, String(item.remoteTaskId));
            } else if (isMjVideoModel(modelId)) {
                const mjMode = item.mjMode || 'fast';
                pollUrl = `${effectiveBaseUrl}/${mjMode}/mj/task/${encodeURIComponent(item.remoteTaskId)}/fetch`;
                console.log('[RefreshVideo] MJ Video 查询 URL:', pollUrl);
            } else if (isKlingOmniVideoModel(modelId)) {
                // Kling O1 / 3.0 Omni 使用专用查询端点
                pollUrl = `${effectiveBaseUrl}/kling/v1/videos/omni-video/${encodeURIComponent(item.remoteTaskId)}`;
                // console.log('[RefreshVideo] Kling O1 查询 URL:', pollUrl);
            } else if (item.klingTaskType === 'motion-control') {
                // Kling 动作迁移查询端点
                pollUrl = `${effectiveBaseUrl}/kling/v1/videos/motion-control/${encodeURIComponent(item.remoteTaskId)}`;
            } else if (isKlingV25TurboModel(modelId) || isKlingV26Model(modelId) || isKlingV3Model(modelId)) {
                // 与生成期一致：图生视频走 image2video，文生走 text2video（勿一律 text2video）
                const klingSeg =
                    item.klingTaskType === 'image2video' ? 'image2video' : 'text2video';
                pollUrl = `${effectiveBaseUrl}/kling/v1/videos/${klingSeg}/${encodeURIComponent(item.remoteTaskId)}`;
            } else if (isGeminiVeoOfficialModel(modelId)) {
                // Gemini Veo Official：轮询长任务操作 GET /v1beta/{operation.name}
                // item.remoteTaskId 形如 "operations/xxx"
                pollUrl = `${effectiveBaseUrl}/v1beta/${encodeOperationNameForPath(item.remoteTaskId)}`;
            } else if (isVeoModel(modelId) || isGrokVideoModel(modelId)) {
                pollUrl = `${effectiveBaseUrl}/v2/videos/generations/${encodeURIComponent(item.remoteTaskId)}`;
            } else if (isGrok15VideoModel(modelId)) {
                pollUrl = grok15VideoPollPath(effectiveBaseUrl, String(item.remoteTaskId), {
                    openAiCompat: grok15UsesOpenAiCompatPath(
                        resolveEffectivePlatformGroup(undefined, config?.modelName),
                    ),
                });
            } else if (isSeedanceModel(modelId)) {
                pollUrl = `${effectiveBaseUrl}${getSeedanceArkContentsGenerationsPath(modelId)}/${encodeURIComponent(item.remoteTaskId)}`;
            } else if (isAliyunVideoOfficialModel(modelId)) {
                // Wan 2.6 官方：与生成期一致 GET /api/v1/tasks/{task_id}
                pollUrl = aliyunVideoPollUrl(effectiveBaseUrl, String(item.remoteTaskId));
                console.log('[RefreshVideo] Wan 2.6 Official 查询 URL:', pollUrl);
            } else if (isWan26Model(modelId)) {
                // Wan 2.6 第三方代理格式：GET /v2/videos/generations/{task_id}
                pollUrl = `${effectiveBaseUrl}/v2/videos/generations/${encodeURIComponent(item.remoteTaskId)}`;
                console.log(`[RefreshVideo] ${modelId} 查询 URL:`, pollUrl);
            } else if (isHailuoModel(modelId)) {
                // MiniMax Hailuo 使用专用查询接口（Soon 统一走 api*.soonstudio.ai）
                pollUrl = `${resolveHailuoBaseUrl(effectiveBaseUrl)}/minimax/v1/query/video_generation?task_id=${encodeURIComponent(item.remoteTaskId)}`;
            } else if (isViduModel(modelId)) {
                // Vidu：与生成期一致 /vidu/ent/v2/tasks/{task_id}/creations
                pollUrl = `${effectiveBaseUrl}/vidu/ent/v2/tasks/${encodeURIComponent(item.remoteTaskId)}/creations`;
            } else if (isMetasoVideoModel(modelId)) {
                pollUrl = `${effectiveBaseUrl.replace(/\/+$/, '')}/v2/query/video_generation/${encodeURIComponent(item.remoteTaskId)}`;
            } else if (isMuseVideoModel(modelId)) {
                pollUrl = museVideoPollUrl(item.remoteTaskId);
            } else if (isKling40VideoModel(modelId)) {
                pollUrl = kling40PollUrl(item.remoteTaskId);
            } else if (isSandAiMagi2Model(modelId)) {
                pollUrl = sandAiMagi2PollUrl(item.remoteTaskId);
            } else if (isSandAiMagi25Model(modelId)) {
                pollUrl = sandAiMagi25PollUrl(item.remoteTaskId, effectiveBaseUrl);
            } else if (isSeedance26SoonModel(modelId)) {
                pollUrl = seedance26SoonPollUrl(item.remoteTaskId);
            } else if (isGoogleOmniOfficialModel(modelId)) {
                pollUrl = `${normalizeGoogleOfficialBaseUrl(effectiveBaseUrl)}/v1beta/interactions/${encodeURIComponent(item.remoteTaskId)}`;
            } else if (isGeminiOmniFlashSoonModel(modelId)) {
                pollUrl = geminiOmniFlashSoonPollUrl(item.remoteTaskId);
            } else if (isHappyWanComflyModel(modelId) && isSoonHappyWanUrl(effectiveBaseUrl)) {
                pollUrl = soonHappyWanPollUrl(String(item.remoteTaskId), effectiveBaseUrl, modelId);
            } else if (isMiniMaxH3Model(modelId) && isSoonMiniMaxH3Url(effectiveBaseUrl)) {
                pollUrl = soonMiniMaxH3PollUrl(item.remoteTaskId, effectiveBaseUrl);
            } else if (
                isOminiVideoModel(modelId) ||
                isMiniMaxH3Model(modelId) ||
                isWan30ApiVideoModel(modelId) ||
                isHappyWanComflyModel(modelId)
            ) {
                pollUrl = `${effectiveBaseUrl}/v1/videos/${encodeURIComponent(item.remoteTaskId)}`;
            } else if (
                (modelId.includes('sora') || String(item.modelName || '').toLowerCase().includes('sora')) &&
                !isSora2VideoFalModel(modelId)
            ) {
                // Sora Comfly/第三方：与生成期一致 /v2/videos/generations；OpenAI 官方 /videos
                const isOpenAIOfficial = effectiveBaseUrl.includes('api.openai.com');
                pollUrl = isOpenAIOfficial
                    ? `${effectiveBaseUrl}/videos/${encodeURIComponent(item.remoteTaskId)}`
                    : `${effectiveBaseUrl}/v2/videos/generations/${encodeURIComponent(item.remoteTaskId)}`;
                console.log('[RefreshVideo] Sora 查询 URL:', pollUrl);
            } else {
                // 其它视频模型兜底
                pollUrl = `${effectiveBaseUrl}/v1/videos/${encodeURIComponent(item.remoteTaskId)}`;
            }

            // Vidu 官方文档要求 Authorization: Token {api_key}
            // Gemini Veo Official 轮询需要 x-goog-api-key
            // 【修复】在 Tauri dev / packaged 中，直接 fetch generativelanguage.googleapis.com 会触发 CORS
            // 因此对 Vidu 与 Gemini Official（含 Veo）统一走 fetchWithTauriProxy
            const isGeminiOfficial = isGeminiVeoOfficialModel(modelId) || isGoogleOmniOfficialModel(modelId) || pollUrl.includes('generativelanguage.googleapis.com');
            const authScheme = isViduModel(modelId) ? 'Token' : 'Bearer';
            const useGoogApiKeyHeader = (isGeminiVeoOfficialModel(modelId) || isGoogleOmniOfficialModel(modelId)) && pollUrl.includes('generativelanguage.googleapis.com');
            const headers: Record<string, string> = useGoogApiKeyHeader
                ? { 'x-goog-api-key': effectiveApiKey }
                : { 'Authorization': `${authScheme} ${effectiveApiKey}` };
            const isSoonHappyWanPoll = isHappyWanComflyModel(modelId) && isSoonHappyWanUrl(pollUrl);
            if (isSoonHappyWanPoll) {
                const soonKey = resolveSoonHappyWanApiKey(effectiveApiKey, item.apiConfig?.soonChannelGroup, modelId);
                if (soonKey) headers.Authorization = `Bearer ${soonKey}`;
                Object.assign(headers, soonHappyWanRequestHeaders(modelId, item.apiConfig?.soonChannelGroup, soonKey));
            }
            if (isOpenRouterVideoModel(modelId)) {
                Object.assign(headers, openRouterVideoRequestHeaders(getOpenRouterVideoModel(modelId)?.slug || modelId));
            }
            if (isGrok15VideoModel(modelId) && !grok15IsOpenAiCompatUrl(pollUrl)) {
                headers['debug_accept_unset_ratio_model'] = 'true';
            }
            if (isKling40VideoModel(modelId)) {
                const kling40Key = resolveKling40ApiKey(effectiveApiKey);
                headers.Authorization = `Bearer ${kling40Key}`;
                Object.assign(headers, kling40RequestHeaders(kling40Key));
            }
            if (isMuseVideoModel(modelId)) {
                const soonKey = resolveSoonVideoApiKey(effectiveApiKey, 'Muse Video 走 Soon，请先在 Soon 端点配置 API Key');
                headers.Authorization = `Bearer ${soonKey}`;
                Object.assign(headers, soonVideoRequestHeaders(modelId, soonKey));
                if (item.apiConfig?.soonChannelGroup) headers['x-studio-channel-group'] = item.apiConfig.soonChannelGroup;
            }
            if (isSandAiMagi2Model(modelId)) {
                const soonKey = resolveSandAiMagi2ApiKey(effectiveApiKey);
                headers.Authorization = `Bearer ${soonKey}`;
                Object.assign(headers, sandAiMagi2RequestHeaders('sand-ai/magi-2', soonKey));
            }
            if (isSandAiMagi25Model(modelId)) {
                const soonKey = resolveSandAiMagi25ApiKey(effectiveApiKey);
                headers.Authorization = `Bearer ${soonKey}`;
                Object.assign(
                    headers,
                    sandAiMagi25RequestHeaders(
                        SAND_AI_MAGI25_API_MODEL,
                        soonKey,
                        undefined,
                        item.apiConfig?.soonChannelGroup,
                    ),
                );
            }
            if (isSeedance26SoonModel(modelId)) {
                const soonKey = resolveSeedance26SoonApiKey(effectiveApiKey);
                headers.Authorization = `Bearer ${soonKey}`;
                Object.assign(headers, seedance26SoonRequestHeaders(modelId, soonKey, item.apiConfig?.soonChannelGroup));
            }
            if (isGeminiOmniFlashSoonModel(modelId)) {
                const soonKey = resolveSoonVideoApiKey(effectiveApiKey, 'Gemini Omni Flash 走 Soon，请先在 Soon 端点配置 API Key');
                Object.assign(headers, geminiOmniFlashSoonRequestHeaders(soonKey));
                if (item.apiConfig?.soonChannelGroup) headers['x-studio-channel-group'] = item.apiConfig.soonChannelGroup;
            }
            const isSoonMiniMaxPoll =
                (isMiniMaxH3Model(modelId) && isSoonMiniMaxH3Url(pollUrl)) ||
                (isHailuoModel(modelId) && isSoonMiniMaxH3BaseUrl(effectiveBaseUrl));
            if (isMiniMaxH3Model(modelId) && isSoonMiniMaxH3Url(pollUrl)) {
                Object.assign(
                    headers,
                    soonMiniMaxH3RequestHeaders(config?.modelName, effectiveApiKey, item.apiConfig?.soonChannelGroup),
                );
            }
            if (isHailuoModel(modelId) && isSoonMiniMaxH3BaseUrl(effectiveBaseUrl)) {
                Object.assign(
                    headers,
                    soonVideoRequestHeaders(
                        config?.modelName || 'MiniMax-Hailuo-02',
                        effectiveApiKey,
                        item.apiConfig?.soonChannelGroup,
                    ),
                );
            }

            const response = customPoll ? await fetchWithTauriProxy(customPoll.url, customPoll.options) : (isViduModel(modelId) || isGeminiOfficial || isSoonMiniMaxPoll || isOpenRouterVideoModel(modelId) || isSoonHappyWanPoll)
                ? await fetchWithTauriProxy(pollUrl, { headers })
                : await fetch(pollUrl, { headers });

            const rawText = await response.text();
            const trimmed = rawText.trim().toLowerCase();
            if (trimmed.startsWith('<!') || trimmed.startsWith('<?xml')) {
                console.error('[RefreshVideo] 接口返回了 HTML 而非 JSON:', rawText.slice(0, 300));
                throw new Error('接口返回了错误页面（非 JSON），请检查 API 配置');
            }
            let rawData: Record<string, unknown> = {};
            try {
                // 画布平移/缩放/拖节点中让出主线程：JSON.parse 大响应体是同步重活
                await awaitCanvasViewportGestureIdle();
                rawData = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
            } catch (e) {
                console.error('[RefreshVideo] JSON 解析失败:', rawText.slice(0, 300));
                throw new Error('接口返回格式异常，无法解析为 JSON');
            }

            if (!response.ok) {
                console.error('[RefreshVideo] HTTP错误:', response.status, rawText.slice(0, 500));
                throw new Error(`HTTP ${response.status}: ${rawText.slice(0, 200)}`);
            }
            if (customProtocol) rawData = await resolveCustomMediaPollResponse(rawData, customProtocol, effectiveBaseUrl, effectiveApiKey, item.remoteTaskId, config?.requestHeaders);

            if (isGoogleOmniOfficialModel(modelId)) {
                const omniExtracted = extractGeminiOmniOfficialVideoResult(rawData);
                if (omniExtracted.errorMessage) {
                    setHistory((prev) => prev.map((h) => h.id === item.id ? { ...h, status: 'failed' as const, progress: 0, errorMsg: omniExtracted.errorMessage } : h));
                    return;
                }
                if (!omniExtracted.videoBase64 && !omniExtracted.videoUri) {
                    const progress = Math.min(Math.max(item.progress || 0, 10), 90);
                    setHistory((prev) => prev.map((h) => h.id === item.id ? { ...h, status: 'generating' as const, progress } : h));
                    return;
                }
                let blob: Blob;
                let sourceRef = omniExtracted.videoUri || `omni://${omniExtracted.interactionId || item.id}.mp4`;
                if (omniExtracted.videoBase64) {
                    const binary = atob(omniExtracted.videoBase64);
                    const bytes = new Uint8Array(binary.length);
                    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                    blob = new Blob([bytes], { type: omniExtracted.mimeType || 'video/mp4' });
                } else {
                    const downloaded = await downloadGoogleOfficialFileBlob({
                        baseUrl: effectiveBaseUrl,
                        apiKey: effectiveApiKey,
                        uriOrFileName: omniExtracted.videoUri!,
                        checkFileActive: true,
                    });
                    blob = downloaded.blob;
                    sourceRef = downloaded.downloadUrl;
                }
                const { assetStore } = await import('../utils/assetStore');
                await assetStore.init();
                const assetId = `${item.id}_video`;
                await assetStore.saveBlobAsset(assetId, blob, sourceRef);
                const blobUrl = await assetStore.getAssetUrl(assetId);
                const {
                    adoptVideoBlobToGlobalOss,
                    historyPatchFromAdoptedVideo,
                    pickGenVideoPlaybackUrl,
                } = await import('../utils/globalOssMaterial');
                const omniPack = await adoptVideoBlobToGlobalOss(blob, item.id, sourceRef);
                const playback = omniPack
                    ? pickGenVideoPlaybackUrl(omniPack, sourceRef, blobUrl) || blobUrl || ''
                    : blobUrl || '';
                if (!playback) throw new Error('保存视频到本地缓存失败（无法获取播放地址）');
                setHistory((prev) => prev.map((h) => h.id === item.id ? {
                    ...h,
                    status: 'completed' as const,
                    progress: 100,
                    errorMsg: undefined,
                    ...(omniPack
                        ? historyPatchFromAdoptedVideo(omniPack, sourceRef)
                        : { url: playback, _assetId: assetId }),
                } : h));
                const sourceNodeId = item.sourceNodeId;
                if (sourceNodeId) {
                    const connectedPreviewIds = connections.filter((c) => c.from === sourceNodeId).map((c) => c.to);
                    commitSetNodes((prev) => prev.map((n) => {
                        if (n.id === sourceNodeId) {
                            return {
                                ...n,
                                isGenerating: false,
                                content: playback,
                                settings: { ...(n.settings || {}), isGenerating: false, progress: 100, error: null, ...(omniPack?.ossSettings || {}) },
                            };
                        }
                        if (connectedPreviewIds.includes(n.id) && n.type === 'preview') {
                            return { ...n, content: playback, previewType: 'video' as const };
                        }
                        return n;
                    }));
                }
                return;
            }

            if (isGeminiVeoOfficialModel(modelId)) {
                const done = Boolean(rawData.done);
                if (!done) {
                    const progress = Math.min(Math.max(item.progress || 0, 10), 90);
                    setHistory((prev) => prev.map((h) => h.id === item.id ? { ...h, status: 'generating' as const, progress } : h));
                    return;
                }
                if (rawData.error) {
                    const errMsg = typeof rawData.error === 'string' ? rawData.error : JSON.stringify(rawData.error);
                    setHistory((prev) => prev.map((h) => h.id === item.id ? { ...h, status: 'failed' as const, progress: 0, errorMsg: errMsg } : h));
                    return;
                }
                const responseRecord = rawData.response as Record<string, unknown> | undefined;
                const generateVideoResponse = responseRecord?.generateVideoResponse as Record<string, unknown> | undefined;
                const generatedSamples = generateVideoResponse?.generatedSamples as Array<Record<string, unknown>> | undefined;
                const generatedVideos = responseRecord?.generatedVideos as Array<Record<string, unknown>> | undefined;
                const sampleVideo = generatedSamples?.[0]?.video as Record<string, unknown> | undefined;
                const generatedVideo = generatedVideos?.[0]?.video as Record<string, unknown> | undefined;
                const videoUri = String(sampleVideo?.uri || generatedVideo?.uri || '').trim();
                if (!videoUri) {
                    setHistory((prev) => prev.map((h) => h.id === item.id ? { ...h, status: 'failed' as const, progress: 0, errorMsg: 'Veo 官方接口返回完成，但未找到视频下载地址' } : h));
                    return;
                }
                const { blob } = await downloadGoogleOfficialFileBlob({
                    baseUrl: effectiveBaseUrl,
                    apiKey: effectiveApiKey,
                    uriOrFileName: videoUri,
                });
                const { assetStore } = await import('../utils/assetStore');
                await assetStore.init();
                const assetId = `${item.id}_video`;
                await assetStore.saveBlobAsset(assetId, blob, videoUri);
                const blobUrl = await assetStore.getAssetUrl(assetId);
                const {
                    adoptVideoBlobToGlobalOss,
                    historyPatchFromAdoptedVideo,
                    pickGenVideoPlaybackUrl,
                } = await import('../utils/globalOssMaterial');
                const veoPack = await adoptVideoBlobToGlobalOss(blob, item.id, videoUri);
                const playback = veoPack
                    ? pickGenVideoPlaybackUrl(veoPack, videoUri, blobUrl) || blobUrl || ''
                    : blobUrl || '';
                if (!playback) throw new Error('保存视频到本地缓存失败（无法获取播放地址）');
                setHistory((prev) => prev.map((h) => h.id === item.id ? {
                    ...h,
                    status: 'completed' as const,
                    progress: 100,
                    errorMsg: undefined,
                    ...(veoPack
                        ? historyPatchFromAdoptedVideo(veoPack, videoUri)
                        : { url: playback, _assetId: assetId }),
                } : h));
                const sourceNodeId = item.sourceNodeId;
                if (sourceNodeId) {
                    const connectedPreviewIds = connections.filter((c) => c.from === sourceNodeId).map((c) => c.to);
                    commitSetNodes((prev) => prev.map((n) => {
                        if (n.id === sourceNodeId) {
                            return {
                                ...n,
                                isGenerating: false,
                                content: playback,
                                settings: { ...(n.settings || {}), isGenerating: false, progress: 100, error: null, ...(veoPack?.ossSettings || {}) },
                            };
                        }
                        if (connectedPreviewIds.includes(n.id) && n.type === 'preview') {
                            return { ...n, content: playback, previewType: 'video' as const };
                        }
                        return n;
                    }));
                }
                return;
            }
            // console.log('[RefreshVideo] ========== 完整响应开始 ==========');
            // console.log('[RefreshVideo] Response status:', response.status);
            // console.log('[RefreshVideo] Raw response (stringified):', JSON.stringify(rawData));
            // console.log('[RefreshVideo] Raw response (keys):', Object.keys(rawData));
            // console.log('[RefreshVideo] Raw response (direct):', rawData);
            
            // 【优先处理】Kling omni-video 特殊处理 - 在解包之前处理，避免被通用逻辑干扰
            if (isKlingOmniVideoModel(modelId)) {
                // console.log('[RefreshVideo] ========== Kling O1 处理开始 ==========');
                // console.log('[RefreshVideo] Kling O1 rawData (full):', JSON.stringify(rawData, null, 2));
                // console.log('[RefreshVideo] Kling O1 rawData keys:', Object.keys(rawData));
                
                // 尝试多种可能的数据结构
                // 格式1: { data: { task_status, task_result } } - 代理包装格式
                // 格式2: { task_status, task_result } - 原始 Callback 格式
                // 格式3: { code: 0, data: { data: { task_status, task_result } } } - 双层包装
                
                let klingData: Record<string, unknown> | undefined;
                
                // 检测数据格式
                if (rawData.task_status) {
                    // 格式2: 直接在顶层
                    // console.log('[RefreshVideo] Kling O1 检测到格式2（顶层）');
                    klingData = rawData as Record<string, unknown>;
                } else if (rawData.data && typeof rawData.data === 'object') {
                    const dataObj = rawData.data as Record<string, unknown>;
                    if (dataObj.task_status) {
                        // 格式1: 在 data 层
                        // console.log('[RefreshVideo] Kling O1 检测到格式1（data层）');
                        klingData = dataObj;
                    } else if (dataObj.data && typeof dataObj.data === 'object') {
                        // 格式3: 在 data.data 层
                        // console.log('[RefreshVideo] Kling O1 检测到格式3（data.data层）');
                        klingData = dataObj.data as Record<string, unknown>;
                    }
                }
                
                if (!klingData) {
                    console.error('[RefreshVideo] Kling O1 无法识别数据格式，rawData:', rawData);
                    dispatchPreviewGenerateFailed(item);
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg: '无法解析响应数据格式' } : h
                    ));
                    return;
                }
                
                // console.log('[RefreshVideo] Kling O1 klingData:', JSON.stringify(klingData, null, 2));
                // console.log('[RefreshVideo] Kling O1 klingData.task_status:', klingData.task_status);
                
                const taskStatus = String(klingData.task_status || '').toLowerCase();
                const taskResult = klingData.task_result as Record<string, unknown> | undefined;
                const videos = taskResult?.videos as Array<{ url?: string; id?: string; duration?: string }> | undefined;
                
                // console.log('[RefreshVideo] Kling O1 解析结果:', {
                //     taskStatus,
                //     taskStatusRaw: klingData.task_status,
                //     hasTaskResult: !!taskResult,
                //     taskResultKeys: taskResult ? Object.keys(taskResult) : [],
                //     hasVideos: !!videos,
                //     videosCount: videos?.length || 0,
                //     firstVideoUrl: videos?.[0]?.url?.substring(0, 100),
                //     fullVideosArray: videos
                // });
                
                // console.log('[RefreshVideo] Kling O1 检查条件:', {
                //     isSucceed: taskStatus === 'succeed',
                //     isSuccess: taskStatus === 'success',
                //     hasVideos: !!videos,
                //     videosLength: videos?.length,
                //     hasUrl: !!videos?.[0]?.url,
                //     willEnterSuccessBranch: (taskStatus === 'succeed' || taskStatus === 'success') && videos && videos.length > 0 && videos[0].url
                // });
                
                if (taskStatus === 'succeed' || taskStatus === 'success') {
                    // console.log('[RefreshVideo] ========== Kling O1 进入成功分支 ==========');
                    // 任务成功完成
                    if (videos && videos.length > 0 && videos[0].url) {
                        const videoUrl = videos[0].url;
                        const sourceNodeId = item.sourceNodeId;
                        // console.log('[RefreshVideo] Kling O1 视频链接获取成功:', videoUrl);
                        // console.log('[RefreshVideo] Kling O1 准备更新历史记录, item.id:', item.id);
                        
                        // 【新增】计算生成时长
                        const endTime = Date.now();
                        const startTime = item.startTime || endTime;
                        const generationTimeMs = endTime - startTime;
                        const generationTimeSec = (generationTimeMs / 1000).toFixed(1);
                        
                        // console.log('[RefreshVideo] Kling O1 生成完成，耗时:', generationTimeSec, '秒');
                        
                        // 【新增】立即触发可灵 O1 完成事件，停止计时器
                        const klingCompleteEvent = new CustomEvent('klingO1VideoComplete', {
                            detail: { 
                                taskId: item.id,
                                videoUrl,
                                generationTime: generationTimeSec + 's',
                                sourceNodeId,
                                previewNodeIds: klingCompletionTargetIds(connections, sourceNodeId),
                                previewSourceModel: item.apiConfig?.modelId,
                                updateNode,
                            }
                        });
                        window.dispatchEvent(klingCompleteEvent);
                        // console.log('[RefreshVideo] ========== Kling O1 已触发完成事件 ==========');
                        // console.log('[RefreshVideo] 事件详情:', {
                        //     taskId: item.id,
                        //     videoUrl: videoUrl.substring(0, 50),
                        //     generationTime: generationTimeSec + 's'
                        // });
                        
                        // 更新历史记录 - 使用函数式更新确保获取最新状态
                        setHistory(prev => {
                            // console.log('[RefreshVideo] Kling O1 setHistory 被调用');
                            const updated = prev.map(h => {
                                if (h.id === item.id) {
                                    // console.log('[RefreshVideo] Kling O1 更新历史项:', {
                                    //     id: h.id,
                                    //     oldStatus: h.status,
                                    //     newStatus: 'completed',
                                    //     videoUrl: videoUrl.substring(0, 50)
                                    // });
                                    return { 
                                        ...h, 
                                        status: 'completed' as const, 
                                        url: keepStoredVideoHistoryUrl(h, videoUrl),
                                        progress: 100,
                                        generationTime: generationTimeSec + 's' // 添加生成时长标记
                                    };
                                }
                                return h;
                            });
                            // console.log('[RefreshVideo] Kling O1 历史记录已更新');
                            return updated;
                        });
                        
                        // 历史终态仍写本条记录；画布只走完成发布器 + 本次刷新租约。
                        applyKlingCanvasCompletion({
                            taskId: item.id,
                            videoUrl,
                            sourceNodeId,
                            previewNodeIds: klingCompletionTargetIds(connections, sourceNodeId),
                            previewSourceModel: item.apiConfig?.modelId,
                            updateNode,
                        });
                        
                        // 下载视频到本地缓存
                        // console.log('[RefreshVideo] Kling O1 准备下载视频到本地缓存');
                        ensureHistoryItemAssetsDownloaded({ url: videoUrl, type: 'video' }, item.id);
                        
                        // console.log('[RefreshVideo] ========== Kling O1 处理完成，提前返回 ==========');
                        return;
                    } else {
                        const errorMsg = '未返回视频URL';
                        console.error('[RefreshVideo] Kling O1 错误:', errorMsg);
                        console.error('[RefreshVideo] Kling O1 videos:', videos);
                        dispatchPreviewGenerateFailed(item);
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h
                        ));
                        return;
                    }
                } else if (taskStatus === 'failed' || taskStatus === 'failure' || taskStatus === 'error') {
                    // 任务失败
                    const errorMsg = String(klingData?.task_status_msg || klingData?.message || '生成失败');
                    console.error('[RefreshVideo] Kling O1 生成失败:', errorMsg);
                    dispatchPreviewGenerateFailed(item);
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h
                    ));
                    return;
                } else if (taskStatus === 'processing' || taskStatus === 'submitted') {
                    // 任务仍在进行中
                    console.log('[RefreshVideo] Kling O1 任务进行中, 状态:', taskStatus);
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'generating' as const, 
                            progress: 50
                        } : h
                    ));
                    return;
                } else {
                    console.warn('[RefreshVideo] Kling O1 未知状态:', taskStatus);
                    console.warn('[RefreshVideo] Kling O1 将继续执行通用逻辑');
                }
            }

            // 【MJ Video】专用处理：返回4个视频URL
            if (isMjVideoModel(modelId)) {
                // console.log('[RefreshVideo] MJ Video rawData:', JSON.stringify(rawData));
                
                // MJ 任务状态通常在 status 字段
                // SUCCESS/FAILURE/IN_PROGRESS/SUBMITTED
                const mjStatus = String(rawData.status || '').toUpperCase();
                const mjProgress = rawData.progress ? parseInt(String(rawData.progress).replace('%', '')) : 0;
                
                // 提取视频URL - MJ Video 可能返回多个视频
                let videoUrls: string[] = [];
                
                // 尝试从多个可能的位置提取视频URL
                // 格式1: videoUrls 数组
                if (rawData.videoUrls && Array.isArray(rawData.videoUrls)) {
                    videoUrls = rawData.videoUrls.map((v: unknown) => 
                        typeof v === 'string' ? v : (v as { url?: string })?.url
                    ).filter(Boolean) as string[];
                }
                // 格式2: videos 数组
                else if (rawData.videos && Array.isArray(rawData.videos)) {
                    videoUrls = rawData.videos.map((v: unknown) => 
                        typeof v === 'string' ? v : (v as { url?: string })?.url
                    ).filter(Boolean) as string[];
                }
                // 格式3: 单个 videoUrl
                else if (rawData.videoUrl) {
                    videoUrls = [typeof rawData.videoUrl === 'string' ? rawData.videoUrl : (rawData.videoUrl as { url?: string })?.url].filter(Boolean) as string[];
                }
                // 格式4: imageUrl 可能实际上是视频（MJ 接口可能复用字段）
                else if (rawData.imageUrl && typeof rawData.imageUrl === 'string' && rawData.imageUrl.includes('.mp4')) {
                    videoUrls = [rawData.imageUrl];
                }
                
                console.log('[RefreshVideo] MJ Video 解析结果:', {
                    mjStatus,
                    mjProgress,
                    videoUrls: videoUrls.length,
                    firstUrl: videoUrls[0]?.substring(0, 50)
                });
                
                if (mjStatus === 'SUCCESS' || mjStatus === 'COMPLETED' || mjStatus === 'FINISHED') {
                    if (videoUrls.length > 0) {
                        const primaryVideoUrl = videoUrls[0];
                        console.log('[RefreshVideo] MJ Video 完成，视频数量:', videoUrls.length);
                        
                        // 计算生成时长
                        const endTime = Date.now();
                        const startTime = item.startTime || endTime;
                        const generationTimeSec = ((endTime - startTime) / 1000).toFixed(1);
                        
                        // 更新历史记录（包含多视频支持）
                        setHistory(prev => prev.map(h => {
                            if (h.id === item.id) {
                                return { 
                                    ...h, 
                                    status: 'completed' as const, 
                                    url: primaryVideoUrl,
                                    progress: 100,
                                    generationTime: generationTimeSec + 's',
                                    // 如果有多个视频，存储到 mjImages 字段（复用多图字段）
                                    mjImages: videoUrls.length > 1 ? videoUrls : undefined,
                                    // 【MJ Video】保存 assetId 用于后续从 IndexedDB 恢复
                                    // assetId 格式与 ensureHistoryItemAssetsDownloaded 一致: ${taskId}_mj_${index}
                                    _assetId: item.id,
                                    _mjAssetIds: videoUrls.length > 1 
                                        ? videoUrls.map((_, i) => `${item.id}_mj_${i}`)
                                        : undefined
                                } as typeof h;
                            }
                            return h;
                        }));
                        
                        // 更新连接的预览节点
                        const sourceNodeId = item.sourceNodeId;
                        if (sourceNodeId) {
                            setNodes(prev => prev.map(n => {
                                if (n.id === sourceNodeId) {
                                    return { ...n, isGenerating: false };
                                }
                                return n;
                            }));
                            
                            const connectedPreviewIds = connections
                                .filter(c => c.from === sourceNodeId)
                                .map(c => c.to);
                            
                            if (connectedPreviewIds.length > 0) {
                                setNodes(prev => prev.map(n => {
                                    if (connectedPreviewIds.includes(n.id) && n.type === 'preview') {
                                        return { 
                                            ...n, 
                                            content: primaryVideoUrl, 
                                            previewType: 'video' as const,
                                            // 如果有多个视频，存储到 previewMjVideos
                                            settings: videoUrls.length > 1 ? {
                                                ...n.settings,
                                                previewMjVideos: videoUrls
                                            } : n.settings
                                        };
                                    }
                                    return n;
                                }));
                            }
                        }
                        
                        // 下载视频到本地缓存（包含所有4个视频）
                        ensureHistoryItemAssetsDownloaded({ 
                            url: primaryVideoUrl, 
                            type: 'video',
                            // 【MJ Video】传递所有视频 URL，确保都被缓存
                            mjImages: videoUrls.length > 1 ? videoUrls : undefined
                        }, item.id);
                        return;
                    } else {
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { ...h, status: 'failed' as const, errorMsg: '未返回视频URL' } : h
                        ));
                        return;
                    }
                } else if (mjStatus === 'FAILED' || mjStatus === 'FAILURE' || mjStatus === 'ERROR') {
                    const errorMsg = rawData.failReason || rawData.fail_reason || rawData.message || '生成失败';
                    console.error('[RefreshVideo] MJ Video 生成失败:', errorMsg);
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg: String(errorMsg) } : h
                    ));
                    return;
                } else {
                    // 任务仍在进行中
                    console.log('[RefreshVideo] MJ Video 任务进行中, 状态:', mjStatus, '进度:', mjProgress);
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'generating' as const, 
                            progress: mjProgress || 50
                        } : h
                    ));
                    return;
                }
            }

            // Seedance（方舟 / 第三方）：与 useGeneration 轮询同一套解析逻辑
            if (isSeedanceModel(modelId) || isSeedance26SoonModel(modelId)) {
                const parsed = parseSeedanceVideoTaskPoll(rawData);
                if (parsed.terminal === 'success' && parsed.videoUrl) {
                    const videoUrl = parsed.videoUrl;
                    setHistory(prev => prev.map(h =>
                        h.id === item.id ? { ...h, status: 'completed' as const, url: videoUrl, progress: 100 } : h
                    ));
                    const sourceNodeId = item.sourceNodeId;
                    if (sourceNodeId) {
                        setNodes(prev => prev.map(n => (n.id === sourceNodeId ? { ...n, isGenerating: false } : n)));
                        const connectedPreviewIds = connections.filter(c => c.from === sourceNodeId).map(c => c.to);
                        if (connectedPreviewIds.length > 0) {
                            setNodes(prev => prev.map(n =>
                                connectedPreviewIds.includes(n.id) && n.type === 'preview'
                                    ? { ...n, content: videoUrl, previewType: 'video' as const }
                                    : n
                            ));
                        }
                    }
                    ensureHistoryItemAssetsDownloaded({ url: videoUrl, type: 'video' }, item.id);
                    if (parsed.lastFrameUrl && sourceNodeId) {
                        void materializeSeedanceLastFrameNode({
                            sourceNodeId,
                            lastFrameUrl: parsed.lastFrameUrl,
                            taskId: item.id,
                            setNodes,
                        });
                    }
                    return;
                }
                if (parsed.terminal === 'failed') {
                    setHistory(prev => prev.map(h =>
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg: String(parsed.errorMsg || '生成失败') } : h
                    ));
                    return;
                }
            }
            
            // Kling v2.5 Turbo / v2.6 / v3 特殊处理（同一套响应格式）
            if (isKlingV25TurboModel(modelId) || isKlingV26Model(modelId) || isKlingV3Model(modelId)) {
                // console.log('[RefreshVideo] ========== Kling v2.5 Turbo 处理开始 ==========');
                // console.log('[RefreshVideo] Kling v2.5 Turbo rawData:', JSON.stringify(rawData, null, 2));
                
                // 尝试多种可能的数据结构
                let klingData: Record<string, unknown> | undefined;
                
                if (rawData.task_status) {
                    klingData = rawData as Record<string, unknown>;
                } else if (rawData.data && typeof rawData.data === 'object') {
                    const dataObj = rawData.data as Record<string, unknown>;
                    if (dataObj.task_status) {
                        klingData = dataObj;
                    } else if (dataObj.data && typeof dataObj.data === 'object') {
                        klingData = dataObj.data as Record<string, unknown>;
                    }
                }
                
                if (!klingData) {
                    console.error('[RefreshVideo] Kling v2.5 Turbo 无法识别数据格式');
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg: '无法解析响应数据格式' } : h
                    ));
                    return;
                }
                
                const taskStatus = String(klingData.task_status || '').toLowerCase();
                const taskResult = klingData.task_result as Record<string, unknown> | undefined;
                const videos = taskResult?.videos as Array<{ url?: string }> | undefined;
                
                // console.log('[RefreshVideo] Kling v2.5 Turbo 解析结果:', {
                //     taskStatus,
                //     hasVideos: !!videos,
                //     videosCount: videos?.length || 0,
                //     firstVideoUrl: videos?.[0]?.url?.substring(0, 100)
                // });
                
                if (taskStatus === 'succeed' || taskStatus === 'success') {
                    if (videos && videos.length > 0 && videos[0].url) {
                        const videoUrl = videos[0].url;
                        // console.log('[RefreshVideo] Kling v2.5 Turbo 视频链接获取成功:', videoUrl);
                        
                        // 计算生成时长
                        const endTime = Date.now();
                        const startTime = item.startTime || endTime;
                        const generationTimeSec = ((endTime - startTime) / 1000).toFixed(1);
                        
                        // 更新历史记录
                        setHistory(prev => prev.map(h => {
                            if (h.id === item.id) {
                                return { 
                                    ...h, 
                                    status: 'completed' as const, 
                                    url: keepStoredVideoHistoryUrl(h, videoUrl),
                                    progress: 100,
                                    generationTime: generationTimeSec + 's'
                                };
                            }
                            return h;
                        }));
                        
                        // 更新连接的预览节点
                        const sourceNodeId = item.sourceNodeId;
                        if (sourceNodeId) {
                            // 更新源节点停止生成状态
                            setNodes(prev => prev.map(n => {
                                if (n.id === sourceNodeId) {
                                    return { ...n, isGenerating: false };
                                }
                                return n;
                            }));
                            
                            const connectedPreviewIds = connections
                                .filter(c => c.from === sourceNodeId)
                                .map(c => c.to);
                            
                            if (connectedPreviewIds.length > 0) {
                                setNodes(prev => prev.map(n => {
                                    if (connectedPreviewIds.includes(n.id) && n.type === 'preview') {
                                        return { ...n, content: videoUrl, previewType: 'video' as const };
                                    }
                                    return n;
                                }));
                            }
                        }
                        
                        // 下载视频到本地缓存
                        ensureHistoryItemAssetsDownloaded({ url: videoUrl, type: 'video' }, item.id);
                        
                        // console.log('[RefreshVideo] ========== Kling v2.5 Turbo 处理完成 ==========');
                        return;
                    } else {
                        console.error('[RefreshVideo] Kling v2.5 Turbo 未返回视频URL');
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { ...h, status: 'failed' as const, errorMsg: '未返回视频URL' } : h
                        ));
                        return;
                    }
                } else if (taskStatus === 'failed' || taskStatus === 'failure' || taskStatus === 'error') {
                    const errorMsg = String(klingData?.task_status_msg || klingData?.message || '生成失败');
                    console.error('[RefreshVideo] Kling v2.5 Turbo 生成失败:', errorMsg);
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h
                    ));
                    return;
                } else if (taskStatus === 'processing' || taskStatus === 'submitted') {
                    // console.log('[RefreshVideo] Kling v2.5 Turbo 任务进行中');
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'generating' as const, 
                            progress: 50
                        } : h
                    ));
                    return;
                }
            }
            
            // 某些API可能会包装响应，尝试解包
            let data: Record<string, unknown> = rawData;
            if (rawData.data && typeof rawData.data === 'object' && !rawData.status) {
                // 可能是包装格式：{ data: { status, ... } }
                console.log('[RefreshVideo] 检测到包装格式，尝试解包');
                data = rawData.data as Record<string, unknown>;
            } else if (rawData.result && typeof rawData.result === 'object') {
                // 可能是包装格式：{ result: { status, ... } }
                console.log('[RefreshVideo] 检测到result包装格式，尝试解包');
                data = rawData.result as Record<string, unknown>;
            }
            if (isMetasoVideoModel(modelId) || (isMiniMaxH3Model(modelId) && isSoonMiniMaxH3Url(pollUrl))) {
                data = flattenMiniMaxH3MetasoPoll(rawData);
            }
            
            console.log('[RefreshVideo] Model:', modelId);
            // console.log('[RefreshVideo] After unwrap (stringified):', JSON.stringify(data));
            console.log('[RefreshVideo] After unwrap (keys):', Object.keys(data));
            console.log('[RefreshVideo] ========== 字段检查 ==========');
            console.log('[RefreshVideo] data.status:', data.status, '(type:', typeof data.status, ')');
            console.log('[RefreshVideo] data.data:', data.data, '(type:', typeof data.data, ')');
            console.log('[RefreshVideo] data.output:', data.output, '(type:', typeof data.output, ')');
            console.log('[RefreshVideo] data.data?.output:', (data.data as Record<string, unknown>)?.output);
            console.log('[RefreshVideo] data.fail_reason:', data.fail_reason);
            console.log('[RefreshVideo] data.progress:', data.progress);
            console.log('[RefreshVideo] data.task_id:', data.task_id);
            console.log('[RefreshVideo] data.platform:', data.platform);
            console.log('[RefreshVideo] ========== 完整响应结束 ==========');
            
            // MiniMax Hailuo 特殊处理
            if (isHailuoModel(modelId)) {
                const baseResp = data.base_resp as Record<string, unknown> | undefined;
                if (baseResp && baseResp.status_code !== 0) {
                    const errorMsg = String(baseResp.status_msg ?? 'Hailuo query failed');
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h
                    ));
                    return;
                }
                
                const hailuoStatus = String(data.status ?? '').toLowerCase();
                
                if (hailuoStatus === 'success') {
                    // 第二步：获取视频下载链接
                    const fileId = data.file_id;
                    if (!fileId) {
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { 
                                ...h, 
                                status: 'failed' as const, 
                                errorMsg: '未返回file_id' 
                            } : h
                        ));
                        return;
                    }
                    
                    console.log('[RefreshVideo] Hailuo file_id:', fileId);
                    
                    // 调用下载接口
                    const downloadUrl = `${resolveHailuoBaseUrl(effectiveBaseUrl)}/minimax/v1/files/retrieve?file_id=${encodeURIComponent(String(fileId))}`;
                    const downloadResp = await (isSoonMiniMaxPoll ? fetchWithTauriProxy : fetch)(downloadUrl, {
                        headers,
                    });
                    
                    if (!downloadResp.ok) {
                        throw new Error(`获取下载链接失败: HTTP ${downloadResp.status}`);
                    }
                    
                    const downloadData = await downloadResp.json();
                    console.log('[RefreshVideo] Hailuo download data:', downloadData);
                    
                    if (downloadData.base_resp?.status_code !== 0) {
                        const errorMsg = downloadData.base_resp?.status_msg || '获取下载链接失败';
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h
                        ));
                        return;
                    }
                    
                    const videoUrl = downloadData.file?.download_url;
                    
                    if (videoUrl) {
                        console.log('[RefreshVideo] Hailuo 视频链接获取成功:', videoUrl);
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { 
                                ...h, 
                                status: 'completed' as const, 
                                url: videoUrl,
                                progress: 100 
                            } : h
                        ));
                        
                        // 【新增】更新连接的预览节点
                        // 方法1：通过 sourceNodeId 查找
                        let sourceNodeId = item.sourceNodeId;
                        
                        // 方法2：如果没有 sourceNodeId，通过历史记录的 id 查找节点
                        if (!sourceNodeId) {
                            console.log('[RefreshVideo] No sourceNodeId, searching by history id:', item.id);
                            setNodes(prev => {
                                const node = prev.find(n => {
                                    // 查找 content 或 settings 中包含此历史记录 URL 的节点
                                    return n.content === item.url || 
                                           (n.settings && 'videoUrl' in n.settings && n.settings.videoUrl === item.url);
                                });
                                if (node) {
                                    sourceNodeId = node.id;
                                    console.log('[RefreshVideo] Found source node:', sourceNodeId);
                                }
                                return prev;
                            });
                        }
                        
                        if (sourceNodeId) {
                            const connectedPreviewIds = connections
                                .filter(c => c.from === sourceNodeId)
                                .map(c => c.to);
                            
                            console.log('[RefreshVideo] Source node:', sourceNodeId, 'Connected previews:', connectedPreviewIds);
                            
                            if (connectedPreviewIds.length > 0) {
                                console.log('[RefreshVideo] Updating connected preview nodes:', connectedPreviewIds);
                                setNodes(prev => prev.map(n => {
                                    if (connectedPreviewIds.includes(n.id) && n.type === 'preview') {
                                        console.log('[RefreshVideo] Updating preview node:', n.id, 'with URL:', videoUrl.substring(0, 50));
                                        return {
                                            ...n,
                                            content: videoUrl,
                                            previewType: 'video'
                                        };
                                    }
                                    return n;
                                }));
                            } else {
                                console.warn('[RefreshVideo] No connected preview nodes found for source:', sourceNodeId);
                            }
                        } else {
                            console.warn('[RefreshVideo] Could not find source node for history item:', item.id);
                        }
                        
                        // 【新增】立即下载视频到本地缓存
                        ensureHistoryItemAssetsDownloaded({ url: videoUrl, type: 'video' }, item.id);
                    } else {
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { 
                                ...h, 
                                status: 'failed' as const, 
                                errorMsg: '未返回download_url' 
                            } : h
                        ));
                    }
                } else if (hailuoStatus === 'failed') {
                    const errorMsg = String(data.error ?? '生成失败');
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h
                    ));
                } else {
                    // 任务仍在进行中
                    const progressRaw = data.progress ?? 0;
                    const progressNum = typeof progressRaw === 'number' ? progressRaw : parseInt(String(progressRaw), 10) || 0;
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'generating' as const, 
                            progress: progressNum
                        } : h
                    ));
                }
                return;
            }
            
            // Wan 2.6 特殊处理
            if (isWan26Model(modelId) || isAliyunVideoOfficialModel(modelId)) {
                console.log('[RefreshVideo] Wan 2.6 开始处理');
                // console.log('[RefreshVideo] Wan 2.6 rawData:', JSON.stringify(rawData));
                // console.log('[RefreshVideo] Wan 2.6 data:', JSON.stringify(data));
                
                // 尝试从多个可能的位置提取状态信息
                let wanStatus: string = '';
                let videoUrl: string | null = null;
                let errorMsg: string | null = null;
                let progressValue = 0;
                
                // 方案1：从 rawData 直接读取（代理格式）
                if (rawData.status) {
                    wanStatus = String(rawData.status).toUpperCase();
                    const out1 = (rawData.data as Record<string, unknown> | undefined)?.output;
                    videoUrl = typeof out1 === 'string' ? out1 : null;
                    errorMsg = rawData.fail_reason != null ? String(rawData.fail_reason) : null;
                    if (rawData.progress) {
                        const progressStr = String(rawData.progress).replace('%', '');
                        progressValue = parseInt(progressStr, 10) || 0;
                    }
                    console.log('[RefreshVideo] Wan 2.6 使用方案1（rawData）:', { wanStatus, videoUrl: videoUrl?.substring(0, 50), errorMsg, progressValue });
                }
                // 方案2：从 data 读取（解包后）
                else if (data.status) {
                    wanStatus = String(data.status).toUpperCase();
                    const out2 = (data.data as Record<string, unknown> | undefined)?.output;
                    videoUrl = typeof out2 === 'string' ? out2 : null;
                    errorMsg = data.fail_reason != null ? String(data.fail_reason) : null;
                    if (data.progress) {
                        const progressStr = String(data.progress).replace('%', '');
                        progressValue = parseInt(progressStr, 10) || 0;
                    }
                    console.log('[RefreshVideo] Wan 2.6 使用方案2（data）:', { wanStatus, videoUrl: videoUrl?.substring(0, 50), errorMsg, progressValue });
                }
                // 方案3：标准 Wan 2.6 API 格式
                else if (rawData.output && typeof rawData.output === 'object') {
                    const wanOutput = rawData.output as Record<string, unknown>;
                    wanStatus = String(wanOutput.task_status || '').toUpperCase();
                    videoUrl = String(wanOutput.video_url || '');
                    errorMsg = String(wanOutput.message || '');
                    console.log('[RefreshVideo] Wan 2.6 使用方案3（标准格式）:', { wanStatus, videoUrl: videoUrl?.substring(0, 50), errorMsg });
                }
                // 方案4：从 data.output 读取
                else if (data.output && typeof data.output === 'object') {
                    const wanOutput = data.output as Record<string, unknown>;
                    wanStatus = String(wanOutput.task_status || '').toUpperCase();
                    videoUrl = String(wanOutput.video_url || '');
                    errorMsg = String(wanOutput.message || '');
                    console.log('[RefreshVideo] Wan 2.6 使用方案4（data.output）:', { wanStatus, videoUrl: videoUrl?.substring(0, 50), errorMsg });
                }
                
                // 如果还是没有状态，尝试其他字段
                if (!wanStatus) {
                    wanStatus = String(rawData.task_status || data.task_status || rawData.state || data.state || '').toUpperCase();
                    console.log('[RefreshVideo] Wan 2.6 fallback状态:', wanStatus);
                }
                
                // 如果还是没有视频URL，尝试其他字段
                if (!videoUrl) {
                    const fallback = rawData.video_url ?? data.video_url ?? rawData.url ?? data.url ?? 
                              rawData.output ?? data.output ?? null;
                    videoUrl = typeof fallback === 'string' ? fallback : null;
                    // 如果 output 是字符串且看起来像URL，使用它
                    if (videoUrl && videoUrl.startsWith('http')) {
                        console.log('[RefreshVideo] Wan 2.6 fallback视频URL:', videoUrl.substring(0, 50));
                    } else {
                        videoUrl = null;
                    }
                }
                
                console.log('[RefreshVideo] Wan 2.6 最终提取结果:', {
                    wanStatus,
                    hasVideoUrl: !!videoUrl,
                    videoUrlPreview: videoUrl?.substring(0, 50),
                    errorMsg,
                    progressValue
                });
                
                if (wanStatus === 'SUCCESS' || wanStatus === 'SUCCEEDED') {
                    // 任务成功完成
                    if (videoUrl) {
                        console.log('[RefreshVideo] Wan 2.6 视频链接获取成功:', videoUrl);
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { 
                                ...h, 
                                status: 'completed' as const, 
                                url: videoUrl,
                                progress: 100 
                            } : h
                        ));
                        
                        // 更新连接的预览节点
                        let sourceNodeId = item.sourceNodeId;
                        
                        if (!sourceNodeId) {
                            console.log('[RefreshVideo] No sourceNodeId, searching by history id:', item.id);
                            setNodes(prev => {
                                const node = prev.find(n => {
                                    return n.content === item.url || 
                                           (n.settings && 'videoUrl' in n.settings && n.settings.videoUrl === item.url);
                                });
                                if (node) {
                                    sourceNodeId = node.id;
                                    console.log('[RefreshVideo] Found source node:', sourceNodeId);
                                }
                                return prev;
                            });
                        }
                        
                        if (sourceNodeId) {
                            const connectedPreviewIds = connections
                                .filter(c => c.from === sourceNodeId)
                                .map(c => c.to);
                            
                            console.log('[RefreshVideo] Source node:', sourceNodeId, 'Connected previews:', connectedPreviewIds);
                            
                            if (connectedPreviewIds.length > 0) {
                                console.log('[RefreshVideo] Updating connected preview nodes:', connectedPreviewIds);
                                setNodes(prev => prev.map(n => {
                                    if (connectedPreviewIds.includes(n.id) && n.type === 'preview') {
                                        console.log('[RefreshVideo] Updating preview node:', n.id, 'with URL:', videoUrl.substring(0, 50));
                                        return {
                                            ...n,
                                            content: videoUrl,
                                            previewType: 'video'
                                        };
                                    }
                                    return n;
                                }));
                            }
                        }
                        
                        // 立即下载视频到本地缓存
                        ensureHistoryItemAssetsDownloaded({ url: videoUrl, type: 'video' }, item.id);
                    } else {
                        setHistory(prev => prev.map(h => 
                            h.id === item.id ? { 
                                ...h, 
                                status: 'failed' as const, 
                                errorMsg: '未返回视频 URL' 
                            } : h
                        ));
                    }
                } else if (wanStatus === 'FAILED' || wanStatus === 'FAILURE' || wanStatus === 'ERROR' || wanStatus === 'CANCELED') {
                    // 任务失败
                    const finalErrorMsg = errorMsg || '生成失败';
                    console.error('[RefreshVideo] Wan 2.6 生成失败:', finalErrorMsg);
                    
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'failed' as const, 
                            errorMsg: finalErrorMsg
                        } : h
                    ));
                } else if (wanStatus === 'UNKNOWN') {
                    // 任务不存在或已过期（24小时）
                    const finalErrorMsg = '任务已过期或不存在（24小时有效期）';
                    console.error('[RefreshVideo] Wan 2.6 任务查询失败:', finalErrorMsg);
                    
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'failed' as const, 
                            errorMsg: finalErrorMsg
                        } : h
                    ));
                } else {
                    // 任务仍在进行中 (PENDING 或 RUNNING)
                    const finalProgress = progressValue || (wanStatus === 'RUNNING' ? 50 : 10);
                    console.log('[RefreshVideo] Wan 2.6 任务进行中, 状态:', wanStatus, '进度:', finalProgress);
                    
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'generating' as const, 
                            progress: finalProgress
                        } : h
                    ));
                }
                return;
            }

            // Vidu 特殊处理：后台返回可能为 { data: { state, creations } } 或直接 { state, creations }
            // 视频地址可能在 creations[0].url / download_url / video_url 等，或 S3 预签名链接（含 amazonaws.com.cn）
            if (isViduModel(modelId)) {
                const inner = (rawData.data && typeof rawData.data === 'object') ? (rawData.data as Record<string, unknown>) : data;
                const viduState = String(inner.state ?? data.state ?? rawData.state ?? '').toLowerCase();
                const creations = (inner.creations ?? data.creations ?? rawData.creations) as Array<Record<string, unknown>> | undefined;
                const c0 = creations?.[0];
                const c0Video = c0?.video as Record<string, unknown> | undefined;
                let videoUrl: string = (
                    c0?.url ?? c0?.download_url ?? c0?.video_url ?? c0Video?.url ?? c0Video?.download_url ?? c0?.output_url ?? c0?.play_url
                ) as string ?? '';
                if (!videoUrl && c0 && typeof c0 === 'object') {
                    for (const v of Object.values(c0)) {
                        if (typeof v === 'string' && v.startsWith('http') && (v.includes('.mp4') || /\/video[\/?]/.test(v) || v.includes('prod-ss-vidu') || (v.includes('s3') && v.includes('amazonaws')))) {
                            videoUrl = v;
                            break;
                        }
                    }
                }
                if (!videoUrl) {
                    videoUrl = (data.video_url ?? data.download_url ?? data.output_url ?? rawData.video_url ?? rawData.download_url ?? rawData.output_url) as string ?? '';
                }

                if (viduState === 'success' && videoUrl) {
                    // 【Vidu 修复】用 URL 相关 _assetId，避免同一 task 多次刷新时旧缓存覆盖新视频显示
                    const viduAssetId = getViduVideoAssetId(item.id, videoUrl);
                    setHistory(prev => prev.map(h =>
                        h.id === item.id ? { ...h, status: 'completed' as const, url: videoUrl, _assetId: viduAssetId, progress: 100 } : h
                    ));
                    const sourceNodeId = item.sourceNodeId;
                    if (sourceNodeId) {
                        const connectedPreviewIds = connections.filter(c => c.from === sourceNodeId).map(c => c.to);
                        if (connectedPreviewIds.length > 0) {
                            setNodes(prev => prev.map(n =>
                                connectedPreviewIds.includes(n.id) && n.type === 'preview'
                                    ? { ...n, content: videoUrl, previewType: 'video' as const }
                                    : n
                            ));
                        }
                    }
                    ensureHistoryItemAssetsDownloaded({ url: videoUrl, type: 'video' }, item.id);
                    return;
                }
                if (viduState === 'failed') {
                    const errorMsg = String(data.err_code ?? rawData.err_code ?? '任务失败');
                    dispatchPreviewGenerateFailed(item);
                    setHistory(prev => prev.map(h => h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h));
                    return;
                }
                const progRaw = data.progress ?? 50;
                const progNum = typeof progRaw === 'number' ? progRaw : parseInt(String(progRaw), 10) || 50;
                setHistory(prev => prev.map(h => h.id === item.id ? { ...h, status: 'generating' as const, progress: progNum } : h));
                return;
            }
            
            // 其他模型的处理逻辑
            // 解析状态
            const dataData = data.data as Record<string, unknown> | undefined;
            const status = String(data.status ?? dataData?.status ?? '').toUpperCase();
            const progressRaw = data.progress ?? dataData?.progress ?? 0;
            const progress = typeof progressRaw === 'number' ? progressRaw : parseInt(String(progressRaw), 10) || 0;
            
            console.log('[RefreshVideo] Status:', status, 'Progress:', progress);
            // console.log('[RefreshVideo] Full response:', JSON.stringify(data).substring(0, 500));
            
            // 提取视频URL - 支持多种响应格式（含 Vidu：后台在 data.data.creations[0].url）
            const viduInner: Record<string, unknown> = rawData.data && typeof rawData.data === 'object' ? (rawData.data as Record<string, unknown>) : data;
            const creations = (viduInner.creations ?? data.creations ?? rawData.creations) as Array<Record<string, unknown>> | undefined;
            const creations0 = creations?.[0];
            const fromCreation = creations0 ? (creations0.url ?? creations0.video_url ?? (creations0.video as Record<string, unknown>)?.url ?? creations0.output_url ?? creations0.play_url) : undefined;
            const gens = (dataData?.generations ?? []) as Array<Record<string, unknown>>;
            const urlFromGen = gens?.[0]?.url;
            const customUrls = customProtocol && Array.isArray(data.data) ? data.data.map((v: { url?: string }) => v.url) : [];
            const openRouterUrls = (isOpenRouterVideoModel(modelId) || isSoonHappyWanPoll)
                ? [...openRouterVideoOutputUrls(rawData), ...openRouterVideoOutputUrls(data)]
                : [];
            const urlCandidates = [...openRouterUrls, ...customUrls, fromCreation, data.video_url, data.url, dataData?.video_url, dataData?.url, dataData?.output, data.output, urlFromGen];
            let videoUrl: string = '';
            for (const u of urlCandidates) {
                if (typeof u === 'string' && u) { videoUrl = u; break; }
            }
            
            console.log('[RefreshVideo] Extracted video URL:', videoUrl);
            
            if (status === 'COMPLETED' || status === 'SUCCESS' || status === 'SUCCEEDED' || status === 'FINISHED' || status === 'DONE') {
                if (videoUrl) {
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'completed' as const, 
                            url: videoUrl,
                            progress: 100 
                        } : h
                    ));
                    
                    // 【新增】更新连接的预览节点
                    // 方法1：通过 sourceNodeId 查找
                    let sourceNodeId = item.sourceNodeId;
                    
                    // 方法2：如果没有 sourceNodeId，通过历史记录的 id 查找节点
                    if (!sourceNodeId) {
                        console.log('[RefreshVideo] No sourceNodeId, searching by history id:', item.id);
                        setNodes(prev => {
                            const node = prev.find(n => {
                                // 查找 content 或 settings 中包含此历史记录 URL 的节点
                                return n.content === item.url || 
                                       (n.settings && 'videoUrl' in n.settings && n.settings.videoUrl === item.url);
                            });
                            if (node) {
                                sourceNodeId = node.id;
                                console.log('[RefreshVideo] Found source node:', sourceNodeId);
                            }
                            return prev;
                        });
                    }
                    
                    if (sourceNodeId) {
                        const connectedPreviewIds = connections
                            .filter(c => c.from === sourceNodeId)
                            .map(c => c.to);
                        
                        console.log('[RefreshVideo] Source node:', sourceNodeId, 'Connected previews:', connectedPreviewIds);
                        
                        if (connectedPreviewIds.length > 0) {
                            console.log('[RefreshVideo] Updating connected preview nodes:', connectedPreviewIds);
                            setNodes(prev => prev.map(n => {
                                if (connectedPreviewIds.includes(n.id) && n.type === 'preview') {
                                    console.log('[RefreshVideo] Updating preview node:', n.id, 'with URL:', videoUrl.substring(0, 50));
                                    return {
                                        ...n,
                                        content: videoUrl,
                                        previewType: 'video'
                                    };
                                }
                                return n;
                            }));
                        } else {
                            console.warn('[RefreshVideo] No connected preview nodes found for source:', sourceNodeId);
                        }
                    } else {
                        console.warn('[RefreshVideo] Could not find source node for history item:', item.id);
                    }
                    
                    // 【新增】立即下载视频到本地缓存
                    ensureHistoryItemAssetsDownloaded({ url: videoUrl, type: 'video' }, item.id);
                } else {
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'failed' as const, 
                            errorMsg: '任务完成但未返回视频URL' 
                        } : h
                    ));
                }
            } else if (status === 'FAILED' || status === 'ERROR') {
                // 确保errorMsg是字符串，处理对象类型的错误
                const rawError = data.error || data.message || '视频生成失败';
                const errorMsg = typeof rawError === 'string' 
                    ? rawError 
                    : (typeof rawError === 'object' && rawError !== null && 'message' in rawError)
                        ? String((rawError as {message: unknown}).message)
                        : JSON.stringify(rawError);
                dispatchPreviewGenerateFailed(item);
                setHistory(prev => prev.map(h => 
                    h.id === item.id ? { 
                        ...h, 
                        status: 'failed' as const, 
                        errorMsg
                    } : h
                ));
            } else {
                // 任务仍在进行中
                setHistory(prev => prev.map(h => 
                    h.id === item.id ? { 
                        ...h, 
                        status: 'generating' as const, 
                        progress: typeof progress === 'number' ? progress : parseInt(progress) || 0
                    } : h
                ));
            }
        } catch (error) {
            console.error('[RefreshVideo] Error:', error);
            dispatchPreviewGenerateFailed(item);
            setHistory(prev => prev.map(h => 
                h.id === item.id ? { 
                    ...h, 
                    status: 'failed' as const, 
                    errorMsg: String(error) 
                } : h
            ));
        }
    }, [globalApiKey, apiConfigs, setHistory, commitSetNodes, connections, documentSession]);

    // 刷新音频任务状态
    const handleRefreshAudio = useCallback(async (item: HistoryItem) => {
        const { setNodes } = captureRefreshCanvasWrites(commitSetNodes, documentSession);
        const clipIdsFromItem = (() => {
            const clipId = String(item.clipId || '').trim();
            if (clipId) return [clipId];
            const audioAssetId = String((item as { _audioAssetId?: string })._audioAssetId || '').trim();
            if (/^[0-9a-f-]{36}$/i.test(audioAssetId)) return [audioAssetId];
            const rt = String(item.remoteTaskId || '').trim();
            if (!rt) return [] as string[];
            if (rt.includes(',')) {
                return rt.split(',').map((s) => s.trim()).filter((s) => /^[0-9a-f-]{36}$/i.test(s));
            }
            if (/^[0-9a-f-]{36}$/i.test(rt)) return [rt];
            return [] as string[];
        })();
        const taskId = String(item.remoteTaskId || '').trim();
        const hasTaskId = taskId.length > 0 && !taskId.includes(',') && !/^[0-9a-f-]{36}$/i.test(taskId);

        if (clipIdsFromItem.length === 0 && !hasTaskId) {
            alert(tUi("无法刷新：缺少任务 ID（remoteTaskId）或 clipId\n\n该历史记录可能是旧版本生成的，请重新生成音乐。"));
            return;
        }

        // 获取模型配置
        const modelId = item.modelName || 'suno-v6';
        const config = apiConfigs.find(c => c.id === modelId || c.id.includes('suno'));
        const effectiveApiKey = config?.key || globalApiKey;
        const effectiveBaseUrl = (config?.url || DEFAULT_BASE_URL).replace(/\/+$/, '');
        
        if (!effectiveApiKey) {
            alert(tUi("无法刷新：缺少API Key"));
            return;
        }
        
        console.log('[RefreshAudio] Config:', {
            modelId,
            effectiveBaseUrl,
            hasKey: !!effectiveApiKey,
            taskId: hasTaskId ? taskId : undefined,
            clipIds: clipIdsFromItem,
        });

        // 更新状态为刷新中
        setHistory(prev => prev.map(h => 
            h.id === item.id ? { ...h, status: 'generating' as const, progress: 0 } : h
        ));

        try {
            // 更新 apiService 配置
            apiService.updateConfig(effectiveBaseUrl, effectiveApiKey, apiConfigs);

            let songsData: any[] = [];
            let status = '';
            let progress = 0;
            let failReason = '';

            if (clipIdsFromItem.length > 0) {
                const feedResponse = await apiService.getMusicByClipIds(clipIdsFromItem, modelId);
                if (!feedResponse.success || !feedResponse.data) {
                    throw new Error(feedResponse.error || '查询 clip 失败');
                }
                const feedData = feedResponse.data;
                if (Array.isArray(feedData)) songsData = feedData;
                else if (Array.isArray(feedData.data)) songsData = feedData.data;
                status = 'complete';
                progress = 100;
            } else {
                const statusResponse = await apiService.getMusicTaskStatus(taskId, modelId);
                if (!statusResponse.success || !statusResponse.data) {
                    throw new Error(statusResponse.error || '查询任务状态失败');
                }
                const responseData = statusResponse.data as Record<string, unknown>;
                const taskData = (responseData.data ?? responseData) as Record<string, unknown>;
                status = String(taskData.status || '').toLowerCase();
                progress = parseInt(String(taskData.progress || '0').replace('%', ''), 10);
                songsData = Array.isArray(taskData.data) ? taskData.data : [];
                failReason = String(taskData.fail_reason || responseData.message || '');
            }

            console.log('[RefreshAudio] Status:', { status, progress, songsCount: songsData?.length });

            // 检查是否完成
            const isComplete =
                status === 'complete' ||
                status === 'completed' ||
                status === 'success' ||
                status === 'finished';
            
            if (isComplete && songsData && Array.isArray(songsData) && songsData.length > 0) {
                const {
                    getSunoSongAudioUrl,
                    isSunoStreamingAudioUrl,
                    resolveSunoSongDuration,
                    probeAudioDurationSeconds,
                } = await import('../utils/inputImageAudioStrip');
                let songs = songsData.filter((song: any) => {
                    const songStatus = String(song.status || song.state || '').toLowerCase();
                    const audioUrl = getSunoSongAudioUrl(song);
                    const hasAudio = Boolean(audioUrl || song.audio_url || song.audioUrl || song.video_url);
                    if (!hasAudio || isSunoStreamingAudioUrl(audioUrl)) return false;
                    return (
                        songStatus === 'complete' ||
                        songStatus === 'completed' ||
                        songStatus === 'success' ||
                        songStatus === 'finished'
                    );
                });
                if (songs.length === 0) {
                    songs = songsData.filter((song: any) => {
                        const songStatus = String(song.status || song.state || '').toLowerCase();
                        const audioUrl = getSunoSongAudioUrl(song);
                        const hasAudio = Boolean(audioUrl || song.audio_url || song.audioUrl || song.video_url);
                        const done =
                            !songStatus ||
                            songStatus === 'complete' ||
                            songStatus === 'completed' ||
                            songStatus === 'success' ||
                            songStatus === 'finished';
                        return hasAudio && done;
                    });
                }

                if (songs.length > 0) {
                    const firstSong = songs[0] as any;
                    const audioUrl = getSunoSongAudioUrl(firstSong);
                    const clipId = firstSong.id || firstSong.clip_id || firstSong.clipId;
                    const songTitle = firstSong.title || item.musicTitle;
                    let parsedDuration = resolveSunoSongDuration(firstSong);
                    if (audioUrl) {
                        const probed = await probeAudioDurationSeconds(audioUrl);
                        if (
                            probed &&
                            probed > 0 &&
                            (!parsedDuration || Math.abs(probed - parsedDuration) > 0.8)
                        ) {
                            parsedDuration = probed;
                        }
                    }
                    const songLyrics = firstSong.metadata?.prompt || firstSong.lyrics || item.lyrics;
                    const refreshedRemoteTaskId =
                        item.remoteTaskId ||
                        clipIdsFromItem.join(',') ||
                        (hasTaskId ? taskId : clipId);

                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'completed' as const, 
                            url: audioUrl,
                            audioUrl: audioUrl,
                            progress: 100,
                            clipId: clipId,
                            musicTitle: songTitle,
                            duration: parsedDuration,
                            lyrics: songLyrics,
                            remoteTaskId: refreshedRemoteTaskId,
                            _assetId: clipId || h._assetId,
                            _audioAssetId: clipId || (h as { _audioAssetId?: string })._audioAssetId,
                        } : h
                    ));
                    
                    const { isGlobalOssUploadEnabled } = await import('../utils/mediaHostingOss');
                    if (!isGlobalOssUploadEnabled()) {
                        ensureHistoryItemAssetsDownloaded({ 
                            url: audioUrl, 
                            audioUrl: audioUrl, 
                            type: 'audio',
                            _assetId: clipId,
                            _audioAssetId: clipId,
                        }, item.id);
                    }

                    // 如果有关联的节点，也更新节点状态
                    if (item.sourceNodeId) {
                        setNodes((prevNodes) => {
                            const sourceNode = prevNodes.find(n => n.id === item.sourceNodeId);
                            if (sourceNode && sourceNode.type === 'gen-music') {
                                return prevNodes.map((n): CanvasNode =>
                                    n.id === item.sourceNodeId ? {
                                        ...n,
                                        isGenerating: false,
                                        content: String(audioUrl || ''),
                                        settings: {
                                            ...n.settings,
                                            clipId: clipId,
                                            audioUrl: audioUrl,
                                            generatedLyrics: songLyrics,
                                            musicTitle: songTitle,
                                            duration: parsedDuration,
                                            _audioAssetId: clipId,
                                        }
                                    } : n
                                );
                            }
                            return prevNodes;
                        });
                    }
                } else {
                    // 任务完成但没有可用的音频
                    setHistory(prev => prev.map(h => 
                        h.id === item.id ? { 
                            ...h, 
                            status: 'failed' as const, 
                            errorMsg: '任务完成但未返回音频URL' 
                        } : h
                    ));
                }
            } else if (status === 'error' || status === 'failed') {
                // 任务失败
                const errorMsg = failReason || '音乐生成失败';
                setHistory(prev => prev.map(h => 
                    h.id === item.id ? { 
                        ...h, 
                        status: 'failed' as const, 
                        errorMsg
                    } : h
                ));
            } else {
                // 任务仍在进行中
                setHistory(prev => prev.map(h => 
                    h.id === item.id ? { 
                        ...h, 
                        status: 'generating' as const, 
                        progress: progress
                    } : h
                ));
            }
        } catch (error) {
            console.error('[RefreshAudio] Error:', error);
            setHistory(prev => prev.map(h => 
                h.id === item.id ? { 
                    ...h, 
                    status: 'failed' as const, 
                    errorMsg: String(error) 
                } : h
            ));
        }
    }, [globalApiKey, apiConfigs, setHistory, commitSetNodes, documentSession]);

    // 刷新 RH ComfyUI 任务状态（重新查询 RunningHub API 获取结果）
    const handleRefreshComfyTask = useCallback(async (item: HistoryItem) => {
        if (item.modelName !== 'RH ComfyUI' || !item.id) return;

        const apiKey = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.RH_API_KEY) || '' : '';
        if (!apiKey.trim()) {
            alert(tUi("无法刷新：请先在 RH Comfy 节点中配置 API Key"));
            return;
        }

        const taskIdStr = String(item.id);
        setHistory((prev) =>
            prev.map((h) => (String(h.id) === taskIdStr ? { ...h, status: 'generating' as const, progress: 0 } : h))
        );

        try {
            const useOverseas = item.rhUseOverseas ?? false;
            const result = await queryTaskOutputs({
                apiKey: apiKey.trim(),
                taskId: taskIdStr,
                useOverseas,
            });

            const rhItems = extractRhOutputItemsFromData(result.data);
            if (result.code === 0 && rhItems.length > 0) {
                const fileUrls = rhItems.map((d) => d.fileUrl).filter(Boolean);
                const primaryUrl = fileUrls[0] || '';
                const path = (primaryUrl || '').split('?')[0].toLowerCase();
                const isVideo = /\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(path);
                const isAudio = /\.(mp3|wav|ogg|m4a|aac|flac)(\?|$)/i.test(path);
                const outputType = isVideo ? ('video' as const) : isAudio ? ('audio' as const) : ('image' as const);

                setHistory((prev) =>
                    prev.map((h) =>
                        String(h.id) === taskIdStr
                            ? {
                                  ...h,
                                  type: outputType,
                                  url: primaryUrl,
                                  audioUrl: outputType === 'audio' ? primaryUrl : h.audioUrl,
                                  status: 'completed' as const,
                                  progress: 100,
                                  mjImages: fileUrls.length > 1 ? fileUrls : undefined,
                                  errorMsg: undefined,
                                  rhUseOverseas: h.rhUseOverseas,
                                  _assetId: taskIdStr, // 用于 restoreAssetsFromAssetStore 从 IndexedDB 恢复
                              }
                            : h
                    )
                );

                if (primaryUrl) {
                    ensureHistoryItemAssetsDownloaded(
                        { url: primaryUrl, type: outputType, audioUrl: outputType === 'audio' ? primaryUrl : undefined },
                        taskIdStr
                    );
                }
            } else if (result.code === 0 && rhItems.length === 0) {
                const st = await queryTaskStatus({
                    apiKey: apiKey.trim(),
                    taskId: taskIdStr,
                    useOverseas,
                });
                const raw = st.data;
                const u =
                    typeof raw === 'string'
                        ? raw.trim().toUpperCase()
                        : raw && typeof raw === 'object' && 'status' in (raw as object)
                          ? String((raw as { status?: string }).status ?? '')
                              .trim()
                              .toUpperCase()
                          : '';
                const terminalOk =
                    u === 'SUCCESS' ||
                    u === 'SUCCEEDED' ||
                    u === 'COMPLETED' ||
                    u === 'DONE' ||
                    u === 'FINISHED';
                setHistory((prev) =>
                    prev.map((h) =>
                        String(h.id) === taskIdStr
                            ? {
                                  ...h,
                                  status: 'failed' as const,
                                  progress: 0,
                                  errorMsg: terminalOk
                                      ? RH_COMFY_EMPTY_OUTPUT_MESSAGE
                                      : st.msg || result.msg || '暂无输出文件',
                              }
                            : h
                    )
                );
            } else if (result.code === 805) {
                const dataObj = result.data as { failedReason?: { exception_message?: string } } | undefined;
                const reason = dataObj?.failedReason ?? result.failedReason;
                const msg = reason?.exception_message || result.msg || '任务失败';
                setHistory((prev) =>
                    prev.map((h) =>
                        String(h.id) === taskIdStr ? { ...h, status: 'failed' as const, progress: 0, errorMsg: msg } : h
                    )
                );
            } else if (result.code === 804 || result.code === 813) {
                setHistory((prev) =>
                    prev.map((h) =>
                        String(h.id) === taskIdStr
                            ? { ...h, status: 'generating' as const, progress: result.code === 804 ? 50 : 10 }
                            : h
                    )
                );
            } else {
                setHistory((prev) =>
                    prev.map((h) =>
                        String(h.id) === taskIdStr
                            ? { ...h, status: 'failed' as const, progress: 0, errorMsg: result.msg || '查询失败' }
                            : h
                    )
                );
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : '刷新失败';
            setHistory((prev) =>
                prev.map((h) =>
                    String(h.id) === taskIdStr ? { ...h, status: 'failed' as const, progress: 0, errorMsg: msg } : h
                )
            );
        }
    }, [setHistory]);

    // 【新增】页面加载时自动刷新 RH ComfyUI 未完成/失败任务（解决「后端有记录，前端刷新还是失败」）
    const autoRefreshRhComfyOnMount = useCallback((initialHistory: HistoryItem[]) => {
        const apiKey = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.RH_API_KEY) || '' : '';
        if (!apiKey.trim()) return;

        const needsRefresh = initialHistory.filter(
            (h) =>
                h.modelName === 'RH ComfyUI' &&
                h.id &&
                (h.status === 'generating' || h.status === 'failed' || (h.status === 'completed' && (!h.url || !h.url.trim())))
        );
        if (needsRefresh.length === 0) return;

        needsRefresh.forEach((item, index) => {
            setTimeout(() => {
                handleRefreshComfyTask(item);
            }, index * 600);
        });
    }, [handleRefreshComfyTask]);

    // 刷新 Nano Banana 任务状态（优先从本地缓存获取，如果没有则从API获取）
    const handleRefreshNanoBanana = useCallback(async (item: HistoryItem) => {
        const { setNodes, updateNode } = captureRefreshCanvasWrites(commitSetNodes, documentSession);
        const dispatchPreviewGenerateFailed = (failed: HistoryItem) => {
            notifyPreviewGenerateFailed(updateNode, failed.targetPreviewId);
        };
        if (!item.remoteTaskId) {
            alert(tUi("无法刷新：缺少任务ID（remoteTaskId）\n\n该历史记录可能是旧版本生成的，请重新生成图片。"));
            return;
        }

        // 检查是否是走 /v1/images/tasks 的 Comfly 异步绘画任务（Nano Banana / Grok / GPT / Qwen / Flux）
        const modelName = item.modelName || '';
        const modelId = item.apiConfig?.modelId || item.modelName || 'nano-banana';
        const modelNameLower = modelName.toLowerCase();
        const soonMjV9 = item.type === 'image' && item.apiConfig?.soonRequestModel === SOON_MJ_V9_API_MODEL && isMidjourneyImageModel(modelId);
        const mjImage = !soonMjV9 && item.type === 'image' && !!item.mjMode && !!item.apiConfig?.soonChannelGroup && isMidjourneyImageModel(modelId);
        const isComflyImagesTasksModel =
            soonMjV9 ||
            mjImage ||
            Boolean(item.apiConfig?.customProtocol?.poll) ||
            modelNameLower.includes('nano banana') ||
            modelNameLower.includes('nano-banana') ||
            modelId.includes('nano-banana') ||
            modelId.includes('gemini-3.1-flash-image-preview') ||
            modelId.includes('gemini-3.1-flash-lite-image') ||
            isGrokImageModel(modelId) ||
            modelNameLower.includes('grok 4.1 image') ||
            modelNameLower.includes('grok 4.2 image') ||
            modelNameLower.includes('grok-imagine') ||
            modelNameLower.includes('grok-quality') ||
            modelNameLower.includes('grok imagine') ||
            modelNameLower.includes('grok quality') ||
            modelId.includes('gpt-image') ||
            modelNameLower.includes('gpt image') ||
            modelNameLower.includes('gpt-4o') ||
            modelId.includes('qwen-image-edit') ||
            modelNameLower.includes('qwen image') ||
            modelId.includes('flux-kontext') ||
            modelNameLower.includes('flux');
        
        if (!isComflyImagesTasksModel) {
            console.warn('[RefreshNanoBanana] 不是 /v1/images/tasks 绘画任务，跳过刷新');
            return;
        }

        // 【优先】先尝试从本地缓存获取图片
        try {
            const { assetStore } = await import('../utils/assetStore');
            await assetStore.init();
            
            // 尝试使用 item._assetId 或 item.id 从本地缓存获取
            const cacheCandidates = [item._assetId, item.id, item.remoteTaskId].filter(Boolean) as string[];
            let cachedUrl: string | null = null;
            
            for (const cacheId of cacheCandidates) {
                const url = await assetStore.getAssetUrl(cacheId);
                if (url) {
                    cachedUrl = url;
                    console.log('[RefreshNanoBanana] ✅ 从本地缓存获取到图片:', cacheId, url);
                    break;
                }
            }
            
            // 如果本地缓存有图片，直接使用
            if (cachedUrl) {
                const updatedItem: HistoryItem = {
                    ...item,
                    status: 'completed',
                    progress: 100,
                    url: cachedUrl,
                    _assetId: item._assetId || item.id, // 确保有 assetId
                };
                
                setHistory(prev => prev.map(h => h.id === item.id ? updatedItem : h));
                
                // 更新连接的预览节点
                if (setNodes && item.sourceNodeId) {
                    setNodes((prev: CanvasNode[]) => {
                        const connectedPreviewNodes = prev.filter(n => 
                            n.type === 'preview' && 
                            connections.some(c => c.from === item.sourceNodeId && c.to === n.id)
                        );
                        
                        if (connectedPreviewNodes.length > 0) {
                            return prev.map(n => {
                                const isConnected = connectedPreviewNodes.some(p => p.id === n.id);
                                if (isConnected) {
                                    return { 
                                        ...n, 
                                        content: cachedUrl, 
                                    };
                                }
                                return n;
                            });
                        }
                        return prev;
                    });
                }
                
                console.log('[RefreshNanoBanana] ✅ 使用本地缓存图片完成');
                return; // 成功从缓存获取，直接返回
            }
        } catch (cacheError) {
            console.warn('[RefreshNanoBanana] 从本地缓存获取失败，尝试从API获取:', cacheError);
        }

        // 如果本地缓存没有，从API获取
        // 尝试从apiConfig获取配置，如果没有则使用备用方案（modelId 已在上方声明）
        const config = apiConfigs.find(c => c.id === modelId || c.provider === item.modelName || c.modelName === modelId);
        const customProtocol = item.apiConfig?.customProtocol;
        const effectiveApiKey = item.apiConfig?.apiKey || config?.key || globalApiKey;
        if (isVolcArkOfficialBuiltinModel(modelId)) {
            await ensureBuiltinArkProxy();
        }
        const imageBaseUrl = resolveModelRequestBaseUrl(
            modelId,
            item.apiConfig?.baseUrl || config?.url || DEFAULT_BASE_URL,
        ).replace(/\/+$/, '');
        const effectiveBaseUrl = customProtocol ? imageBaseUrl : nanoBanana3ImageBaseUrl(modelId, imageBaseUrl);
        
        if (!effectiveApiKey && customProtocol?.auth !== 'none') {
            alert(tUi("无法刷新：缺少API Key"));
            return;
        }

        // 更新状态为刷新中
        setHistory(prev => prev.map(h => 
            h.id === item.id ? { ...h, status: 'generating' as const, progress: 0 } : h
        ));

        try {
            // Nano Banana 使用 /v1/images/tasks/{taskId} 端点查询任务状态
            const customPoll = customProtocol ? customMediaPollRequest(customProtocol, effectiveBaseUrl, effectiveApiKey, item.remoteTaskId, config?.requestHeaders) : undefined;
            const mjRoute = mjImage && !customProtocol
                ? mjImagineRoute(effectiveBaseUrl, item.mjMode || 'fast', effectiveApiKey, item.apiConfig?.soonChannelGroup)
                : undefined;
            const soonMjV9Headers = soonMjV9 && !customProtocol
                ? soonMjV9RequestHeaders(effectiveApiKey, item.apiConfig?.soonChannelGroup)
                : undefined;
            const pollUrl = customPoll?.url || (soonMjV9
                ? soonMjV9PollUrl(item.remoteTaskId, effectiveBaseUrl)
                : mjRoute
                    ? mjImaginePollUrl(mjRoute.root, item.remoteTaskId)
                    : `${effectiveBaseUrl}/v1/images/tasks/${encodeURIComponent(item.remoteTaskId)}`);
            
            const response = await fetchWithTauriProxy(pollUrl, customPoll?.options || {
                headers: { 'Authorization': `Bearer ${effectiveApiKey}`, ...(soonMjV9Headers || mjRoute?.headers) }
            });
            
            const responseText = await response.text();
            if (!response.ok || /^\s*</.test(responseText)) {
                const page = generationHtmlErrorMessage(responseText, response.status);
                if (page) throw new Error(page);
                if (!response.ok) throw new Error(`HTTP ${response.status}: ${responseText}`);
            }

            const rawResult = JSON.parse(responseText);
            const result = customProtocol ? await resolveCustomMediaPollResponse(rawResult, customProtocol, effectiveBaseUrl, effectiveApiKey, item.remoteTaskId, config?.requestHeaders) as typeof rawResult : rawResult;
            console.log('[RefreshNanoBanana] 查询结果:', result);

            const pollData = (result && typeof result === 'object')
                ? result as Record<string, unknown>
                : {};
            const status = parseStatus(pollData);
            const progressNum = parseProgress(pollData, 0);
            const isTerminalSuccess = isTerminalSuccessStatus(status);
            // 根级 code:"success" 只表示查询成功，sync-task / image-sync 在 NOT_START 时 data 仍为空
            const stillInFlight = !isTerminalSuccess && (
                isPollTaskPendingStatus(status) ||
                isPollResponseStillInFlight(pollData, status)
            );

            if (isTerminalSuccess && !stillInFlight) {
                // 提取图片URL
                let imageUrls: string[] = (mjRoute || soonMjV9) ? extractResultUrls(pollData, false, true, { quiet: true }) : [];
                
                // console.log('[RefreshNanoBanana] 开始提取图片URL，完整响应:', JSON.stringify(result, null, 2));
                
                // 方式1：data.data.data（嵌套格式，Nano Banana 常见格式）
                // 注意：result.data.data 可能是数组，数组中每个元素是对象，对象有 url 字段
                if (!imageUrls.length && result.data?.data) {
                    console.log('[RefreshNanoBanana] 找到 data.data，类型:', typeof result.data.data, '是否为数组:', Array.isArray(result.data.data));
                    
                    if (Array.isArray(result.data.data) && result.data.data.length > 0) {
                        console.log('[RefreshNanoBanana] data.data 是数组，长度:', result.data.data.length);
                        const extractedUrls = result.data.data.map((img: string | { url?: string }, index: number) => {
                            console.log(`[RefreshNanoBanana] 处理图片 ${index}:`, img, '类型:', typeof img);
                            if (typeof img === 'string') {
                                console.log(`[RefreshNanoBanana] 图片 ${index} 是字符串，直接返回`);
                                return img;
                            }
                            if (typeof img === 'object' && img !== null) {
                                const url = (img as { url?: string }).url || '';
                                console.log(`[RefreshNanoBanana] 图片 ${index} 是对象，提取的URL:`, url);
                                return url;
                            }
                            return '';
                        }).filter((url: string) => {
                            const isValid = Boolean(url && url.trim().length > 0);
                            if (!isValid) {
                                console.warn('[RefreshNanoBanana] 过滤掉无效URL:', url);
                            }
                            return isValid;
                        });
                        if (extractedUrls.length > 0) {
                            imageUrls = extractedUrls;
                            console.log('[RefreshNanoBanana] 方式1提取到的URLs:', imageUrls);
                        }
                    } else if (typeof result.data.data === 'object' && result.data.data !== null && !Array.isArray(result.data.data)) {
                        // 如果 data.data 是对象而不是数组，尝试直接提取 url
                        const url = (result.data.data as { url?: string }).url;
                        if (url) {
                            console.log('[RefreshNanoBanana] data.data 是对象，提取URL:', url);
                            imageUrls.push(url);
                        }
                    }
                }
                
                // 方式2：data.data.images（如果方式1没找到，继续尝试）
                if (imageUrls.length === 0 && result.data?.images && Array.isArray(result.data.images) && result.data.images.length > 0) {
                    const extractedUrls = result.data.images.map((img: string | { url?: string }) => {
                        if (typeof img === 'string') return img;
                        return img?.url || '';
                    }).filter(Boolean);
                    if (extractedUrls.length > 0) {
                        imageUrls = extractedUrls;
                        console.log('[RefreshNanoBanana] 方式2提取到的URLs:', imageUrls);
                    }
                }
                
                // 方式3：data.images（如果前面都没找到，继续尝试）
                if (imageUrls.length === 0 && result.images && Array.isArray(result.images) && result.images.length > 0) {
                    const extractedUrls = result.images.map((img: string | { url?: string }) => {
                        if (typeof img === 'string') return img;
                        return img?.url || '';
                    }).filter(Boolean);
                    if (extractedUrls.length > 0) {
                        imageUrls = extractedUrls;
                        console.log('[RefreshNanoBanana] 方式3提取到的URLs:', imageUrls);
                    }
                }
                
                // 方式4：data.data（标准格式，如果前面都没找到，继续尝试）
                if (imageUrls.length === 0 && result.data && Array.isArray(result.data) && result.data.length > 0) {
                    const extractedUrls = result.data.map((img: string | { url?: string }) => {
                        if (typeof img === 'string') return img;
                        return img?.url || '';
                    }).filter(Boolean);
                    if (extractedUrls.length > 0) {
                        imageUrls = extractedUrls;
                        console.log('[RefreshNanoBanana] 方式4提取到的URLs:', imageUrls);
                    }
                }
                
                // 方式4b：data.urls（Soon Midjourney-v9 等返回数组；data.url 仅首图）
                if (imageUrls.length === 0 && Array.isArray(result.data?.urls) && result.data.urls.length > 0) {
                    const extractedUrls = result.data.urls
                        .map((img: string | { url?: string }) => (typeof img === 'string' ? img.trim() : String(img?.url || '').trim()))
                        .filter(Boolean);
                    if (extractedUrls.length > 0) {
                        imageUrls = extractedUrls;
                        console.log('[RefreshNanoBanana] 方式4b提取到的URLs:', imageUrls);
                    }
                }

                // 方式5：单个URL（如果前面都没找到，继续尝试）
                if (imageUrls.length === 0 && result.data?.url) {
                    imageUrls = [result.data.url];
                    console.log('[RefreshNanoBanana] 方式5提取到的URL:', imageUrls);
                }
                
                // 调试日志：如果没找到URL，输出完整数据结构
                if (imageUrls.length === 0) {
                    console.error('[RefreshNanoBanana] 无法提取图片URL，完整响应结构:', JSON.stringify(result, null, 2));
                    console.error('[RefreshNanoBanana] result.data:', result.data);
                    console.error('[RefreshNanoBanana] result.data?.data:', result.data?.data);
                    if (result.data?.data && Array.isArray(result.data.data)) {
                        console.error('[RefreshNanoBanana] result.data.data[0]:', result.data.data[0]);
                        if (result.data.data[0]) {
                            console.error('[RefreshNanoBanana] result.data.data[0].url:', (result.data.data[0] as { url?: string }).url);
                        }
                    }
                } else {
                    console.log('[RefreshNanoBanana] ✅ 成功提取到URL:', imageUrls);
                }
                
                if (imageUrls.length > 0) {
                    // 【新增】将图片保存到本地缓存
                    try {
                        const { assetStore } = await import('../utils/assetStore');
                        await assetStore.init();
                        
                        const primaryUrl = imageUrls[0];
                        const assetId = item._assetId || item.id || item.remoteTaskId;
                        
                        if (assetId && primaryUrl) {
                            // 下载图片到本地缓存
                            await ensureHistoryItemAssetsDownloaded(
                                { url: primaryUrl, type: 'image' },
                                assetId
                            );
                            
                            // 尝试从本地缓存获取URL（优先使用本地缓存URL）
                            const cachedUrl = await assetStore.getAssetUrl(assetId);
                            const finalUrl = cachedUrl || primaryUrl;
                            
                            console.log('[RefreshNanoBanana] 图片已保存到本地缓存，assetId:', assetId);
                            console.log('[RefreshNanoBanana] 本地缓存URL:', cachedUrl);
                            console.log('[RefreshNanoBanana] 最终使用URL:', finalUrl);
                            
                            // 更新历史记录（使用本地缓存URL或原始URL）
                            const updatedItem: HistoryItem = {
                                ...item,
                                status: 'completed',
                                progress: 100,
                                url: finalUrl,
                                mjImages: imageUrls.length > 1 ? imageUrls : undefined,
                                _assetId: assetId, // 确保有 assetId，方便后续从缓存获取
                            };
                            
                            setHistory(prev => prev.map(h => h.id === item.id ? updatedItem : h));
                            
                            // 更新连接的预览节点
                            if (setNodes && item.sourceNodeId) {
                                setNodes((prev: CanvasNode[]) => {
                                    const connectedPreviewNodes = prev.filter(n => 
                                        n.type === 'preview' && 
                                        connections.some(c => c.from === item.sourceNodeId && c.to === n.id)
                                    );
                                    
                                    if (connectedPreviewNodes.length > 0) {
                                        return prev.map(n => {
                                            const isConnected = connectedPreviewNodes.some(p => p.id === n.id);
                                            if (isConnected) {
                                                return { 
                                                    ...n, 
                                                    content: finalUrl, 
                                                    previewMjImages: imageUrls.length > 1 ? imageUrls : undefined 
                                                };
                                            }
                                            return n;
                                        });
                                    }
                                    return prev;
                                });
                            }
                            
                            console.log('[RefreshNanoBanana] ✅ 刷新成功，使用本地缓存图片:', finalUrl);
                        } else {
                            // 如果没有 assetId，直接使用原始URL
                            const updatedItem: HistoryItem = {
                                ...item,
                                status: 'completed',
                                progress: 100,
                                url: primaryUrl,
                                mjImages: imageUrls.length > 1 ? imageUrls : undefined,
                            };
                            
                            setHistory(prev => prev.map(h => h.id === item.id ? updatedItem : h));
                            console.log('[RefreshNanoBanana] ✅ 刷新成功，图片URL:', primaryUrl);
                        }
                    } catch (cacheError) {
                        console.warn('[RefreshNanoBanana] 保存到本地缓存失败，使用原始URL:', cacheError);
                        // 降级：直接使用原始URL
                        const updatedItem: HistoryItem = {
                            ...item,
                            status: 'completed',
                            progress: 100,
                            url: imageUrls[0],
                            mjImages: imageUrls.length > 1 ? imageUrls : undefined,
                        };
                        
                        setHistory(prev => prev.map(h => h.id === item.id ? updatedItem : h));
                        console.log('[RefreshNanoBanana] ✅ 刷新成功（使用原始URL）:', imageUrls[0]);
                    }
                } else {
                    // 网关可能先回 SUCCESS / code:success，图片 URL 尚未写入；保持生成中，勿标失败
                    console.warn('[RefreshNanoBanana] 任务已成功但尚未返回图片URL，保持生成中:', JSON.stringify(result, null, 2));
                    setHistory(prev => prev.map(h =>
                        h.id === item.id ? { ...h, status: 'generating' as const, progress: progressNum } : h
                    ));
                }
            } else if (
                isPollTaskFailed(pollData) ||
                isPollTaskTerminalFailureStatus(status)
            ) {
                const errorMsg =
                    parseErrorMessage(result as Record<string, unknown>, status || 'FAILED') ||
                    result.error ||
                    result.message ||
                    result.fail_reason ||
                    result.data?.fail_reason ||
                    '生成失败';
                dispatchPreviewGenerateFailed(item);
                setHistory(prev => prev.map(h => 
                    h.id === item.id ? { ...h, status: 'failed' as const, errorMsg } : h
                ));
                console.error('[RefreshNanoBanana] 任务失败:', errorMsg);
            } else {
                // 还在处理中，更新进度
                setHistory(prev => prev.map(h => 
                    h.id === item.id ? { ...h, status: 'generating' as const, progress: progressNum } : h
                ));
                console.log('[RefreshNanoBanana] 任务处理中，进度:', progressNum);
            }
        } catch (error) {
            console.error('[RefreshNanoBanana] 刷新失败:', error);
            if (isGenerationSessionAlive(String(item.id))) {
                console.warn('[RefreshNanoBanana] 生成会话仍在进行，忽略刷新异常以免覆盖状态');
                return;
            }
            dispatchPreviewGenerateFailed(item);
            setHistory(prev => prev.map(h => 
                h.id === item.id ? { 
                    ...h, 
                    status: 'failed' as const, 
                    errorMsg: error instanceof Error ? error.message : '刷新失败' 
                } : h
            ));
        }
    }, [apiConfigs, globalApiKey, setHistory, commitSetNodes, connections, documentSession]);

    const autoRefreshInFlightImageTasksOnMount = useCallback((initialHistory: HistoryItem[]) => {
        const needsRefresh = initialHistory.filter((h) => {
            if (h.listingSuite || h.studioTool === 'character-parts' || h.status !== 'generating' || !h.remoteTaskId) return false;
            if (isGenerationSessionAlive(String(h.id))) return false;
            const modelId = String(h.apiConfig?.modelId || h.modelName || '').toLowerCase();
            const modelName = String(h.modelName || '').toLowerCase();
            return (
                (h.type === 'image' && h.apiConfig?.soonRequestModel === SOON_MJ_V9_API_MODEL && isMidjourneyImageModel(modelId)) ||
                (h.type === 'image' && !!h.mjMode && !!h.apiConfig?.soonChannelGroup && isMidjourneyImageModel(modelId)) ||
                (h.type === 'image' && Boolean(h.apiConfig?.customProtocol?.poll)) ||
                modelId.includes('gpt-image') ||
                modelName.includes('gpt image') ||
                modelName.includes('gpt-4o') ||
                modelId.includes('nano-banana') ||
                modelName.includes('nano banana') ||
                modelId.includes('grok') ||
                modelName.includes('grok') ||
                modelId.includes('qwen-image-edit') ||
                modelId.includes('flux-kontext')
            );
        });
        if (needsRefresh.length === 0) return;
        needsRefresh.forEach((item, index) => {
            setTimeout(() => {
                void handleRefreshNanoBanana(item);
            }, index * 400);
        });
    }, [handleRefreshNanoBanana]);

    const handleRefresh3d = useCallback(async (item: HistoryItem) => {
        const { setNodes } = captureRefreshCanvasWrites(commitSetNodes, documentSession);
        const { recoverThreeDFalHistoryItem } = await import('../features/threeD/refreshHunyuan3dFalHistory');
        let recovered = recoverThreeDFalHistoryItem(item);
        setNodes((prev) => {
            const source = item.sourceNodeId
                ? prev.find((n) => n.id === item.sourceNodeId)
                : prev.find((n) => n.type === 'gen-3d' && n.settings?.threeDFalRequestId);
            recovered = recoverThreeDFalHistoryItem(item, source?.settings);
            if (!item.sourceNodeId && !source) return prev;
            const targetId = item.sourceNodeId || source?.id;
            return prev.map((n) =>
                n.id === targetId && n.type === 'gen-3d'
                    ? { ...n, isGenerating: true, errorMsg: '' }
                    : n,
            );
        });
        const requestId = String(recovered.remoteTaskId || '').trim();
        const modelId = String(recovered.apiConfig?.modelId || item.modelName || '').trim();
        const jimeng3D = modelId.startsWith('jimeng-cli-3d-') || requestId.startsWith('canvas-generation:model3d:');
        const config = apiConfigs.find((c) => c.id === modelId);
        const effectiveApiKey =
            resolveModelConfigApiKey(config, globalApiKey) || String(recovered.apiConfig?.apiKey || '').trim();
        const effectiveBaseUrl = String(config?.url || recovered.apiConfig?.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
        if (!jimeng3D && !effectiveApiKey) {
            if (item.sourceNodeId) {
                setNodes((prev) =>
                    prev.map((n) =>
                        n.id === item.sourceNodeId && n.type === 'gen-3d'
                            ? { ...n, isGenerating: false }
                            : n,
                    ),
                );
            }
            alert(tUi("无法刷新：缺少 API Key"));
            return;
        }

        setHistory((prev) =>
            prev.map((h) =>
                h.id === item.id
                    ? {
                          ...h,
                          status: 'generating' as const,
                          progress: 12,
                          errorMsg: '',
                          remoteTaskId: requestId,
                          falModelPath: recovered.falModelPath || h.falModelPath,
                          apiConfig: recovered.apiConfig || h.apiConfig,
                      }
                    : h,
            ),
        );

        try {
            const { refreshHunyuan3dFalHistory } = await import('../features/threeD/refreshHunyuan3dFalHistory');
            const { applyThreeDGenerationResult } = await import('../features/threeD/threeDModel');
            const meta = jimeng3D
                ? await (await import('../services/jimengCliGeneration')).refreshJimeng3D(requestId, recovered.prompt || '')
                : await refreshHunyuan3dFalHistory(recovered, { apiKey: effectiveApiKey, baseUrl: effectiveBaseUrl });
            setHistory((prev) =>
                prev.map((h) =>
                    h.id === item.id
                        ? {
                              ...h,
                              status: 'completed' as const,
                              progress: 100,
                              url: meta.source_url || '',
                              originalUrl: meta.source_url || '',
                              thumbnailUrl: meta.src_thumbnail_url || meta.rendered_image_url || '',
                              ...(meta.source_asset_id ? { _assetId: meta.source_asset_id } : {}),
                              threeDFormat: meta.source_format || 'glb',
                              threeDFiles: meta.lod_assets?.map((asset) => ({
                                  format: asset.format,
                                  url: asset.url,
                                  fileName: asset.level,
                              })),
                              remoteTaskId: requestId,
                              falModelPath: recovered.falModelPath || h.falModelPath,
                              errorMsg: '',
                          }
                        : h,
                ),
            );
            if (item.sourceNodeId) {
                setNodes((prev) =>
                    prev.map((n) =>
                        n.id === item.sourceNodeId && n.type === 'gen-3d'
                            ? {
                                  ...n,
                                  content: meta.rendered_image_url || meta.src_thumbnail_url || n.content,
                                  thumbnailUrl: meta.src_thumbnail_url || meta.rendered_image_url || n.thumbnailUrl,
                                  isGenerating: false,
                                  errorMsg: '',
                                  settings: applyThreeDGenerationResult(n.settings, meta),
                              }
                            : n,
                    ),
                );
            }
            void import('../features/threeD/threeDOss').then(({ persistThreeDAssetsToOss }) =>
                persistThreeDAssetsToOss(meta, `3d-${item.id}`).then((oss) => {
                    if (!oss) return;
                    setHistory((prev) =>
                        prev.map((h) =>
                            h.id === item.id
                                ? {
                                      ...h,
                                      url: oss.modelUrl || h.url,
                                      originalUrl: oss.modelUrl || h.originalUrl,
                                      thumbnailUrl: oss.displayUrl,
                                      _ossThumbnailUrl: oss.displayUrl,
                                      _ossRemoteUrl: oss.remoteThumbUrl || oss.displayUrl,
                                      ossUploaded: true,
                                      _globalOssUrlOnly: true,
                                  }
                                : h,
                        ),
                    );
                    if (!item.sourceNodeId) return;
                    setNodes((prev) =>
                        prev.map((n) =>
                            n.id === item.sourceNodeId && n.type === 'gen-3d'
                                ? {
                                      ...n,
                                      content: oss.displayUrl || n.content,
                                      thumbnailUrl: oss.displayUrl || n.thumbnailUrl,
                                      settings: {
                                          ...applyThreeDGenerationResult(n.settings, oss.meta),
                                          _ossThumbnailUrl: oss.displayUrl,
                                          _ossRemoteUrl: oss.remoteThumbUrl || oss.displayUrl,
                                          _ossModelUrl: oss.modelUrl,
                                          _ossUrlOnlyMode: true,
                                      },
                                  }
                                : n,
                        ),
                    );
                }),
            );
        } catch (err) {
            const message = err instanceof Error ? err.message : '3D 刷新失败';
            setHistory((prev) =>
                prev.map((h) =>
                    h.id === item.id ? { ...h, status: 'failed' as const, progress: 0, errorMsg: message } : h,
                ),
            );
            if (item.sourceNodeId) {
                setNodes((prev) =>
                    prev.map((n) =>
                        n.id === item.sourceNodeId && n.type === 'gen-3d'
                            ? { ...n, isGenerating: false, errorMsg: message }
                            : n,
                    ),
                );
            }
        }
    }, [apiConfigs, commitSetNodes, documentSession, globalApiKey, setHistory]);

    const handleRefreshFalImage = useCallback(async (item: HistoryItem) => {
        const { setNodes } = captureRefreshCanvasWrites(commitSetNodes, documentSession);
        const { recoverFalImageHistoryItem, refreshFalImageHistory } = await import('../features/image/refreshFalImageHistory');
        let recovered = recoverFalImageHistoryItem(item);
        setNodes((prev) => {
            const source = item.sourceNodeId
                ? prev.find((n) => n.id === item.sourceNodeId)
                : prev.find((n) => n.settings?.falImageRequestId);
            recovered = recoverFalImageHistoryItem(item, source?.settings);
            if (!item.sourceNodeId && !source) return prev;
            const targetId = item.sourceNodeId || source?.id;
            return prev.map((n) =>
                n.id === targetId
                    ? { ...n, isGenerating: true, errorMsg: '' }
                    : n,
            );
        });
        const requestId = String(recovered.remoteTaskId || '').trim();
        const modelId = String(recovered.apiConfig?.modelId || item.modelName || '').trim();
        const config = apiConfigs.find((c) => c.id === modelId || c.provider === item.modelName);
        const effectiveApiKey =
            String(recovered.apiConfig?.apiKey || '').trim() || resolveModelConfigApiKey(config, globalApiKey);
        const effectiveBaseUrl = String(recovered.apiConfig?.baseUrl || config?.url || DEFAULT_BASE_URL).replace(/\/+$/, '');
        if (!effectiveApiKey) {
            if (item.sourceNodeId) {
                setNodes((prev) =>
                    prev.map((n) =>
                        n.id === item.sourceNodeId ? { ...n, isGenerating: false } : n,
                    ),
                );
            }
            alert(tUi("无法刷新：缺少 API Key"));
            return;
        }

        setHistory((prev) =>
            prev.map((h) =>
                h.id === item.id
                    ? {
                          ...h,
                          status: 'generating' as const,
                          progress: 12,
                          errorMsg: '',
                          remoteTaskId: requestId,
                          falModelPath: recovered.falModelPath || h.falModelPath,
                          apiConfig: recovered.apiConfig || h.apiConfig,
                      }
                    : h,
            ),
        );

        try {
            const refreshed = await refreshFalImageHistory(recovered, {
                apiKey: effectiveApiKey,
                baseUrl: effectiveBaseUrl,
            });
            const imageUrls = refreshed.urls;
            const primaryUrl = imageUrls[0] || '';
            if (!primaryUrl) throw new Error('任务仍在处理，请稍后再刷新');
            setHistory((prev) =>
                prev.map((h) =>
                    h.id === item.id
                        ? {
                              ...h,
                              status: 'completed' as const,
                              progress: 100,
                              url: primaryUrl,
                              mjImages: imageUrls.length > 1 ? imageUrls : h.mjImages,
                              remoteTaskId: refreshed.requestId || requestId,
                              falModelPath: refreshed.falModelPath || recovered.falModelPath || h.falModelPath,
                              errorMsg: '',
                          }
                        : h,
                ),
            );
            if (item.sourceNodeId) {
                setNodes((prev) =>
                    prev.map((n) => {
                        if (n.id === item.sourceNodeId) {
                            return {
                                ...n,
                                content: primaryUrl,
                                isGenerating: false,
                                errorMsg: '',
                                settings: { ...n.settings, isGenerating: false, progress: 100, error: null, errorMsg: '' },
                            };
                        }
                        if (
                            n.type === 'preview' &&
                            connections.some((c) => c.from === item.sourceNodeId && c.to === n.id)
                        ) {
                            return {
                                ...n,
                                content: primaryUrl,
                                previewMjImages: imageUrls.length > 1 ? imageUrls : n.previewMjImages,
                            };
                        }
                        return n;
                    }),
                );
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Fal 图片刷新失败';
            setHistory((prev) =>
                prev.map((h) =>
                    h.id === item.id ? { ...h, status: 'failed' as const, progress: 0, errorMsg: message } : h,
                ),
            );
            if (item.sourceNodeId) {
                setNodes((prev) =>
                    prev.map((n) =>
                        n.id === item.sourceNodeId ? { ...n, isGenerating: false, errorMsg: message } : n,
                    ),
                );
            }
        }
    }, [apiConfigs, commitSetNodes, connections, documentSession, globalApiKey, setHistory]);

    return {
        handleRefreshVideo,
        handleRefreshAudio,
        handleRefresh3d,
        handleRefreshFalImage,
        handleRefreshComfyTask,
        handleRefreshNanoBanana,
        autoRefreshRhComfyOnMount,
        autoRefreshInFlightImageTasksOnMount,
    };
}
