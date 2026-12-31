import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, Download, Eye, EyeOff, FileStack, Layers2, Loader2, RefreshCw, ScanLine, Scissors, Send, Sparkles } from 'lucide-react';
import type { CanvasNode, HistoryItem } from '../../types';
import type { ApiConfig } from '../../config/api.types';
import { tUi, useUiLanguage } from '../../i18n/uiLanguage';
import { apiConfigManager } from '../../config';
import type { EditImageRunner } from '../../app/generation/editImage/editImageExecution';
import { useStudioContentTheme } from '../../app/studioShell/studioContentTheme';
import StudioMotionAssetPicker from '../../app/studioShell/StudioMotionAssetPicker';
import { ChatModelDropdown, type ChatModelDropdownActive } from '../../components/UI/ChatModelDropdown';
import { NodeParamDropdown } from '../../components/UI/NodeParamDropdown';
import { PlatformGroupPicker } from '../../components/UI/PlatformGroupPicker';
import { resolveEditImageDefaultModelId } from '../../components/nodes/inputImage/utils/inputImageEditImageHelpers';
import { buildEditImageConfigList } from '../../utils/paintToolModelIds';
import { withToolVisionChatModels } from '../../utils/toolVisionModels';
import { PLATFORM_GROUP_AUTO, shouldShowGatewayKeyPicker } from '../../utils/platformGroupTokens';
import { useOpenRouterSendPlatform } from '../../hooks/usePlatformGroupTokens';
import { teachingDraftKey, teachingTag } from '../../utils/teachingMode';
import { createHistoryTimeFields } from '../../utils/historySort';
import { beginLiveGenerationPoll, endLiveGenerationPoll } from '../../hooks/useGeneration/generationTaskLifecycle';
import { flushDiskLocalStorage } from '../../utils/cacheDirLocalStorage';
import { registerCacheDirectorySaver } from '../../utils/cacheDirectorySwitch';
import { CACHE_DIRECTORY_READY_EVENT } from '../../utils/nodeCustomization';
import { isStorageTransactionActive } from '../../utils/cacheStorageGuard';
import { downloadBlobToUserFolder } from '../../utils/lightboxDownload';
import { sanitizeGenerationApiErrorMessage } from '../../utils/apiGenerationErrorMessage';
import type { RepairMedia } from '../cutoutRepair/cutoutRepair';
import { repairBlob, repairCanvas, loadRepairBlob, loadRepairImage, saveRepairMedia } from '../cutoutRepair/repairMedia';
import { storeMatteMedia } from '../imageMatte/imageMatteRuntime';
import { MAX_PART_PIXELS, PART_PRESETS, REMAINDER, hasPartArea, mergePartGroups, partGroups, type Bounds, type CharacterPart, type PartGroup, type PartPreset } from './characterParts';
import { analyzeParts, cutPartImages, exportParts, extractPartWithModel, fillPart, fitPartImages, partFillBlob, partImage, partReference, planStyleAndPartPrompts, refinePartWithVision, runWithConcurrency, type PartImage, type StyleDirectorPlan } from './characterPartsRuntime';
import { findOccludingPartNames } from './spinePartRules';
import { isNanoBanana3OfficialModel } from '../../config/googleOfficialModels';
import { isNanoBanana3FalModel } from '../../utils/nanoBanana3Fal';
import type { IterativeSplitChannel } from '../../services/iterativeLayerSplit';
import { completeLayerGap, editSingleCharacterLayer, splitCharacterOnce } from './characterNb3Split';
import {
    DEFAULT_LIVE2D_OPTIONS,
    decomposeLive2dSheetsToLayers,
    normalizeCharacterToFrontMaster,
    partsFromLive2dLayers,
    planLive2dBlueprint,
    registerLive2dSheets,
    runLive2dFineDecomposition,
    type Live2dBlueprint,
    type Live2dSheetSlot,
    type Live2dSplitOptions,
} from './characterLive2dSplit';
import type { RgbaImage } from './live2dMicroSplit';
import { resplitLayer, type LayerChatTurn } from './characterLayerChat';
import { conversationMediaModels } from '../../utils/chatAgentGenPrefs';
import { ITERATIVE_SPLIT_ROUNDS_DEFAULT } from '../../utils/layerSplitReview';
import { CharacterPartsStage, PartThumbnail, type PartsView } from './CharacterPartsStage';
import '../eightDirections/eightDirections.css';
import '../../app/studioShell/studioMotionControl.css';
import './characterParts.css';

type SplitMode = 'live2d' | 'nb3' | 'nb3-google' | 'flow' | 'analyze';
const SPLIT_MODES: readonly { id: SplitMode; label: string; hint: string }[] = [
    { id: 'live2d', label: 'Live2D 精细拆件（角色全套分层）', hint: '支持任意单张角色图直接拆：像素锁定提取并补全遮挡，自动微拆 7 层果冻眼、AIUEO 口腔与左右件，Live2D 与游戏均可用' },
    { id: 'nb3-google', label: 'Nano Banana 3 按原图拆 · Google', hint: '直连 Google 官方 gemini-nano-banana-3 按原图整图拆一次（原生透明 PNG），拆完选中图层用对话继续拆' },
    { id: 'nb3', label: 'Nano Banana 3 按原图拆 · Fal', hint: '首次按原图整图拆一次，不加约束；拆完在 3D 分层视角里选中图层，用对话描述怎么继续拆' },
    { id: 'flow', label: 'Nano Banana 3 按原图拆 · Flow', hint: '同上，使用内置浏览器已登录的 Flow 项目拆层，无需 API Key' },
    { id: 'analyze', label: '先识别部件再拆（Spine 轮廓）', hint: '看图模型先画部件轮廓，再本地裁切或逐件精拆' },
];
type Draft = {
    source?: RepairMedia; name: string; instruction: string; preset: PartPreset; jointOverlap: boolean;
    chatId: string; imageId: string; chatGroup: string; imageGroup: string;
    splitMode: SplitMode; splitRounds: number; gaps: Record<string, string>;
    live2dOptions: Live2dSplitOptions;
    live2dBlueprint: Live2dBlueprint | null;
    live2dSheets: Record<string, RepairMedia>;
    /** 单图层对话式二次拆分的对话记录，按部件 id 保存；拆出的子部件继承父部件的记录。 */
    chats: Record<string, LayerChatTurn[]>;
    autoFill: boolean; parts: CharacterPart[]; groups: PartGroup[]; ready: boolean; remainder: boolean; fills: Record<string, RepairMedia & { method?: 'edge' | 'model' | 'extract'; bounds?: Bounds }>;
};
const draftKey = () => teachingDraftKey('qiaodoumayi_character_parts_v1');
const fresh = (): Draft => ({ name: '', instruction: '', preset: 'auto', jointOverlap: true, chatId: '', imageId: '', chatGroup: PLATFORM_GROUP_AUTO, imageGroup: PLATFORM_GROUP_AUTO,
    autoFill: false, parts: [], groups: [], ready: false, remainder: false, fills: {}, splitMode: 'live2d', splitRounds: ITERATIVE_SPLIT_ROUNDS_DEFAULT, gaps: {}, chats: {},
    live2dOptions: { ...DEFAULT_LIVE2D_OPTIONS }, live2dBlueprint: null, live2dSheets: {} });
function loadDraft(): Draft {
    try {
        const d = JSON.parse(localStorage.getItem(draftKey()) || 'null');
        if (d && Array.isArray(d.parts) && Array.isArray(d.groups)) {
            return {
                ...fresh(),
                ...d,
                live2dOptions: { ...DEFAULT_LIVE2D_OPTIONS, ...(d.live2dOptions || {}) },
                live2dBlueprint: d.live2dBlueprint || null,
                live2dSheets: d.live2dSheets || {},
            };
        }
    }
    catch { /* No saved draft. */ }
    return fresh();
}
const readable = (e: unknown) => sanitizeGenerationApiErrorMessage(e instanceof Error ? e.message : String(e));

export default function CharacterPartsWorkspace({ host, apiConfigs, runEditImage, history, setHistory, getCanvasNodes, onBack }: {
    host: HTMLElement | null; apiConfigs: ApiConfig[]; runEditImage: EditImageRunner; history: HistoryItem[];
    setHistory: Dispatch<SetStateAction<HistoryItem[]>>; getCanvasNodes: () => CanvasNode[]; onBack: () => void;
}) {
    useUiLanguage();
    const { isDark } = useStudioContentTheme();
    const [draft, setDraft] = useState(loadDraft), current = useRef(draft);
    const [artwork, setArtwork] = useState<{ canvas: HTMLCanvasElement; blob: Blob } | null>(null), [images, setImages] = useState<PartImage[]>([]);
    const source = artwork?.canvas ?? null;
    const [selected, setSelected] = useState(''), [mergeInto, setMergeInto] = useState(''), [view, setView] = useState<PartsView>('source');
    const [editing, setEditing] = useState(false), [chatInput, setChatInput] = useState(''), [layerEditInput, setLayerEditInput] = useState('');
    const [busy, setBusy] = useState(''), [notice, setNotice] = useState(''), [errors, setErrors] = useState<Record<string, string>>({});
    const [picker, setPicker] = useState(false), [dropdown, setDropdown] = useState<ChatModelDropdownActive>(null), [revision, setRevision] = useState(0);
    const fileInput = useRef<HTMLInputElement>(null), job = useRef<AbortController | null>(null), alive = useRef(false);
    useOpenRouterSendPlatform();
    const chats = useMemo(() => withToolVisionChatModels(
        apiConfigManager.getConfigsByType('Chat').filter(c => c.enabled !== false && c.chatCapabilities?.images !== false),
        [draft.chatId],
        { requireImages: true },
    ), [revision, draft.chatId]);
    const models = useMemo(() => conversationMediaModels(buildEditImageConfigList(apiConfigs), 'image'), [apiConfigs, revision]);
    const chat = chats.find(c => c.id === draft.chatId) || (!draft.chatId ? chats.find(c => c.chatCapabilities?.images) || chats[0] : undefined);
    const model = models.find(c => c.id === (draft.imageId || resolveEditImageDefaultModelId(models)));
    const group = draft.groups.find(g => g.id === selected), entry = images.find(im => im.cut.id === selected);
    const enabled = draft.groups.filter(g => g.enabled);
    const gapIds = enabled.map(g => g.id).filter(id => Boolean(draft.gaps?.[id]));
    const failedImages = images.filter(im => im.cut.id !== REMAINDER && Boolean(errors[im.cut.id]));
    const pending = images.filter(im => im.cut.id !== REMAINDER && ((im.cut.missing > 0 && !im.filled) || Boolean(errors[im.cut.id])));
    const unfilledEnabled = enabled.filter(g => !draft.fills[g.id] || Boolean(errors[g.id]));
    const ready = draft.ready && images.length > 0;
    function update(patch: Partial<Draft>) { current.current = { ...current.current, ...patch }; setDraft(current.current); }
    function select(id: string) { setSelected(id); setMergeInto(''); setEditing(false); }
    function resetWorkspace(d: Draft) {
        current.current = d; setDraft(d); setArtwork(null); setImages([]);
        select(''); setView('source'); setErrors({}); setNotice('');
    }
    function editShape(next: CharacterPart, geometryUnchanged = false) {
        if (job.current || !editing || ready) return;
        const previous = current.current.parts.find(p => p.id === next.id);
        if (!previous || previous === next) return;
        if (!hasPartArea(next.polygon)) { setNotice('轮廓需要围住有效面积，请调整控制点。'); return; }
        update({ parts: current.current.parts.map(p => p.id === next.id ? next : p), ...(!geometryUnchanged && previous.polygon !== next.polygon ? { fills: {} } : {}) });
    }
    function changeGroup(id: string, patch: Partial<PartGroup>) {
        if (job.current) return;
        // NB3 直接拆的图层就是成品，勾选部件时不能清空。
        update({ groups: current.current.groups.map(g => g.id === id ? { ...g, ...patch } : g), ...(patch.enabled !== undefined && current.current.splitMode === 'analyze' ? { fills: {} } : {}) });
    }
    async function action(label: string, work: (signal: AbortSignal) => Promise<void>) {
        if (job.current) return;
        if (isStorageTransactionActive()) { setNotice('正在切换存储位置，请稍后再试。'); return; }
        const controller = new AbortController(); job.current = controller; setBusy(label); setNotice(''); setDropdown(null);
        try { await work(controller.signal); }
        catch (e) { if (alive.current && job.current === controller) setNotice(controller.signal.aborted ? '已停止，已完成的部件已保留。' : readable(e)); }
        finally { if (job.current === controller) { job.current = null; if (alive.current) setBusy(''); } }
    }
    async function build(d: Draft, src: HTMLCanvasElement, signal: AbortSignal) {
        const fills = d.fills, failed: Record<string, string> = {};
        const enabledGroups = d.groups.filter(g => g.enabled);
        const allExtracted = enabledGroups.length > 0 && enabledGroups.every(g => fills[g.id]?.method === 'extract' && fills[g.id]?.bounds);
        const result: PartImage[] = [];
        if (allExtracted) {
            for (const g of enabledGroups) {
                signal.throwIfAborted();
                const saved = fills[g.id]!;
                const b = saved.bounds!;
                const canvas = await loadRepairImage(saved);
                signal.throwIfAborted();
                const rgba = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
                const cut = { id: g.id, x: b.x, y: b.y, width: canvas.width, height: canvas.height, rgba, hidden: new Uint8Array(canvas.width * canvas.height), missing: 0 };
                result.push(await partImage(cut, canvas, b, 'extract'));
            }
        } else {
            const legacyFills = Object.keys(d.fills).filter(id => !d.fills[id].bounds && d.fills[id].method !== 'extract');
            const cuts = await cutPartImages(src, d.parts, d.groups, signal, legacyFills, d.jointOverlap);
            for (const cut of cuts) {
                signal.throwIfAborted();
                let image: PartImage | undefined;
                if (fills[cut.id]) {
                    try { image = await partImage(cut, await loadRepairImage(fills[cut.id]), fills[cut.id].bounds ?? cut.legacy, fills[cut.id].method); }
                    catch (e) { failed[cut.id] = readable(e); }
                }
                result.push(image || await partImage(cut));
            }
        }
        signal.throwIfAborted();
        setImages(result); setErrors(failed); update({ ready: true }); setView('assembled');
        const active = d.groups.find(g => g.enabled && g.id === selected) || d.groups.filter(g => g.enabled).at(-1);
        select(active?.id || '');
        if (Object.keys(failed).length) setNotice('部分已存补图读取失败，原始切片已恢复，可在清单里单独重补。');
        return result;
    }
    useEffect(() => {
        alive.current = true;
        function restore() {
            const d = loadDraft(); resetWorkspace(d);
            if (d.source) void action('正在恢复角色原图…', async signal => {
                const blob = await loadRepairBlob(d.source!), src = await loadRepairImage(blob);
                signal.throwIfAborted(); setArtwork({ canvas: src, blob }); select(d.groups.at(-1)?.id || '');
                if (d.ready) await build(d, src, signal);
            });
        }
        restore();
        const refresh = () => setRevision(r => r + 1);
        const unsubscribe = apiConfigManager.subscribe(refresh);
        const save = registerCacheDirectorySaver(async () => {
            if (job.current) throw new Error('角色拆件正在处理，请完成后再切换存储位置。');
            localStorage.setItem(draftKey(), JSON.stringify(current.current));
        });
        window.addEventListener(CACHE_DIRECTORY_READY_EVENT, restore);
        return () => { alive.current = false; job.current?.abort(); job.current = null; save(); unsubscribe();
            window.removeEventListener(CACHE_DIRECTORY_READY_EVENT, restore); };
    }, []);
    useEffect(() => { try { localStorage.setItem(draftKey(), JSON.stringify(current.current)); } catch { setNotice('草稿保存失败，请导出当前部件。'); } }, [draft]);
    useEffect(() => { if (!host) { setPicker(false); setDropdown(null); } }, [host]);

    const clearDraft = () => void action('清空本次拆件', async signal => {
        const key = draftKey(), previous = current.current;
        const { chatId, imageId, chatGroup, imageGroup, autoFill, preset, jointOverlap, splitMode, splitRounds, live2dOptions } = previous;
        const next = { ...fresh(), chatId, imageId, chatGroup, imageGroup, autoFill, preset, jointOverlap, splitMode, splitRounds, live2dOptions };
        try {
            localStorage.setItem(key, JSON.stringify(next));
            await flushDiskLocalStorage(key);
            if (!alive.current) return;
            signal.throwIfAborted();
        } catch {
            localStorage.setItem(key, JSON.stringify(previous));
            throw new Error('本次拆件清空失败，请重试。');
        }
        resetWorkspace(next);
    });

    function importFile(file: File) {
        setPicker(false);
        void action('正在导入立绘…', async signal => {
            if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) throw new Error('请选择 PNG、JPG 或 WebP 角色图。');
            const bitmap = await createImageBitmap(file);
            let src: HTMLCanvasElement;
            try {
                if (bitmap.width * bitmap.height > MAX_PART_PIXELS || Math.max(bitmap.width, bitmap.height) > 16384) throw new Error('请使用 1677 万像素以内、最长边不超过 16384 像素的立绘。');
                const input = repairCanvas(bitmap.width, bitmap.height); input.ctx.drawImage(bitmap, 0, 0); src = input.canvas;
            } finally { bitmap.close(); }
            const name = file.name.replace(/\.[^.]+$/, '') || '角色';
            const blob = file.type === 'image/png' ? file : await repairBlob(src);
            const stored = await saveRepairMedia(blob, name, crypto.randomUUID());
            signal.throwIfAborted();
            update({ source: stored, name, ready: false, parts: [], groups: [], fills: {}, gaps: {}, chats: {}, remainder: false, live2dBlueprint: null, live2dSheets: {} });
            setArtwork({ canvas: src, blob }); setImages([]); setErrors({}); select(''); setView('source');
        });
    }
    const live2dEnabledSheets = useMemo(
        () => (draft.live2dBlueprint?.sheets || []).filter(s => s.enabled),
        [draft.live2dBlueprint],
    );
    const live2dExpectedTotal = useMemo(
        () => live2dEnabledSheets.reduce((sum, s) => sum + s.expectedLayers, 0),
        [live2dEnabledSheets],
    );
    const live2dFailedSheetIds = useMemo(
        () => live2dEnabledSheets.map(s => s.id).filter(id => errors[`sheet:${id}`]
            || (ready && !draft.live2dSheets[id] && !draft.parts.some(p => p.live2d?.sheetId === id))),
        [live2dEnabledSheets, errors, ready, draft.live2dSheets, draft.parts],
    );
    function updateLive2dOption(patch: Partial<Live2dSplitOptions>) {
        const nextOpts: Live2dSplitOptions = { ...current.current.live2dOptions, ...patch };
        if (patch.limbFullCompletion === false) nextOpts.limbSegments = false;
        const bp = current.current.live2dBlueprint;
        // 切换四肢或五官独立细分总开关时，需重新规划对应母图槽位
        if (bp && (patch.limbFullCompletion !== undefined || patch.limbSegments !== undefined || patch.splitFacialFeatures !== undefined)) {
            update({ live2dOptions: nextOpts, live2dBlueprint: null, live2dSheets: {} });
            return;
        }
        if (!bp) {
            update({ live2dOptions: nextOpts });
            return;
        }
        const sheets = bp.sheets.map(slot => {
            const enabled = slot.microSplit === 'expr_alt'
                ? (nextOpts.aiueoMouth || nextOpts.includeClosedEyes)
                : slot.microSplit === 'mouth_pout'
                    ? nextOpts.includePoutMouth
                    : slot.enabled;
            const expectedLayers = slot.microSplit === 'features_neutral'
                ? 3 + (nextOpts.jellyEyes ? 14 : 2)
                : slot.microSplit === 'expr_alt'
                    ? (nextOpts.includeClosedEyes ? 2 : 0) + (nextOpts.aiueoMouth ? 4 : 0)
                    : slot.microSplit === 'mouth_pout'
                        ? 1
                        : slot.id === 'body_inner'
                            ? 2
                            : slot.splitLR ? 2 : 1;
            return { ...slot, enabled, expectedLayers };
        });
        update({ live2dOptions: nextOpts, live2dBlueprint: { ...bp, sheets } });
    }
    function updateLive2dSheet(sheetId: string, patch: Partial<Live2dSheetSlot>) {
        const bp = current.current.live2dBlueprint;
        if (!bp || job.current) return;
        const sheets = bp.sheets.map(s => {
            if (s.id !== sheetId) return s;
            const merged = { ...s, ...patch };
            const expectedLayers = merged.microSplit === 'none'
                ? (merged.id === 'body_inner' || merged.id === 'face_base' ? 2 : merged.splitLR ? 2 : 1)
                : merged.expectedLayers;
            return { ...merged, expectedLayers };
        });
        update({ live2dBlueprint: { ...bp, sheets } });
    }
    function createHistoryTrackedEditRunner(label: string, signal: AbortSignal): { run: EditImageRunner; finalize: (ok: boolean, errorMsg?: string) => void } {
        const id = crypto.randomUUID();
        const started = Date.now();
        let submitted = false;
        const patchHistory = (patch: Partial<HistoryItem>) => setHistory(items => items.map(item =>
            item.id === id && item.status === 'generating' ? { ...item, ...patch } : item));
        const settle = (patch: Partial<HistoryItem>) => patchHistory({ ...patch, durationMs: Date.now() - started });
        const stop = () => { if (submitted) settle({ status: 'failed', errorMsg: '已停止等待生图。' }); };
        const run: EditImageRunner = (image, prompt, config, ratio, resolution, options) => {
            signal.throwIfAborted();
            submitted = true;
            beginLiveGenerationPoll(id);
            const item: HistoryItem = {
                id, type: 'image', url: '', prompt: `角色 Live2D 精细拆件 · ${current.current.name || '角色'} · ${label}`,
                modelName: config.modelName, studioTool: 'character-parts', status: 'generating', progress: 0, ratio,
                ...teachingTag(), ...createHistoryTimeFields(started),
            };
            setHistory(items => [item, ...items]);
            signal.addEventListener('abort', stop, { once: true });
            return runEditImage(image, prompt, config, ratio, resolution, {
                ...options,
                onProgress: progress => { if (!signal.aborted) patchHistory({ progress: Math.max(0, Math.min(99, progress)) }); },
                onRemoteTaskId: remoteTaskId => { if (!signal.aborted) patchHistory({ remoteTaskId }); },
            });
        };
        const finalize = (ok: boolean, errorMsg?: string) => {
            signal.removeEventListener('abort', stop);
            if (!submitted) return;
            endLiveGenerationPoll(id);
            if (ok) settle({ status: 'completed', progress: 100 });
            else settle({ status: 'failed', errorMsg: errorMsg || '生成失败' });
        };
        return { run, finalize };
    }
    /** 可选前置：把多视图设定图/斜姿角色转为标准正面中性 A-pose 基准立绘 */
    const normalizeToFrontPose = () => void action('正在将角色图规范化为标准正面立绘…', async signal => {
        if (!artwork || !model) throw new Error('请先导入角色图并选择补图模型。');
        const tracked = createHistoryTrackedEditRunner('标准正面规范化', signal);
        try {
            const res = await normalizeCharacterToFrontMaster({
                source: artwork.canvas,
                instruction: current.current.instruction,
                config: model,
                group: current.current.imageGroup,
                run: tracked.run,
                signal,
                onStatus: setBusy,
            });
            tracked.finalize(true);
            signal.throwIfAborted();
            const nextName = `${current.current.name || '角色'}_正面基准`;
            const stored = await saveRepairMedia(res.blob, nextName, crypto.randomUUID());
            signal.throwIfAborted();
            update({
                source: stored, name: nextName, ready: false, parts: [], groups: [], fills: {}, gaps: {}, chats: {},
                remainder: false, live2dBlueprint: null, live2dSheets: {},
            });
            setArtwork({ canvas: res.canvas, blob: res.blob });
            setImages([]); setErrors({}); select(''); setView('source');
            setNotice('已转为标准正面中性立绘，可直接开始 Live2D 精细拆件。');
        } catch (e) {
            tracked.finalize(false, readable(e));
            throw e;
        }
    });
    /** 阶段一：看图动态规划 Live2D 精细拆件蓝图（母图清单 + 五官锚点） */
    const planLive2d = () => void action('看图模型正在规划 Live2D 精细拆件蓝图与五官锚点…', async signal => {
        if (!artwork || !chat) throw new Error('请先导入角色图并选择支持图片输入的看图模型。');
        const bp = await planLive2dBlueprint({
            source: artwork.canvas,
            blob: artwork.blob,
            instruction: current.current.instruction,
            options: current.current.live2dOptions,
            chat,
            chatGroup: current.current.chatGroup,
            signal,
        });
        signal.throwIfAborted();
        update({ live2dBlueprint: bp, live2dSheets: {}, ready: false, parts: [], groups: [], fills: {}, gaps: {} });
        setImages([]); setErrors({}); select(''); setView('source');
        const totalEst = bp.sheets.filter(s => s.enabled).reduce((sum, s) => sum + s.expectedLayers, 0);
        setNotice(`已规划 ${bp.sheets.filter(s => s.enabled).length} 组母图（预计微拆约 ${totalEst} 层，底色 ${bp.bgColorName}）。可勾选调整后开始精细拆件。`);
    });
    async function cachedSheets(bp: Live2dBlueprint, src: HTMLCanvasElement, signal: AbortSignal, exclude?: string[]) {
        const sheets: Record<string, RgbaImage> = {};
        const w = bp.workCrop?.width || src.width, h = bp.workCrop?.height || src.height;
        for (const slot of bp.sheets) {
            const cached = current.current.live2dSheets[slot.id];
            if (!slot.enabled || !cached || exclude?.includes(slot.id)) continue;
            try {
                const c = await loadRepairImage(cached);
                signal.throwIfAborted();
                const full = repairCanvas(w, h);
                full.ctx.drawImage(c, 0, 0, w, h);
                sheets[slot.id] = full.ctx.getImageData(0, 0, w, h);
            } catch {
                signal.throwIfAborted();
            }
        }
        return sheets;
    }

    const realign = () => void action('正在将已缓存的母图与原图对齐…', async signal => {
        const d = current.current, blueprint = d.live2dBlueprint;
        if (!blueprint || !source) return;
        const sheets = await cachedSheets(blueprint, source, signal);
        if (!Object.keys(sheets).length) throw new Error('母图缓存读取失败，已保留当前图层。');
        const changes = await registerLive2dSheets(source, blueprint, sheets, signal);
        const assemble = (sheetImages: Record<string, RgbaImage>) => {
            signal.throwIfAborted();
            return Object.keys(sheetImages).length
                ? decomposeLive2dSheetsToLayers({ source, blueprint, sheetImages, options: d.live2dOptions })
                : [];
        };

        // 原裁片与当前层不一致说明已经编辑、二拆或对齐过，不能用旧母图覆盖。
        const original = await assemble(Object.fromEntries(Object.keys(changes).map(id => [id, sheets[id]])));
        for (const layer of original) {
            const currentImage = images.find(im => im.cut.id === layer.id);
            const { x, y, width, height } = layer.bounds;
            const pixels = (canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
            const sameBounds = currentImage && currentImage.bounds.x === x && currentImage.bounds.y === y
                && currentImage.bounds.width === width && currentImage.bounds.height === height;
            const displayed = sameBounds && pixels(currentImage.canvas);
            if (!displayed || !pixels(layer.canvas).every((v, i) => v === displayed[i])) {
                delete changes[layer.sheetId];
            }
        }
        const layers = (await assemble(changes)).filter(l => original.some(o => o.id === l.id) || !d.parts.some(p => p.id === l.id));
        if (!layers.length) { setNotice('未检测到可校正的偏移，已保留当前结果。'); return; }
        const parts = [...d.parts], groups = [...d.groups], fills = { ...d.fills };
        const order = new Map(blueprint.sheets.map(s => [s.id, s.zOrder]));
        const byId = new Map(images.map(im => [im.cut.id, im]));
        const revised = partsFromLive2dLayers(source, layers);
        for (const [i, layer] of layers.entries()) {
            signal.throwIfAborted();
            const part = revised[i], at = parts.findIndex(p => p.id === layer.id);
            if (at >= 0) parts[at] = { ...parts[at], polygon: part.polygon, pivot: part.pivot };
            else {
                // 旧母图的替换表情可能落在裁框之外，首次找回时保持默认显隐。
                const z = order.get(layer.sheetId)!;
                const next = parts.findIndex(p => (order.get(p.live2d?.sheetId ?? '') ?? -1) > z);
                const index = next < 0 ? parts.length : next;
                parts.splice(index, 0, { ...part, parent: layer.parent });
                groups.splice(index, 0, { id: layer.id, name: layer.name, members: [layer.id], enabled: true, visible: !!layer.defaultVisible });
            }
            const { id, bounds, canvas, png } = layer;
            const rgba = canvas.getContext('2d')!.getImageData(0, 0, bounds.width, bounds.height).data;
            const cut = { id, ...bounds, rgba, hidden: new Uint8Array(bounds.width * bounds.height), missing: 0 };
            byId.set(id, { cut, bounds, canvas, png, filled: true });
            const saved = await saveRepairMedia(png, layer.name, crypto.randomUUID());
            fills[id] = { ...saved, method: 'extract', bounds };
        }
        signal.throwIfAborted();
        update({ parts: parts.map((p, zIndex) => p.live2d ? { ...p, live2d: { ...p.live2d, zIndex } } : p), groups, fills });
        setImages(groups.flatMap(g => byId.get(g.id) ?? []));
        setView('assembled');
        setNotice(`已按原图重新对齐 ${layers.length} 个图层，未重新生图。`);
    });

    /** 阶段二+三：像素锁定并发拆出母图 + 通用果冻眼/口腔/左右件微拆装配（支持一步到位 & 断点续拆 & 单组重拆） */
    const executeLive2dSplit = (onlySheetIds?: string[]) => void action('准备开始 Live2D 精细拆件…', async signal => {
        if (!artwork) throw new Error('请先导入角色图。');
        if (!model) throw new Error('请选择支持参考图的补图模型（如 Nano Banana 3 / GPT-Image）。');
        let bp = current.current.live2dBlueprint;
        if (!bp) {
            if (!chat) throw new Error('首次精细拆件需要看图模型来定位五官与规划部件，请先选择看图模型。');
            setBusy('看图模型正在自动规划 Live2D 部件清单与五官锚点…');
            bp = await planLive2dBlueprint({
                source: artwork.canvas,
                blob: artwork.blob,
                instruction: current.current.instruction,
                options: current.current.live2dOptions,
                chat,
                chatGroup: current.current.chatGroup,
                signal,
            });
            signal.throwIfAborted();
            update({ live2dBlueprint: bp, live2dSheets: {} });
        }
        const enabledSheets = bp.sheets.filter(s => s.enabled);
        if (!enabledSheets.length) throw new Error('请至少勾选一组母图。');

        const existingSheets = await cachedSheets(bp, artwork.canvas, signal, onlySheetIds);

        const nextErrors = { ...errors };
        for (const s of enabledSheets) {
            if (!onlySheetIds || onlySheetIds.includes(s.id)) delete nextErrors[`sheet:${s.id}`];
        }
        setErrors(nextErrors);

        const res = await runLive2dFineDecomposition({
            source: artwork.canvas,
            blueprint: bp,
            options: current.current.live2dOptions,
            config: model,
            group: current.current.imageGroup,
            run: (image, prompt, config, ratio, resolution, options) => {
                const tracked = createHistoryTrackedEditRunner('母图提取', signal);
                return tracked.run(image, prompt, config, ratio, resolution, options).then(
                    urls => { tracked.finalize(true); return urls; },
                    err => { tracked.finalize(false, readable(err)); throw err; },
                );
            },
            signal,
            existingSheets,
            onlySheetIds,
            onProgress: setBusy,
            onSheetDone: (slotId, rgba) => {
                // 异步持久化每张成功母图，断电/中断也能断点续拆
                const tmp = repairCanvas(rgba.width, rgba.height);
                const idata = tmp.ctx.createImageData(rgba.width, rgba.height);
                idata.data.set(rgba.data);
                tmp.ctx.putImageData(idata, 0, 0);
                void repairBlob(tmp.canvas).then(blob => saveRepairMedia(blob, `sheet_${slotId}`, crypto.randomUUID())).then(saved => {
                    if (!alive.current) return;
                    update({ live2dSheets: { ...current.current.live2dSheets, [slotId]: saved } });
                }).catch(() => {});
            },
            onSheetError: (slotId, errorMsg) => {
                setErrors(prev => ({ ...prev, [`sheet:${slotId}`]: errorMsg }));
            },
        });
        signal.throwIfAborted();

        setBusy(`正在写入 ${res.layers.length} 个像素对齐透明图层…`);
        const fills: Draft['fills'] = {};
        for (const layer of res.layers) {
            const saved = await saveRepairMedia(layer.png, layer.name, crypto.randomUUID());
            signal.throwIfAborted();
            fills[layer.id] = { ...saved, method: 'extract', bounds: layer.bounds };
        }
        const groups: PartGroup[] = res.layers.map(layer => ({
            id: layer.id,
            name: layer.name,
            members: [layer.id],
            enabled: true,
            visible: layer.defaultVisible !== false,
        }));
        update({ parts: res.parts, groups, fills, gaps: {}, chats: {}, ready: false });
        await build(current.current, artwork.canvas, signal);
        setView('explode');
        setNotice(res.failedSheets.length
            ? `已拆出 ${res.layers.length} 个精细图层，但「${res.failedSheets.map(f => f.name).join('、')}」生成失败，可点击「重试失败母图」补齐。`
            : `Live2D 精细拆件完成！共生成 ${res.layers.length} 个像素对齐透明图层（默认隐藏闭眼/张口替换层，可点击小眼睛切换查看，导出 PSD/部件包全部包含）。`);
    });
    const analyze = () => void action('视觉模型正在识别部件和遮挡关系…', async signal => {
        if (!artwork || !chat) throw new Error('请导入立绘并选择视觉模型。');
        const parts = await analyzeParts(artwork.canvas, draft.instruction, chat, draft.chatGroup, signal,
            () => setBusy('识别结果过长，正在用精简轮廓重新识别…'), artwork.blob, draft.preset);
        signal.throwIfAborted();
        update({ parts, groups: partGroups(parts), ready: false, fills: {}, gaps: {} }); setImages([]); setErrors({}); select(parts.at(-1)!.id); setView('source');
        setNotice('已识别 ' + parts.length + ' 个部件，可在清单中勾选、改名或合并。');
    });
    const splitDirect = () => void action('Nano Banana 3 正在按原图拆层…', async signal => {
        if (!artwork) throw new Error('请先导入角色立绘。');
        const d = current.current;
        const channel: IterativeSplitChannel =
            d.splitMode === 'flow' ? 'flow' : d.splitMode === 'nb3-google' ? 'nb3-google' : 'nb3';
        const res = await splitCharacterOnce({ source: artwork.canvas, blob: artwork.blob, channel, signal, onStatus: setBusy });
        signal.throwIfAborted();
        const fills: Draft['fills'] = {};
        for (const layer of res.layers) {
            const saved = await saveRepairMedia(layer.png, layer.name, crypto.randomUUID());
            signal.throwIfAborted();
            fills[layer.id] = { ...saved, method: 'extract', bounds: layer.bounds };
        }
        update({ parts: res.parts, groups: partGroups(res.parts), fills, gaps: {}, chats: {}, ready: false });
        setErrors({});
        await build(current.current, artwork.canvas, signal);
        setView('explode');
        setNotice(`已按原图拆出 ${res.parts.length} 个图层。选中某一层，在右侧用对话描述怎么继续拆。`);
    });
    const fillGaps = (ids: string[]) => void action('准备补全缺失位置…', async signal => {
        if (!source || !model) throw new Error('请选择支持参考图的补图模型。');
        const list = ready ? images : await build(current.current, source, signal);
        const targets = list.filter(im => ids.includes(im.cut.id) && current.current.gaps[im.cut.id]);
        if (!targets.length) return;
        const sourceRef = artwork ? await partReference(artwork.canvas, artwork.blob) : undefined;
        signal.throwIfAborted();
        const failed: string[] = [];
        let done = 0;
        setBusy(`正在补全缺失位置 · 0/${targets.length}`);
        await runWithConcurrency(targets, 3, async im => {
            signal.throwIfAborted();
            const g = current.current.groups.find(item => item.id === im.cut.id);
            if (!g) return;
            const id = crypto.randomUUID(), started = Date.now();
            let submitted = false;
            const patchHistory = (patch: Partial<HistoryItem>) => setHistory(items => items.map(item =>
                item.id === id && item.status === 'generating' ? { ...item, ...patch } : item));
            const settle = (patch: Partial<HistoryItem>) => patchHistory({ ...patch, durationMs: Date.now() - started });
            const stop = () => { if (submitted) settle({ status: 'failed', errorMsg: '已停止等待补图。' }); };
            const run: EditImageRunner = (image, prompt, config, ratio, resolution, options) => {
                signal.throwIfAborted();
                submitted = true;
                beginLiveGenerationPoll(id);
                const item: HistoryItem = { id, type: 'image', url: '', prompt: `角色拆件补缺 · ${draft.name} · ${g.name}`, modelName: config.modelName,
                    studioTool: 'character-parts', status: 'generating', progress: 0, ratio, ...teachingTag(), ...createHistoryTimeFields(started) };
                setHistory(items => [item, ...items]);
                signal.addEventListener('abort', stop, { once: true });
                return runEditImage(image, prompt, config, ratio, resolution, {
                    ...options,
                    onProgress: progress => { if (!signal.aborted) patchHistory({ progress: Math.max(0, Math.min(99, progress)) }); },
                    onRemoteTaskId: remoteTaskId => { if (!signal.aborted) patchHistory({ remoteTaskId }); },
                });
            };
            try {
                const { canvas, bounds } = await completeLayerGap({ source, layer: im.canvas, bounds: im.bounds, name: g.name,
                    missing: current.current.gaps[g.id], config: model, group: draft.imageGroup, run, signal, sourceReference: sourceRef });
                const next = await partImage(im.cut, canvas, bounds, 'extract'); signal.throwIfAborted();
                const saved = await saveRepairMedia(next.png, g.name, crypto.randomUUID()); signal.throwIfAborted();
                setImages(previous => previous.map(item => item.cut.id === g.id ? next : item));
                const gaps = { ...current.current.gaps }; delete gaps[g.id];
                update({ fills: { ...current.current.fills, [g.id]: { ...saved, method: 'extract', bounds } }, gaps });
                setErrors(previous => ({ ...previous, [g.id]: '' }));
                if (submitted) {
                    try {
                        const media = await storeMatteMedia(next.png, g.name, id, next.bounds.width, next.bounds.height);
                        signal.throwIfAborted();
                        settle({ status: 'completed', progress: 100, width: media.width, height: media.height,
                            url: media.thumbnailUrl || media.url, thumbnailUrl: media.thumbnailUrl, originalUrl: media.url || undefined, _assetId: media.assetId,
                            ...(media.assetId ? {} : { _ossRemoteUrl: media.url, _ossThumbnailUrl: media.thumbnailUrl, _globalOssUrlOnly: true, ossUploaded: true }) });
                    } catch {
                        signal.throwIfAborted();
                        settle({ status: 'failed', errorMsg: '部件已补全，但保存到素材库失败。' });
                    }
                }
            } catch (e) {
                signal.throwIfAborted();
                const errorMsg = readable(e);
                if (submitted) settle({ status: 'failed', errorMsg });
                failed.push(g.name);
                setErrors(previous => ({ ...previous, [g.id]: errorMsg }));
            } finally {
                signal.removeEventListener('abort', stop);
                if (submitted) endLiveGenerationPoll(id);
                done++;
                if (!signal.aborted) setBusy(`正在补全缺失位置 · ${done}/${targets.length}`);
            }
        }, signal);
        setNotice(failed.length ? `「${failed.join('、')}」补缺失败，其他结果已保留，可选中失败件单独重试。` : `已补全 ${targets.length} 个部件的缺失位置。`);
    });
    /** 单独 AI 编辑当前选中的图层（支持 Flow 渠道与全生图模型），编辑后原位更新并可直接发送二次拆图 */
    const editSelectedLayer = () => {
        const text = layerEditInput.trim(), g = group, im = entry;
        if (!text || !g || !im || !artwork || !model || job.current) return;
        setLayerEditInput('');
        void action(`正在单独编辑图层「${g.name}」…`, async signal => {
            const { canvas, bounds } = await editSingleCharacterLayer({
                source: artwork.canvas,
                layer: im.canvas,
                bounds: im.bounds,
                name: g.name,
                instruction: text,
                config: model,
                group: current.current.imageGroup,
                run: runEditImage,
                signal,
                onStatus: setBusy,
            });
            const next = await partImage(im.cut, canvas, bounds, 'extract');
            signal.throwIfAborted();
            const saved = await saveRepairMedia(next.png, g.name, crypto.randomUUID());
            signal.throwIfAborted();
            setImages(previous => previous.map(item => item.cut.id === g.id ? next : item));
            update({ fills: { ...current.current.fills, [g.id]: { ...saved, method: 'extract', bounds } } });
            setNotice(`已完成「${g.name}」的单独编辑，现在可直接点击下方「二次拆图」继续细分。`);
        });
    };
    /** 单图层对话式二次拆分：只拆当前部件（支持留空自动拆或按指令拆），按原位替换为子部件。 */
    const resplitSelected = (allowEmpty = false) => {
        const raw = chatInput.trim(), g = group, im = entry;
        if ((!raw && !allowEmpty) || !g || !im || !artwork || job.current || g.members.length !== 1) return;
        const text = raw || `将「${g.name}」自动拆分为独立子部件`;
        const channel: IterativeSplitChannel =
            current.current.splitMode === 'nb3-google'
                ? 'nb3-google'
                : current.current.splitMode === 'nb3'
                  ? 'nb3'
                  : current.current.splitMode === 'flow'
                    ? 'flow'
                    : isNanoBanana3OfficialModel(model?.id)
                      ? 'nb3-google'
                      : isNanoBanana3FalModel(model?.id)
                        ? 'nb3'
                        : 'flow';
        const userTurn: LayerChatTurn = { id: crypto.randomUUID(), role: 'user', text, at: Date.now() };
        const before = [...(current.current.chats?.[g.id] || []), userTurn];
        update({ chats: { ...current.current.chats, [g.id]: before } });
        setChatInput('');
        void action(`正在二次拆分「${g.name}」…`, async signal => {
            try {
                const pieces = await resplitLayer({ layer: { canvas: im.canvas, bounds: im.bounds, name: g.name }, instruction: text, channel, signal, onStatus: setBusy });
                const d = current.current, W = artwork.canvas.width, H = artwork.canvas.height;
                const old = d.parts.find(p => p.id === g.members[0]);
                const fills = { ...d.fills }; delete fills[g.id];
                const children: CharacterPart[] = [];
                for (const piece of pieces) {
                    const id = `layer_${crypto.randomUUID().slice(0, 8)}`;
                    const saved = await saveRepairMedia(await repairBlob(piece.canvas), piece.name, crypto.randomUUID());
                    signal.throwIfAborted();
                    fills[id] = { ...saved, method: 'extract', bounds: piece.bounds };
                    const b = piece.bounds;
                    const x1 = Math.round((b.x / W) * 1000), y1 = Math.round((b.y / H) * 1000);
                    const x2 = Math.min(1000, Math.max(x1 + 1, Math.round(((b.x + b.width) / W) * 1000)));
                    const y2 = Math.min(1000, Math.max(y1 + 1, Math.round(((b.y + b.height) / H) * 1000)));
                    children.push({ id, name: piece.name, parent: old?.parent ?? null, pivot: [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)],
                        polygon: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]], detail: '' });
                }
                const at = d.parts.findIndex(p => p.id === g.members[0]);
                const parts = d.parts.filter(p => p.id !== g.members[0]).map(p => p.parent === g.members[0] ? { ...p, parent: children[0].id } : p);
                parts.splice(Math.max(0, at), 0, ...children);
                const gi = d.groups.findIndex(item => item.id === g.id);
                const groups = d.groups.filter(item => item.id !== g.id);
                groups.splice(Math.max(0, gi), 0, ...children.map(p => ({ id: p.id, name: p.name, members: [p.id], enabled: true, visible: true })));
                const reply: LayerChatTurn = { id: crypto.randomUUID(), role: 'assistant', at: Date.now(),
                    text: `已把「${g.name}」拆成 ${children.length} 块：${children.map(p => p.name).join('、')}。选中任意子部件可以继续拆。` };
                const chats = { ...d.chats }; delete chats[g.id];
                for (const p of children) chats[p.id] = [...before, reply];
                const gaps = { ...d.gaps }; delete gaps[g.id];
                update({ parts, groups, fills, gaps, chats, ready: false });
                await build(current.current, artwork.canvas, signal);
                setView('explode');
                select(children.at(-1)!.id);
                setNotice(reply.text);
            } catch (e) {
                const failed: LayerChatTurn = { id: crypto.randomUUID(), role: 'assistant', at: Date.now(), failed: true,
                    text: signal.aborted ? '已停止这次拆分，图层保持不变。' : readable(e) };
                if (current.current.groups.some(item => item.id === g.id)) update({ chats: { ...current.current.chats, [g.id]: [...before, failed] } });
                throw e;
            }
        });
    };
    const fitSelected = () => void action('正在贴合原图外缘…', async signal => {
        if (!source || !editing || ready || group?.members.length !== 1) return;
        const parts = await fitPartImages(source, current.current.parts, signal, group.members[0]);
        signal.throwIfAborted();
        update({ parts });
        setNotice(parts.find(p => p.id === group.members[0])?.occlusionPolygon ? '已按原图透明边缘贴合当前部件。' : '附近没有可贴合的透明边缘。');
    });
    const refinePartsWithAi = (targetPartIds: string[]) => void action('视觉模型正在按 Spine 规范精修局部轮廓…', async signal => {
        if (!source || !chat || ready) throw new Error('请先导入立绘并选择看图模型。');
        const list = current.current.parts.filter(p => targetPartIds.includes(p.id));
        if (!list.length) return;
        let done = 0;
        const failed: string[] = [];
        const snapshot = current.current.parts;
        await runWithConcurrency(list, 2, async part => {
            signal.throwIfAborted();
            setBusy(list.length > 1 ? `并发精修轮廓 · 已完成 ${done}/${list.length}（正在修「${part.name}」）` : `正在局部精修「${part.name}」的轮廓与关节…`);
            try {
                const refined = await refinePartWithVision(source, part, snapshot, chat, draft.chatGroup, signal);
                signal.throwIfAborted();
                const ownerGroupId = current.current.groups.find(g => g.members.includes(refined.id))?.id || refined.id;
                const nextFills = { ...current.current.fills };
                delete nextFills[ownerGroupId];
                update({ parts: current.current.parts.map(item => item.id === refined.id ? refined : item), fills: nextFills });
                setErrors(previous => ({ ...previous, [ownerGroupId]: '' }));
            } catch (e) {
                signal.throwIfAborted();
                failed.push(part.name);
                setErrors(previous => ({ ...previous, [part.id]: readable(e) }));
            } finally {
                done++;
                if (!signal.aborted && list.length > 1) setBusy(`并发精修轮廓 · 已完成 ${done}/${list.length}`);
            }
        }, signal);
        setNotice(failed.length
            ? `「${failed.join('、')}」局部精修失败，其余轮廓已更新。`
            : list.length === 1
                ? `已完成「${list[0].name}」的局部轮廓与关节精修。`
                : `已完成全部 ${list.length} 个部件的局部轮廓与关节精修，可直接拆件。`);
    });
    async function prepareStyleDirector(targetIds: string[], signal: AbortSignal): Promise<StyleDirectorPlan> {
        if (!source || !chat || !targetIds.length) return { artStyle: '', partPrompts: {} };
        setBusy('视觉模型正在分析整体画风并编写 Spine 防跑偏补图指令…');
        try {
            return await planStyleAndPartPrompts(
                source,
                artwork?.blob,
                current.current.parts,
                current.current.groups,
                targetIds,
                chat,
                draft.chatGroup,
                signal,
            );
        } catch (e) {
            if (signal.aborted) throw e;
            return { artStyle: '', partPrompts: {} };
        }
    }
    async function complete(targets: PartImage[], signal: AbortSignal, forceModel = false) {
        if (!model) throw new Error('请选择支持参考图的补图模型。');
        const sourceRef = artwork ? await partReference(artwork.canvas, artwork.blob) : undefined;
        signal.throwIfAborted();
        const director = await prepareStyleDirector(targets.map(im => im.cut.id), signal);
        signal.throwIfAborted();
        const failed: string[] = [];
        let done = 0;
        const total = targets.length;
        setBusy(total > 1 ? `并发补全中 · 0/${total}` : `正在补全「${current.current.groups.find(item => item.id === targets[0].cut.id)?.name || '部件'}」…`);
        await runWithConcurrency(targets, 3, async im => {
            signal.throwIfAborted();
            const g = current.current.groups.find(item => item.id === im.cut.id);
            if (!g) return;
            const id = crypto.randomUUID(), started = Date.now();
            let submitted = false;
            const patchHistory = (patch: Partial<HistoryItem>) => setHistory(items => items.map(item =>
                item.id === id && item.status === 'generating' ? { ...item, ...patch } : item));
            const settle = (patch: Partial<HistoryItem>) => patchHistory({ ...patch, durationMs: Date.now() - started });
            const stop = () => { if (submitted) settle({ status: 'failed', errorMsg: '已停止等待补图。' }); };
            const run: EditImageRunner = (image, prompt, config, ratio, resolution, options) => {
                signal.throwIfAborted();
                submitted = true;
                beginLiveGenerationPoll(id);
                const item: HistoryItem = { id, type: 'image', url: '', prompt: `角色拆件补图 · ${draft.name} · ${g.name}`, modelName: config.modelName,
                    studioTool: 'character-parts', status: 'generating', progress: 0, ratio, ...teachingTag(), ...createHistoryTimeFields(started) };
                setHistory(items => [item, ...items]);
                signal.addEventListener('abort', stop, { once: true });
                return runEditImage(image, prompt, config, ratio, resolution, {
                    ...options,
                    onProgress: progress => { if (!signal.aborted) patchHistory({ progress: Math.max(0, Math.min(99, progress)) }); },
                    onRemoteTaskId: remoteTaskId => { if (!signal.aborted) patchHistory({ remoteTaskId }); },
                });
            };
            try {
                const detail = current.current.parts.filter(p => g.members.includes(p.id)).map(p => p.detail).join('。');
                const occluders = findOccludingPartNames(g.id, current.current.parts, current.current.groups);
                const { canvas: painted, method } = await fillPart(
                    im.cut, g.name, detail, model, draft.imageGroup, run, signal, forceModel, sourceRef, occluders,
                    { artStyle: director.artStyle, partPrompt: director.partPrompts[g.id] },
                );
                const next = await partImage(im.cut, painted); signal.throwIfAborted();
                const saved = await saveRepairMedia(await partFillBlob(im.cut, painted), g.name, crypto.randomUUID()); signal.throwIfAborted();
                setImages(previous => previous.map(item => item.cut.id === g.id ? next : item));
                const { x, y, width, height } = im.cut;
                update({ fills: { ...current.current.fills, [g.id]: { ...saved, method, bounds: { x, y, width, height } } } });
                setErrors(previous => ({ ...previous, [g.id]: '' }));
                if (submitted) {
                    try {
                        const media = await storeMatteMedia(next.png, g.name, id, next.bounds.width, next.bounds.height);
                        signal.throwIfAborted();
                        settle({ status: 'completed', progress: 100, width: media.width, height: media.height,
                            url: media.thumbnailUrl || media.url, thumbnailUrl: media.thumbnailUrl, originalUrl: media.url || undefined, _assetId: media.assetId,
                            ...(media.assetId ? {} : { _ossRemoteUrl: media.url, _ossThumbnailUrl: media.thumbnailUrl, _globalOssUrlOnly: true, ossUploaded: true }) });
                    } catch {
                        signal.throwIfAborted();
                        settle({ status: 'failed', errorMsg: '部件已补全，但保存到素材库失败。' });
                        setErrors(previous => ({ ...previous, [g.id]: '部件已补全，但保存到素材库失败。' }));
                    }
                }
            } catch (e) {
                signal.throwIfAborted();
                const errorMsg = readable(e);
                if (submitted) settle({ status: 'failed', errorMsg });
                failed.push(g.name); setErrors(previous => ({ ...previous, [g.id]: errorMsg }));
            } finally {
                signal.removeEventListener('abort', stop);
                if (submitted) endLiveGenerationPoll(id);
                done++;
                if (!signal.aborted && total > 1) setBusy(`并发补全中 · ${done}/${total}`);
            }
        }, signal);
        setNotice(failed.length ? `「${failed.join('、')}」补图失败，其他结果已保留。选择部件可查看原因并重试。` : `已并发补全 ${targets.length} 个部件的遮挡与关节区域。`);
    }
    async function extractTargets(targets: PartImage[], signal: AbortSignal) {
        if (!source || !model) throw new Error('请选择支持参考图的补图模型（如 Nano Banana / GPT-Image）。');
        const sourceRef = artwork ? await partReference(artwork.canvas, artwork.blob) : undefined;
        signal.throwIfAborted();
        const director = await prepareStyleDirector(targets.map(im => im.cut.id), signal);
        signal.throwIfAborted();
        const failed: string[] = [];
        let done = 0;
        const total = targets.length;
        setBusy(total > 1 ? `Spine 并发精拆中 · 0/${total}` : `正在 Spine 精拆「${current.current.groups.find(item => item.id === targets[0].cut.id)?.name || '部件'}」…`);
        await runWithConcurrency(targets, 3, async target => {
            signal.throwIfAborted();
            const g = current.current.groups.find(item => item.id === target.cut.id);
            if (!g) return;
            const id = crypto.randomUUID(), started = Date.now();
            let submitted = false;
            const patchHistory = (patch: Partial<HistoryItem>) => setHistory(items => items.map(item =>
                item.id === id && item.status === 'generating' ? { ...item, ...patch } : item));
            const settle = (patch: Partial<HistoryItem>) => patchHistory({ ...patch, durationMs: Date.now() - started });
            const stop = () => { if (submitted) settle({ status: 'failed', errorMsg: '已停止等待 Spine 精拆。' }); };
            const run: EditImageRunner = (image, prompt, config, ratio, resolution, options) => {
                signal.throwIfAborted();
                submitted = true;
                beginLiveGenerationPoll(id);
                const item: HistoryItem = { id, type: 'image', url: '', prompt: `角色 Spine 精拆 · ${draft.name} · ${g.name}`, modelName: config.modelName,
                    studioTool: 'character-parts', status: 'generating', progress: 0, ratio, ...teachingTag(), ...createHistoryTimeFields(started) };
                setHistory(items => [item, ...items]);
                signal.addEventListener('abort', stop, { once: true });
                return runEditImage(image, prompt, config, ratio, resolution, {
                    ...options,
                    onProgress: progress => { if (!signal.aborted) patchHistory({ progress: Math.max(0, Math.min(99, progress)) }); },
                    onRemoteTaskId: remoteTaskId => { if (!signal.aborted) patchHistory({ remoteTaskId }); },
                });
            };
            try {
                const memberParts = current.current.parts.filter(p => g.members.includes(p.id));
                const detail = memberParts.map(p => p.detail).join('。');
                const occluders = findOccludingPartNames(g.id, current.current.parts, current.current.groups);
                const { canvas: extracted, bounds, method } = await extractPartWithModel(
                    source, target.cut, g.name, detail, model, draft.imageGroup, run, signal, draft.jointOverlap,
                    {
                        parts: memberParts,
                        occluders,
                        sourceReference: sourceRef,
                        artStyle: director.artStyle,
                        directorPrompt: director.partPrompts[g.id],
                    },
                );
                const next = await partImage(target.cut, extracted, bounds, method); signal.throwIfAborted();
                const saved = await saveRepairMedia(next.png, g.name, crypto.randomUUID()); signal.throwIfAborted();
                setImages(previous => previous.map(item => item.cut.id === g.id ? next : item));
                update({ fills: { ...current.current.fills, [g.id]: { ...saved, method, bounds } } });
                setErrors(previous => ({ ...previous, [g.id]: '' }));
                if (submitted) {
                    try {
                        const media = await storeMatteMedia(next.png, g.name, id, next.bounds.width, next.bounds.height);
                        signal.throwIfAborted();
                        settle({ status: 'completed', progress: 100, width: media.width, height: media.height,
                            url: media.thumbnailUrl || media.url, thumbnailUrl: media.thumbnailUrl, originalUrl: media.url || undefined, _assetId: media.assetId,
                            ...(media.assetId ? {} : { _ossRemoteUrl: media.url, _ossThumbnailUrl: media.thumbnailUrl, _globalOssUrlOnly: true, ossUploaded: true }) });
                    } catch {
                        signal.throwIfAborted();
                        settle({ status: 'failed', errorMsg: '部件已精拆，但保存到素材库失败。' });
                    }
                }
            } catch (e) {
                signal.throwIfAborted();
                const errorMsg = readable(e);
                if (submitted) settle({ status: 'failed', errorMsg });
                failed.push(g.name);
                setErrors(previous => ({ ...previous, [g.id]: errorMsg }));
            } finally {
                signal.removeEventListener('abort', stop);
                if (submitted) endLiveGenerationPoll(id);
                done++;
                if (!signal.aborted && total > 1) setBusy(`Spine 并发精拆中 · ${done}/${total}`);
            }
        }, signal);
        if (targets.length === 1) {
            const name = current.current.groups.find(item => item.id === targets[0].cut.id)?.name || '部件';
            setNotice(failed.length ? `「${name}」Spine 精拆失败，原部件已保留。` : `已完成「${name}」的 Spine 游戏级精拆与原位对齐。`);
        } else {
            setNotice(failed.length ? `「${failed.join('、')}」精拆失败，其余部件已保留，可选中失败件单独重提。` : `已并发完成全部 ${targets.length} 个 Spine 部件的精拆与原位对齐！`);
        }
    }
    const extractSingle = (target: PartImage, signal: AbortSignal) => extractTargets([target], signal);
    const splitWithSpineAi = () => void action('准备按游戏 Spine 规范逐件精拆…', async signal => {
        if (!source || !enabled.length) throw new Error('请至少勾选一个部件。');
        if (!model) throw new Error('请选择支持参考图的补图模型（如 Nano Banana / GPT-Image）。');
        const prevErrors = { ...errors };
        const built = await build(draft, source, signal);
        // Resume cleanly: skip already completed parts unless they previously failed.
        const targets = built.filter(im => im.cut.id !== REMAINDER && (!im.filled || Boolean(prevErrors[im.cut.id])));
        if (!targets.length) {
            setNotice('所有勾选部件均已完成，无需重复精拆。');
            return;
        }
        await extractTargets(targets, signal);
    });
    const processSingleFromList = (groupId: string, mode: 'fill' | 'extract') => void action('准备处理当前部件…', async signal => {
        if (!source || !model) throw new Error('请选择支持参考图的补图模型。');
        const list = ready ? images : await build(draft, source, signal);
        const target = list.find(im => im.cut.id === groupId);
        if (!target) throw new Error('当前部件未启用或无法裁切，请先勾选。');
        select(groupId);
        if (mode === 'fill' && target.cut.missing > 0) await complete([target], signal, true);
        else await extractSingle(target, signal);
    });
    const retryPending = () => void action('准备重试未完成部件…', async signal => {
        if (!model || !pending.length) return;
        const usedExtract = Object.values(draft.fills).some(f => f?.method === 'extract');
        if (failedImages.length && usedExtract) await extractTargets(failedImages, signal);
        else await complete(pending, signal, failedImages.length > 0);
    });
    const split = () => void action('正在按原图裁切透明部件…', async signal => {
        if (!source || !enabled.length) throw new Error('请至少勾选一个部件。');
        const result = await build(draft, source, signal), todo = result.filter(im => im.cut.missing && !im.filled);
        if (draft.autoFill && todo.length) await complete(todo, signal);
        else setNotice(`已拆出 ${enabled.length} 个部件${todo.length ? `，其中 ${todo.length} 个有遮挡可补全` : ''}。`);
    });
    const download = (format: 'zip' | 'psd') => void action(format === 'psd' ? '正在写入分层 PSD…' : '正在打包 PNG 和坐标…', async signal => {
        if (!source || !ready) return;
        const blob = await exportParts({ ...draft, width: source.width, height: source.height, images }, format);
        signal.throwIfAborted();
        const saved = await downloadBlobToUserFolder(blob, `${draft.name.replace(/[<>:"/\\|?*]/g, '_')}-角色拆件.${format}`, 'image');
        if (!saved.ok) throw new Error(saved.error || '导出失败。'); setNotice(saved.hint);
    });
    function modelRow(kind: 'chat' | 'image') {
        const isChat = kind === 'chat', config = isChat ? chat : model, list = isChat ? chats : models;
        return <div className="cp-model-row"><span>{tUi(isChat ? '看图模型' : '补图模型')}</span><div className="cp-model-picker">
            <ChatModelDropdown scopeId="character-parts" dropdownType={kind} value={config?.id || ''} models={list} isDark={isDark}
                activeDropdown={dropdown} setActiveDropdown={setDropdown} onSelect={id => update(isChat ? { chatId: id } : { imageId: id })}
                disabled={!!busy} showChannelBar channelKind={isChat ? 'chat' : 'gen'} logoKind={kind} buttonTitle={tUi(isChat ? '选择视觉模型' : '选择补图模型')} buttonVariant="transparent" menuPlacement="auto" />
            </div>{config && shouldShowGatewayKeyPicker(config, apiConfigManager.getGlobalBaseUrl()) && <PlatformGroupPicker platformGroup={isChat ? draft.chatGroup : draft.imageGroup}
                modelId={config.id} modelConfigId={config.id} modelName={config.modelName} isDark={isDark} compact buttonVariant="bare" showModelKeyOption persistModelSettings={false}
                onGroupChange={value => { if (!job.current) update(isChat ? { chatGroup: value } : { imageGroup: value }); }} />}</div>;
    }
    if (!host) return null;
    return createPortal(<section className="ed-workspace cp-workspace" aria-label={tUi('角色拆件')}>
        <header className="ed-header cp-head"><button className="ed-icon" onClick={onBack} aria-label={tUi('返回工具')}><ArrowLeft size={18} /></button>
            <span className="cp-tool-icon"><Scissors size={20} strokeWidth={1.6} /></span><div><h1>{tUi('角色拆件')}</h1><p>{tUi('游戏工具')}</p></div>
            <button disabled={!ready || !!busy} onClick={() => download('psd')}><FileStack size={15} />{tUi('导出 PSD')}</button>
            <button disabled={!ready || !!busy} onClick={() => download('zip')} aria-label={tUi('导出部件包')} title={tUi('透明 PNG 和坐标 JSON')}><Download size={15} />{tUi('导出部件包')}</button></header>
        <div className="ed-body"><CharacterPartsStage source={source} name={draft.name} parts={draft.parts} groups={draft.groups} images={images} selected={selected} view={view}
            remainder={draft.remainder} busy={!!busy} editing={editing} onShape={editShape} onView={setView} onSelect={select} onUpload={() => fileInput.current?.click()} onAssets={() => setPicker(true)} onDrop={importFile}
            onClear={draft.source || draft.parts.length ? clearDraft : undefined} />
        <aside className="ed-sidebar cp-sidebar"><div className="ed-settings">
            <section><div className="cp-section-title"><h2>{tUi('拆件设置')}</h2></div>
                <div className="cp-field"><span>{tUi('拆件方式')}</span>
                    <NodeParamDropdown
                        scopeId="character-parts"
                        dropdownType="split-mode"
                        ariaLabel={tUi('拆件方式')}
                        value={draft.splitMode}
                        options={SPLIT_MODES.map(item => ({ value: item.id, label: item.label }))}
                        isDark={isDark}
                        activeDropdown={dropdown}
                        setActiveDropdown={setDropdown}
                        onSelect={value => update({ splitMode: value as SplitMode })}
                        disabled={!!busy || ready}
                        menuPlacement="auto"
                        trackAnchorAnimation={false}
                        className="cp-dropdown"
                        buttonClassName="cp-dropdown-trigger"
                        menuClassName="cp-dropdown-menu"
                    />
                    <small className="cp-preset-hint">{tUi(SPLIT_MODES.find(item => item.id === draft.splitMode)?.hint || '')}</small>
                </div>
                {draft.splitMode === 'analyze' && <div className="cp-field"><span>{tUi('拆件模板')}</span>
                    <NodeParamDropdown
                        scopeId="character-parts"
                        dropdownType="preset"
                        ariaLabel={tUi('拆件模板')}
                        value={draft.preset}
                        options={PART_PRESETS.map(item => ({ value: item.id, label: item.label }))}
                        isDark={isDark}
                        activeDropdown={dropdown}
                        setActiveDropdown={setDropdown}
                        onSelect={value => update({ preset: value as PartPreset })}
                        disabled={!!busy || ready}
                        menuPlacement="auto"
                        trackAnchorAnimation={false}
                        className="cp-dropdown"
                        buttonClassName="cp-dropdown-trigger"
                        menuClassName="cp-dropdown-menu"
                    />
                    <small className="cp-preset-hint">{tUi(PART_PRESETS.find(item => item.id === draft.preset)?.hint || '')}</small>
                </div>}
                {(draft.splitMode === 'analyze' || draft.splitMode === 'live2d') && <label className="cp-field">{tUi('拆件要求')}<textarea rows={2} disabled={!!busy || ready} value={draft.instruction} maxLength={1200}
                    placeholder={tUi(draft.splitMode === 'live2d' ? '可选：如披风和武器单独拆开、不需要呆毛（留空则按画面自动全套精细拆）' : '例如：前爪与腹部分开，尾巴单独摆动')} onChange={e => update({ instruction: e.target.value })} /></label>}
                {modelRow('chat')}{modelRow('image')}
                {!ready && draft.splitMode === 'live2d' && <div className="cp-live2d-opts">
                    <label className="cp-check" title={tUi('将左右手臂与左右双腿独立拆出，自动补齐被躯干遮挡的后手/后脚并在肩/髋关节画圆头球头，专为游戏绑骨优化')}>
                        <input type="checkbox" checked={draft.live2dOptions.limbFullCompletion} disabled={!!busy} onChange={e => updateLive2dOption({ limbFullCompletion: e.target.checked })} />{tUi('左右手脚独立补齐（含关节球头）')}</label>
                    {draft.live2dOptions.limbFullCompletion && <div className="cp-sub-opts">
                        <label className="cp-check" title={tUi('将左右手臂细分为上臂+前臂手，双腿细分为大腿+小腿脚，肘/膝自动圆头闭合，Spine 骨骼动画直接可用')}>
                            <input type="checkbox" checked={draft.live2dOptions.limbSegments} disabled={!!busy} onChange={e => updateLive2dOption({ limbSegments: e.target.checked })} />{tUi('四肢细分上下节（上臂/前臂/大腿/小腿）')}</label>
                    </div>}
                    <label className="cp-check" title={tUi('勾选则将眉/眼/嘴单独拆层；取消勾选则五官不细分，完整保留在脸部原画上（适合游戏骨骼角色，速度更快且零五官错位）')}>
                        <input type="checkbox" checked={draft.live2dOptions.splitFacialFeatures} disabled={!!busy} onChange={e => updateLive2dOption({ splitFacialFeatures: e.target.checked })} />{tUi('五官独立细分（关闭则五官保留在脸上）')}</label>
                    {draft.live2dOptions.splitFacialFeatures && <div className="cp-sub-opts">
                        <label className="cp-check" title={tUi('大眼立绘拆出每眼 7 层果冻眼；Q 版小眼会自动保护保留清晰整眼')}>
                            <input type="checkbox" checked={draft.live2dOptions.jellyEyes} disabled={!!busy} onChange={e => updateLive2dOption({ jellyEyes: e.target.checked })} />{tUi('7 层果冻眼精细微拆（小眼自动整眼）')}</label>
                        <label className="cp-check" title={tUi('额外生成张口口腔内壁、舌头、上排牙齿与张口唇线，支持口型动画')}>
                            <input type="checkbox" checked={draft.live2dOptions.aiueoMouth} disabled={!!busy} onChange={e => updateLive2dOption({ aiueoMouth: e.target.checked })} />{tUi('AIUEO 张口口腔分层')}</label>
                        <label className="cp-check" title={tUi('额外生成左右微笑闭眼替换层，方便眨眼与笑眼切换')}>
                            <input type="checkbox" checked={draft.live2dOptions.includeClosedEyes} disabled={!!busy} onChange={e => updateLive2dOption({ includeClosedEyes: e.target.checked })} />{tUi('生成微笑闭眼替换层')}</label>
                        <label className="cp-check" title={tUi('额外生成 O/U 圆嘟嘴专用口型')}>
                            <input type="checkbox" checked={draft.live2dOptions.includePoutMouth} disabled={!!busy} onChange={e => updateLive2dOption({ includePoutMouth: e.target.checked })} />{tUi('生成嘟嘴 O/U 专用口型')}</label>
                    </div>}
                    {source && <button type="button" className="cp-normalize-btn" disabled={!!busy || !model}
                        title={tUi('适合多视角设定图或大透视斜姿：先转为标准正面中性 A-pose 基准立绘再拆件；普通单张角色图可直接跳过按原位拆')}
                        onClick={normalizeToFrontPose}>
                        <Sparkles size={13} />{tUi('可选：先转为标准正面立绘')}
                    </button>}
                </div>}
                {!ready && draft.splitMode === 'analyze' && <label className="cp-check" title={tUi('在子骨骼关节中心自动扩展圆形补全区，避免 Spine 旋转裂口')}>
                    <input type="checkbox" checked={draft.jointOverlap} disabled={!!busy} onChange={e => update({ jointOverlap: e.target.checked, fills: {} })} />{tUi('预留 Spine 关节旋转余量')}</label>}
                {!ready && draft.splitMode === 'analyze' && <label className="cp-check"><input type="checkbox" checked={draft.autoFill} disabled={!!busy} onChange={e => update({ autoFill: e.target.checked })} />{tUi('拆件时自动补全遮挡')}</label>}
            </section>
            <section><div className="cp-section-title"><h2>{tUi(draft.splitMode === 'live2d' && !ready ? '精细拆件母图清单' : '部件清单')}</h2>
                {draft.splitMode === 'live2d' && !ready && draft.live2dBlueprint
                    ? <small>{tUi('{0} 组 · 约 {1} 层', live2dEnabledSheets.length, live2dExpectedTotal)}</small>
                    : draft.groups.length > 0 && <small>{enabled.length} / {draft.groups.length}</small>}</div>
                {draft.splitMode === 'live2d' && !ready ? (
                    !draft.live2dBlueprint
                        ? <div className="cp-empty-list"><Layers2 size={21} strokeWidth={1.4} /><span>{tUi('上传任意角色图即可直接点下方「一键 Live2D 精细拆件」，或先「规划母图清单」预览调整。')}</span></div>
                        : <div className="cp-list">{[...draft.live2dBlueprint.sheets].reverse().map(slot => {
                            const cached = Boolean(draft.live2dSheets?.[slot.id]);
                            const errMsg = errors[`sheet:${slot.id}`];
                            const badge = slot.microSplit === 'features_neutral'
                                ? (draft.live2dOptions.jellyEyes ? '果冻眼/整眼+眉口' : '眼+眉+闭口')
                                : slot.microSplit === 'expr_alt'
                                    ? '闭眼+口腔4层'
                                    : slot.microSplit === 'mouth_pout'
                                        ? 'O/U口型'
                                        : slot.category === 'limb'
                                            ? '关节球头补齐'
                                            : slot.splitLR
                                                ? '自动拆左右'
                                                : slot.id === 'body_inner'
                                                    ? '含延伸颈+颈影'
                                                    : slot.id === 'face_base'
                                                        ? (draft.live2dOptions.splitFacialFeatures ? '干净脸底模' : '完整脸含五官')
                                                        : '独立层';
                            return <div key={slot.id} className={'cp-part-row cp-sheet-row' + (!slot.enabled ? ' is-disabled' : '')}>
                                <input type="checkbox" aria-label={tUi('拆出{0}', slot.name)} disabled={!!busy} checked={slot.enabled}
                                    onChange={e => updateLive2dSheet(slot.id, { enabled: e.target.checked })} />
                                <div className="cp-sheet-info">
                                    <strong>{slot.name}</strong>
                                    <span className="cp-sheet-meta">
                                        <em>{tUi(badge)}</em>
                                        <small>{errMsg ? tUi('失败可重试') : cached ? tUi('已缓存') : tUi('约 {0} 层', slot.expectedLayers)}</small>
                                    </span>
                                </div>
                                {slot.enabled && model && source && <button type="button" className="ed-icon" disabled={!!busy}
                                    title={tUi(cached ? '单独重拆这一组母图' : '仅生成这一组母图')}
                                    onClick={() => executeLive2dSplit([slot.id])}>
                                    <RefreshCw size={13} />
                                </button>}
                            </div>;
                        })}</div>
                ) : !draft.groups.length ? <div className="cp-empty-list"><Layers2 size={21} strokeWidth={1.4} /><span>{tUi('识别后，在这里选择要拆出的部件。')}</span></div> :
                    <div className="cp-list">{[...draft.groups].reverse().map(g => {
                        const im = images.find(item => item.cut.id === g.id);
                        const saved = !ready || im?.filled ? draft.fills[g.id] : undefined;
                        return <div key={g.id} className={'cp-part-row' + (selected === g.id ? ' is-selected' : '')}>
                            {ready ? <button className="ed-icon" disabled={!!busy || !g.enabled} aria-label={tUi(g.visible ? '隐藏{0}' : '显示{0}', g.name)}
                                onClick={() => changeGroup(g.id, { visible: !g.visible })}>{g.visible && g.enabled ? <Eye size={15} /> : <EyeOff size={15} />}</button>
                                : <input type="checkbox" aria-label={tUi('拆出{0}', g.name)} disabled={!!busy} checked={g.enabled} onChange={e => changeGroup(g.id, { enabled: e.target.checked })} />}
                            <button className="cp-part-select" aria-pressed={selected === g.id} onClick={() => select(g.id)}>
                                {im && <span className="cp-mini"><PartThumbnail image={im} /></span>}<strong>{g.name}</strong>
                                <small title={saved?.method === 'edge' ? tUi('沿原图的颜色和描边补全了窄遮挡。') : saved?.method === 'extract' ? tUi('已使用绘画模型结合整图语义重新提取该部件。') : undefined}>
                                    {tUi(!g.enabled ? '已排除' : draft.gaps?.[g.id] ? '待补缺失' : saved?.method === 'extract' ? '语义重提' : saved?.method === 'edge' ? '本地补全' : saved ? '已补全' : errors[g.id] ? '待重试' : im?.cut.missing ? (im.cut.jointOverlap ? '待补关节/遮挡' : '有遮挡') : im ? '已拆出' : g.members.length > 1 ? `合并 ${g.members.length} 件` : '')}</small></button></div>;
                    })}</div>}
                {ready && images.some(im => im.cut.id === REMAINDER) && <label className="cp-check"><input type="checkbox" checked={draft.remainder} disabled={!!busy}
                    onChange={e => update({ remainder: e.target.checked })} />{tUi('带上未拆区域底板')}</label>}
            </section>
            {group && <section className="cp-inspector"><div className="cp-section-title"><h2>{tUi('当前部件')}</h2><small>{entry ? `${entry.bounds.width} × ${entry.bounds.height} px` : tUi('原图轮廓已标记')}</small></div>
                <label className="cp-field">{tUi('名称')}<input value={group.name} maxLength={80} disabled={!!busy} onChange={e => changeGroup(group.id, { name: e.target.value })}
                    onBlur={() => { if (!group.name.trim()) changeGroup(group.id, { name: draft.parts.find(p => p.id === group.id)!.name }); }} /></label>
                {!ready && group.members.length === 1 && <div className="cp-inspector-actions">
                    <button className="cp-edit-shape" disabled={!!busy} aria-pressed={editing} onClick={() => { setEditing(!editing); setView('source'); }}>
                        <ScanLine size={14} />{tUi(editing ? '完成轮廓微调' : '微调轮廓和关节')}</button>
                    <button className="cp-edit-shape" disabled={!!busy || !chat || !source}
                        title={tUi('将当前部件放大到局部高清特写，由看图模型按 Spine 规范自动剔除误框邻件、修顺折线并校准关节点')}
                        onClick={() => refinePartsWithAi([group.members[0]])}>
                        <Sparkles size={14} />{tUi('AI 局部精修')}</button>
                </div>}
                {editing && <><button className="cp-edit-shape cp-fit-outline" disabled={!!busy} onClick={fitSelected}><ScanLine size={14} />{tUi('贴合原图外缘')}</button>
                    <p className="cp-edit-hint">{tUi('拖动白点调整轮廓，右键或 Delete 删除。用预览上方的「添加轮廓点」沿边加点，绿点可调整旋转中心。')}</p></>}
                {!ready && draft.groups.length > 1 && <div className="cp-merge">
                    <NodeParamDropdown
                        scopeId="character-parts"
                        dropdownType="merge-target"
                        ariaLabel={tUi('合并到部件')}
                        value={mergeInto}
                        unmatchedLabel={tUi('合并到其他部件…')}
                        options={draft.groups.filter(g => g.id !== selected).map(g => ({ value: g.id, label: g.name }))}
                        translateLabels={false}
                        isDark={isDark}
                        activeDropdown={dropdown}
                        setActiveDropdown={setDropdown}
                        onSelect={setMergeInto}
                        disabled={!!busy}
                        menuPlacement="auto"
                        trackAnchorAnimation={false}
                        className="cp-dropdown cp-merge-dropdown"
                        buttonClassName="cp-dropdown-trigger"
                        menuClassName="cp-dropdown-menu"
                    />
                    <button disabled={!mergeInto || !!busy} onClick={() => { update({ groups: mergePartGroups(draft.groups, selected, mergeInto), fills: {} }); select(mergeInto); }}>{tUi('合并')}</button></div>}
                {!ready && group.enabled && <div className="cp-inspector-actions">
                    <button disabled={!model || !!busy || !source}
                        title={tUi('不重跑全部识别和其他已完成部件，只单独补全/精拆当前这一件')}
                        onClick={() => processSingleFromList(group.id, 'extract')}>
                        <RefreshCw size={14} />{tUi(errors[group.id] ? '单独重试这一件' : draft.fills[group.id] ? '单独重补这一件' : '单独补全这一件')}
                    </button>
                </div>}
                {draft.gaps?.[selected] && <p className="cp-edit-hint">{tUi('缺失位置：')}{draft.gaps[selected]}</p>}
                {ready && entry && <div className="cp-inspector-actions">
                    {draft.gaps?.[selected] && <button disabled={!model || !!busy} onClick={() => fillGaps([selected])}><Sparkles size={14} />{tUi('补全缺失位置')}</button>}
                    {entry.cut.missing > 0 && <button disabled={!model || !!busy} onClick={() => void action('准备补图…', signal => complete([entry], signal, true))}><RefreshCw size={14} />{tUi(draft.fills[selected]?.method === 'edge' ? '用模型重补' : draft.fills[selected] ? '重新补这一件' : '只补这一件')}</button>}
                    {(() => {
                        const sheetId = draft.parts.find(p => p.id === selected)?.live2d?.sheetId;
                        if (!sheetId || !draft.live2dBlueprint) return null;
                        return <button disabled={!model || !!busy}
                            title={tUi('仅重新生成当前部件所属的 Live2D 母图并重新微拆，其他已拆母图自动复用缓存')}
                            onClick={() => executeLive2dSplit([sheetId])}>
                            <RefreshCw size={14} />{tUi('重拆所属母图组')}
                        </button>;
                    })()}
                    <button disabled={!model || !!busy} title={tUi('当该部件遮挡严重、发丝复杂或轮廓切不干净时，直接用绘画模型结合整图语义提取完整透明件')} onClick={() => void action('准备语义重提…', signal => extractSingle(entry, signal))}><Sparkles size={14} />{tUi(errors[selected] ? '重试精拆这一件' : 'AI 语义重提整件')}</button>
                </div>}
                {errors[selected] && <p className="cp-error" role="alert">{tUi(errors[selected])}</p>}
                {ready && entry && group.members.length === 1 && <div className="cp-layer-chat">
                    <div className="cp-section-title"><h2>{tUi('单独编辑当前层')}</h2><small>{model?.modelName || tUi('生图/Flow')}</small></div>
                    <div className="cp-chat-input" style={{ marginBottom: 10 }}>
                        <textarea rows={2} value={layerEditInput} maxLength={400} disabled={!!busy} placeholder={tUi('编辑这一层（如：去杂物、补全轮廓、改配色），Enter 发送')}
                            onChange={e => setLayerEditInput(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); editSelectedLayer(); } }} />
                        <button type="button" className="ed-primary" disabled={!layerEditInput.trim() || !model || !!busy} onClick={editSelectedLayer} aria-label={tUi('单独编辑当前层')} title={tUi('仅编辑当前选中的这一层，支持 Flow 渠道与全部生图模型')}><Sparkles size={14} /></button>
                    </div>
                    <div className="cp-section-title"><h2>{tUi('发送当前层二次拆图')}</h2><small>{draft.splitMode === 'nb3-google' || (draft.splitMode !== 'nb3' && draft.splitMode !== 'flow' && isNanoBanana3OfficialModel(model?.id)) ? 'NB3 · Google' : draft.splitMode === 'nb3' || (draft.splitMode !== 'flow' && isNanoBanana3FalModel(model?.id)) ? 'NB3 · Fal' : 'NB3 · Flow'}</small></div>
                    <div className="cp-chat-log" role="log" aria-live="polite">{(draft.chats?.[selected] ?? []).length
                        ? (draft.chats?.[selected] ?? []).map(t => <p key={t.id} className={`cp-chat-turn is-${t.role}${t.failed ? ' is-failed' : ''}`}>{t.text}</p>)
                        : <p className="cp-chat-empty">{tUi('可直接点「一键二次拆图」，或输入指令（如：拆成头发、脸部和五官）后发送。')}</p>}</div>
                    <div className="cp-chat-input"><textarea rows={2} value={chatInput} maxLength={400} disabled={!!busy} placeholder={tUi('可选：描述怎么拆这一层，Enter 发送')}
                        onChange={e => setChatInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); resplitSelected(true); } }} />
                        <button type="button" className="ed-primary" disabled={!!busy} onClick={() => resplitSelected(true)} aria-label={tUi('发送二次拆图')} title={tUi('把当前层送入 Flow / NB3 二次拆图，留空则自动细分，结果按原位替换为子部件')}><Send size={14} /></button></div>
                </div>}
            </section>}
        </div><div className="ed-generate-panel cp-actions">
            <div role="status" className="cp-status">{busy && <Loader2 className="ed-spin" size={15} />}{tUi(busy || notice || (!source ? '请先导入任意一张角色立绘' : draft.splitMode === 'live2d' && !ready ? (draft.live2dBlueprint ? '可勾选要拆的母图组，点击下方开始精细拆件' : (!chat ? '请选择支持图片输入的看图模型' : !model ? '请选择补图模型（如 Nano Banana 3 / GPT-Image）' : '点击「一键 Live2D 精细拆件」，支持任意单张角色图直接拆')) : !draft.parts.length ? draft.splitMode !== 'analyze' ? '点击「NB3 按原图拆层」，按原图整图拆一次' : chat ? '识别将使用所选看图模型' : '请选择支持图片输入的看图模型' : ready ? '可切换部件显隐，检查遮挡下的内容' : '清单从前景到后景排列'))}</div>
            {!busy && draft.splitMode === 'live2d' && (ready || draft.live2dBlueprint) && <div className="cp-secondary">
                {ready && <button onClick={() => { update({ ready: false }); setImages([]); setView('source'); setNotice('已返回母图清单，已缓存的母图无需重复生成。'); }}>{tUi('调整母图清单')}</button>}
                {ready && draft.live2dBlueprint && Object.keys(draft.live2dSheets).length > 0 &&
                    <button onClick={realign} title={tUi('用已缓存的母图重新对齐，跳过已编辑的图层，不重新生图')}>{tUi('重新对齐')}</button>}
                {!ready && draft.live2dBlueprint && <button disabled={!chat || !source} onClick={planLive2d}>{tUi('重新规划母图')}</button>}
                {!ready && Object.keys(draft.live2dSheets || {}).length > 0 && <button onClick={() => { update({ live2dSheets: {} }); setNotice('已清空母图缓存，下次将全部重新生成。'); }}>{tUi('清空母图缓存')}</button>}
            </div>}
            {!busy && draft.splitMode !== 'live2d' && draft.parts.length > 0 && <div className="cp-secondary">{ready ? <button onClick={() => { update({ ready: false }); setImages([]); setView('source'); setNotice('调整清单后可再次拆件。'); }}>{tUi('调整清单')}</button>
                : <><button disabled={draft.splitMode === 'analyze' && !chat} onClick={draft.splitMode === 'analyze' ? analyze : splitDirect}>{tUi(draft.splitMode === 'analyze' ? '重新识别' : '重新拆层')}</button>
                    <button disabled={!chat || !source || !enabled.length}
                        title={tUi('并发将所有勾选部件放大局部，由视觉模型逐件精修轮廓、剔除误框邻件并消除折线')}
                        onClick={() => refinePartsWithAi(enabled.flatMap(g => g.members))}>{tUi('AI 精修全部轮廓')}</button>
                    {draft.groups.some(g => g.members.length > 1) && <button onClick={() => { const groups = partGroups(draft.parts); update({ groups, fills: {} }); select(groups.at(-1)!.id); }}>{tUi('还原分组')}</button>}</>}</div>}
            {busy ? <button className="ed-primary" disabled={job.current?.signal.aborted} onClick={() => { job.current?.abort(); setBusy('正在停止当前操作…'); }}>{tUi('停止后续操作')}</button>
                : draft.splitMode === 'live2d' && !ready ? (
                    draft.live2dBlueprint ? <div className="cp-primary-stack">
                        <button className="ed-primary" disabled={!source || !model || !live2dEnabledSheets.length} onClick={() => executeLive2dSplit()}>
                            <Sparkles size={16} />{tUi('开始 Live2D 精细拆件（约 {0} 层）', live2dExpectedTotal)}
                        </button>
                    </div> : <div className="cp-primary-stack">
                        <button className="ed-primary" disabled={!source || !chat || !model} onClick={() => executeLive2dSplit()}
                            title={tUi('自动规划当前角色的精细部件与五官锚点，像素锁定并发提取并自动微拆果冻眼/口腔/左右件')}>
                            <Sparkles size={16} />{tUi('一键 Live2D 精细拆件')}
                        </button>
                        <button className="cp-split-alt" disabled={!source || !chat} onClick={planLive2d}
                            title={tUi('先由看图模型列出角色专属母图清单，勾选调整后再开始生图拆层')}>
                            <ScanLine size={14} />{tUi('先规划母图清单（可勾选）')}
                        </button>
                    </div>
                )
                : draft.splitMode === 'live2d' && ready && live2dFailedSheetIds.length > 0 ? <button className="ed-primary" disabled={!model} onClick={() => executeLive2dSplit(live2dFailedSheetIds)}>
                    <RefreshCw size={15} />{tUi('重试失败的 {0} 组母图', live2dFailedSheetIds.length)}
                </button>
                : !draft.parts.length ? (draft.splitMode === 'analyze'
                    ? <button className="ed-primary" disabled={!source || !chat} onClick={analyze}><ScanLine size={16} />{tUi('识别部件')}</button>
                    : <button className="ed-primary" disabled={!source} onClick={splitDirect}
                        title={tUi('Nano Banana 3 按原图整图拆一次，不加约束；之后选中图层用对话继续拆')}><Layers2 size={16} />{tUi('NB3 按原图拆层')}</button>)
                : !ready ? <div className="cp-primary-stack">
                    <button className="ed-primary" disabled={!source || !enabled.length || !model} onClick={splitWithSpineAi}
                        title={tUi('使用所选补图模型，按游戏 Spine 关节球头与遮挡规范逐件高清精拆，自动跳过已完成部件')}>
                        <Sparkles size={16} />{unfilledEnabled.length > 0 && unfilledEnabled.length < enabled.length
                            ? tUi('仅精拆剩余 {0} 件', unfilledEnabled.length)
                            : tUi('Spine 逐件精拆（{0} 件）', enabled.length)}
                    </button>
                    <button className="cp-split-alt" disabled={!source || !enabled.length || (draft.autoFill && !model)} onClick={split}
                        title={tUi('按识别轮廓在本地像素裁切原图，并按需用补图模型补全遮挡与关节')}>
                        <Scissors size={14} />{tUi('本地裁切 {0} 个部件', enabled.length)}
                    </button>
                </div>
                : gapIds.length ? <button className="ed-primary" disabled={!model} onClick={() => fillGaps(gapIds)}>
                    <Sparkles size={15} />{tUi('补全缺失位置（{0} 件）', gapIds.length)}
                </button>
                : pending.length ? <button className="ed-primary" disabled={!model} onClick={retryPending}>
                    <Sparkles size={15} />{failedImages.length ? tUi('重试失败的 {0} 件', failedImages.length) : tUi('补全剩余 {0} 件', pending.length)}
                </button>
                : <div className="cp-done"><Check size={15} />{tUi('部件已就绪')}</div>}
        </div></aside></div>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) importFile(file); }} />
        {picker && <StudioMotionAssetPicker kind="image" title={tUi('选择角色立绘')} history={history} getCanvasNodes={getCanvasNodes} onClose={() => setPicker(false)}
            onUpload={() => { setPicker(false); fileInput.current?.click(); }} onPick={importFile} />}
    </section>, host);
}
