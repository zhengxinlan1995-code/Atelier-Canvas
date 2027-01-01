export const MAYI_API_CHANNEL_HINT =
    '（麻衣建议换一个key的分组，比如优质key令牌等٩(•̤̀ᵕ•̤́๑)ᵒᵏᵎᵎᵎᵎ）';

const API_REQUEST_FAIL_RE =
    /^(?:生成失败[：:]\s*)?(?:Grsai\s+)?API\s*请求失败[：:]\s*(\d{3})(?:\s*-\s*[\s\S]*)?$/;

/** 构造面向用户的 API 请求失败文案（不含原始 JSON 响应体） */
export function buildApiRequestFailureMessage(
    status: number | string,
    label = 'API 请求失败',
): string {
    return `${label}：${status}${MAYI_API_CHANNEL_HINT}`;
}

/** 本机服务错误保留诊断原因，不附加云端 Key 提示。 */
export function buildLocalChatRequestFailureMessage(status: number, body: string): string {
    let detail = body.trim();
    try {
        const parsed = JSON.parse(detail);
        detail = parsed?.error?.message ?? parsed?.message ?? detail;
    } catch { /* Some local servers return plain text. */ }
    detail = String(detail).replace(/\s+/g, ' ').slice(0, 500);
    if (/image input is not supported|(?:need|provide|missing).{0,40}mmproj/i.test(detail)) {
        return '本地对话服务未加载识图模型。请在本地 Qwen 设置中关联 mmproj 识图文件，保存后重新启动对话服务，再发送图片。';
    }
    if (/out of memory|failed to allocate|cudaMalloc/i.test(detail)) {
        return `本地对话内存或显存不足。请停止其他占用显存的模型后重启对话，或使用更小的模型。详情：${detail}`;
    }
    if (/cuda error|no kernel image|cublas/i.test(detail)) {
        return `本地对话 GPU 运行失败，请检查显卡驱动和 llama.cpp 运行库；可切换 CPU 模式排查。详情：${detail}`;
    }
    return `本地对话请求失败（${status}）${detail ? `：${detail}` : '，请查看本地服务运行日志。'}`;
}

/**
 * 网关拉取用户图床（阿里云 OSS / 七牛）参考图失败。
 * 多窗口并发提交时常见：对象刚写入或并发拉取导致瞬时失败，任务稍后仍会成功。
 */
export function isRemoteImageExtractError(raw: string | undefined | null): boolean {
    const text = String(raw ?? '').trim();
    if (!text) return false;
    return /无法从远程提取图片|无法从远程提取|无法提取远程图片|无法从远程(?:地址|URL|链接)?(?:下载|读取|获取)图片|failed to (?:fetch|download|extract)(?: the)? image|unable to (?:fetch|download|extract)(?: the)? image|could not (?:fetch|download|extract)(?: the)? image/i.test(
        text,
    );
}

/** 网关可能直接返回网页，也可能把网页放在异步任务的 fail_reason 中。 */
export function generationHtmlErrorMessage(text: string, status?: number): string | undefined {
    if (!/<!doctype\s+html\b|<html(?:\s|>)/i.test(text)) return;
    const source = /<title>\s*comfly\s*<\/title>/i.test(text) ? 'Comfly ' : '生成服务';
    const http = status ? `（HTTP ${status}）` : '';
    return `${source}返回了网页${http}，未获取到生成结果。请先查看任务记录，再检查模型的 API 地址和渠道。`;
}

/** 将已有错误文案中的 API 失败详情替换为友好提示，去掉 JSON 等技术细节 */
export function sanitizeGenerationApiErrorMessage(raw: string): string {
    const text = String(raw ?? '').trim();
    if (!text) return text;

    const page = generationHtmlErrorMessage(text);
    if (page) return page;

    if (/\(os error 10054\)/i.test(text)) {
        return /client error \(Connect\)/i.test(text)
            ? '连接生成服务时被重置（10054）。请稍后重试，若频繁出现，请检查网络或代理设置。'
            : '与生成服务的连接中断（10054）。请先查看任务记录，避免重复提交。';
    }

    if (isUpstreamKeyUnavailable(text)) {
        return '服务商上游没有可用 Key，当前通道暂不可用。请切换模型或通道，或稍后重试。';
    }

    const match = text.match(API_REQUEST_FAIL_RE);
    if (match) {
        const hadGenPrefix = /^生成失败[：:]/.test(text);
        const hadGrsai = /^生成失败[：:]\s*Grsai\s+/i.test(text) || /^Grsai\s+/i.test(text);
        const label = hadGrsai ? 'Grsai API 请求失败' : 'API 请求失败';
        const core = buildApiRequestFailureMessage(match[1], label);
        return hadGenPrefix ? `生成失败：${core}` : core;
    }

    const looseMatch = text.match(
        /^(生成失败[：:]\s*)?((?:Grsai\s+)?API\s*请求失败[：:]\s*\d{3})\s*-\s*[\s\S]+/,
    );
    if (looseMatch) {
        const statusMatch = looseMatch[2].match(/(\d{3})/);
        if (statusMatch) {
            const label = /^Grsai\s+/i.test(looseMatch[2]) ? 'Grsai API 请求失败' : 'API 请求失败';
            const core = buildApiRequestFailureMessage(statusMatch[1], label);
            return looseMatch[1] ? `生成失败：${core}` : core;
        }
    }

    if (/AI\s*未返回有效内容/.test(text)) {
        return text.replace(/AI\s*未返回有效内容/, buildEmptyModelOutputMessage());
    }

    return localizeGenerationVendorErrorMessage(text);
}

export function isUpstreamKeyUnavailable(raw: string): boolean {
    return /no_upstream_key|no\s+(?:fal\s+)?api\s+key\s+is\s+available\s+in\s+the\s+pool/i.test(raw);
}

export type EmptyModelOutputHint = {
    hadReasoning?: boolean;
    hadReasoningDelta?: boolean;
    finishReason?: string;
};

export function hintHasHiddenReasoning(hint?: EmptyModelOutputHint): boolean {
    return Boolean(hint?.hadReasoning || hint?.hadReasoningDelta);
}

/** 流式/非流式都连通，但模型没吐出可见正文 */
export function buildEmptyModelOutputMessage(hint?: EmptyModelOutputHint): string {
    const finish = String(hint?.finishReason || '').toLowerCase();
    if (finish === 'content_filter' || finish === 'safety') {
        return '模型本次输出被安全策略拦截，没有返回文字。请修改提示词后再试。';
    }
    if (hintHasHiddenReasoning(hint)) {
        return '模型这次只返回了思考过程、没有正文。可把思考强度调低后再运行，或直接再点一次。';
    }
    return '网关已连通，但返回的 content 是空的。Gemini 思考档会偶发这种情况，请再运行一次，或把思考强度调低。';
}

/** Fal / 网关英文安全审核等：转成节点上能直接看懂的中文 */
export function localizeGenerationVendorErrorMessage(raw: string): string {
    const text = String(raw ?? '').trim();
    if (!text) return text;
    if (/user location is not supported/i.test(text)) {
        return 'Google 官方 API 不支持当前代理出口地区（最常见为香港节点或自动测速切到香港）。请将代理软件中 generativelanguage.googleapis.com / Google 节点固定切换到美国、日本、新加坡或台湾后重试。';
    }
    const compact = text.replace(/\s+/g, '').toLowerCase();
    if (
        compact.includes('flaggedbyacontentchecker') ||
        compact.includes('contentcouldnotbeprocessed') ||
        compact.includes('appeartobeunsafe') ||
        (compact.includes('contentchecker') &&
            (compact.includes('flagged') || compact.includes('unsafe') || compact.includes('nsfw')))
    ) {
        return '内容未通过安全审核，请修改提示词或参考图后重试';
    }
    return text;
}

/** alert / toast 等弹窗：统一「生成失败：」前缀与友好 API 文案 */
export function formatGenerationFailureAlert(errorMessage: string): string {
    const sanitized = sanitizeGenerationApiErrorMessage(errorMessage);
    if (/^生成失败[：:]/.test(sanitized)) {
        return sanitized.replace(/^生成失败:/, '生成失败：');
    }
    return `生成失败：${sanitized}`;
}
