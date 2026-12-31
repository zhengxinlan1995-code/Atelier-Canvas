import { describe, expect, it } from 'vitest';
import {
    alignLayerToMaster,
    buildAdaptiveNeckShadow,
    computeSubjectWorkCrop,
    createEmptyRgba,
    extractAdaptiveNose,
    hasVisiblePixels,
    removeChromaMatte,
    shiftRgba,
    splitAdaptiveJellyEye,
    splitAdaptiveOpenMouth,
    splitLeftRightAdaptive,
    type RgbaImage,
} from './live2dMicroSplit';
import {
    DEFAULT_LIVE2D_OPTIONS,
    parseLive2dBlueprint,
    resolveNativeTransparentSettings,
} from './characterLive2dSplit';

function fillRect(img: RgbaImage, x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number, a = 255) {
    for (let y = Math.max(0, y0); y <= Math.min(img.height - 1, y1); y++) {
        for (let x = Math.max(0, x0); x <= Math.min(img.width - 1, x1); x++) {
            const i = (y * img.width + x) * 4;
            img.data[i] = r;
            img.data[i + 1] = g;
            img.data[i + 2] = b;
            img.data[i + 3] = a;
        }
    }
}

function fillEllipse(img: RgbaImage, cx: number, cy: number, rx: number, ry: number, r: number, g: number, b: number, a = 255) {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(img.height - 1, Math.ceil(cy + ry)); y++) {
        for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(img.width - 1, Math.ceil(cx + rx)); x++) {
            if (Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1) {
                const i = (y * img.width + x) * 4;
                img.data[i] = r;
                img.data[i + 1] = g;
                img.data[i + 2] = b;
                img.data[i + 3] = a;
            }
        }
    }
}

function pixelAt(img: RgbaImage, x: number, y: number) {
    const i = (y * img.width + x) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
}

describe('live2dMicroSplit 通用像素微拆与配准引擎', () => {
    it('removeChromaMatte 能干净去除绿幕背景，同时保留角色内部纯白与暗线像素', () => {
        const img = createEmptyRgba(64, 64);
        fillRect(img, 0, 0, 63, 63, 0, 255, 0, 255); // 纯绿幕
        fillRect(img, 16, 16, 48, 48, 30, 30, 40, 255); // 深色外套外框
        fillRect(img, 22, 22, 42, 42, 255, 255, 255, 255); // 内部纯白衣领

        const res = removeChromaMatte(img, { hintColor: [0, 255, 0] });
        expect(res.backgroundRemoved).toBe(true);
        expect(pixelAt(res.image, 2, 2)[3]).toBe(0);
        expect(pixelAt(res.image, 32, 32)).toEqual([255, 255, 255, 255]);
    });

    it('alignLayerToMaster 能检测并修正生图模型的轻微像素偏移', () => {
        const master = createEmptyRgba(128, 128);
        fillRect(master, 30, 24, 96, 102, 240, 200, 180, 255);
        fillRect(master, 44, 46, 56, 58, 30, 40, 90, 255);
        fillRect(master, 72, 46, 84, 58, 30, 40, 90, 255);
        fillRect(master, 54, 78, 74, 84, 180, 70, 80, 255);

        const shifted = shiftRgba(master, -4, 3);
        const aligned = alignLayerToMaster(shifted, master, 0.05);
        expect(Math.abs(aligned.dx - 4)).toBeLessThanOrEqual(1);
        expect(Math.abs(aligned.dy - (-3))).toBeLessThanOrEqual(1);
    });

    it('splitLeftRightAdaptive 能按连通域把非严格居中的左右件完整分开', () => {
        const img = createEmptyRgba(100, 100);
        fillRect(img, 18, 30, 34, 60, 220, 180, 160, 255); // 左侧(角色右耳)
        fillRect(img, 62, 30, 78, 60, 220, 180, 160, 255); // 右侧(角色左耳)

        const { right, left } = splitLeftRightAdaptive(img, 480);
        expect(hasVisiblePixels(right, 20)).toBe(true);
        expect(hasVisiblePixels(left, 20)).toBe(true);
        expect(pixelAt(right, 26, 45)[3]).toBe(255);
        expect(pixelAt(right, 70, 45)[3]).toBe(0);
        expect(pixelAt(left, 70, 45)[3]).toBe(255);
        expect(pixelAt(left, 26, 45)[3]).toBe(0);
    });

    it('splitAdaptiveJellyEye 支持红色瞳孔（非蓝瞳）拆出 7 层，且用红色而非蓝色自动修补虹膜高光洞', () => {
        const img = createEmptyRgba(200, 200);
        // 在 (60..140, 60..140) 绘制一只动漫红瞳果冻眼
        // 双眼皮细线
        fillRect(img, 76, 66, 124, 67, 130, 92, 88, 255);
        // 上睫毛
        fillRect(img, 70, 76, 130, 81, 28, 24, 32, 255);
        // 眼白内部
        fillRect(img, 72, 82, 128, 120, 248, 248, 252, 255);
        // 红色虹膜（无蓝色通道优势！）
        fillEllipse(img, 100, 102, 18, 17, 210, 42, 56, 255);
        // 主高光（左上白点）
        fillEllipse(img, 93, 94, 4, 4, 252, 252, 255, 255);
        // 次高光（下部亮粉反光）
        fillEllipse(img, 104, 111, 5, 3, 255, 196, 198, 255);
        // 下睫毛
        fillRect(img, 78, 122, 122, 124, 40, 32, 38, 255);

        const res = splitAdaptiveJellyEye(img, [320, 310, 680, 650]);
        expect(hasVisiblePixels(res.sclera, 100)).toBe(true);
        expect(hasVisiblePixels(res.iris, 100)).toBe(true);
        expect(hasVisiblePixels(res.highlightMain, 8)).toBe(true);
        expect(hasVisiblePixels(res.highlightSub, 8)).toBe(true);
        expect(hasVisiblePixels(res.lashesUpper, 20)).toBe(true);
        expect(hasVisiblePixels(res.lashesLower, 12)).toBe(true);
        expect(hasVisiblePixels(res.crease, 10)).toBe(true);

        // 检查主高光位置在虹膜层被自动修补成了原画的红色，而不是硬编码蓝色
        const [ir, ig, ib, ia] = pixelAt(res.iris, 93, 94);
        expect(ia).toBeGreaterThan(200);
        expect(ir).toBeGreaterThan(150);
        expect(ir).toBeGreaterThan(ib + 80);
        expect(ir).toBeGreaterThan(ig + 80);
    });

    it('splitAdaptiveOpenMouth 能准确分离口腔内壁蒙版、上排牙、舌头和张口唇线', () => {
        const img = createEmptyRgba(160, 160);
        // 外圈深色唇线
        fillRect(img, 60, 70, 100, 106, 52, 28, 34, 255);
        // 口腔暗红底
        fillRect(img, 63, 73, 97, 103, 138, 48, 64, 255);
        // 上排牙齿（白）
        fillRect(img, 66, 74, 94, 81, 246, 246, 250, 255);
        // 下方粉红舌头
        fillRect(img, 68, 90, 92, 101, 232, 124, 136, 255);

        const res = splitAdaptiveOpenMouth(img, [350, 420, 650, 680]);
        expect(hasVisiblePixels(res.cavity, 100)).toBe(true);
        expect(hasVisiblePixels(res.teeth, 30)).toBe(true);
        expect(hasVisiblePixels(res.tongue, 30)).toBe(true);
        expect(hasVisiblePixels(res.lipOpen, 30)).toBe(true);
    });

    it('extractAdaptiveNose 与 buildAdaptiveNeckShadow 能按动态坐标输出非空微件', () => {
        const face = createEmptyRgba(100, 100);
        fillRect(face, 20, 20, 80, 80, 245, 218, 202, 255);
        fillRect(face, 49, 52, 51, 55, 160, 112, 104, 255); // 鼻尖点
        const nose = extractAdaptiveNose(face, [460, 500, 540, 580]);
        expect(hasVisiblePixels(nose, 4)).toBe(true);

        const body = createEmptyRgba(100, 100);
        fillRect(body, 38, 30, 62, 85, 242, 214, 198, 255);
        const shadow = buildAdaptiveNeckShadow(body, [500, 360], [500, 520]);
        expect(hasVisiblePixels(shadow, 20)).toBe(true);
    });

    it('computeSubjectWorkCrop 能把宽图一角的角色精准聚焦并对齐到标准生图比例', () => {
        const wide = createEmptyRgba(400, 200);
        // 仅在画面右侧画一个 80x140 的透明底角色
        fillRect(wide, 260, 30, 339, 169, 220, 120, 40, 255);
        const crop = computeSubjectWorkCrop(wide);
        expect(crop.isCropped).toBe(true);
        expect(crop.width).toBeLessThan(wide.width);
        expect(['1:1', '3:4', '2:3', '4:3', '3:2']).toContain(crop.ratio);
        // 角色必须完整落在工作框内
        expect(crop.x).toBeLessThanOrEqual(260);
        expect(crop.x + crop.width).toBeGreaterThanOrEqual(340);
        expect(crop.y).toBeLessThanOrEqual(30);
        expect(crop.y + crop.height).toBeGreaterThanOrEqual(170);
    });

    it('resolveNativeTransparentSettings 自动识别 Nano Banana 3 Fal 与 Google 官方原生透明通道参数', () => {
        const nb3Settings = resolveNativeTransparentSettings({
            id: 'nano-banana-3-fal',
            provider: 'Fal',
            modelName: 'google/nano-banana-3',
            type: 'Image',
            key: 'k',
            url: '',
        });
        expect(nb3Settings).toMatchObject({ nb3Background: 'transparent', gptImageOutputFormat: 'png' });

        const nb3GoogleSettings = resolveNativeTransparentSettings({
            id: 'gemini-nano-banana-3-official',
            provider: 'Nano Banana 3 · Google',
            modelName: 'gemini-nano-banana-3',
            type: 'Image',
            key: 'AIzaTest',
            url: 'https://generativelanguage.googleapis.com',
        });
        expect(nb3GoogleSettings).toMatchObject({ nb3Background: 'transparent', gptImageOutputFormat: 'png' });
    });

    it('parseLive2dBlueprint 默认启用游戏级四肢 8 节左右独立补齐且禁止荧光绿幕', () => {
        const bp = parseLive2dBlueprint(JSON.stringify({
            artStyle: '美式 2D 游戏厚涂粗黑线描边',
            bgColorHex: '#00FF00', // 即使 VLM 误给绿幕也会自动转为中性浅灰底
            landmarks: {
                midX: 520,
                headPivot: [520, 440],
                neckPivot: [520, 500],
                eyeR: [450, 320, 495, 365],
                eyeL: [540, 320, 585, 365],
                browR: [445, 295, 495, 318],
                browL: [538, 295, 588, 318],
                mouth: [500, 400, 550, 424],
                nose: [512, 362, 540, 392],
                eyeColorDesc: '深棕瞳',
                poseType: 'three_quarter',
            },
            sheets: [
                { id: 'back_hair', name: '后发', category: 'hair', zOrder: 0, splitLR: false, prompt: 'back hair' },
            ],
        }), { ...DEFAULT_LIVE2D_OPTIONS, aiueoMouth: true, includeClosedEyes: true, includePoutMouth: true });

        expect(bp.bgColorHex).toBe('#DCE0E6');
        expect(bp.landmarks.poseType).toBe('three_quarter');
        const ids = bp.sheets.map(s => s.id);
        expect(ids).toContain('arm_L_upper');
        expect(ids).toContain('arm_L_lower');
        expect(ids).toContain('arm_R_upper');
        expect(ids).toContain('arm_R_lower');
        expect(ids).toContain('leg_L_thigh');
        expect(ids).toContain('leg_L_shin');
        expect(ids).toContain('leg_R_thigh');
        expect(ids).toContain('leg_R_shin');
        expect(ids).toContain('body_inner');
        expect(ids).toContain('face_base');
        expect(ids).toContain('features_neutral');
        expect(ids).toContain('expr_alt');
        expect(ids).toContain('mouth_pout');
    });

    it('关闭五官独立细分（splitFacialFeatures=false）时过滤所有五官/表情母图并保留脸部完整五官', () => {
        const bp = parseLive2dBlueprint(JSON.stringify({
            artStyle: '2D 游戏 Q 版粗线稿',
            bgColorHex: '#FFFFFF',
            landmarks: {
                midX: 500,
                headPivot: [500, 440],
                neckPivot: [500, 500],
                poseType: 'three_quarter',
            },
            sheets: [
                { id: 'back_hair', name: '后发', category: 'hair', zOrder: 0, splitLR: false, prompt: 'back hair' },
                { id: 'features_neutral', name: '中性五官', category: 'face', zOrder: 60, splitLR: false, microSplit: 'features_neutral', prompt: 'eyes and mouth' },
                { id: 'expr_alt', name: '替换表情', category: 'face', zOrder: 65, splitLR: false, microSplit: 'expr_alt', prompt: 'closed eyes' },
            ],
        }), { ...DEFAULT_LIVE2D_OPTIONS, splitFacialFeatures: false, aiueoMouth: true, includeClosedEyes: true, includePoutMouth: true });

        const ids = bp.sheets.map(s => s.id);
        expect(ids).not.toContain('features_neutral');
        expect(ids).not.toContain('expr_alt');
        expect(ids).not.toContain('mouth_pout');
        expect(ids).toContain('face_base');
        expect(bp.sheets.find(s => s.id === 'face_base')?.name).toBe('头部与脸（含五官）');
        expect(ids).toContain('arm_L_upper');
        expect(ids).toContain('leg_R_shin');
    });
});
