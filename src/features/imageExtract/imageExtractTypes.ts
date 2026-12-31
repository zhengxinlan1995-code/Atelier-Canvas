import type { LayerSplitChannel } from '../../utils/layerSplit';

export type ExtractLayerKind = 'background' | 'midground' | 'subject' | 'typography' | 'custom';

export interface ExtractLayerVersion {
    id: string;
    label: string;
    url: string;
    width: number;
    height: number;
    hasAlpha: boolean;
    createdAt: number;
    note: string;
}

export interface ExtractLayer {
    id: string;
    name: string;
    kind: ExtractLayerKind;
    /** 画布坐标系下的左上角位置（px） */
    x: number;
    y: number;
    /** 在画布坐标系下的基础尺寸（未乘 scale） */
    width: number;
    height: number;
    naturalWidth: number;
    naturalHeight: number;
    /** 缩放比例（0.25 ~ 2.2） */
    scale: number;
    /** 不透明度（0 ~ 1） */
    opacity: number;
    /** 边缘羽化（0 ~ 40px） */
    feather: number;
    visible: boolean;
    locked: boolean;
    hasAlpha: boolean;
    url: string;
    versions: ExtractLayerVersion[];
    activeVersionId: string;
    groupId?: string | null;
    pendingLabel?: string;
}

export interface ExtractGroup {
    id: string;
    name: string;
    collapsed: boolean;
    visible: boolean;
    locked: boolean;
}

export interface ExtractCamera {
    mode: 'explode' | '2d';
    yaw: number;
    pitch: number;
    zoom: number;
    panX: number;
    panY: number;
    depth: number;
    bgColor: string;
}

export interface ExtractExportSpec {
    id: string;
    scale: 1 | 2 | 3 | 4;
    format: 'png' | 'jpg';
}

export interface ExtractSceneSnapshot {
    canvasWidth: number;
    canvasHeight: number;
    sourceUrl: string;
    sourceName: string;
    layers: ExtractLayer[];
    groups: ExtractGroup[];
}

export const DEFAULT_EXTRACT_CAMERA: ExtractCamera = {
    mode: 'explode',
    yaw: 38,
    pitch: -8,
    zoom: 0.72,
    panX: 0,
    panY: 0,
    depth: 50,
    bgColor: '#000000',
};

export const EXTRACT_LAYER_KIND_LABELS: Record<ExtractLayerKind, string> = {
    background: '背景',
    midground: '中景',
    subject: '主体',
    typography: '文字',
    custom: '图层',
};

/** 优先展示用户常用渠道：Fal Nano Banana 3、Soon Seedream 5.5、Fal Seedream 5.5/5.0，再展示其余已接入渠道 */
export const EXTRACT_SPLIT_CHANNELS: Array<{
    id: LayerSplitChannel;
    label: string;
    badge: string;
    hint: string;
}> = [
    {
        id: 'nb3',
        label: 'Nano Banana 3 · Fal',
        badge: '推荐',
        hint: '与 Google Flow 原版同源，自动补全背景并拆分 3–6 层透明前景',
    },
    {
        id: 'nb3-google',
        label: 'Nano Banana 3 · Google',
        badge: 'Google',
        hint: '直连 Google 官方 gemini-nano-banana-3，自动补全背景并拆分原生透明 PNG 图层',
    },
    {
        id: 'flow',
        label: 'Nano Banana 3 · Flow',
        badge: 'Flow',
        hint: '调用内置浏览器已登录 Flow 项目里的 Image Extract 工具，无需 API Key，约 40 秒，消耗 Flow 点数；层数由 Flow 自动决定',
    },
    {
        id: 'soon',
        label: 'Seedream 5.5 · Soon',
        badge: 'Soon',
        hint: '走 Soon 渠道 Seedream 5.5 原生图层分解，自动拆出多张独立图层',
    },
    {
        id: 'fal55',
        label: 'Seedream 5.5 · Fal',
        badge: 'Fal',
        hint: '走 Fal 渠道 Seedream 5.5 Layerize 图层分解',
    },
    {
        id: 'fal',
        label: 'Seedream 5.0 Pro · Fal',
        badge: 'Fal',
        hint: '走 Fal 渠道 Seedream 5.0 Pro Layerize 图层分解',
    },
    {
        id: 'api55',
        label: 'Seedream 5.5 · API',
        badge: 'API',
        hint: '走标准 API 网关的 Seedream 5.5 图层分解',
    },
    {
        id: 'api',
        label: 'Seedream 5.0 Pro · API',
        badge: 'API',
        hint: '走标准 API 网关的 Seedream 5.0 Pro 图层分解',
    },
    {
        id: 'runninghub',
        label: 'Seedream 5.0 Pro · RunningHub',
        badge: 'RH',
        hint: '走 RunningHub 渠道的 Seedream 5.0 Pro 图层分解',
    },
];

export const EXTRACT_SPLIT_CHANNEL_STORAGE_KEY = 'qiaodoumayi_image_extract_split_channel';
export const EXTRACT_EDIT_MODEL_STORAGE_KEY = 'qiaodoumayi_image_extract_edit_model';
export const EXTRACT_EDIT_GROUP_STORAGE_KEY = 'qiaodoumayi_image_extract_edit_group';
export const EXTRACT_NB3_LAYERS_STORAGE_KEY = 'qiaodoumayi_image_extract_nb3_layers';
export const EXTRACT_NB3_RES_STORAGE_KEY = 'qiaodoumayi_image_extract_nb3_res';

export function inferLayerKind(index: number, total: number, hasAlpha: boolean): ExtractLayerKind {
    if (index === 0 && !hasAlpha) return 'background';
    if (index === 0) return 'background';
    if (index === total - 1 && total >= 3) return 'subject';
    return index === 1 ? 'midground' : 'subject';
}

export function defaultLayerName(index: number, hasAlpha: boolean): string {
    if (index === 0 && !hasAlpha) return '背景';
    if (index === 0) return '背景';
    return `图层 ${index}`;
}
