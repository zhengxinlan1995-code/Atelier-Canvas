/** Keep the provider's diagnosis, including gateways that wrap a permanent error in HTTP 500. */
export type ModelFailure = Error & { status?: number; retryable?: boolean; code?: string; requestId?: string; retryAfterMs?: number; phase?: 'response' | 'stream'; usage?: unknown };
export function modelResponseDiagnostics(headers: Headers): Pick<ModelFailure, 'requestId' | 'retryAfterMs'> {
    const raw = headers.get('retry-after');
    const delay = raw ? /^\d+(\.\d+)?$/.test(raw.trim()) ? Number(raw) * 1000 : Date.parse(raw) - Date.now() : NaN;
    const requestId = (headers.get('x-request-id') || headers.get('request-id') || headers.get('x-amzn-requestid') || '').slice(0, 200);
    return { ...(requestId ? { requestId } : {}), ...(Number.isFinite(delay) && delay >= 0 ? { retryAfterMs: Math.min(delay, 300_000) } : {}) };
}
export function localSkillModelError(raw: string, status?: number): ModelFailure {
    let message = raw;
    let code = '';
    let requestId: string | undefined;
    try {
        const data = JSON.parse(raw);
        const error = data?.error ?? data;
        if (typeof error === 'string') message = error;
        else if (typeof error?.message === 'string') message = error.message;
        if (typeof error?.code === 'string') code = error.code;
        if (!code && typeof error?.type === 'string') code = error.type;
        requestId = typeof data?.request_id === 'string' ? data.request_id.slice(0, 200) : undefined;
    } catch { /* non-JSON provider response */ }
    if (status === 402 || /^insufficient_balance$/i.test(code) || /\binsufficient[ _-]+balance\b|余额不足/i.test(message)) {
        requestId ||= message.match(/\brequest[_ -]id\s*[:：=]\s*([a-z\d._-]{1,200})/i)?.[1];
        return Object.assign(new Error(message), { status, code: 'INSUFFICIENT_BALANCE', requestId, retryable: false });
    }
    if (/user location is not supported/i.test(message)) {
        return Object.assign(
            new Error(
                'Google 官方 API 不支持当前代理出口地区（最常见为香港节点或自动测速切到香港）。请将代理节点（或 generativelanguage.googleapis.com 分流规则）固定切换到美国、日本、新加坡或台湾后重试。',
            ),
            { status, code: code || 'FAILED_PRECONDITION', requestId, retryable: false },
        );
    }
    const outdatedCli = /Grok CLI version[\s\S]*outdated/i.test(message);
    const parameter = /(?:temperature|top_p|reasoning_effort|thinking|max_tokens|max_completion_tokens)/i.test(message)
        && /deprecated|not supported|unsupported|not allowed|does not support/i.test(message);
    const generationUnknown = /^Generation failed\.\s*Please check the task status before retrying\.?$/i.test(message.trim());
    if (generationUnknown && !code) code = 'UPSTREAM_GENERATION_FAILED';
    const permanent = outdatedCli || parameter || generationUnknown || /^(?:invalid_api_key|invalid_request_error|authentication_error|permission_denied|model_not_found)$/.test(code);
    const hint = outdatedCli
        ? '模型服务的上游 Grok CLI 版本过旧。这是 API 服务端返回的错误，请联系该提供商升级上游或切换可用渠道。\n\n'
        : parameter ? '模型服务不接受当前请求参数，请检查该模型的接口配置。\n\n'
        : generationUnknown ? '模型服务返回生成失败，当前结果未确认。已执行的命令和已写入的文件已保留，请先检查工作区及任务记录，再继续处理。\n\n原始错误：' : '';
    return Object.assign(new Error(hint + message), { status, code, requestId, ...(permanent ? { retryable: false } : {}) });
}

export function classifyLocalSkillModelFailure(error: unknown): ModelFailure {
    const failure: ModelFailure = error instanceof Error ? error as ModelFailure : Object.assign(new Error(String(error)), error && typeof error === 'object' ? error : {});
    const parsed = localSkillModelError(failure.message, failure.status);
    if (!failure.requestId && parsed.requestId) failure.requestId = parsed.requestId;
    if (parsed.code === 'INSUFFICIENT_BALANCE' || String(failure.code || '').toUpperCase() === 'INSUFFICIENT_BALANCE') {
        return Object.assign(failure, { message: parsed.message, code: 'INSUFFICIENT_BALANCE', retryable: false });
    }
    if (!failure.code && parsed.code) failure.code = parsed.code;
    if (parsed.retryable === false) return Object.assign(failure, { message: parsed.message, retryable: false });
    if (failure.name === 'AbortError' || failure.retryable === false) return failure;
    if ([400, 401, 403, 404, 422].includes(failure.status || 0)) return Object.assign(failure, { retryable: false });
    const causeCode = String((failure.cause as { code?: string })?.code || failure.code || '');
    if (/^(ECONNRESET|ECONNREFUSED|EPIPE|ETIMEDOUT|UND_ERR_SOCKET|UND_ERR_CONNECT_TIMEOUT)$/.test(causeCode)
        || /failed to fetch|fetch failed|networkerror|network request failed|connection (?:reset|closed)|socket hang up|terminated/i.test(failure.message)) {
        failure.code = 'MODEL_NETWORK_ERROR'; failure.retryable = true;
    }
    if (['MODEL_TIMEOUT', 'MODEL_NETWORK_ERROR', 'INCOMPLETE_MODEL_STREAM', 'EMPTY_RESPONSE', 'server_error', 'overloaded_error', 'rate_limit_error'].includes(failure.code || '')
        || [408, 429, 500, 502, 503, 504].includes(failure.status || 0)) failure.retryable = true;
    return failure;
}

export async function retryLocalSkillModel<T>(run: () => Promise<T>, signal?: AbortSignal, onRetry?: (error: ModelFailure, retry: number, delayMs: number) => void): Promise<T> {
    for (let attempt = 0; ; attempt++) {
        signal?.throwIfAborted();
        try { return await run(); } catch (error) {
            if (signal?.aborted || (error as { name?: string })?.name === 'AbortError') throw error;
            const normalized = classifyLocalSkillModelFailure(error);
            const emptyResponse = normalized.code === 'EMPTY_RESPONSE';
            if (emptyResponse && attempt >= 2 && normalized instanceof Error) {
                normalized.message += `已自动重试 ${attempt} 次仍无有效回复，请检查渠道或稍后继续。`;
            }
            if (!normalized.retryable || attempt >= 2) throw normalized;
            const delayMs = normalized.retryAfterMs ?? 500 * 2 ** attempt;
            onRetry?.(normalized, attempt + 1, delayMs);
            await new Promise<void>((resolve, reject) => {
                const abort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
                const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, delayMs);
                signal?.addEventListener('abort', abort, { once: true });
                if (signal?.aborted) abort();
            });
        }
    }
}
