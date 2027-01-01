/**
 * Live2D / 2D 游戏精细拆件 · 蓝图规划 + 原生透明像素锁定生图 + 通用微拆装配运行时
 *
 * 核心亮点：
 * 1. 自动主体聚焦工作框 (SubjectWorkCrop)：宽图/留白图自动聚焦到角色主体并匹配标准生图比例，
 *    避免 1K 生图糊脸与比例拉伸错位，产出图层 100% 像素级映射回原图坐标。
 * 2. 原生透明通道直出：自动识别 Nano Banana 3 Fal (`nb3Background: 'transparent'`)、GPT-Image-1.5/2
 *    直接输出原生 RGBA 透明 PNG，彻底告别荧光绿幕与绿边残留。
 * 3. 游戏级四肢左右独立补齐：支持左右手/脚各自独立生成与上下节分段（上臂/前臂手、大腿/小腿脚），
 *    被躯干遮挡的远侧手脚完整补画，肩/肘/髋/膝关节连接端自动补齐圆头球头（Joint Cap）。
 * 4. 兼顾 Live2D 精细面部：支持大眼 7 层果冻眼、AIUEO 张口口腔、微笑闭眼、嘟嘴 O/U；
 *    Q 版小眼与 3/4 侧脸自动保护防拆碎/防鼻影糊脸。
 */
import type { ApiConfig } from '../../config/api.types';
import { apiConfigManager } from '../../config';
import { getResolutionsForModel } from '../../config/api.constants';
import { resolveModelTemplateId } from '../../config/customModelTemplates';
import { flowImageOptions, isFlowWebModel, nearestFlowRatio } from '../../config/flowWebModels';
import { getOpenAiOfficialEfforts } from '../../config/openAiOfficialModels';
import type { EditImageRunner } from '../../app/generation/editImage/editImageExecution';
import { generateInFlow } from '../../app/workspaceBrowser/flowWebGeneration';
import { getBlobFromUrl } from '../../hooks/useGeneration/helpers';
import { getGoogleOfficialChatEfforts, isNanoBanana3OfficialModel } from '../../config/googleOfficialModels';
import { DEFAULT_CHAT_MAX_TOKENS, supportsReasoningEffortForModel } from '../../utils/reasoningEffort';
import { isGptImage2ApiModel } from '../../utils/gptImage2OfficialSize';
import { isNanoBanana3FalModel } from '../../utils/nanoBanana3Fal';
import { transparentizeLayer } from '../../services/oneClickLayerSplitRuntime';
import { requestCommerceVision, VisionOutputLimitError } from '../commerce/commerceAnalysis';
import { loadRepairImage, repairBlob, repairCanvas } from '../cutoutRepair/repairMedia';
import { detectCanvasAlpha } from '../imageExtract/imageExtractEngine';
import type { Bounds, CharacterPart, Point } from './characterParts';
import { partReference, runWithConcurrency } from './characterPartsRuntime';
import { closedEyeLayer, createSheetMatcher, expressionTransform, needsTransform } from './live2dRegistration';
import {
    alignLayerToMaster,
    buildAdaptiveNeckShadow,
    cleanAlphaSpecks,
    computeSubjectWorkCrop,
    copyRgbaRegion,
    cropRgbaWithPadding,
    extractAdaptiveNose,
    hasVisiblePixels,
    normalizedBoxToPixels,
    removeChromaMatte,
    splitAdaptiveJellyEye,
    splitAdaptiveOpenMouth,
    splitLeftRightAdaptive,
    type RgbaImage,
    type SubjectWorkCrop,
} from './live2dMicroSplit';

export type Live2dCategory = 'hair' | 'body' | 'limb' | 'outfit' | 'accessory' | 'head' | 'face';
export type Live2dMicroSplitKind = 'none' | 'features_neutral' | 'expr_alt' | 'mouth_pout';
export type CharacterPoseType = 'front' | 'three_quarter' | 'side';

export interface Live2dSheetSlot {
    id: string;
    name: string;
    category: Live2dCategory;
    zOrder: number;
    splitLR: boolean;
    microSplit: Live2dMicroSplitKind;
    parentId: string | null;
    prompt: string;
    enabled: boolean;
    expectedLayers: number;
    meshCols: number;
    meshRows: number;
}

export interface Live2dLandmarks {
    midX: number; // 0..1000（相对 workCrop）
    headPivot: Point; // [x, y] 0..1000
    neckPivot: Point; // [x, y] 0..1000
    eyeR: [number, number, number, number]; // 画面左侧 / 角色右眼
    eyeL: [number, number, number, number]; // 画面右侧 / 角色左眼
    browR: [number, number, number, number];
    browL: [number, number, number, number];
    mouth: [number, number, number, number];
    nose: [number, number, number, number];
    eyeColorDesc: string;
    poseType: CharacterPoseType;
    isFrontFacing: boolean;
}

export interface Live2dBlueprint {
    artStyle: string;
    bgColorName: string;
    bgColorHex: string;
    bgColorRgb: [number, number, number];
    /** 聚焦角色主体的标准比例工作框（相对原始画布），所有母图在此高清坐标系生成后再精确映射回原图 */
    workCrop?: SubjectWorkCrop;
    landmarks: Live2dLandmarks;
    sheets: Live2dSheetSlot[];
}

export interface Live2dSplitOptions {
    /** 游戏级左右手脚独立补齐（含被遮挡的远侧肢体与肩/髋关节球头） */
    limbFullCompletion: boolean;
    /** 四肢细分上下节（上臂+前臂手 / 大腿+小腿脚，肘/膝圆头闭合） */
    limbSegments: boolean;
    /** 五官独立细分：关闭时五官完整保留在脸部/头部上，不再单独拆出眼/眉/嘴 */
    splitFacialFeatures: boolean;
    /** 7 层果冻眼精细微拆（大眼拆 7 层，小眼自动整眼保护） */
    jellyEyes: boolean;
    /** AIUEO 张口口腔分层 */
    aiueoMouth: boolean;
    /** 微笑闭眼替换层 */
    includeClosedEyes: boolean;
    /** 嘟嘴 O/U 专用口型 */
    includePoutMouth: boolean;
}

export const DEFAULT_LIVE2D_OPTIONS: Live2dSplitOptions = {
    limbFullCompletion: true,
    limbSegments: true,
    splitFacialFeatures: true,
    jellyEyes: true,
    aiueoMouth: false,
    includeClosedEyes: false,
    includePoutMouth: false,
};

export interface Live2dDecomposedLayer {
    id: string;
    name: string;
    parent: string | null;
    group: Live2dCategory;
    zIndex: number;
    clipBy?: string;
    pivot: Point; // 0..1000（相对原始 source 画布）
    meshCols: number;
    meshRows: number;
    bounds: Bounds; // 相对原始 source 画布像素坐标
    canvas: HTMLCanvasElement;
    png: Blob;
    sheetId: string;
    defaultVisible?: boolean;
}

function clamp1000(v: unknown, fallback: number): number {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(1000, Math.round(n * 10) / 10));
}

function parsePoint(v: unknown, fallback: Point): Point {
    if (!Array.isArray(v) || v.length !== 2) return fallback;
    return [clamp1000(v[0], fallback[0]), clamp1000(v[1], fallback[1])];
}

function parseBox(v: unknown, fallback: [number, number, number, number]): [number, number, number, number] {
    if (!Array.isArray(v) || v.length !== 4) return fallback;
    const x1 = clamp1000(v[0], fallback[0]);
    const y1 = clamp1000(v[1], fallback[1]);
    const x2 = clamp1000(v[2], fallback[2]);
    const y2 = clamp1000(v[3], fallback[3]);
    if (Math.abs(x2 - x1) < 2 || Math.abs(y2 - y1) < 2) return fallback;
    return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
}

/** 兜底纯色底（避免荧光绿幕染绿边，仅支持干净白底/中性浅灰底） */
function parseFallbackBg(hex: string): { hex: string; rgb: [number, number, number]; name: string } {
    const cleaned = (hex || '').trim().toUpperCase();
    const m = /^#?([0-9A-F]{6})$/.exec(cleaned);
    if (!m) return { hex: '#FFFFFF', rgb: [255, 255, 255], name: '纯白底 (#FFFFFF)' };
    const n = parseInt(m[1], 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    // 禁止高饱和荧光绿幕/品红幕导致描边染绿/染紫，自动转为中性浅灰底
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (sat > 45) {
        return { hex: '#DCE0E6', rgb: [220, 224, 230], name: '中性浅灰底 (#DCE0E6)' };
    }
    if (r > 242 && g > 242 && b > 242) {
        return { hex: '#FFFFFF', rgb: [255, 255, 255], name: '纯白底 (#FFFFFF)' };
    }
    return { hex: `#${m[1]}`, rgb: [r, g, b], name: `中性纯色底 (#${m[1]})` };
}

function canvasToRgba(canvas: HTMLCanvasElement): RgbaImage {
    const ctx = canvas.getContext('2d')!;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { width: canvas.width, height: canvas.height, data: imgData.data };
}

function rgbaToCanvas(img: RgbaImage): HTMLCanvasElement {
    const { canvas, ctx } = repairCanvas(img.width, img.height);
    const imgData = ctx.createImageData(img.width, img.height);
    imgData.data.set(img.data);
    ctx.putImageData(imgData, 0, 0);
    return canvas;
}

/** 根据 workCrop 从原始画布裁出高清聚焦工作画布（严格匹配标准比例，零拉伸） */
export function buildWorkCanvas(source: HTMLCanvasElement, crop: SubjectWorkCrop): HTMLCanvasElement {
    if (!crop.isCropped) return source;
    const { canvas, ctx } = repairCanvas(crop.width, crop.height);
    ctx.clearRect(0, 0, crop.width, crop.height);
    ctx.drawImage(source, -crop.x, -crop.y);
    return canvas;
}

/** 最接近原图比例的 API 比例字符串 */
export function nearestStandardRatio(width: number, height: number): string {
    const candidates = ['1:1', '3:4', '4:3', '2:3', '3:2', '4:5', '5:4', '9:16', '16:9'];
    if (!(width > 0 && height > 0)) return '3:4';
    const target = Math.log(width / height);
    let best = '3:4';
    let diff = Infinity;
    for (const r of candidates) {
        const [a, b] = r.split(':').map(Number);
        const d = Math.abs(Math.log(a / b) - target);
        if (d < diff) {
            diff = d;
            best = r;
        }
    }
    return best;
}

/**
 * 检测当前补图模型是否支持 API 级原生透明通道，并返回对应的 sourceSettings。
 * 支持：Nano Banana 3 Fal / Google 官方 (`background: 'transparent'`, `output_format: 'png'`)、GPT-Image-1.5 / GPT-Image-2。
 */
export function resolveNativeTransparentSettings(config: ApiConfig): Record<string, unknown> | null {
    if (isFlowWebModel(config.id)) return null;
    const template = resolveModelTemplateId(config, config.id);
    if (
        isNanoBanana3FalModel(config.id) ||
        isNanoBanana3FalModel(template) ||
        isNanoBanana3OfficialModel(config.id) ||
        isNanoBanana3OfficialModel(template)
    ) {
        return {
            nb3Background: 'transparent',
            gptImageOutputFormat: 'png',
            nb3ThinkingLevel: 'medium',
        };
    }
    if (!config.customProtocol && (template.replace(/-official$/, '') === 'gpt-image-1.5' || isGptImage2ApiModel(template))) {
        return {
            gptImageBackground: 'transparent',
            gptImageOutputFormat: 'png',
        };
    }
    return null;
}

/**
 * 统一调用图片编辑模型（兼容 Flow 网页渠道 + 全部外部 API 生图模型 + 原生透明参数）
 */
async function runUnifiedImageEdit(input: {
    baseCanvas: HTMLCanvasElement;
    prompt: string;
    config: ApiConfig;
    group: string;
    run: EditImageRunner;
    signal: AbortSignal;
    ratio?: string;
    extraRefs?: string[];
    preferTransparent?: boolean;
    onStatus?: (msg: string) => void;
}): Promise<HTMLCanvasElement> {
    const { baseCanvas, prompt, config, group, run, signal } = input;
    signal.throwIfAborted();
    const ratio = input.ratio || (isFlowWebModel(config.id) ? nearestFlowRatio(baseCanvas.width, baseCanvas.height) : nearestStandardRatio(baseCanvas.width, baseCanvas.height));
    let resultUrl = '';

    if (isFlowWebModel(config.id)) {
        const baseBlob = await repairBlob(baseCanvas);
        const refBlobs: Blob[] = [baseBlob];
        if (input.extraRefs?.length) {
            for (const url of input.extraRefs) {
                refBlobs.push(await getBlobFromUrl(url, { compressForApi: false }));
            }
        }
        const opts = flowImageOptions(config.id, { ratio, resolution: '1K', reasoningEffort: 'low' });
        resultUrl = await generateInFlow({
            scope: 'default',
            kind: 'image',
            prompt,
            image: opts,
            references: async () => refBlobs,
            check: () => { signal.throwIfAborted(); },
            progress: (msg) => input.onStatus?.(`Flow 渠道：${msg}`),
        });
    } else {
        const transparentSettings = input.preferTransparent ? resolveNativeTransparentSettings(config) : null;
        const resolutions = getResolutionsForModel(config.id);
        const resolution = resolutions.find(r => r.toUpperCase() === '1K') || resolutions[0] || '1K';
        const urls = await run(baseCanvas.toDataURL('image/png'), prompt, config, ratio, resolution, {
            platformGroup: group,
            rawPrompt: true,
            preserveImageDimensions: true,
            refImages: input.extraRefs?.length ? input.extraRefs : undefined,
            ...(transparentSettings ? { sourceSettings: transparentSettings } : {}),
        });
        resultUrl = urls?.find(Boolean) || '';
    }

    signal.throwIfAborted();
    if (!resultUrl) throw new Error('生图模型未返回图片，请重试或切换补图模型。');
    const blob = await getBlobFromUrl(resultUrl, { compressForApi: false });
    signal.throwIfAborted();
    return loadRepairImage(blob);
}

/**
 * 可选前置：把任意设定图/斜姿图转为标准正面中性 A-pose 基准立绘（3:4）。
 */
export async function normalizeCharacterToFrontMaster(input: {
    source: HTMLCanvasElement;
    instruction?: string;
    config: ApiConfig;
    group: string;
    run: EditImageRunner;
    signal: AbortSignal;
    onStatus?: (msg: string) => void;
}): Promise<{ canvas: HTMLCanvasElement; blob: Blob }> {
    const transparentSettings = resolveNativeTransparentSettings(input.config);
    const bgLine = transparentSettings
        ? 'Background: completely transparent PNG background (alpha = 0), no ground shadows, no borders.'
        : 'Background: clean uniform flat solid light-gray background (#E6E8EC), no cast ground shadows.';
    const prompt = [
        'Transform this character reference into a single canonical symmetrical front-facing Live2D / 2D game rigging master sheet (3:4 portrait).',
        'Pose: relaxed symmetrical front A-pose standing straight facing directly forward, arms gently angled away from the torso and legs slightly parted so sleeves and pants never fuse together.',
        'Expression: calm neutral wide-open eyes looking straight ahead, gentle closed smile, symmetrical eyebrows.',
        'Style: 100% faithful to the original character design, outfit details, hair silhouette, accessories, colors, and clean lineart with even flat anime/game cel shading.',
        bgLine,
        'Single full character centered cleanly with comfortable margin on all 4 sides, no text, no multiple views.',
        input.instruction?.trim() ? `Additional user requirement: ${input.instruction.trim()}` : '',
    ].filter(Boolean).join('\n');

    input.onStatus?.('正在将设定图规范化为标准正面立绘…');
    const generated = await runUnifiedImageEdit({
        baseCanvas: input.source,
        prompt,
        config: input.config,
        group: input.group,
        run: input.run,
        signal: input.signal,
        ratio: '3:4',
        preferTransparent: Boolean(transparentSettings),
        onStatus: input.onStatus,
    });
    const blob = await repairBlob(generated);
    return { canvas: generated, blob };
}

/** 构造 Live2D + 游戏四肢骨骼精细拆件蓝图规划提示词 */
export function buildLive2dBlueprintPrompt(instruction: string, options: Live2dSplitOptions): string {
    const limbGuide = options.limbFullCompletion
        ? (options.limbSegments
            ? `【游戏骨骼四肢优先级最高 — 8 节独立左右补齐】
必须把角色的左右手臂与左右双腿拆成独立、互相不粘连、关节处补齐圆头球头（Joint Cap）的 8 个核心部件，绝不要把四肢留在躯干里，也绝不要在 3/4 侧身时用左右一刀切：
   - 远侧/画面后方手臂先排在躯干后面，近侧/画面前方手臂排在躯干前面；远侧/后方腿排在骨盆/躯干后方，近侧/前方腿排在前方或同层。
   - 固定使用标准 id（按画面真实视角判断哪侧是左臂/右臂、哪侧在前景/后景，\`splitLR\` 必须为 \`false\`，每节独立生成以完整补齐被躯干遮挡的部分！）：
     * \`arm_R_upper\`（右上臂，肩关节画圆头闭合，补全被躯干/头发遮挡的肩膀与袖根）
     * \`arm_R_lower\`（右前臂与手，肘关节画圆头闭合，完整保留手掌与手指）
     * \`arm_L_upper\`（左上臂，若在身体后侧被躯干遮挡必须完整补画出肩关节圆头与袖筒！）
     * \`arm_L_lower\`（左前臂与手，肘关节画圆头闭合，若被身体挡住一半必须完整补齐前臂与手掌！）
     * \`leg_R_thigh\`（右大腿，髋关节画圆头闭合，补齐被裤腰/衣摆遮挡的大腿上段）
     * \`leg_R_shin\`（右小腿与脚/靴，膝关节画圆头闭合，完整保留整只鞋/脚）
     * \`leg_L_thigh\`（左大腿，髋关节画圆头闭合，补齐被前腿/衣摆遮挡部分）
     * \`leg_L_shin\`（左小腿与脚/靴，膝关节画圆头闭合，完整保留整只鞋/脚）`
            : `【游戏骨骼四肢优先级最高 — 4 肢左右独立完整补齐】
必须把左右手臂、左右双腿拆成 4 个独立母图（\`splitLR: false\`，各自独立生成完整实体，绝不留在躯干里）：
   - \`arm_R\`（右臂与手，肩关节画圆头闭合）
   - \`arm_L\`（左臂与手，若被躯干遮挡必须完整补齐肩/上臂/前臂/手掌）
   - \`leg_R\`（右腿与脚/靴，髋关节画圆头闭合）
   - \`leg_L\`（左腿与脚/靴，补齐被前腿/衣摆遮挡的完整腿与鞋）`)
        : '四肢可按画面简化拆分（双臂 `arms_sleeves` + 躯干与腿 `body_inner`）。';

    const exprGuide = !options.splitFacialFeatures
        ? '不需要 `features_neutral`、`expr_alt`、`mouth_pout`（用户选择五官不细分，眉眼鼻嘴完整保留在 `face_base` 脸上！）'
        : (options.aiueoMouth || options.includeClosedEyes)
            ? '包含替换表情母图 `expr_alt`（`microSplit: "expr_alt"`：同眼位微笑闭眼 + 同嘴位张口含上排牙与粉红舌头）'
            : '不需要 `expr_alt` 替换表情母图';
    const poutGuide = options.splitFacialFeatures && options.includePoutMouth
        ? '，并包含嘟嘴母图 `mouth_pout`（`microSplit: "mouth_pout"`）'
        : '';
    const faceGuide = options.splitFacialFeatures
        ? `- \`face_base\`（**必选**：干净完整的头部/脸部皮肤底模，彻底移除眉、眼、嘴、前刘海，补齐额头与脸颊皮肤，保留清晰干净的脸部外轮廓线；若是 3/4 侧脸请保留自然的侧脸鼻子立体结构不要强行擦糊）
- \`features_neutral\`（**必选**，\`microSplit: "features_neutral"\`：精确原位的双眉、睁开的双眼与闭口唇线，去掉脸皮与头发）
- ${exprGuide}${poutGuide}`
        : `- \`face_base\`（**必选**，命名为「头部与脸（含五官）」：**严格保留原画完整的眉毛、眼睛、鼻子与嘴巴不要擦除！**只移除前发刘海、后发、身体与颈下衣物，平滑补齐被刘海遮挡的额头皮肤与完整头部轮廓）
- ${exprGuide}`;

    return `你是资深游戏 2D Spine 与商用 Live2D 联合美术拆件总监。请仔细分析这张角色立绘，规划一套**像素锁定、遮挡完整补全、可直接导入游戏引擎与 Live2D 使用**的精细拆件母图清单与精准锚点。
${instruction.trim() ? `用户附加拆件要求：${instruction.trim()}` : ''}

【一、姿态与完整性铁律】
1. 准确判断角色朝向 \`poseType\`：正面对称站姿填 \`"front"\`，微侧/3/4 侧身填 \`"three_quarter"\`，纯侧面填 \`"side"\`。
2. 必须严格以当前画面真实存在的服饰、发型、配件为准，**绝不编造画面里没有的部件**；同时确保所有部件按 \`zOrder\` 叠回原位后 **100% 拼回完整角色，绝不能丢手、丢脚、缺领子、缺腰包或头身错位**！
3. 背景色 \`bgColorHex\` 请只从纯白 \`#FFFFFF\` 或中性浅灰 \`#DCE0E6\` 中二选一（角色大面积穿白衣选 \`#DCE0E6\`，否则选 \`#FFFFFF\`），**严禁使用绿幕或品红幕**。

【二、四肢与躯干核心拆件标准】
${limbGuide}
- \`body_inner\`（**必选**：纯躯干、领口、骨盆与**向上延展进入下巴的完整颈部**）：彻底移除左右手臂、左右双腿、头部和头发，把肩窝、腋下、胯部衣物与脖子完整闭合补齐！
- 若画面有明显可独立晃动的腰包/腰带/披风/外套/裙摆/武器，单列配件或服饰层（如 \`waist_pouch\`、\`outerwear\`、\`skirt\`、\`weapon\`）。

【三、头部、发型与面部拆件标准】
- \`back_hair\`（后发/后脑勺发丝，如有长发或露出的后脑头发则单列，补齐头颈背后）
- \`ears_only\`（独立耳朵：若是 3/4 侧身只露出一只耳朵，设置 \`splitLR: false\` 命名为可见那侧耳朵如「右耳」；正面对称露双耳设 \`splitLR: true\`）
${faceGuide}
- \`hair_bangs\`（**必选**：前发刘海与头顶发冠，去掉脸部皮肤，保留完整发丝描边）
- 如有独立双侧垂发可加 \`hair_sides\`，有呆毛可加 \`ahoge\`。

【四、千分坐标锚点 \`[0..1000]\`（相对输入图）】
给出精准 \`midX\`、\`headPivot\`（头颈交界）、\`neckPivot\`（锁骨/颈根）、\`eyeR\`（画面左侧眼）、\`eyeL\`（画面右侧眼）、\`browR\`、\`browL\`、\`mouth\`、\`nose\`、\`eyeColorDesc\`。

【五、母图 Prompt 写作要求】
每个 sheet 的 \`prompt\` 用精准英文写给图像编辑模型：明确指出只保留哪一个具体部件、彻底移除哪些邻近部件、以及必须补全哪一端的关节圆头（rounded closed joint cap with matching dark/colored outline）或被遮挡衣物/皮肤！

只返回紧凑合法 JSON，不要代码块和多余文字：
{"artStyle":"高密度画风、描边粗细、明暗质感与主色调锁定","bgColorHex":"#FFFFFF","landmarks":{"midX":500,"headPivot":[500,450],"neckPivot":[500,510],"eyeR":[440,340,490,390],"eyeL":[530,340,580,390],"browR":[435,315,492,338],"browL":[528,315,582,338],"mouth":[490,415,545,438],"nose":[505,380,535,410],"eyeColorDesc":"深棕色","poseType":"three_quarter","isFrontFacing":false},"sheets":[{"id":"arm_L_upper","name":"左上臂","category":"limb","zOrder":5,"splitLR":false,"microSplit":"none","parentId":"body_inner","meshCols":8,"meshRows":10,"prompt":"..."}]}`;
}

const VALID_CATEGORIES = new Set<Live2dCategory>(['hair', 'body', 'limb', 'outfit', 'accessory', 'head', 'face']);
const VALID_MICRO = new Set<Live2dMicroSplitKind>(['none', 'features_neutral', 'expr_alt', 'mouth_pout']);

function estimateSheetLayerCount(slot: Pick<Live2dSheetSlot, 'id' | 'splitLR' | 'microSplit'>, options: Live2dSplitOptions): number {
    if (slot.microSplit === 'features_neutral') {
        return 3 + (options.jellyEyes ? 14 : 2);
    }
    if (slot.microSplit === 'expr_alt') {
        return (options.includeClosedEyes ? 2 : 0) + (options.aiueoMouth ? 4 : 0);
    }
    if (slot.microSplit === 'mouth_pout') return 1;
    if (slot.id === 'body_inner') return 2; // body_inner + neck_shadow
    return slot.splitLR ? 2 : 1;
}

export function parseLive2dBlueprint(text: string, options: Live2dSplitOptions, workCrop?: SubjectWorkCrop): Live2dBlueprint {
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    let raw: Record<string, unknown>;
    try {
        raw = JSON.parse(cleaned);
    } catch {
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start < 0 || end <= start) throw new Error('Live2D 精细拆件规划返回格式无效，请重试或更换看图模型。');
        try {
            raw = JSON.parse(cleaned.slice(start, end + 1));
        } catch {
            throw new Error('Live2D 精细拆件规划 JSON 解析失败，请重试。');
        }
    }

    const bg = parseFallbackBg(typeof raw.bgColorHex === 'string' ? raw.bgColorHex : '#FFFFFF');
    const lm = (raw.landmarks && typeof raw.landmarks === 'object' ? raw.landmarks : {}) as Record<string, unknown>;
    const midX = clamp1000(lm.midX, 500);
    const poseRaw = typeof lm.poseType === 'string' ? lm.poseType.trim().toLowerCase() : '';
    const poseType: CharacterPoseType = poseRaw === 'side' ? 'side' : poseRaw === 'three_quarter' ? 'three_quarter' : (lm.isFrontFacing === false ? 'three_quarter' : 'front');
    const landmarks: Live2dLandmarks = {
        midX,
        headPivot: parsePoint(lm.headPivot, [midX, 380]),
        neckPivot: parsePoint(lm.neckPivot, [midX, 440]),
        eyeR: parseBox(lm.eyeR, [Math.max(0, midX - 110), 215, Math.max(10, midX - 25), 275]),
        eyeL: parseBox(lm.eyeL, [Math.min(990, midX + 25), 215, Math.min(1000, midX + 110), 275]),
        browR: parseBox(lm.browR, [Math.max(0, midX - 115), 185, Math.max(10, midX - 25), 215]),
        browL: parseBox(lm.browL, [Math.min(990, midX + 25), 185, Math.min(1000, midX + 115), 215]),
        mouth: parseBox(lm.mouth, [Math.max(0, midX - 36), 288, Math.min(1000, midX + 36), 322]),
        nose: parseBox(lm.nose, [Math.max(0, midX - 12), 264, Math.min(1000, midX + 12), 284]),
        eyeColorDesc: typeof lm.eyeColorDesc === 'string' && lm.eyeColorDesc.trim() ? lm.eyeColorDesc.trim().slice(0, 80) : '原画瞳色',
        poseType,
        isFrontFacing: poseType === 'front',
    };

    const rawSheets = Array.isArray(raw.sheets) ? raw.sheets : [];
    const seen = new Set<string>();
    const sheets: Live2dSheetSlot[] = [];

    for (let idx = 0; idx < rawSheets.length; idx++) {
        const item = rawSheets[idx] as Record<string, unknown>;
        if (!item || typeof item !== 'object') continue;
        const idRaw = typeof item.id === 'string' ? item.id.trim().replace(/[^\w-]/g, '_') : `sheet_${idx + 1}`;
        const id = idRaw && /^[a-zA-Z]/.test(idRaw) ? idRaw.slice(0, 48) : `sheet_${idx + 1}`;
        if (seen.has(id)) continue;
        seen.add(id);

        const category: Live2dCategory = VALID_CATEGORIES.has(item.category as Live2dCategory)
            ? (item.category as Live2dCategory)
            : (/arm|leg|hand|foot|thigh|shin/i.test(id) ? 'limb' : 'body');
        let microSplit: Live2dMicroSplitKind = VALID_MICRO.has(item.microSplit as Live2dMicroSplitKind)
            ? (item.microSplit as Live2dMicroSplitKind)
            : 'none';
        if (id === 'features_neutral') microSplit = 'features_neutral';
        else if (id === 'expr_alt') microSplit = 'expr_alt';
        else if (id === 'mouth_pout') microSplit = 'mouth_pout';

        // 五官不细分时跳过任何独立五官/表情替换母图
        if (!options.splitFacialFeatures && (microSplit !== 'none' || /^(eye|brow|mouth|nose|features)/i.test(id))) {
            continue;
        }

        // 3/4 侧身或独立肢体槽位禁止粗暴中轴切分
        const isSingleSideLimb = /_(L|R)(_|$)|upper|lower|thigh|shin|near|far/i.test(id);
        const splitLR = microSplit === 'none' && !isSingleSideLimb && (poseType === 'front' ? Boolean(item.splitLR) : false);
        const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 48) : id;
        const prompt = typeof item.prompt === 'string' && item.prompt.trim()
            ? item.prompt.trim().slice(0, 1200)
            : `Isolate ONLY "${name}" from the reference character, removing all other body parts, and seamlessly inpaint occluded areas and rounded joint caps.`;
        const zOrder = Number.isFinite(Number(item.zOrder)) ? Number(item.zOrder) : idx * 10;
        const parentId = typeof item.parentId === 'string' && item.parentId.trim() ? item.parentId.trim() : null;
        const meshCols = Math.max(2, Math.min(24, Math.round(Number(item.meshCols) || 10)));
        const meshRows = Math.max(2, Math.min(36, Math.round(Number(item.meshRows) || 12)));

        const enabled =
            microSplit === 'expr_alt' ? (options.aiueoMouth || options.includeClosedEyes)
                : microSplit === 'mouth_pout' ? options.includePoutMouth
                    : true;

        sheets.push({
            id,
            name,
            category,
            zOrder,
            splitLR,
            microSplit,
            parentId,
            prompt,
            enabled,
            expectedLayers: estimateSheetLayerCount({ id, splitLR, microSplit }, options),
            meshCols,
            meshRows,
        });
    }

    const ensureCore = (slot: Omit<Live2dSheetSlot, 'expectedLayers'>) => {
        if (seen.has(slot.id)) return;
        seen.add(slot.id);
        sheets.push({ ...slot, expectedLayers: estimateSheetLayerCount(slot, options) });
    };

    // 游戏级四肢完整兜底：确保不会遗漏左右手脚
    if (options.limbFullCompletion) {
        const hasAnyArm = [...seen].some(id => /arm|hand|sleeve/i.test(id));
        const hasAnyLeg = [...seen].some(id => /leg|thigh|shin|foot|boot/i.test(id));
        if (!hasAnyArm) {
            if (options.limbSegments) {
                ensureCore({ id: 'arm_L_upper', name: '左上臂', category: 'limb', zOrder: 12, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 8, meshRows: 10, enabled: true, prompt: 'Isolate ONLY the character left upper arm and sleeve from shoulder to elbow. Inpaint the full occluded shoulder socket and elbow joint as smooth rounded closed joint caps with matching lineart.' });
                ensureCore({ id: 'arm_L_lower', name: '左前臂与手', category: 'limb', zOrder: 14, splitLR: false, microSplit: 'none', parentId: 'arm_L_upper', meshCols: 8, meshRows: 10, enabled: true, prompt: 'Isolate ONLY the character left forearm, cuff, and hand. Complete any part hidden behind the torso and finish the elbow top with a smooth rounded closed joint cap and matching outline.' });
                ensureCore({ id: 'arm_R_upper', name: '右上臂', category: 'limb', zOrder: 36, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 8, meshRows: 10, enabled: true, prompt: 'Isolate ONLY the character right upper arm and sleeve from shoulder to elbow. Finish both shoulder and elbow ends as smooth rounded closed joint caps with matching outline.' });
                ensureCore({ id: 'arm_R_lower', name: '右前臂与手', category: 'limb', zOrder: 38, splitLR: false, microSplit: 'none', parentId: 'arm_R_upper', meshCols: 8, meshRows: 10, enabled: true, prompt: 'Isolate ONLY the character right forearm, cuff, and complete hand with all fingers. Finish the elbow top with a smooth rounded closed joint cap and matching outline.' });
            } else {
                ensureCore({ id: 'arm_L', name: '左臂与手', category: 'limb', zOrder: 12, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 10, meshRows: 14, enabled: true, prompt: 'Isolate ONLY the character complete left arm, sleeve, and hand. Fully reconstruct any shoulder/arm portion hidden behind the torso with a smooth rounded shoulder joint cap and matching lineart.' });
                ensureCore({ id: 'arm_R', name: '右臂与手', category: 'limb', zOrder: 36, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 10, meshRows: 14, enabled: true, prompt: 'Isolate ONLY the character complete right arm, sleeve, and hand with a smooth rounded shoulder joint cap and matching lineart.' });
            }
        }
        if (!hasAnyLeg) {
            if (options.limbSegments) {
                ensureCore({ id: 'leg_L_thigh', name: '左大腿', category: 'limb', zOrder: 16, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 8, meshRows: 10, enabled: true, prompt: 'Isolate ONLY the character left thigh from hip to knee. Fully inpaint occluded upper thigh/hip area as a smooth rounded closed joint cap and round off the knee end cleanly.' });
                ensureCore({ id: 'leg_L_shin', name: '左小腿与脚', category: 'limb', zOrder: 18, splitLR: false, microSplit: 'none', parentId: 'leg_L_thigh', meshCols: 8, meshRows: 12, enabled: true, prompt: 'Isolate ONLY the character left lower leg/shin and complete shoe/boot. Finish the knee top with a smooth rounded closed joint cap and matching outline.' });
                ensureCore({ id: 'leg_R_thigh', name: '右大腿', category: 'limb', zOrder: 28, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 8, meshRows: 10, enabled: true, prompt: 'Isolate ONLY the character right thigh from hip to knee. Finish both hip and knee ends with smooth rounded closed joint caps and matching outline.' });
                ensureCore({ id: 'leg_R_shin', name: '右小腿与脚', category: 'limb', zOrder: 30, splitLR: false, microSplit: 'none', parentId: 'leg_R_thigh', meshCols: 8, meshRows: 12, enabled: true, prompt: 'Isolate ONLY the character right lower leg/shin and complete shoe/boot. Finish the knee top with a smooth rounded closed joint cap and matching outline.' });
            } else {
                ensureCore({ id: 'leg_L', name: '左腿与脚', category: 'limb', zOrder: 16, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 10, meshRows: 14, enabled: true, prompt: 'Isolate ONLY the character complete left leg and boot/foot. Reconstruct any occluded hip/thigh region with a rounded hip joint cap and matching outline.' });
                ensureCore({ id: 'leg_R', name: '右腿与脚', category: 'limb', zOrder: 28, splitLR: false, microSplit: 'none', parentId: 'body_inner', meshCols: 10, meshRows: 14, enabled: true, prompt: 'Isolate ONLY the character complete right leg and boot/foot with a smooth rounded hip joint cap and matching outline.' });
            }
        }
    }

    ensureCore({
        id: 'body_inner',
        name: '躯干与骨盆（含延伸颈）',
        category: 'body',
        zOrder: 22,
        splitLR: false,
        microSplit: 'none',
        parentId: null,
        prompt: 'Isolate ONLY the central torso, collar, pelvis, and neck. Completely remove both arms, both legs, head, and hair; smoothly inpaint the shoulder sockets, underarms, hip seam, and extend the neck upward well into the jawline.',
        enabled: true,
        meshCols: 14,
        meshRows: 24,
    });
    ensureCore({
        id: 'face_base',
        name: options.splitFacialFeatures ? '干净脸部底模' : '头部与脸（含五官）',
        category: 'head',
        zOrder: 50,
        splitLR: false,
        microSplit: 'none',
        parentId: 'body_inner',
        prompt: !options.splitFacialFeatures
            ? 'Isolate ONLY the complete head and face with ALL original facial features (eyebrows, eyes, nose, mouth, and exact expression) 100% intact. Remove ONLY front hair bangs, back hair, ears (if separated), neck/body, and clothes; smoothly inpaint the forehead skin hidden behind front hair.'
            : poseType === 'front'
                ? 'Isolate ONLY the clean earless, featureless face and head skin silhouette. Completely erase eyes, eyebrows, eyelashes, nose dot, mouth, front bangs, side hair, and ears, smoothly inpainting clean forehead and cheek skin while keeping the crisp jawline outline.'
                : 'Isolate ONLY the clean face and head silhouette keeping the exact original jaw/cheek contour and subtle nose contour. Completely erase eyebrows, eyes, eyelashes, mouth, bangs, and ears, smoothly inpainting clean forehead and cheek skin.',
        enabled: true,
        meshCols: 14,
        meshRows: 14,
    });
    if (options.splitFacialFeatures) {
        ensureCore({
            id: 'features_neutral',
            name: '中性五官整层（眼/眉/闭口）',
            category: 'face',
            zOrder: 60,
            splitLR: false,
            microSplit: 'features_neutral',
            parentId: 'face_base',
            prompt: 'Isolate ONLY the neutral facial features at exact original pixel coordinates: both eyebrows, both open eyes (upper/lower lashes, sclera, iris, highlights), and the closed mouth line. Remove all face skin, nose, hair, ears, and body completely.',
            enabled: true,
            meshCols: 8,
            meshRows: 6,
        });
        if ((options.aiueoMouth || options.includeClosedEyes) && !seen.has('expr_alt')) {
            ensureCore({
                id: 'expr_alt',
                name: '表情替换整层（闭眼+张口牙舌）',
                category: 'face',
                zOrder: 65,
                splitLR: false,
                microSplit: 'expr_alt',
                parentId: 'face_base',
                prompt: 'Using the exact facial alignment of the reference character, draw ONLY the alternate expression facial features (NO face skin, NO hair, NO eyebrows, NO body): curved happy closed smiling eyes at the exact eye positions AND an open happy mouth showing dark red mouth cavity, clean white upper teeth, pink tongue, and crisp lip outline at the exact mouth position.',
                enabled: true,
                meshCols: 8,
                meshRows: 6,
            });
        }
        if (options.includePoutMouth && !seen.has('mouth_pout')) {
            ensureCore({
                id: 'mouth_pout',
                name: '嘟嘴 O/U 专用口型',
                category: 'face',
                zOrder: 68,
                splitLR: false,
                microSplit: 'mouth_pout',
                parentId: 'face_base',
                prompt: 'Using the exact mouth position of the reference character, draw ONLY a small rounded O/U pout mouth with dark lip outline and soft pink interior (NO skin, NO eyes, NO hair).',
                enabled: true,
                meshCols: 6,
                meshRows: 6,
            });
        }
    }

    sheets.sort((a, b) => a.zOrder - b.zOrder);
    return {
        artStyle: typeof raw.artStyle === 'string' && raw.artStyle.trim()
            ? raw.artStyle.trim().slice(0, 600)
            : 'Match the exact art style, lineart color/weight, cel shading, and palette of the reference character.',
        bgColorName: bg.name,
        bgColorHex: bg.hex,
        bgColorRgb: bg.rgb,
        workCrop,
        landmarks,
        sheets,
    };
}

export async function planLive2dBlueprint(input: {
    source: HTMLCanvasElement;
    blob?: Blob;
    instruction: string;
    options: Live2dSplitOptions;
    chat: ApiConfig;
    chatGroup: string;
    signal: AbortSignal;
}): Promise<Live2dBlueprint> {
    input.signal.throwIfAborted();
    const workCrop = computeSubjectWorkCrop(canvasToRgba(input.source));
    const workCanvas = buildWorkCanvas(input.source, workCrop);
    const config = { ...input.chat, url: apiConfigManager.getResolvedModelBaseUrl(input.chat.id) };
    const officialGpt = getOpenAiOfficialEfforts(input.chat.id).length > 0;
    const officialGoogle = getGoogleOfficialChatEfforts(input.chat.id, input.chat.modelName).length > 0;
    const supportsEffort = supportsReasoningEffortForModel(input.chat.id, input.chat.modelName);
    const refUrl = await partReference(workCanvas, workCrop.isCropped ? undefined : input.blob);
    const basePrompt = buildLive2dBlueprintPrompt(input.instruction, input.options);
    const compactSuffix = '\n\n【精简输出要求】每个 sheet 的 prompt 严格控制在 1 句简短英文（不超过 25 词），artStyle 不超过 60 字，确保整段 JSON 一次性完整输出不被截断。';
    for (const compact of [false, true]) {
        input.signal.throwIfAborted();
        const maxTokens = Math.min(
            input.chat.chatCapabilities?.maxOutputTokens || Infinity,
            DEFAULT_CHAT_MAX_TOKENS * (compact ? 2 : 1),
        );
        const prompt = compact ? `${basePrompt}${compactSuffix}` : basePrompt;
        try {
            const text = await requestCommerceVision(prompt, [refUrl], config, input.chatGroup, input.signal, {
                maxTokens,
                ...(officialGpt ? { reasoningEffort: 'low', jsonOutput: true, imageDetail: 'high' } : {}),
                ...(!officialGpt && officialGoogle ? { reasoningEffort: 'low', jsonOutput: true } : {}),
                ...(!officialGpt && !officialGoogle && compact && supportsEffort ? { reasoningEffort: 'low' } : {}),
            });
            input.signal.throwIfAborted();
            return parseLive2dBlueprint(text, input.options, workCrop);
        } catch (error) {
            if (!(error instanceof VisionOutputLimitError)) throw error;
            if (compact) {
                throw new Error('角色蓝图规划超出当前看图模型的输出长度上限，请切换支持更长输出的模型（如 Gemini / GPT / Claude）或在拆件要求中精简部件后重试。');
            }
        }
    }
    throw new Error('Live2D 精细拆件规划失败，请重试。');
}

/**
 * 像素锁定生成单张母图（优先走 Nano Banana 3 Fal / GPT-Image 原生透明 PNG 输出，彻底杜绝绿边）
 */
export async function generateSingleLive2dSheet(input: {
    source: HTMLCanvasElement;
    blueprint: Live2dBlueprint;
    slot: Live2dSheetSlot;
    options?: Live2dSplitOptions;
    config: ApiConfig;
    group: string;
    run: EditImageRunner;
    signal: AbortSignal;
    onStatus?: (msg: string) => void;
}): Promise<RgbaImage> {
    const { source, blueprint, slot, signal } = input;
    const workCrop: SubjectWorkCrop = blueprint.workCrop || computeSubjectWorkCrop(canvasToRgba(source));
    const workCanvas = buildWorkCanvas(source, workCrop);
    const W = workCanvas.width;
    const H = workCanvas.height;

    const nativeTransparent = Boolean(resolveNativeTransparentSettings(input.config));
    const flowTransparent = isFlowWebModel(input.config.id);

    const bgRule = (nativeTransparent || flowTransparent)
        ? 'BACKGROUND REQUIREMENT: Output on a 100% transparent PNG alpha channel (alpha = 0 everywhere outside the isolated part). NO solid background color, NO green screen, NO white backdrop, NO checkerboard, NO drop shadow, crisp clean original ink outline.'
        : `BACKGROUND REQUIREMENT: Place the isolated part on a completely flat uniform ${blueprint.bgColorHex} (${blueprint.bgColorName}) background with ZERO gradients, ZERO shadows, ZERO green screen, crisp clean outline.`;

    const inpaintBonus =
        slot.category === 'limb'
            ? 'CRITICAL 2D GAME RIGGING RULE: Fully reconstruct any portion of this arm/hand/leg/foot that is occluded by the torso, clothes, or opposite limb! Every joint connection end (shoulder, elbow, hip, knee) MUST be drawn as a smooth rounded closed joint cap (ball-joint end) with continuous matching dark/colored outline so skeletal rotation up to 45° never reveals gaps or flat cut seams.'
            : slot.id === 'body_inner'
                ? 'CRITICAL RIGGING RULE: Remove both arms, both legs, head, and hair completely. Smoothly inpaint occluded shoulder sockets, underarms, and hip edges, AND extend the neck upward generously past the chin line so head tilt never exposes a neck gap.'
                : slot.id === 'face_base'
                    ? (input.options?.splitFacialFeatures === false
                        ? 'CRITICAL RIGGING RULE: KEEP ALL ORIGINAL FACIAL FEATURES (eyebrows, eyes, nose, mouth, and exact facial expression) 100% UNCHANGED on the face! Remove ONLY hair bangs, back hair, ears (if separated), neck, and clothes, and smoothly inpaint the forehead skin behind the bangs.'
                        : blueprint.landmarks.poseType === 'front'
                            ? 'CRITICAL RIGGING RULE: Completely erase all eyes, eyebrows, eyelashes, nose dot, mouth, front hair bangs, and ears; smoothly fill the forehead, eye sockets, and cheeks with clean matching skin color while keeping the crisp outer jawline outline.'
                            : 'CRITICAL RIGGING RULE: Keep the exact original head contour, jawline, and subtle 3/4 nose shading; erase eyebrows, eyes, eyelashes, mouth, hair bangs, and ears cleanly and fill with matching skin tone.')
                    : slot.id === 'back_hair'
                        ? 'CRITICAL RIGGING RULE: Fill back hair continuously behind the neck, shoulders, and head so swaying hair never shows hollow holes.'
                        : slot.microSplit === 'features_neutral'
                            ? 'CRITICAL RIGGING RULE: Keep ONLY the eyebrows, crisp open eyes (lashes, sclera, iris, highlights), and closed mouth at their exact original pixels. Erase 100% of skin, nose, hair, ears, and clothes.'
                            : slot.microSplit === 'expr_alt'
                                ? 'CRITICAL RIGGING RULE: Place the happy closed curved smiling eyes at the EXACT original eye coordinates, and the open mouth (dark red cavity, upper white teeth, pink tongue, crisp lip outline) at the EXACT original mouth coordinates. Erase 100% of skin, hair, eyebrows, and body.'
                                : 'CRITICAL RIGGING RULE: Remove all other overlapping body parts and cleanly inpaint any occluded edges so this part can rotate and move independently without gaps.';

    const prompt = [
        `2D Game & Live2D Rigging Pixel-Locked Layer Extraction — Target Part: "${slot.name}" (${slot.id}).`,
        'STRICT PIXEL LOCK: Preserve the EXACT canvas framing, character scale, pose, perspective, and pixel coordinates of the input image. Do NOT zoom, crop, re-center, flip, or shift the character.',
        `Art Style Lock: ${blueprint.artStyle}`,
        `Target Isolation & Inpainting Task: ${slot.prompt}`,
        inpaintBonus,
        bgRule,
    ].join('\n');

    const rawCanvas = await runUnifiedImageEdit({
        baseCanvas: workCanvas,
        prompt,
        config: input.config,
        group: input.group,
        run: input.run,
        signal,
        ratio: workCrop.ratio,
        preferTransparent: true,
        onStatus: input.onStatus,
    });
    signal.throwIfAborted();

    // 映射回严格工作框尺寸 W × H（因为 workCrop.ratio 与模型输出比例一致，零拉伸！）
    const mapped = repairCanvas(W, H);
    mapped.ctx.drawImage(rawCanvas, 0, 0, W, H);

    let rgba: RgbaImage;
    if (detectCanvasAlpha(mapped.ctx, W, H)) {
        rgba = cleanAlphaSpecks(canvasToRgba(mapped.canvas), 10);
    } else if (slot.microSplit === 'features_neutral' || slot.microSplit === 'expr_alt' || slot.microSplit === 'mouth_pout') {
        // 离散小五官优先用纯色边缘泛洪去背（AI 主体抠图容易漏掉小眉毛/小嘴线）
        const matte = removeChromaMatte(canvasToRgba(mapped.canvas), { hintColor: blueprint.bgColorRgb });
        if (matte.backgroundRemoved && hasVisiblePixels(matte.image, 12)) {
            rgba = matte.image;
        } else {
            const cutBlob = await transparentizeLayer(await repairBlob(mapped.canvas), 'subject');
            signal.throwIfAborted();
            const cutImg = await loadRepairImage(cutBlob);
            const clean = repairCanvas(W, H);
            clean.ctx.drawImage(cutImg, 0, 0, W, H);
            rgba = cleanAlphaSpecks(canvasToRgba(clean.canvas), 10);
        }
    } else {
        // 大部件在无原生透明通道时，优先走本地高质量 AI 抠图（避免纯色底误伤白衣/留杂边）
        input.onStatus?.(`正在精细提取「${slot.name}」的透明通道…`);
        try {
            const cutBlob = await transparentizeLayer(await repairBlob(mapped.canvas), 'subject');
            signal.throwIfAborted();
            const cutImg = await loadRepairImage(cutBlob);
            const clean = repairCanvas(W, H);
            clean.ctx.drawImage(cutImg, 0, 0, W, H);
            const aiRgba = cleanAlphaSpecks(canvasToRgba(clean.canvas), 10);
            if (hasVisiblePixels(aiRgba, 16)) {
                rgba = aiRgba;
            } else {
                rgba = removeChromaMatte(canvasToRgba(mapped.canvas), { hintColor: blueprint.bgColorRgb }).image;
            }
        } catch {
            rgba = removeChromaMatte(canvasToRgba(mapped.canvas), { hintColor: blueprint.bgColorRgb }).image;
        }
    }

    // 缓存保留完整母图，新图和历史母图在微拆、裁边前统一配准。
    return rgba;
}

/** 只返回有改动的母图。所有变换都在工作框内完成，原图偏移只在 pushLayer 中加一次。 */
export async function registerLive2dSheets(
    source: HTMLCanvasElement, blueprint: Live2dBlueprint, sheets: Record<string, RgbaImage>, signal: AbortSignal,
) {
    const master = canvasToRgba(blueprint.workCrop ? buildWorkCanvas(source, blueprint.workCrop) : source);
    const match = createSheetMatcher(master);
    const changes: Record<string, RgbaImage> = {};
    for (const slot of blueprint.sheets) {
        const img = sheets[slot.id];
        if (!img || !slot.enabled || slot.microSplit === 'mouth_pout') continue;
        await new Promise(resolve => setTimeout(resolve, 0));
        signal.throwIfAborted();
        const m = slot.microSplit === 'expr_alt' ? expressionTransform(img, blueprint.landmarks) : match(img);
        if (m && needsTransform(img, m)) {
            const { ctx, canvas } = repairCanvas(master.width, master.height);
            ctx.imageSmoothingQuality = 'high';
            ctx.setTransform(m.a, m.b, -m.b, m.a, m.x, m.y);
            ctx.drawImage(rgbaToCanvas(img), 0, 0);
            changes[slot.id] = canvasToRgba(canvas);
        } else if (!m && slot.microSplit === 'none') {
            const local = alignLayerToMaster(img, master, 0.025);
            if (local.dx || local.dy) changes[slot.id] = local.image;
        }
    }
    return changes;
}

/**
 * 将工作框坐标系下的母图集合微拆装配为最终精细图层，并 100% 精准映射回原始 source 画布坐标！
 */
export async function decomposeLive2dSheetsToLayers(input: {
    source: HTMLCanvasElement;
    blueprint: Live2dBlueprint;
    sheetImages: Record<string, RgbaImage>;
    options: Live2dSplitOptions;
}): Promise<Live2dDecomposedLayer[]> {
    const { source, blueprint, sheetImages, options } = input;
    const srcW = source.width;
    const srcH = source.height;
    const workCrop: SubjectWorkCrop = blueprint.workCrop || {
        x: 0, y: 0, width: srcW, height: srcH, ratio: nearestStandardRatio(srcW, srcH), isCropped: false,
    };
    const workCanvas = buildWorkCanvas(source, workCrop);
    const W = workCanvas.width;
    const H = workCanvas.height;
    const lm = blueprint.landmarks;
    const out: Live2dDecomposedLayer[] = [];
    let zCounter = 0;

    // 将 workCrop 相对千分坐标转换为原始 source 画布千分坐标
    const workNormToSourceNorm = (pt: Point): Point => {
        const gx = workCrop.x + (pt[0] * W) / 1000;
        const gy = workCrop.y + (pt[1] * H) / 1000;
        return [
            Math.max(0, Math.min(1000, Math.round((gx / srcW) * 10000) / 10)),
            Math.max(0, Math.min(1000, Math.round((gy / srcH) * 10000) / 10)),
        ];
    };

    const rawBoxPivotInSource = (rawBox: Bounds, anchorY = 0.5): Point => {
        const gx = workCrop.x + rawBox.x + rawBox.width * 0.5;
        const gy = workCrop.y + rawBox.y + rawBox.height * anchorY;
        return [
            Math.max(0, Math.min(1000, Math.round((gx / srcW) * 10000) / 10)),
            Math.max(0, Math.min(1000, Math.round((gy / srcH) * 10000) / 10)),
        ];
    };

    /** 将工作框内的裁切结果安全裁剪到原始 source 画布范围内（保证 PSD 坐标非负且零越界） */
    async function pushLayer(spec: {
        id: string;
        name: string;
        rgba: RgbaImage;
        parent: string | null;
        group: Live2dCategory;
        sheetId: string;
        pivotWorkNorm?: Point;
        anchorY?: number;
        clipBy?: string;
        meshCols?: number;
        meshRows?: number;
        pad?: number;
        minPixels?: number;
        defaultVisible?: boolean;
    }) {
        if (!hasVisiblePixels(spec.rgba, spec.minPixels ?? 8, 10)) return;
        const cropped = cropRgbaWithPadding(spec.rgba, spec.pad ?? 8, 6);
        if (!cropped) return;

        // 转换到原始 source 画布像素坐标，并处理 workCrop 负偏移（透明留白外扩）
        const globalX0 = workCrop.x + cropped.bounds.x;
        const globalY0 = workCrop.y + cropped.bounds.y;
        const globalX1 = globalX0 + cropped.bounds.width;
        const globalY1 = globalY0 + cropped.bounds.height;

        const clippedX0 = Math.max(0, globalX0);
        const clippedY0 = Math.max(0, globalY0);
        const clippedX1 = Math.min(srcW, globalX1);
        const clippedY1 = Math.min(srcH, globalY1);
        const finalW = clippedX1 - clippedX0;
        const finalH = clippedY1 - clippedY0;
        if (finalW <= 0 || finalH <= 0) return;

        let canvas = rgbaToCanvas(cropped.image);
        if (clippedX0 !== globalX0 || clippedY0 !== globalY0 || finalW !== cropped.bounds.width || finalH !== cropped.bounds.height) {
            const sub = repairCanvas(finalW, finalH);
            sub.ctx.drawImage(canvas, globalX0 - clippedX0, globalY0 - clippedY0);
            canvas = sub.canvas;
        }
        const png = await repairBlob(canvas);
        out.push({
            id: spec.id,
            name: spec.name,
            parent: spec.parent,
            group: spec.group,
            zIndex: zCounter++,
            clipBy: spec.clipBy,
            pivot: spec.pivotWorkNorm ? workNormToSourceNorm(spec.pivotWorkNorm) : rawBoxPivotInSource(cropped.rawBox, spec.anchorY ?? 0.5),
            meshCols: spec.meshCols ?? 8,
            meshRows: spec.meshRows ?? 8,
            bounds: { x: clippedX0, y: clippedY0, width: finalW, height: finalH },
            canvas,
            png,
            sheetId: spec.sheetId,
            defaultVisible: spec.defaultVisible ?? true,
        });
    }

    const orderedSheets = [...blueprint.sheets].sort((a, b) => a.zOrder - b.zOrder);
    const workMasterRgba = canvasToRgba(workCanvas);

    for (const slot of orderedSheets) {
        const img = sheetImages[slot.id];
        if (!img) continue;

        if (slot.microSplit === 'features_neutral') {
            const rEyeRect = normalizedBoxToPixels(lm.eyeR, W, H, 0.14);
            const lEyeRect = normalizedBoxToPixels(lm.eyeL, W, H, 0.14);
            const rBrowRect = normalizedBoxToPixels(lm.browR, W, H, 0.2);
            const lBrowRect = normalizedBoxToPixels(lm.browL, W, H, 0.2);
            const mouthRect = normalizedBoxToPixels(lm.mouth, W, H, 0.25);

            // 小眼自动保护：单眼宽高 < 36px（如 Q 版/小脸游戏角色）直接保留干净整眼，避免拆碎失真
            const rEyeBigEnough = (rEyeRect.x1 - rEyeRect.x0 >= 36) && (rEyeRect.y1 - rEyeRect.y0 >= 28);
            const lEyeBigEnough = (lEyeRect.x1 - lEyeRect.x0 >= 36) && (lEyeRect.y1 - lEyeRect.y0 >= 28);

            if (options.jellyEyes && rEyeBigEnough && lEyeBigEnough) {
                const eyeR = splitAdaptiveJellyEye(img, lm.eyeR);
                const eyeL = splitAdaptiveJellyEye(img, lm.eyeL);
                await pushLayer({ id: 'eye_R_sclera', name: '右眼·眼白(蒙版)', rgba: eyeR.sclera, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeR.center, meshCols: 8, meshRows: 4, pad: 6 });
                await pushLayer({ id: 'eye_L_sclera', name: '左眼·眼白(蒙版)', rgba: eyeL.sclera, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeL.center, meshCols: 8, meshRows: 4, pad: 6 });
                await pushLayer({ id: 'eye_R_iris', name: '右眼·虹膜(果冻物理)', rgba: eyeR.iris, parent: 'eye_R_sclera', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeR.center, clipBy: 'eye_R_sclera', meshCols: 6, meshRows: 6, pad: 6 });
                await pushLayer({ id: 'eye_L_iris', name: '左眼·虹膜(果冻物理)', rgba: eyeL.iris, parent: 'eye_L_sclera', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeL.center, clipBy: 'eye_L_sclera', meshCols: 6, meshRows: 6, pad: 6 });
                await pushLayer({ id: 'eye_R_highlight_sub', name: '右眼·次高光', rgba: eyeR.highlightSub, parent: 'eye_R_iris', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeR.center, clipBy: 'eye_R_sclera', meshCols: 4, meshRows: 4, pad: 4, minPixels: 3 });
                await pushLayer({ id: 'eye_L_highlight_sub', name: '左眼·次高光', rgba: eyeL.highlightSub, parent: 'eye_L_iris', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeL.center, clipBy: 'eye_L_sclera', meshCols: 4, meshRows: 4, pad: 4, minPixels: 3 });
                await pushLayer({ id: 'eye_R_highlight_main', name: '右眼·果冻主高光', rgba: eyeR.highlightMain, parent: 'eye_R_iris', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeR.center, clipBy: 'eye_R_sclera', meshCols: 4, meshRows: 4, pad: 4, minPixels: 3 });
                await pushLayer({ id: 'eye_L_highlight_main', name: '左眼·果冻主高光', rgba: eyeL.highlightMain, parent: 'eye_L_iris', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeL.center, clipBy: 'eye_L_sclera', meshCols: 4, meshRows: 4, pad: 4, minPixels: 3 });
                await pushLayer({ id: 'eye_R_lashes_lower', name: '右眼·下睫毛', rgba: eyeR.lashesLower, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeR.center, meshCols: 6, meshRows: 2, pad: 4, minPixels: 3 });
                await pushLayer({ id: 'eye_L_lashes_lower', name: '左眼·下睫毛', rgba: eyeL.lashesLower, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeL.center, meshCols: 6, meshRows: 2, pad: 4, minPixels: 3 });
                await pushLayer({ id: 'eye_R_lashes_upper', name: '右眼·上睫毛', rgba: eyeR.lashesUpper, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeR.center, meshCols: 8, meshRows: 4, pad: 6 });
                await pushLayer({ id: 'eye_L_lashes_upper', name: '左眼·上睫毛', rgba: eyeL.lashesUpper, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeL.center, meshCols: 8, meshRows: 4, pad: 6 });
                await pushLayer({ id: 'eye_R_crease', name: '右眼·双眼皮褶皱', rgba: eyeR.crease, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeR.center, meshCols: 6, meshRows: 2, pad: 4, minPixels: 3 });
                await pushLayer({ id: 'eye_L_crease', name: '左眼·双眼皮褶皱', rgba: eyeL.crease, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: eyeL.center, meshCols: 6, meshRows: 2, pad: 4, minPixels: 3 });
            } else {
                const eyeRSimple = copyRgbaRegion(img, (x, y) => x >= rEyeRect.x0 && x <= rEyeRect.x1 && y >= rEyeRect.y0 && y <= rEyeRect.y1);
                const eyeLSimple = copyRgbaRegion(img, (x, y) => x >= lEyeRect.x0 && x <= lEyeRect.x1 && y >= lEyeRect.y0 && y <= lEyeRect.y1);
                await pushLayer({ id: 'eye_R', name: '右眼', rgba: eyeRSimple, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 8, meshRows: 6, pad: 6 });
                await pushLayer({ id: 'eye_L', name: '左眼', rgba: eyeLSimple, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 8, meshRows: 6, pad: 6 });
            }

            const mouthClosed = copyRgbaRegion(img, (x, y) => x >= mouthRect.x0 && x <= mouthRect.x1 && y >= mouthRect.y0 && y <= mouthRect.y1);
            await pushLayer({ id: 'mouth_closed', name: '嘴巴·闭口唇线', rgba: mouthClosed, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 8, meshRows: 4, pad: 6, minPixels: 4 });

            const browR = copyRgbaRegion(img, (x, y) => x >= rBrowRect.x0 && x <= rBrowRect.x1 && y >= rBrowRect.y0 && y <= rBrowRect.y1 && y < rEyeRect.y0 + Math.round((rEyeRect.y1 - rEyeRect.y0) * 0.12));
            const browL = copyRgbaRegion(img, (x, y) => x >= lBrowRect.x0 && x <= lBrowRect.x1 && y >= lBrowRect.y0 && y <= lBrowRect.y1 && y < lEyeRect.y0 + Math.round((lEyeRect.y1 - lEyeRect.y0) * 0.12));
            await pushLayer({ id: 'brow_R', name: '右眉毛', rgba: browR, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 8, meshRows: 2, pad: 6, minPixels: 4 });
            await pushLayer({ id: 'brow_L', name: '左眉毛', rgba: browL, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 8, meshRows: 2, pad: 6, minPixels: 4 });
            continue;
        }

        if (slot.microSplit === 'expr_alt') {
            if (options.includeClosedEyes) {
                const eyeRClosed = closedEyeLayer(img, lm.eyeR);
                const eyeLClosed = closedEyeLayer(img, lm.eyeL);
                await pushLayer({ id: 'eye_R_closed', name: '右眼·微笑闭眼', rgba: eyeRClosed, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 8, meshRows: 4, pad: 6, minPixels: 5, defaultVisible: false });
                await pushLayer({ id: 'eye_L_closed', name: '左眼·微笑闭眼', rgba: eyeLClosed, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 8, meshRows: 4, pad: 6, minPixels: 5, defaultVisible: false });
            }
            if (options.aiueoMouth) {
                const openMouth = splitAdaptiveOpenMouth(img, lm.mouth);
                await pushLayer({ id: 'mouth_cavity', name: '嘴巴·口腔内壁(蒙版)', rgba: openMouth.cavity, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: openMouth.center, meshCols: 8, meshRows: 6, pad: 6, minPixels: 6, defaultVisible: false });
                await pushLayer({ id: 'mouth_tongue', name: '嘴巴·舌头', rgba: openMouth.tongue, parent: 'mouth_cavity', group: 'face', sheetId: slot.id, pivotWorkNorm: openMouth.center, clipBy: 'mouth_cavity', meshCols: 6, meshRows: 4, pad: 6, minPixels: 4, defaultVisible: false });
                await pushLayer({ id: 'mouth_teeth', name: '嘴巴·上排牙齿', rgba: openMouth.teeth, parent: 'mouth_cavity', group: 'face', sheetId: slot.id, pivotWorkNorm: openMouth.center, clipBy: 'mouth_cavity', meshCols: 6, meshRows: 2, pad: 4, minPixels: 4, defaultVisible: false });
                await pushLayer({ id: 'mouth_lip_open', name: '嘴巴·张口唇线(A/I/E)', rgba: openMouth.lipOpen, parent: 'face_base', group: 'face', sheetId: slot.id, pivotWorkNorm: openMouth.center, meshCols: 8, meshRows: 6, pad: 6, minPixels: 5, defaultVisible: false });
            }
            continue;
        }

        if (slot.microSplit === 'mouth_pout') {
            const mouthRect = normalizedBoxToPixels(lm.mouth, W, H, 0.35);
            const pout = copyRgbaRegion(img, (x, y) => x >= mouthRect.x0 && x <= mouthRect.x1 && y >= mouthRect.y0 && y <= mouthRect.y1);
            await pushLayer({ id: 'mouth_pout', name: '嘴巴·嘟嘴圆唇(O/U)', rgba: hasVisiblePixels(pout, 6) ? pout : img, parent: 'face_base', group: 'face', sheetId: slot.id, meshCols: 6, meshRows: 6, pad: 6, minPixels: 4, defaultVisible: false });
            continue;
        }

        if (slot.splitLR) {
            const { right, left } = splitLeftRightAdaptive(img, lm.midX);
            const hasR = hasVisiblePixels(right, 10);
            const hasL = hasVisiblePixels(left, 10);
            if (hasR && hasL) {
                const anchorY = slot.category === 'hair' || slot.category === 'limb' || slot.id.includes('strap') ? 0.16 : 0.5;
                await pushLayer({ id: `${slot.id}_R`, name: `右${slot.name}`, rgba: right, parent: slot.parentId, group: slot.category, sheetId: slot.id, anchorY, meshCols: slot.meshCols, meshRows: slot.meshRows, pad: 10 });
                await pushLayer({ id: `${slot.id}_L`, name: `左${slot.name}`, rgba: left, parent: slot.parentId, group: slot.category, sheetId: slot.id, anchorY, meshCols: slot.meshCols, meshRows: slot.meshRows, pad: 10 });
                continue;
            }
        }

        const pivotWorkNorm = slot.id === 'face_base'
            ? lm.headPivot
            : slot.id === 'body_inner'
                ? lm.neckPivot
                : undefined;
        // 四肢旋转关节圆心位于顶部（肩/肘/髋/膝约 15% 处）
        const anchorY = slot.category === 'limb' || slot.category === 'hair' || slot.id.includes('skirt') || slot.id.includes('ribbon') ? 0.15 : 0.5;
        await pushLayer({
            id: slot.id,
            name: slot.name,
            rgba: img,
            parent: slot.parentId,
            group: slot.category,
            sheetId: slot.id,
            pivotWorkNorm,
            anchorY,
            meshCols: slot.meshCols,
            meshRows: slot.meshRows,
            pad: slot.category === 'hair' ? 12 : 8,
        });

        if (slot.id === 'body_inner') {
            const neckShadow = buildAdaptiveNeckShadow(img, lm.headPivot, lm.neckPivot);
            await pushLayer({
                id: 'neck_shadow',
                name: '动态下颌颈影',
                rgba: neckShadow,
                parent: 'body_inner',
                group: 'body',
                sheetId: slot.id,
                pivotWorkNorm: [lm.headPivot[0], Math.round((lm.headPivot[1] + lm.neckPivot[1]) / 2)],
                clipBy: 'body_inner',
                meshCols: 6,
                meshRows: 4,
                pad: 6,
                minPixels: 6,
            });
        }

        // 仅在启用五官细分且正面赛璐璐脸型提取独立鼻尖；五官不细分或 3/4 侧脸保留在脸底模上避免贴片错位糊脸
        if (slot.id === 'face_base' && options.splitFacialFeatures && lm.poseType === 'front') {
            const nose = extractAdaptiveNose(workMasterRgba, lm.nose);
            await pushLayer({
                id: 'nose',
                name: '独立鼻尖(高视差)',
                rgba: nose,
                parent: 'face_base',
                group: 'face',
                sheetId: slot.id,
                meshCols: 2,
                meshRows: 2,
                pad: 4,
                minPixels: 3,
            });
        }
    }

    return out;
}

/**
 * 批量并发执行所有已勾选母图生图，再统一微拆装配为原位像素对齐图层。
 */
export async function runLive2dFineDecomposition(input: {
    source: HTMLCanvasElement;
    blueprint: Live2dBlueprint;
    options: Live2dSplitOptions;
    config: ApiConfig;
    group: string;
    run: EditImageRunner;
    signal: AbortSignal;
    existingSheets?: Record<string, RgbaImage>;
    onlySheetIds?: string[];
    concurrency?: number;
    onProgress?: (msg: string) => void;
    onSheetDone?: (slotId: string, rgba: RgbaImage) => void;
    onSheetError?: (slotId: string, errorMsg: string) => void;
}): Promise<{
    sheetImages: Record<string, RgbaImage>;
    layers: Live2dDecomposedLayer[];
    parts: CharacterPart[];
    failedSheets: { id: string; name: string; error: string }[];
}> {
    const { source, blueprint, options, signal } = input;
    const sheetImages: Record<string, RgbaImage> = { ...(input.existingSheets || {}) };
    const enabledSlots = blueprint.sheets.filter(s => s.enabled);
    const todo = enabledSlots.filter(s => {
        if (input.onlySheetIds?.length) return input.onlySheetIds.includes(s.id);
        return !sheetImages[s.id];
    });

    const failedSheets: { id: string; name: string; error: string }[] = [];
    let completed = 0;
    const total = todo.length;
    const concurrency = isFlowWebModel(input.config.id) ? 1 : (input.concurrency ?? 3);

    if (total > 0) {
        input.onProgress?.(`正在像素锁定拆分母图 · 0/${total}`);
        await runWithConcurrency(todo, concurrency, async slot => {
            signal.throwIfAborted();
            input.onProgress?.(`正在提取透明母图「${slot.name}」(${completed + 1}/${total})…`);
            try {
                const rgba = await generateSingleLive2dSheet({
                    source,
                    blueprint,
                    slot,
                    options,
                    config: input.config,
                    group: input.group,
                    run: input.run,
                    signal,
                    onStatus: msg => input.onProgress?.(`「${slot.name}」${msg}`),
                });
                signal.throwIfAborted();
                sheetImages[slot.id] = rgba;
                input.onSheetDone?.(slot.id, rgba);
            } catch (err) {
                signal.throwIfAborted();
                const errorMsg = err instanceof Error ? err.message : String(err);
                failedSheets.push({ id: slot.id, name: slot.name, error: errorMsg });
                input.onSheetError?.(slot.id, errorMsg);
            } finally {
                completed++;
                if (!signal.aborted) {
                    input.onProgress?.(`正在提取透明母图 · ${completed}/${total}`);
                }
            }
        }, signal);
    }

    signal.throwIfAborted();
    input.onProgress?.('正在对齐母图与原图…');
    Object.assign(sheetImages, await registerLive2dSheets(source, blueprint, sheetImages, signal));
    signal.throwIfAborted();
    input.onProgress?.('正在执行原位坐标映射与面部微拆装配…');
    const layers = await decomposeLive2dSheetsToLayers({
        source,
        blueprint,
        sheetImages,
        options,
    });
    if (!layers.length) {
        throw new Error(failedSheets.length
            ? `所有母图生成均失败（首个原因：${failedSheets[0].error}），请检查补图模型或重试。`
            : '未能拆出有效透明图层，请重试或更换补图模型。');
    }

    return { sheetImages, layers, parts: partsFromLive2dLayers(source, layers), failedSheets };
}

export function partsFromLive2dLayers(source: HTMLCanvasElement, layers: Live2dDecomposedLayer[]) {
    const W = source.width;
    const H = source.height;
    const validIds = new Set(layers.map(l => l.id));
    const parts: CharacterPart[] = layers.map(layer => {
        const x1 = Math.max(0, Math.min(1000, Math.round((layer.bounds.x / W) * 1000)));
        const y1 = Math.max(0, Math.min(1000, Math.round((layer.bounds.y / H) * 1000)));
        const x2 = Math.min(1000, Math.max(x1 + 1, Math.round(((layer.bounds.x + layer.bounds.width) / W) * 1000)));
        const y2 = Math.min(1000, Math.max(y1 + 1, Math.round(((layer.bounds.y + layer.bounds.height) / H) * 1000)));
        return {
            id: layer.id,
            name: layer.name,
            parent: layer.parent && validIds.has(layer.parent) ? layer.parent : null,
            pivot: layer.pivot,
            polygon: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]],
            detail: layer.clipBy ? `蒙版裁剪：${layer.clipBy}` : '',
            live2d: {
                group: layer.group,
                zIndex: layer.zIndex,
                clipBy: layer.clipBy,
                meshCols: layer.meshCols,
                meshRows: layer.meshRows,
                sheetId: layer.sheetId,
            },
        };
    });

    return parts;
}
