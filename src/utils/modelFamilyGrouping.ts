/**
 * 模型列表轻量化辅助工具：
 * - 星标置顶排序（A/B/C 方案通用）
 * - 关键词实时筛选（支持名称、原始 modelName、渠道标签）
 * - 方案 C 同系列自动折叠（如 Seedream 5.0 Lite / Pro / US / 5.5 合并为一行内联版本胶囊）
 */

export interface ModelGroupableItem<T> {
    item: T;
    id: string;
    label: string;
    searchText?: string;
    channelKey?: string;
    channelLabel?: string;
}

export interface ModelFamilyRow<T> {
    key: string;
    family: string;
    channelKey?: string;
    channelLabel?: string;
    /** 同系列仅 1 项时直接按单行渲染；>= 2 项时可折叠为内联版本胶囊 */
    items: Array<ModelGroupableItem<T> & { variant: string }>;
}

const KNOWN_MULTI_WORD_FAMILIES: readonly RegExp[] = [
    /^(Nano\s+Banana)\b/i,
    /^(GPT\s+Image)\b/i,
    /^(MAI\s+Image)\b/i,
    /^(MOSS\s+Image)\b/i,
    /^(Qwen\s+Image)\b/i,
    /^(Qwen\s+Audio)\b/i,
    /^(Seed\s+Audio)\b/i,
    /^(MiniMax\s+H\d+|MiniMax)\b/i,
    /^(Z-Image)\b/i,
    /^(Muse-Image|Muse)\b/i,
    /^(Seedream)\b/i,
    /^(Seedance)\b/i,
    /^(Kling)\b/i,
    /^(Midjourney)\b/i,
    /^(Ideogram)\b/i,
    /^(Recraft)\b/i,
    /^(Imagen)\b/i,
    /^(Gemini)\b/i,
    /^(Claude)\b/i,
    /^(DeepSeek)\b/i,
    /^(FLUX(?:\.\d+)?)\b/i,
    /^(Wan)\b/i,
    /^(Vidu)\b/i,
    /^(Sora)\b/i,
    /^(Veo)\b/i,
    /^(Luma)\b/i,
    /^(Runway)\b/i,
    /^(Hailuo)\b/i,
    /^(PixVerse)\b/i,
    /^(Grok)\b/i,
    /^(MAGI)\b/i,
    /^(Fibo)\b/i,
    /^(Doubao|豆包)\b/i,
    /^(即梦)\b/,
    /^(可灵)\b/,
    /^(万相)\b/,
];

/** 从展示名解析系列名与版本后缀；无法可靠拆分时返回原名作为单一项。 */
export function extractModelFamilyAndVariant(rawLabel: string): { family: string; variant: string } {
    const label = String(rawLabel || '').trim();
    if (!label) return { family: '', variant: '' };

    for (const pattern of KNOWN_MULTI_WORD_FAMILIES) {
        const match = label.match(pattern);
        if (match) {
            const family = match[1].replace(/\s+/g, ' ').trim();
            const rest = label.slice(match[0].length).replace(/^[\s\-–—·:/]+/, '').trim();
            if (rest) return { family, variant: rest };
            return { family, variant: label };
        }
    }

    // 通用规则：「词根 + 版本号/规格」，如 "Foo 2.0 Pro" -> family="Foo", variant="2.0 Pro"
    const versionMatch = label.match(/^([A-Za-z\u4e00-\u9fa5][A-Za-z0-9\u4e00-\u9fa5-]{1,18})\s+(v?\d[\w.\s+-]*)$/i);
    if (versionMatch) {
        return {
            family: versionMatch[1].trim(),
            variant: versionMatch[2].trim(),
        };
    }

    return { family: label, variant: label };
}

/** 关键词筛选 + 星标置顶排序（不破坏原有相对顺序） */
export function filterAndSortModelItems<T>(
    entries: readonly ModelGroupableItem<T>[],
    query: string,
    favoriteIds: ReadonlySet<string>,
): { favorites: ModelGroupableItem<T>[]; rest: ModelGroupableItem<T>[]; all: ModelGroupableItem<T>[] } {
    const q = query.trim().toLowerCase();
    const matched = q
        ? entries.filter((entry) => {
            const hay = `${entry.label} ${entry.searchText || ''} ${entry.channelLabel || ''}`.toLowerCase();
            return hay.includes(q);
        })
        : entries.slice();

    const favorites: ModelGroupableItem<T>[] = [];
    const rest: ModelGroupableItem<T>[] = [];
    for (const entry of matched) {
        if (favoriteIds.has(entry.id)) favorites.push(entry);
        else rest.push(entry);
    }

    return {
        favorites,
        rest,
        all: [...favorites, ...rest],
    };
}

/**
 * 方案 C 分组：按「渠道 + 模型系列」聚合，保持首次出现顺序。
 * 只有同系列存在 >= 2 个变体时才折叠展示；单模型保持扁平行。
 */
export function groupModelItemsByFamily<T>(
    entries: readonly ModelGroupableItem<T>[],
): ModelFamilyRow<T>[] {
    const rows: ModelFamilyRow<T>[] = [];
    const rowByKey = new Map<string, ModelFamilyRow<T>>();

    for (const entry of entries) {
        const { family, variant } = extractModelFamilyAndVariant(entry.label);
        const normalizedFamily = family.toLowerCase();
        const key = `${entry.channelKey || ''}::${normalizedFamily}`;
        let row = rowByKey.get(key);
        if (!row) {
            row = {
                key,
                family: family || entry.label,
                channelKey: entry.channelKey,
                channelLabel: entry.channelLabel,
                items: [],
            };
            rowByKey.set(key, row);
            rows.push(row);
        }
        row.items.push({ ...entry, variant: variant || entry.label });
    }

    return rows;
}
