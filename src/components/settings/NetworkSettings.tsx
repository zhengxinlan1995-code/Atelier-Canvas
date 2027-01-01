import { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, ChevronDown, Loader2 } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { tUi, useUiLanguage } from '../../i18n/uiLanguage';
import { hasRustProxyFetchBackend } from '../../utils/tauriProxy';
import { apiConfigManager } from '../../config/api.manager';
import { GOOGLE_NANO_BANANA_3_OFFICIAL_ID } from '../../config/googleOfficialModels';
import { subscribePlatformAuth } from '../../utils/platformEndpointState';
import { NetworkDiagnosticPanel } from './NetworkDiagnosticPanel';
import { diagnosticOrigin } from './networkDiagnostics';
import { SettingsFieldDropdown } from './SettingsFieldDropdown';
import './networkSettings.css';

type HttpMode = 'auto' | 'http1.1' | 'http1.0';
type OutboundProxyMode = 'system' | 'custom' | 'direct';
type OutboundProxyStatus = {
    mode: OutboundProxyMode;
    proxyUrl: string;
    systemProxyEnabled: boolean;
    systemProxyServer?: string | null;
    envProxyUrl?: string | null;
    suggestedProxyUrl?: string | null;
    effectiveProxyUrl?: string | null;
};
type GoogleProxyTestResult = {
    ok: boolean;
    status: string;
    httpStatus?: number | null;
    latencyMs: number;
    proxyUsed?: string | null;
    message: string;
};

const modes = { auto: 'HTTP/2（自动协商）', 'http1.1': 'HTTP/1.1', 'http1.0': 'HTTP/1.0' } as const;
const proxyModes: Record<OutboundProxyMode, string> = {
    system: '跟随系统代理',
    custom: '指定代理地址',
    direct: '直连（不走代理）',
};
const getOrigin = () => diagnosticOrigin(apiConfigManager.getGlobalBaseUrl());

export function NetworkSettings({ agentModel, agentGroup }: { agentModel: string; agentGroup: string }) {
    useUiLanguage();
    const supported = hasRustProxyFetchBackend();
    const origin = useSyncExternalStore(subscribePlatformAuth, getOrigin, () => undefined);
    const [mode, setMode] = useState<HttpMode>();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [proxyStatus, setProxyStatus] = useState<OutboundProxyStatus | null>(null);
    const [proxyMode, setProxyMode] = useState<OutboundProxyMode>('system');
    const [proxyUrlInput, setProxyUrlInput] = useState('');
    const [proxySaving, setProxySaving] = useState(false);
    const [proxyError, setProxyError] = useState('');
    const [proxySavedHint, setProxySavedHint] = useState('');
    const [googleTesting, setGoogleTesting] = useState(false);
    const [googleTestResult, setGoogleTestResult] = useState<GoogleProxyTestResult | null>(null);

    useEffect(() => {
        if (!supported) return;
        let active = true;
        invoke<HttpMode>('get_http_mode').then(
            value => { if (active) setMode(value); },
            () => { if (active) setError('读取网络设置失败，请重新打开设置并确认已运行新版桌面端。'); },
        );
        invoke<OutboundProxyStatus>('get_outbound_proxy_config').then(
            value => {
                if (!active) return;
                setProxyStatus(value);
                setProxyMode(value.mode);
                setProxyUrlInput(value.proxyUrl || value.suggestedProxyUrl || '');
            },
            () => { /* 旧后端版本忽略 */ },
        );
        return () => { active = false; };
    }, [supported]);

    const choose = async (next: HttpMode) => {
        setSaving(true);
        setError('');
        try {
            await invoke('set_http_mode', { mode: next });
            setMode(next);
        } catch {
            setError('保存失败，请重试。');
        } finally {
            setSaving(false);
        }
    };

    const saveOutboundProxy = async (nextMode: OutboundProxyMode, nextUrl: string) => {
        setProxySaving(true);
        setProxyError('');
        setProxySavedHint('');
        setGoogleTestResult(null);
        try {
            const updated = await invoke<OutboundProxyStatus>('set_outbound_proxy_config', {
                mode: nextMode,
                proxyUrl: nextMode === 'custom' ? nextUrl.trim() : nextUrl.trim(),
            });
            setProxyStatus(updated);
            setProxyMode(updated.mode);
            if (updated.proxyUrl) setProxyUrlInput(updated.proxyUrl);
            setProxySavedHint('已保存并立即对新请求生效。');
        } catch (err) {
            setProxyError(err instanceof Error ? err.message : String(err));
        } finally {
            setProxySaving(false);
        }
    };

    const chooseProxyMode = (nextMode: OutboundProxyMode) => {
        setProxyMode(nextMode);
        setProxyError('');
        setProxySavedHint('');
        setGoogleTestResult(null);
        if (nextMode !== 'custom') {
            void saveOutboundProxy(nextMode, proxyUrlInput);
        } else if (!proxyUrlInput.trim() && proxyStatus?.suggestedProxyUrl) {
            setProxyUrlInput(proxyStatus.suggestedProxyUrl);
        }
    };

    const runGoogleProxyTest = async () => {
        setGoogleTesting(true);
        setProxyError('');
        try {
            const googleKey = apiConfigManager.getEffectiveApiKey(GOOGLE_NANO_BANANA_3_OFFICIAL_ID) || '';
            const res = await invoke<GoogleProxyTestResult>('test_google_outbound_proxy', {
                mode: proxyMode,
                proxyUrl: proxyMode === 'custom' ? proxyUrlInput.trim() : undefined,
                apiKey: googleKey || undefined,
            });
            setGoogleTestResult(res);
        } catch (err) {
            setProxyError(err instanceof Error ? err.message : String(err));
        } finally {
            setGoogleTesting(false);
        }
    };

    const proxyNoteText = (() => {
        if (!supported) return '请在画布桌面版中配置出站代理。';
        if (!proxyStatus) return '正在读取本机代理状态…';
        if (proxyMode === 'direct') return '当前已禁用代理，所有外部 API 请求均直连。';
        if (proxyMode === 'custom') {
            return proxyStatus.mode === 'custom' && proxyStatus.effectiveProxyUrl
                ? `当前已固定走代理：${proxyStatus.effectiveProxyUrl}（对 Google / OpenAI 等海外 API 立即生效）。`
                : '填写 Clash / V2RayN 等代理软件的本地 HTTP 混合端口（如 http://127.0.0.1:7890）后点击保存。';
        }
        if (proxyStatus.effectiveProxyUrl) {
            return `当前已动态跟随系统代理：${proxyStatus.effectiveProxyUrl}（切换系统代理后无需重启自动生效）。`;
        }
        if (proxyStatus.suggestedProxyUrl) {
            return `Windows 系统代理开关当前关闭（将按 TUN/系统默认路由访问）；检测到本机端口 ${proxyStatus.suggestedProxyUrl}，如需强制走该代理可一键启用。`;
        }
        return '当前按系统代理或 TUN 虚拟网卡默认路由访问。如系统代理切换节点后仍报地区限制，请切至「指定代理地址」或将节点固定为美/日/新/台。';
    })();

    return (
        <div className="network-settings">
            <section className="network-card">
                <div className="network-card-head">
                    <div className="network-copy">
                        <h4>{tUi('出站代理')}</h4>
                        <p>{tUi('动态跟随系统代理或指定本机代理端口，使画布与代理软件保持一致出口。')}</p>
                    </div>
                    {supported && <SettingsFieldDropdown className="network-picker">
                        {(open, setOpen) => <>
                            <button type="button" className="network-button network-trigger" disabled={proxySaving}
                                aria-label={tUi('出站代理模式')} aria-haspopup="menu" aria-expanded={open}
                                onClick={() => setOpen(!open)}>
                                <span>{tUi(proxyModes[proxyMode])}</span><ChevronDown size={14} />
                            </button>
                            {open && <div className="network-menu" role="menu" aria-label={tUi('出站代理模式')}>
                                {(['system', 'custom', 'direct'] as OutboundProxyMode[]).map(value => <button key={value} type="button"
                                    role="menuitemradio" aria-checked={proxyMode === value} autoFocus={proxyMode === value}
                                    onClick={event => {
                                        event.currentTarget.closest('.network-picker')?.querySelector<HTMLButtonElement>('.network-trigger')?.focus();
                                        setOpen(false);
                                        if (value !== proxyMode) chooseProxyMode(value);
                                    }}>
                                    <span>{tUi(proxyModes[value])}</span>{proxyMode === value && <Check size={14} />}
                                </button>)}
                            </div>}
                        </>}
                    </SettingsFieldDropdown>}
                </div>
                {supported && proxyMode === 'custom' && (
                    <div className="network-proxy-row">
                        <input
                            type="text"
                            className="network-proxy-input"
                            value={proxyUrlInput}
                            disabled={proxySaving}
                            placeholder="http://127.0.0.1:7890"
                            aria-label={tUi('代理地址')}
                            onChange={e => { setProxyUrlInput(e.target.value); setProxyError(''); setProxySavedHint(''); }}
                            onKeyDown={e => {
                                if (e.key === 'Enter' && proxyUrlInput.trim()) void saveOutboundProxy('custom', proxyUrlInput);
                            }}
                        />
                        <button
                            type="button"
                            className="network-button"
                            disabled={proxySaving || !proxyUrlInput.trim()}
                            onClick={() => void saveOutboundProxy('custom', proxyUrlInput)}
                        >
                            {proxySaving ? <Loader2 size={13} className="animate-spin" /> : null}
                            {tUi('保存')}
                        </button>
                    </div>
                )}
                <p className="network-note">{tUi(proxyNoteText)}</p>
                {supported && (
                    <div className="network-proxy-actions">
                        <p className={`network-proxy-status${googleTestResult ? (googleTestResult.ok ? ' is-ok' : ' is-error') : proxyError ? ' is-error' : proxySavedHint ? ' is-ok' : ''}`}>
                            {proxyError
                                ? tUi(proxyError)
                                : googleTestResult
                                    ? tUi(googleTestResult.message)
                                    : proxySavedHint
                                        ? tUi(proxySavedHint)
                                        : tUi('可测试当前代理能否正常访问 Google 官方 API 地区')}
                        </p>
                        <div className="network-proxy-buttons">
                            {proxyMode === 'system' && !proxyStatus?.effectiveProxyUrl && proxyStatus?.suggestedProxyUrl && (
                                <button
                                    type="button"
                                    className="network-button"
                                    disabled={proxySaving}
                                    onClick={() => {
                                        const suggested = proxyStatus.suggestedProxyUrl!;
                                        setProxyUrlInput(suggested);
                                        void saveOutboundProxy('custom', suggested);
                                    }}
                                >
                                    {tUi('使用 {0}', proxyStatus.suggestedProxyUrl)}
                                </button>
                            )}
                            <button
                                type="button"
                                className="network-button"
                                disabled={googleTesting || proxySaving}
                                onClick={() => void runGoogleProxyTest()}
                            >
                                {googleTesting ? <Loader2 size={13} className="animate-spin" /> : null}
                                {tUi(googleTesting ? '检测中…' : '检测 Google 连通')}
                            </button>
                        </div>
                    </div>
                )}
            </section>
            <section className="network-card">
                <div className="network-card-head">
                    <div className="network-copy">
                        <h4>{tUi('HTTP 兼容模式')}</h4>
                        <p>{tUi('默认优先使用 HTTP/2。使用代理或 VPN 时若遇到连接中断，可切换到 HTTP/1.1，旧代理可尝试 HTTP/1.0。')}</p>
                    </div>
                    {supported && <SettingsFieldDropdown className="network-picker">
                        {(open, setOpen) => <>
                            <button type="button" className="network-button network-trigger" disabled={!mode || saving}
                                aria-label={tUi('HTTP 兼容模式')} aria-haspopup="menu" aria-expanded={open}
                                onClick={() => setOpen(!open)}>
                                <span>{mode ? tUi(modes[mode]) : '—'}</span><ChevronDown size={14} />
                            </button>
                            {open && <div className="network-menu" role="menu" aria-label={tUi('HTTP 兼容模式')}
                                onKeyDown={event => {
                                    const items = Array.from(event.currentTarget.querySelectorAll('button'));
                                    const index = items.indexOf(document.activeElement as HTMLButtonElement);
                                    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                                    event.preventDefault();
                                    items[(index + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
                                }}>
                                {(Object.keys(modes) as HttpMode[]).map(value => <button key={value} type="button"
                                    role="menuitemradio" aria-checked={mode === value} autoFocus={mode === value}
                                    onClick={event => {
                                        event.currentTarget.closest('.network-picker')?.querySelector<HTMLButtonElement>('.network-trigger')?.focus();
                                        setOpen(false);
                                        if (value !== mode) void choose(value);
                                    }}>
                                    <span>{tUi(modes[value])}</span>{mode === value && <Check size={14} />}
                                </button>)}
                            </div>}
                        </>}
                    </SettingsFieldDropdown>}
                </div>
                <p className="network-note">{supported ? tUi('适用于画布桌面端内置的 API 转发和素材传输。切换后对新请求生效，重启后保留。')
                    : tUi('请在画布 Windows 桌面版中切换 HTTP 协议。')}</p>
                {error && <p className="network-note" role="alert">{tUi(error)}</p>}
            </section>
            {supported && <NetworkDiagnosticPanel key={JSON.stringify([origin, mode, proxyMode, proxyStatus?.effectiveProxyUrl, agentModel, agentGroup])} agentModel={agentModel} agentGroup={agentGroup} origin={origin} mode={mode ? tUi(modes[mode]) : '—'} disabled={!mode || saving} />}
        </div>
    );
}
