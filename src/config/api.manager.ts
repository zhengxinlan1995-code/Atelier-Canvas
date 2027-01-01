import { isKlingComflyModel, isKlingNativeOfficialModel, isKlingOfficialModel, normalizeKlingOfficialBaseUrl } from './klingOfficial';
import { getOfficialImageConfig, isAliyunImageOfficialModel, normalizeAliyunImageBaseUrl } from './officialImageModels';
// API 配置管理器
// 支持一键切换 API 端点、管理多个 API 配置

import type { ApiConfig, ApiEndpoint, ApiType } from './api.types';
import { isAliyunVideoOfficialModel, normalizeAliyunVideoBaseUrl } from '../utils/aliyunVideoOfficial';
import { isOpenRouterModel } from './openRouterModels';
import { isOpenAiOfficialModel } from './openAiOfficialModels';
import { isGoogleOfficialModel, normalizeGoogleOfficialBaseUrl } from './googleOfficialModels';
import { resolveOpenRouterRequestBaseUrl } from '../utils/openRouterSoon';
import { isReplicateModel, KLING_45_REPLICATE } from '../utils/replicate';
import { isRunwareModel, resolveRunwareBaseUrl } from '../utils/runwareSoon';
import { isRunningHubModel, resolveRunningHubBaseUrl } from '../utils/runningHubApi';
import { getRunwareModel } from './runwareModels';
import { API_ENDPOINT_WILL_CHANGE_EVENT, ENDPOINT_CONNECTIONS_STORAGE_KEY, isOtherEndpointKey, loadEndpointConnections, normalizeEndpointKey, sharedEndpointId, type ModelEndpointKey } from './endpointConnections';
import { notifyPlatformEndpointChanged, readPlatformEndpointState, restorePlatformEndpointState } from '../utils/platformEndpointState';
import { syncCustomModelTemplates, normalizeCustomModelBaseUrl, adaptLegacyProviderModel } from './customModelTemplates';
import { isJimengSuperResBuiltinProxyUrl } from '../utils/jimengSuperResUrl';
import {
    getSeedanceArkConfiguredUrl,
    isSeedanceArkBuiltinProxyUrl,
    isVolcArkOfficialBuiltinModel,
    resolveSeedanceArkRequestBaseUrl,
    SEEDANCE_ARK_OFFICIAL_URL,
} from '../utils/seedanceArkUrl';
import { 
    DEFAULT_API_CONFIGS, 
    DEFAULT_API_CONFIGS_REVISION,
    API_ENDPOINTS, 
    DELETED_MODEL_IDS,
    RETIRED_FLOW_MODEL_IDS,
    isMetasoModel,
    DEFAULT_BASE_URL,
    GRSAI_BASE_URL,
    GEMINI_IMAGE_OFFICIAL_BASE_URL,
    DEEPSEEK_OFFICIAL_BASE_URL,
} from './api.constants';
import { getDiskMirroredValue, isDiskLsMarker } from '../utils/cacheDirLocalStorage';
import { getSavedApiKeyById, isDeletedApiKeyId, loadSavedApiKeys, resolveModelConfigApiKey } from '../utils/savedApiKeys';
import { isThirdPartyGatewayApiConfig } from '../utils/platformGroupTokens';
import { isKling40VideoModel } from '../utils/kling40Model';
import { isMuseVideoModel } from '../utils/museVideo';
import { isSandAiMagi2Model } from '../utils/sandAiMagi2Soon';
import { isSandAiMagi25Model } from '../utils/sandAiMagi25Soon';
import { isSeedance26SoonModel } from '../utils/seedance26Soon';
import { isGeminiOmniFlashSoonModel } from '../utils/geminiOmniFlashSoon';
import { isSeedreamSoonModel } from '../utils/seedreamSoonIds';
import { isGeminiNanoBanana3SoonModel } from '../utils/nanoBanana3SoonIds';
import {
    isDeepSeekOfficialChatModel,
    isDeepSeekOfficialUrl,
    isDeepSeekThirdPartyChatModel,
} from '../utils/deepseekOfficial';
import {
    findSharedMimoOfficialToken,
    isMimoOfficialApiConfig,
} from '../utils/mimoOfficial';

// 内置卡片也允许改到自定义网关，只有官方地址和型号匹配时才使用官方额度。
function withDeepSeekCapabilities(config: ApiConfig): ApiConfig {
    if (!isDeepSeekOfficialChatModel(config.id)) return config;
    const preset = DEFAULT_API_CONFIGS.find(c => c.id === config.id);
    const chatCapabilities = isDeepSeekOfficialUrl(config.url) && preset?.modelName === config.modelName
        ? preset.chatCapabilities : undefined;
    return { ...config, chatCapabilities };
}

/** Comfly / T8Star 共享中转域名（全局 BASE URL 切换时同步） */
const SHARED_GATEWAY_HOSTS = new Set([
    'ai.comfly.org',
    'ai.comfly.chat',
    'shop.comfly.chat',
    'ai.t8star.cn',
    'ai.t8star.org',
    'soonstudio.ai',
    'www.soonstudio.ai',
    'api.soonstudio.ai',
]);

/** 独立网关：不随全局 BASE URL 变更（本地代理、Grsai、谷歌官方等） */
const INDEPENDENT_GATEWAY_HOST_PATTERNS = [
    'localhost',
    '127.0.0.1',
    'grsaiapi.com',
    'generativelanguage.googleapis.com',
    'api.openai.com',
    'api-beijing.klingai.com',
    'api-singapore.klingai.com',
    'api.deepseek.com',
    'xiaomimimo.com',
    'ark.cn-beijing.volces.com',
    'dashscope.aliyuncs.com',
    'dashscope-intl.aliyuncs.com',
    'dashscope-us.aliyuncs.com',
    'maas.aliyuncs.com',
    'api.midjourney.com',
    'zlhub.xiaowaiyou.cn',
    'token.fun.tv',
    'metaso.cn',
    'openrouter.ai',
    'api.runware.ai',
    'api.replicate.com',
];

const STORAGE_KEYS = {
    API_CONFIGS: 'qiaodoumayi_api_configs',
    API_CONFIGS_REVISION: 'qiaodoumayi_api_configs_revision',
    GLOBAL_KEY: 'qiaodoumayi_global_key',
    GLOBAL_BASE_URL: 'qiaodoumayi_global_base_url',
    ACTIVE_ENDPOINT: 'qiaodoumayi_active_endpoint',
    JIMENG_SUPER_RESOLUTION_URL: 'qiaodoumayi_jimeng_super_resolution_url',
    JIMENG_SUPER_RESOLUTION_API_KEY: 'qiaodoumayi_jimeng_super_resolution_api_key',
};

const LEGACY_STORAGE_KEYS = {
    API_CONFIGS: 'lingoart_api_configs',
    API_CONFIGS_REVISION: 'lingoart_api_configs_revision',
    GLOBAL_KEY: 'lingoart_global_key',
    GLOBAL_BASE_URL: 'lingoart_global_base_url',
    ACTIVE_ENDPOINT: 'lingoart_active_endpoint',
    JIMENG_SUPER_RESOLUTION_URL: 'lingoart_jimeng_super_resolution_url',
    JIMENG_SUPER_RESOLUTION_API_KEY: 'lingoart_jimeng_super_resolution_api_key',
};

/**
 * API 配置管理器类
 * 提供统一的 API 配置管理接口
 */
export class ApiConfigManager {
    private configs: ApiConfig[] = [];
    private globalApiKey: string = '';
    private globalBaseUrl: string = DEFAULT_BASE_URL;
    private activeEndpointId: string = 'comfly';
    private jimengSuperResUrl: string = '';
    private jimengSuperResApiKey: string = '';
    private listeners: Set<() => void> = new Set();

    constructor() {
        this.loadFromStorage();
        syncCustomModelTemplates(this.configs);
    }

    private getRawStoredValue(key: string): string | null {
        try {
            const proto = Object.getPrototypeOf(window.localStorage) as Storage;
            return proto.getItem.call(window.localStorage, key);
        } catch {
            return null;
        }
    }

    /** 大 key 已落盘但磁盘镜像尚未灌入时，避免用默认配置覆盖用户数据 */
    private isStorageKeyPendingDiskHydration(key: string): boolean {
        if (getDiskMirroredValue(key) !== undefined) return false;
        return isDiskLsMarker(this.getRawStoredValue(key));
    }

    private getStoredValue(primaryKey: string, legacyKey?: string): string | null {
        const primary = localStorage.getItem(primaryKey);
        if (primary !== null) return primary;
        if (legacyKey) {
            const legacy = localStorage.getItem(legacyKey);
            if (legacy !== null) return legacy;
        }
        return null;
    }

    // ============================================
    // 初始化和存储
    // ============================================

    /**
     * 从 localStorage 加载配置
     */
    private loadFromStorage(): void {
        const apiConfigsPendingDisk = this.isStorageKeyPendingDiskHydration(STORAGE_KEYS.API_CONFIGS);
        try {
            this.globalBaseUrl =
                this.getStoredValue(STORAGE_KEYS.GLOBAL_BASE_URL, LEGACY_STORAGE_KEYS.GLOBAL_BASE_URL) ||
                DEFAULT_BASE_URL;
            // 加载 API 配置
            const savedConfigs = this.getStoredValue(STORAGE_KEYS.API_CONFIGS, LEGACY_STORAGE_KEYS.API_CONFIGS);
            let configs = savedConfigs ? JSON.parse(savedConfigs) : [];
            const beforeDefaultMergeIds = this.collectConfigIds(configs);

            // 过滤已删除的模型
            configs = configs.filter((c: ApiConfig) => !DELETED_MODEL_IDS.includes(c.id));

            // 确保所有默认模型都存在
            configs = this.ensureDefaultModels(configs);
            const defaultsMerged = beforeDefaultMergeIds !== this.collectConfigIds(configs);
            const revisionStale = this.isDefaultConfigsRevisionStale();

            // 修复baseURL地址（在设置configs之前）
            const { configs: fixedConfigs, hasChanges: baseUrlChanges } = this.fixBaseUrls(configs);
            configs = fixedConfigs;

            const { configs: mimoKeyFixedConfigs, hasChanges: mimoKeyChanges } =
                this.fixMimoOfficialApiKeys(configs);
            configs = mimoKeyFixedConfigs;

            const { configs: migratedKeyIdConfigs, hasChanges: keyIdMigrationChanges } =
                this.migrateModelSavedApiKeyIds(configs);
            configs = migratedKeyIdConfigs;

            const { configs: migratedBaseUrlConfigs, hasChanges: baseUrlFollowMigrationChanges } =
                this.migrateModelFollowGlobalBaseUrl(configs);
            configs = migratedBaseUrlConfigs;

            const adaptedConfigs: ApiConfig[] = configs.map(adaptLegacyProviderModel);
            const providerTemplateChanges = adaptedConfigs.some((config, index) => config !== configs[index]);
            configs = adaptedConfigs;
            this.configs = configs;

            // 磁盘尚未灌入时不要写回，否则会拿默认配置覆盖缓存目录里的真实数据
            if (
                (providerTemplateChanges || baseUrlChanges ||
                    mimoKeyChanges ||
                    keyIdMigrationChanges ||
                    baseUrlFollowMigrationChanges ||
                    defaultsMerged ||
                    revisionStale) &&
                !apiConfigsPendingDisk
            ) {
                this.saveConfigsOnly(configs);
                if (defaultsMerged || revisionStale) {
                    this.saveDefaultConfigsRevision();
                }
            }

            // 加载全局 API Key
            this.globalApiKey = this.getStoredValue(STORAGE_KEYS.GLOBAL_KEY, LEGACY_STORAGE_KEYS.GLOBAL_KEY) || '';

            // 加载活动端点
            this.activeEndpointId = this.getStoredValue(STORAGE_KEYS.ACTIVE_ENDPOINT, LEGACY_STORAGE_KEYS.ACTIVE_ENDPOINT) || 'comfly';
            const endpointId = sharedEndpointId(this.globalBaseUrl);
            const platform = endpointId ? loadEndpointConnections()[endpointId]?.platform : undefined;
            if (platform) restorePlatformEndpointState(platform);

            // 加载即梦智能超清工具独立配置（旧版本地 9529 地址迁移为官方默认）
            const storedJimengSuperResUrl =
                this.getStoredValue(STORAGE_KEYS.JIMENG_SUPER_RESOLUTION_URL, LEGACY_STORAGE_KEYS.JIMENG_SUPER_RESOLUTION_URL) || '';
            this.jimengSuperResUrl = isJimengSuperResBuiltinProxyUrl(storedJimengSuperResUrl) ? '' : storedJimengSuperResUrl;
            this.jimengSuperResApiKey = this.getStoredValue(STORAGE_KEYS.JIMENG_SUPER_RESOLUTION_API_KEY, LEGACY_STORAGE_KEYS.JIMENG_SUPER_RESOLUTION_API_KEY) || '';

            // 调试日志
            console.log('[API Config] 从localStorage加载配置:', {
                globalKey: this.globalApiKey ? '***已加载***' : '未找到',
                activeEndpoint: this.activeEndpointId,
                configsCount: this.configs.length,
                storageKeys: {
                    apiConfigs: !!localStorage.getItem(STORAGE_KEYS.API_CONFIGS),
                    globalKey: !!localStorage.getItem(STORAGE_KEYS.GLOBAL_KEY),
                }
            });

        } catch (e) {
            console.error('加载 API 配置失败:', e);
            this.configs = [...DEFAULT_API_CONFIGS];
        }
    }

    /**
     * 磁盘 localStorage 灌入完成后重新加载。
     * 修复 Ctrl+R 刷新时 apiConfigManager 早于磁盘镜像初始化、导致模型 KEY 回退为全局默认的问题。
     */
    reloadFromStorage(): void {
        this.loadFromStorage();
        notifyPlatformEndpointChanged();
        this.notifyListeners();
    }

    /**
     * 仅保存配置数组到 localStorage（用于修复baseURL时）
     */
    private saveConfigsOnly(configs: ApiConfig[]): void {
        try {
            localStorage.setItem(STORAGE_KEYS.API_CONFIGS, JSON.stringify(configs));
            console.log('[API Config] 已保存修复后的配置到localStorage');
        } catch (e) {
            console.error('保存 API 配置失败:', e);
        }
    }

    /**
     * 保存配置到 localStorage
     */
    private saveToStorage(): void {
        try {
            const baseUrlChanged = localStorage.getItem(STORAGE_KEYS.GLOBAL_BASE_URL) !== this.globalBaseUrl;
            this.saveEndpointConnection();
            localStorage.setItem(STORAGE_KEYS.API_CONFIGS, JSON.stringify(this.configs));
            localStorage.setItem(STORAGE_KEYS.GLOBAL_KEY, this.globalApiKey);
            localStorage.setItem(STORAGE_KEYS.GLOBAL_BASE_URL, this.globalBaseUrl);
            localStorage.setItem(STORAGE_KEYS.ACTIVE_ENDPOINT, this.activeEndpointId);
            localStorage.setItem(STORAGE_KEYS.JIMENG_SUPER_RESOLUTION_URL, this.jimengSuperResUrl);
            localStorage.setItem(STORAGE_KEYS.JIMENG_SUPER_RESOLUTION_API_KEY, this.jimengSuperResApiKey);
            if (baseUrlChanged) notifyPlatformEndpointChanged();
            
        } catch (e) {
            console.error('保存 API 配置失败:', e);
        }
    }

    private getStoredDefaultConfigsRevision(): string {
        return (
            this.getStoredValue(STORAGE_KEYS.API_CONFIGS_REVISION, LEGACY_STORAGE_KEYS.API_CONFIGS_REVISION) ||
            ''
        );
    }

    private saveDefaultConfigsRevision(): void {
        try {
            localStorage.setItem(STORAGE_KEYS.API_CONFIGS_REVISION, DEFAULT_API_CONFIGS_REVISION);
        } catch (e) {
            console.error('保存 API 配置版本失败:', e);
        }
    }

    private isDefaultConfigsRevisionStale(): boolean {
        return this.getStoredDefaultConfigsRevision() !== DEFAULT_API_CONFIGS_REVISION;
    }

    private collectConfigIds(configs: ApiConfig[]): string {
        return configs.map((c) => c.id).join('\n');
    }

    private mergeConfigsWithDefaults(configs: ApiConfig[]): ApiConfig[] {
        const filtered = configs.filter((c) => !DELETED_MODEL_IDS.includes(c.id));
        return this.ensureDefaultModels(filtered);
    }

    /**
     * 确保所有默认模型都存在，并按DEFAULT_API_CONFIGS的顺序排列
     */
    private ensureDefaultModels(configs: ApiConfig[]): ApiConfig[] {
        // 创建一个Map来存储现有配置的用户自定义值
        const existingConfigMap = new Map<string, ApiConfig>();
        configs.forEach((c: ApiConfig) => existingConfigMap.set(c.id, c));
        const metasoKeySource = configs.find(c => isMetasoModel(c.id) && (c.key || c.savedApiKeyId));
        const openRouterKeySource = configs.find(c => isOpenRouterModel(c.id) && c.type === 'Chat' && !c.isCustom && resolveModelConfigApiKey(c, ''));
        const openAiKeySource = configs.find(c => isOpenAiOfficialModel(c.id) && !c.isCustom && resolveModelConfigApiKey(c, ''));
        const googleKeySource = configs.find(c => isGoogleOfficialModel(c.id) && !c.isCustom && resolveModelConfigApiKey(c, ''));
        const runwareKeySource = configs.find(c => isRunwareModel(c.id) && !c.isCustom && resolveModelConfigApiKey(c, ''));
        const seedanceKeySource = configs.find(c => c.id.startsWith('seedance-') && isVolcArkOfficialBuiltinModel(c.id) && resolveModelConfigApiKey(c, ''));
        const aliyunVideoKeySource = configs.find(c => isAliyunVideoOfficialModel(c.id) && resolveModelConfigApiKey(c, ''));
        
        const revisionStale = this.isDefaultConfigsRevisionStale();
        const repairPinnedIds = new Set(['happy-wan-prime-fal', 'happy-wan-extend-fal']);
        const activeSharedEndpoint = sharedEndpointId(this.globalBaseUrl);
        const endpointConnections = revisionStale && activeSharedEndpoint ? loadEndpointConnections() : undefined;

        // 按DEFAULT_API_CONFIGS的顺序重新构建配置数组
        const orderedConfigs: ApiConfig[] = [];
        
        for (const defaultConfig of DEFAULT_API_CONFIGS) {
            let existingConfig = existingConfigMap.get(defaultConfig.id);
            if (
                existingConfig
                && revisionStale
                && activeSharedEndpoint
                && existingConfig.followGlobalBaseUrl === false
                && (
                    (repairPinnedIds.has(defaultConfig.id) && (existingConfig.url || '').replace(/\/+$/, '') === DEFAULT_BASE_URL)
                    || (isKlingComflyModel(defaultConfig.id) && Boolean(sharedEndpointId(existingConfig.url || '')))
                )
            ) {
                const prevEndpoint = sharedEndpointId(existingConfig.url || '');
                const switchedEndpoint = prevEndpoint && prevEndpoint !== activeSharedEndpoint;
                const restoredKey = switchedEndpoint
                    ? endpointConnections?.[activeSharedEndpoint]?.modelKeys[defaultConfig.id] || { key: '', savedApiKeyId: undefined }
                    : undefined;
                // 早期版本把新增或可灵中转模型误钉在 Comfly 上：恢复为跟随当前渠道。
                existingConfig = {
                    ...existingConfig,
                    url: this.globalBaseUrl,
                    followGlobalBaseUrl: undefined,
                    ...(restoredKey ?? {}),
                };
            }
            if (existingConfig) {
                // 对话模型允许自定义发送名称和地址；其余模型保留既有网关迁移。
                let url = existingConfig.url || defaultConfig.url;
                if (defaultConfig.id === 'deepseek-v4-flash-official' && isDeepSeekOfficialUrl(url)
                    && ['deepseek-v4-flash', 'deepseek-v4-flash-vision-exp'].includes(existingConfig.modelName)) {
                    existingConfig = { ...existingConfig, modelName: defaultConfig.modelName };
                }
                const independentDefault =
                    defaultConfig.url && this.isIndependentGatewayUrl(defaultConfig.url)
                        ? defaultConfig.url
                        : undefined;
                if (
                    defaultConfig.type !== 'Chat' &&
                    independentDefault &&
                    url &&
                    (this.isSharedGatewayUrl(url) || this.looksLikeSharedGatewayInProgress(url))
                ) {
                    url = independentDefault;
                }
                const runwareKey = isRunwareModel(defaultConfig.id) && !resolveModelConfigApiKey(existingConfig, '') ? runwareKeySource : undefined;
                const openAiKey = isOpenAiOfficialModel(defaultConfig.id) && !existingConfig.key && !existingConfig.savedApiKeyId ? openAiKeySource : undefined;
                const googleKey = isGoogleOfficialModel(defaultConfig.id) && !existingConfig.key && !existingConfig.savedApiKeyId ? googleKeySource : undefined;
                orderedConfigs.push(withDeepSeekCapabilities({
                    ...defaultConfig,
                    modelName: defaultConfig.type === 'Chat' ? (isRunwareModel(defaultConfig.id) ? getRunwareModel(existingConfig.modelName)?.air : undefined) || existingConfig.modelName || defaultConfig.modelName : defaultConfig.modelName,
                    key: existingConfig.key || openAiKey?.key || googleKey?.key || runwareKey?.key || defaultConfig.key,
                    savedApiKeyId: openAiKey?.savedApiKeyId || googleKey?.savedApiKeyId || runwareKey?.savedApiKeyId || existingConfig.savedApiKeyId,
                    followGlobalBaseUrl: (getOfficialImageConfig(defaultConfig.id) || isGoogleOfficialModel(defaultConfig.id) || isKlingNativeOfficialModel(defaultConfig.id)) ? false : existingConfig.followGlobalBaseUrl,
                    url: isGoogleOfficialModel(defaultConfig.id) ? normalizeGoogleOfficialBaseUrl(url) : url,
                }));
            } else {
                const imageDefault = getOfficialImageConfig(defaultConfig.id);
                const imageSource = imageDefault && configs.find(c => !c.isCustom && getOfficialImageConfig(c.id)?.url === imageDefault.url && resolveModelConfigApiKey(c, ''));
                const klingSource = isKlingNativeOfficialModel(defaultConfig.id) && configs.find(c => !c.isCustom && isKlingNativeOfficialModel(c.id) && resolveModelConfigApiKey(c, ''));
                const officialSource = klingSource || imageSource || (isAliyunVideoOfficialModel(defaultConfig.id) ? aliyunVideoKeySource
                    : defaultConfig.id.startsWith('seedance-') && isVolcArkOfficialBuiltinModel(defaultConfig.id) ? seedanceKeySource : undefined);
                // 新增的共享中转模型跟随当前渠道（如 Soon），否则会被钉在默认 Comfly 地址上。
                const url = defaultConfig.url === DEFAULT_BASE_URL && (defaultConfig.type === 'Chat' || sharedEndpointId(this.globalBaseUrl))
                    ? this.globalBaseUrl : defaultConfig.url;
                orderedConfigs.push({ ...defaultConfig, url, ...(isOpenRouterModel(defaultConfig.id) && openRouterKeySource
                    ? { key: openRouterKeySource.key, savedApiKeyId: openRouterKeySource.savedApiKeyId } : {}),
                    ...(isMetasoModel(defaultConfig.id) && metasoKeySource ? { key: metasoKeySource.key, savedApiKeyId: metasoKeySource.savedApiKeyId } : {}),
                    ...(isOpenAiOfficialModel(defaultConfig.id) && openAiKeySource ? { key: openAiKeySource.key, savedApiKeyId: openAiKeySource.savedApiKeyId } : {}),
                    ...(isGoogleOfficialModel(defaultConfig.id) && googleKeySource ? { key: googleKeySource.key, savedApiKeyId: googleKeySource.savedApiKeyId, url: normalizeGoogleOfficialBaseUrl(googleKeySource.url || defaultConfig.url) } : {}),
                    ...(isRunwareModel(defaultConfig.id) && runwareKeySource ? { key: runwareKeySource.key, savedApiKeyId: runwareKeySource.savedApiKeyId } : {}),
                    ...(officialSource ? { key: officialSource.key, savedApiKeyId: officialSource.savedApiKeyId,
                        url: klingSource ? normalizeKlingOfficialBaseUrl(klingSource.url || '') : imageSource ? (isAliyunImageOfficialModel(defaultConfig.id) ? normalizeAliyunImageBaseUrl(imageSource.url || '') : imageSource.url || defaultConfig.url)
                            : isAliyunVideoOfficialModel(defaultConfig.id) ? normalizeAliyunVideoBaseUrl(officialSource.url || '') : getSeedanceArkConfiguredUrl(officialSource.url || ''),
                    } : {}),
                });
            }
        }

        // 默认模型升级不能丢掉用户创建的模型及其协议模板。
        const builtinIds = new Set(DEFAULT_API_CONFIGS.map((c) => c.id));
        orderedConfigs.push(...configs.filter((c) => c.isCustom && !builtinIds.has(c.id)));
        return orderedConfigs;
    }

    /**
     * 判断URL是否为本地地址
     */
    private isLocalUrl(url: string): boolean {
        if (!url) return false;
        const normalizedUrl = url.toLowerCase().trim();
        // 检查是否为localhost或127.0.0.1
        return normalizedUrl.includes('localhost') || 
               normalizedUrl.includes('127.0.0.1') ||
               normalizedUrl.startsWith('file://');
    }

    /** 从 URL 提取 hostname（解析失败时做降级截取） */
    private extractHostname(url: string | undefined): string {
        const raw = (url || '').trim();
        if (!raw) return '';
        try {
            return new URL(raw).hostname.toLowerCase();
        } catch {
            return raw.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
        }
    }

    /**
     * 是否为 Comfly/T8Star 共享中转地址（含用户手输的 comfly/t8star 变体，如 ai.comfly.or1）。
     */
    private isSharedGatewayUrl(url: string | undefined): boolean {
        const raw = (url || '').trim();
        if (!raw) return true;
        const host = this.extractHostname(raw);
        if (!host) return true;
        if (SHARED_GATEWAY_HOSTS.has(host)) return true;
        return host.includes('comfly') || host.includes('t8star') || host === 'soonstudio.ai' || host.endsWith('.soonstudio.ai');
    }

    /**
     * 输入过程中的 Comfly/T8Star 地址（如 ai.comfl、https://ai.comfly.），仍应随全局 URL 同步。
     */
    private looksLikeSharedGatewayInProgress(url: string | undefined): boolean {
        const host = this.extractHostname(url);
        if (!host) return true;
        if (SHARED_GATEWAY_HOSTS.has(host)) return true;
        if (host.includes('comfly') || host.includes('t8star')) return true;
        return /^ai\.comfl(?:y|$)|^ai\.comfly/i.test(host) || /^ai\.t8star/i.test(host);
    }

    /**
     * 用户是否为该模型单独指定了完整的第三方 BASE URL（非 comfly/t8star、非官方独立网关）。
     */
    private hasCustomApiBaseUrl(config: ApiConfig): boolean {
        const url = (config.url || '').trim();
        if (!url) return false;
        if (this.isSharedGatewayUrl(url) || this.looksLikeSharedGatewayInProgress(url)) {
            return false;
        }
        if (this.isIndependentGatewayUrl(url)) {
            return false;
        }
        if (/^https?:\/\//i.test(url)) {
            const host = this.extractHostname(url);
            if (host.length >= 4 && host.includes('.')) {
                return true;
            }
        }
        return false;
    }

    /**
     * 是否为独立网关（本地代理、Grsai、谷歌官方等），不随全局 BASE URL 切换。
     */
    private isIndependentGatewayUrl(url: string | undefined): boolean {
        const raw = (url || '').trim();
        if (!raw) return false;
        if (this.isLocalUrl(raw)) return true;
        const host = this.extractHostname(raw);
        if (!host) return false;
        const normalized = raw.toLowerCase();
        if (normalized.startsWith(GRSAI_BASE_URL.toLowerCase())) return true;
        if (normalized.startsWith(GEMINI_IMAGE_OFFICIAL_BASE_URL.toLowerCase())) return true;
        if (normalized.startsWith(DEEPSEEK_OFFICIAL_BASE_URL.toLowerCase())) return true;
        return INDEPENDENT_GATEWAY_HOST_PATTERNS.some(
            (pattern) => host === pattern || host.endsWith(`.${pattern}`)
        );
    }

    /** 默认配置为独立网关（官方代理、谷歌官方等）的模型 id → 默认 BASE URL */
    private getIndependentDefaultBaseUrl(configId: string): string | undefined {
        const defaultCfg = DEFAULT_API_CONFIGS.find((c) => c.id === configId);
        if (defaultCfg?.url && this.isIndependentGatewayUrl(defaultCfg.url)) {
            return defaultCfg.url;
        }
        return undefined;
    }

    /**
     * 独立网关模型的缓存 URL 是否被误写为 Comfly/T8Star 中转（全局切换历史遗留）。
     */
    private isMisassignedSharedGatewayUrl(config: ApiConfig): boolean {
        if (config.type === 'Chat') return false;
        const independentDefault = this.getIndependentDefaultBaseUrl(config.id);
        if (!independentDefault) return false;
        const stored = (config.url || '').trim();
        if (!stored) return false;
        return (
            this.isSharedGatewayUrl(stored) ||
            this.looksLikeSharedGatewayInProgress(stored)
        );
    }

    /**
     * 该模型是否应随全局 BASE URL 一起切换。
     * 默认 Comfly/T8Star 系模型会跟随；官方代理、谷歌官方等独立网关不跟随。
     */
    private shouldFollowGlobalBaseUrl(config: ApiConfig): boolean {
        if (config.id === 'mj-v6') return false;

        if (this.getIndependentDefaultBaseUrl(config.id)) {
            return false;
        }
        if (this.isIndependentGatewayUrl(config.url)) {
            return false;
        }

        // 第三方模型：仅当用户在下拉中明确点选「使用全局 BASE URL」时才随全局切换
        if (isThirdPartyGatewayApiConfig(config, this.globalBaseUrl)) {
            return config.followGlobalBaseUrl === true;
        }

        if (config.followGlobalBaseUrl === false) return false;

        if (config.followGlobalBaseUrl === true) {
            return true;
        }

        if (this.hasCustomApiBaseUrl(config)) {
            return false;
        }
        return true;
    }

    /** 供设置面板等 UI 判断某模型 BASE URL 是否跟随全局 */
    modelFollowsGlobalBaseUrl(configId: string): boolean {
        const config = this.getConfigById(configId);
        if (!config) return false;
        return this.shouldFollowGlobalBaseUrl(config);
    }

    /**
     * 自定义 Key 钉死地址之后，切回平台分组时的兜底地址。
     * 独立网关回到默认地址；Comfly 等共享网关回到当前全局 BASE URL。
     */
    getModelBaseUrlWithoutCustomPin(configId: string): { url: string; followGlobalBaseUrl: boolean } {
        const independent = this.getIndependentDefaultBaseUrl(configId);
        if (independent) return { url: independent, followGlobalBaseUrl: false };
        return { url: this.getGlobalBaseUrl(), followGlobalBaseUrl: true };
    }

    getEffectiveModelBaseUrl(configId: string): string {
        if (isReplicateModel(configId)) return KLING_45_REPLICATE.url;
        const config = this.getConfigById(configId);
        if (!config) return this.getGlobalBaseUrl();
        if (config.isCustom && (config.templateId || config.customProtocol) && config.followGlobalBaseUrl === false) {
            return config.url.trim();
        }

        // 第三方：始终用已保存的 url，仅在顶部下拉点选时批量写入
        if (isThirdPartyGatewayApiConfig(config, this.globalBaseUrl)) {
            const stored = (config.url || '').trim();
            return stored || this.globalBaseUrl || DEFAULT_BASE_URL;
        }

        let url: string;
        if (this.shouldFollowGlobalBaseUrl(config)) {
            url = (this.globalBaseUrl || config.url || DEFAULT_BASE_URL).trim();
        } else {
            const independentDefault = this.getIndependentDefaultBaseUrl(configId);
            const stored = (config.url || '').trim();
            if (independentDefault && stored && this.isMisassignedSharedGatewayUrl(config)) {
                url = independentDefault;
            } else {
                url = stored || independentDefault || DEFAULT_BASE_URL;
            }
        }

        if (isVolcArkOfficialBuiltinModel(configId)) {
            return getSeedanceArkConfiguredUrl(url);
        }
        return url;
    }

    /**
     * 获取模型实际请求用的 BASE URL（方舟官款：官方地址自动转发至内置 9530 代理）。
     */
    getResolvedModelBaseUrl(configId: string): string {
        const effective = this.getEffectiveModelBaseUrl(configId);
        if (isRunwareModel(configId)) return resolveRunwareBaseUrl(effective);
        if (isRunningHubModel(configId)) return resolveRunningHubBaseUrl(configId);
        if (isKlingOfficialModel(configId)) return normalizeKlingOfficialBaseUrl(effective);
        if (isAliyunImageOfficialModel(configId)) return normalizeAliyunImageBaseUrl(effective);
        if (isAliyunVideoOfficialModel(configId)) return normalizeAliyunVideoBaseUrl(effective);
        if (isOpenRouterModel(configId)) return resolveOpenRouterRequestBaseUrl(effective);
        if (isVolcArkOfficialBuiltinModel(configId)) {
            return resolveSeedanceArkRequestBaseUrl(effective);
        }
        return normalizeCustomModelBaseUrl(this.getConfigById(configId), effective);
    }

    /**
     * 补齐缺失 URL，并将官方/独立网关模型从误写的中转地址恢复为默认代理地址。
     */
    private fixBaseUrls(configs: ApiConfig[]): { configs: ApiConfig[]; hasChanges: boolean } {
        let hasChanges = false;
        const defaultConfigMap = new Map(DEFAULT_API_CONFIGS.map(c => [c.id, c]));
        const fixedConfigs = configs.map((config: ApiConfig) => {
            if (isAliyunImageOfficialModel(config.id)) {
                const url = normalizeAliyunImageBaseUrl(config.url || '');
                if (url !== config.url) { hasChanges = true; return { ...config, url }; }
                return config;
            }
            if (isAliyunVideoOfficialModel(config.id)) {
                const officialUrl = normalizeAliyunVideoBaseUrl(config.url || '');
                if (officialUrl !== config.url) {
                    hasChanges = true;
                    return { ...config, url: officialUrl };
                }
            }
            const independentDefault = this.getIndependentDefaultBaseUrl(config.id);

            if (!config.url) {
                const defaultUrl = independentDefault || defaultConfigMap.get(config.id)?.url || DEFAULT_BASE_URL;
                hasChanges = true;
                return { ...config, url: defaultUrl };
            }

            if (independentDefault && this.isMisassignedSharedGatewayUrl(config)) {
                hasChanges = true;
                console.log(
                    '[API Config] 官方/独立网关模型 BASE URL 已从第三方中转恢复:',
                    config.id,
                    config.url,
                    '->',
                    independentDefault
                );
                return { ...config, url: independentDefault };
            }

            if (isDeepSeekThirdPartyChatModel(config.id) && isDeepSeekOfficialUrl(config.url)) {
                hasChanges = true;
                console.log(
                    '[API Config] DeepSeek 第三方模型 BASE URL 已从官方地址恢复:',
                    config.id,
                    config.url,
                    '->',
                    DEFAULT_BASE_URL,
                );
                return { ...config, url: DEFAULT_BASE_URL };
            }

            if (isVolcArkOfficialBuiltinModel(config.id) && isSeedanceArkBuiltinProxyUrl(config.url || '')) {
                hasChanges = true;
                console.log(
                    '[API Config] 方舟官款 BASE URL 已从本地代理迁移为官方地址:',
                    config.id,
                    config.url,
                    '->',
                    SEEDANCE_ARK_OFFICIAL_URL,
                );
                return { ...config, url: SEEDANCE_ARK_OFFICIAL_URL };
            }

            return config;
        });

        if (hasChanges) {
            console.log('[API Config] 已修复/补齐缓存中的 baseURL');
        }

        return { configs: fixedConfigs, hasChanges };
    }

    /**
     * MiMo 官渠：空 Key 的模型自动继承同系列已配置的官方 Key。
     */
    private fixMimoOfficialApiKeys(configs: ApiConfig[]): { configs: ApiConfig[]; hasChanges: boolean } {
        const shared = findSharedMimoOfficialToken(undefined, configs);
        if (!shared.key) return { configs, hasChanges: false };

        let hasChanges = false;
        const fixedConfigs = configs.map((config) => {
            if (!isMimoOfficialApiConfig(config) || isDeletedApiKeyId(config.savedApiKeyId)) return config;
            const fromSaved = getSavedApiKeyById(config.savedApiKeyId);
            const ownKey = String(fromSaved?.key || config.key || '').trim();
            if (ownKey) return config;
            hasChanges = true;
            return {
                ...config,
                key: shared.key,
                savedApiKeyId: shared.savedApiKeyId || config.savedApiKeyId,
            };
        });

        if (hasChanges) {
            console.log('[API Config] 已将 MiMo 官渠 Key 共享到未配置的模型');
        }
        return { configs: fixedConfigs, hasChanges };
    }

    /** 将历史仅保存 key 字符串的模型配置迁移为 savedApiKeyId */
    private migrateModelSavedApiKeyIds(configs: ApiConfig[]): { configs: ApiConfig[]; hasChanges: boolean } {
        const savedKeys = loadSavedApiKeys();
        if (!savedKeys.length) return { configs, hasChanges: false };

        let hasChanges = false;
        const migrated = configs.map((config) => {
            if (String(config.savedApiKeyId || '').trim()) return config;
            const key = String(config.key || '').trim();
            if (!key) return config;
            const match = savedKeys.find((item) => item.key === key);
            if (!match) return config;
            hasChanges = true;
            return { ...config, savedApiKeyId: match.id };
        });

        return { configs: migrated, hasChanges };
    }

    /**
     * 历史配置仅有 url 字符串、无 followGlobalBaseUrl 时：若与全局不同的共享中转地址，视为单独指定。
     */
    private migrateModelFollowGlobalBaseUrl(configs: ApiConfig[]): { configs: ApiConfig[]; hasChanges: boolean } {
        const global = (this.globalBaseUrl || '').trim().replace(/\/+$/, '');
        let hasChanges = false;

        const migrated = configs.map((config) => {
            if (config.followGlobalBaseUrl !== undefined) return config;
            if (config.id === 'mj-v6') return config;
            if (this.getIndependentDefaultBaseUrl(config.id)) return config;
            if (this.isIndependentGatewayUrl(config.url)) return config;

            const stored = (config.url || '').trim().replace(/\/+$/, '');
            if (!stored || !global || stored === global) return config;
            if (
                this.isSharedGatewayUrl(stored) ||
                this.looksLikeSharedGatewayInProgress(stored) ||
                this.hasCustomApiBaseUrl({ ...config, url: stored })
            ) {
                hasChanges = true;
                return { ...config, followGlobalBaseUrl: false };
            }
            return config;
        });

        return { configs: migrated, hasChanges };
    }

    // ============================================
    // 配置获取
    // ============================================

    /**
     * 获取所有配置
     */
    getConfigs(): ApiConfig[] {
        return [...this.configs];
    }

    /**
     * 按类型获取配置
     */
    getConfigsByType(type: ApiType): ApiConfig[] {
        return this.configs.filter(c => c.type === type);
    }

    /**
     * 根据 ID 获取配置
     */
    getConfigById(id: string): ApiConfig | undefined {
        return this.configs.find(c => c.id === id);
    }

    /**
     * 获取全局 API Key
     */
    getGlobalApiKey(): string {
        return this.globalApiKey;
    }

    /**
     * 获取配置的有效 API Key（优先使用配置自身的 key，否则使用全局 key）
     */
    getEffectiveApiKey(configId: string): string {
        const config = this.getConfigById(configId);
        if (!config) return this.globalApiKey;
        return resolveModelConfigApiKey(config, this.globalApiKey);
    }

    /**
     * 获取所有可用端点
     */
    getEndpoints(): ApiEndpoint[] {
        return [...API_ENDPOINTS];
    }

    /**
     * 获取当前活动端点
     */
    getActiveEndpoint(): ApiEndpoint {
        return API_ENDPOINTS.find(e => e.id === this.activeEndpointId) || API_ENDPOINTS[0];
    }

    /**
     * 获取当前全局 Base URL。
     * 兼容旧代码中直接调用 apiConfigManager.getGlobalBaseUrl() 的用法。
     */
    getGlobalBaseUrl(): string {
        return this.globalBaseUrl || this.getActiveEndpoint().baseUrl || DEFAULT_BASE_URL;
    }

    /** 即梦智能超清默认官方 Visual 接口（Electron 内置代理自动转发） */
    static readonly JIMENG_SUPER_RES_DEFAULT_URL = 'https://visual.volcengineapi.com';

    /**
     * 即梦智能超清工具：独立官方接口 URL（不与其他模型共用）。
     */
    getJimengSuperResUrl(): string {
        return this.jimengSuperResUrl || ApiConfigManager.JIMENG_SUPER_RES_DEFAULT_URL;
    }

    /**
     * 即梦智能超清工具：独立官方接口 API Key（不与其他模型共用）。
     */
    getJimengSuperResApiKey(): string {
        return this.jimengSuperResApiKey || '';
    }

    // ============================================
    // 配置更新
    // ============================================

    /**
     * 更新配置。
     * 若改动的是 API KEY（key / savedApiKeyId）：
     * - MiMo 官渠：同步到全部 MiMo 官方 Chat 模型
     * - OpenRouter：同步到全部 OpenRouter Chat 模型
     * - 秘塔：同步到全部秘塔视频模型
     * 其它模型仍只改当前卡片。
     */
    updateConfig(id: string, updates: Partial<ApiConfig>): void {
        const touchesApiKey = Object.prototype.hasOwnProperty.call(updates, 'key')
            || Object.prototype.hasOwnProperty.call(updates, 'savedApiKeyId');

        this.configs = this.configs.map(c =>
            c.id === id ? withDeepSeekCapabilities({ ...c, ...updates }) : c
        );

        if (touchesApiKey) {
            const source = this.configs.find(c => c.id === id);
            if (source) {
                this.configs = this.propagateGroupedApiKey(source, updates);
            }
        }

        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 将当前模型的 KEY 选择扇出到同网关分组内其它模型（仅 key / savedApiKeyId）。
     */
    private propagateGroupedApiKey(source: ApiConfig, updates: Partial<ApiConfig>): ApiConfig[] {
        const keyPatch: Partial<ApiConfig> = {};
        if (Object.prototype.hasOwnProperty.call(updates, 'key')) {
            keyPatch.key = updates.key;
        }
        if (Object.prototype.hasOwnProperty.call(updates, 'savedApiKeyId')) {
            keyPatch.savedApiKeyId = updates.savedApiKeyId;
        }
        if (!Object.keys(keyPatch).length) return this.configs;

        const isMimoOfficial = isMimoOfficialApiConfig(source);
        const isOpenRouter = isOpenRouterModel(source.id);
        const isOpenAi = isOpenAiOfficialModel(source.id);
        const isGoogle = isGoogleOfficialModel(source.id);
        const isRunware = isRunwareModel(source.id);
        const isRunningHub = isRunningHubModel(source.id);
        const isMetaso = isMetasoModel(source.id);
        if (!isMimoOfficial && !isOpenRouter && !isOpenAi && !isGoogle && !isRunware && !isRunningHub && !isMetaso) return this.configs;

        let synced = 0;
        const next = this.configs.map((c) => {
            if (c.id === source.id) return c;
            if (isMimoOfficial && !isMimoOfficialApiConfig(c)) return c;
            if (isOpenRouter && !isOpenRouterModel(c.id)) return c;
            if (isOpenAi && !isOpenAiOfficialModel(c.id)) return c;
            if (isGoogle && !isGoogleOfficialModel(c.id)) return c;
            if (isRunware && !isRunwareModel(c.id)) return c;
            if (isRunningHub && !isRunningHubModel(c.id)) return c;
            if (isMetaso && !isMetasoModel(c.id)) return c;

            const sameKey = !Object.prototype.hasOwnProperty.call(keyPatch, 'key')
                || c.key === keyPatch.key;
            const sameSaved = !Object.prototype.hasOwnProperty.call(keyPatch, 'savedApiKeyId')
                || c.savedApiKeyId === keyPatch.savedApiKeyId;
            if (sameKey && sameSaved) return c;

            synced += 1;
            return { ...c, ...keyPatch };
        });

        if (synced > 0) {
            const group = isOpenAi ? 'OpenAI' : isGoogle ? 'Google' : isOpenRouter ? 'OpenRouter' : isRunware ? 'Runware' : isRunningHub ? 'RunningHub' : isMetaso ? '秘塔' : 'MiMo 官渠';
            console.log(`[API Config] 已将 ${group} Key 同步到同组 ${synced} 个模型（源: ${source.id}）`);
        }
        return next;
    }

    /**
     * 批量更新配置
     */
    updateConfigs(configs: ApiConfig[]): void {
        this.configs = configs.filter(config => !RETIRED_FLOW_MODEL_IDS.includes(config.id));
        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 设置全局 API Key
     */
    setGlobalApiKey(key: string): void {
        this.globalApiKey = key;
        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 设置全局 BASE URL；跨共享渠道时一起切换凭据，其余输入仅改顶部值。
     */
    setGlobalBaseUrl(baseUrl: string): void {
        const trimmedUrl = (baseUrl || '').trim().replace(/\/+$/, '');
        if (sharedEndpointId(trimmedUrl || DEFAULT_BASE_URL) !== sharedEndpointId(this.globalBaseUrl)) this.flushEndpointDrafts();
        this.applyEndpointBaseUrl(trimmedUrl || DEFAULT_BASE_URL, false);
        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 从顶部 GLOBAL BASE URL 下拉点选时：更新全局并批量同步下方模型。
     * 第三方模型全部替换；其余仍按 shouldFollowGlobalBaseUrl 规则。
     */
    applyGlobalBaseUrlFromPicker(baseUrl: string): void {
        const trimmedUrl = (baseUrl || '').trim().replace(/\/+$/, '');
        this.flushEndpointDrafts();
        this.applyEndpointBaseUrl(trimmedUrl || DEFAULT_BASE_URL, true);
        this.saveToStorage();
        this.notifyListeners();
    }

    private followsEndpointConnection(config: ApiConfig): boolean {
        if (isKling40VideoModel(config.id) || isMuseVideoModel(config.id) || isSandAiMagi2Model(config.id) || isSandAiMagi25Model(config.id) || isSeedance26SoonModel(config.id) || isGeminiOmniFlashSoonModel(config.id) || isSeedreamSoonModel(config.id) || isGeminiNanoBanana3SoonModel(config.id)) return false;
        if (config.isCustom && config.followGlobalBaseUrl === false) return false;
        if (this.getIndependentDefaultBaseUrl(config.id) || this.isIndependentGatewayUrl(config.url)) return false;
        return isThirdPartyGatewayApiConfig(config, this.globalBaseUrl) || this.shouldFollowGlobalBaseUrl(config);
    }

    private saveEndpointConnection(): void {
        const id = sharedEndpointId(this.globalBaseUrl);
        if (!id || this.isStorageKeyPendingDiskHydration(ENDPOINT_CONNECTIONS_STORAGE_KEY)) return;
        const connections = loadEndpointConnections();
        const previous = connections[id];
        let groupKeys: string[] = [];
        try {
            const tokens = JSON.parse(localStorage.getItem('qiaodoumayi_platform_group_tokens') || '[]');
            if (Array.isArray(tokens)) groupKeys = tokens.map(token => String(token.key || '')).filter(key => !isOtherEndpointKey(key, this.globalBaseUrl, connections));
        } catch { /* An unreadable group list must not prevent saving the channel's own key. */ }
        connections[id] = {
            baseUrl: this.globalBaseUrl,
            globalApiKey: this.globalApiKey,
            platform: readPlatformEndpointState(this.globalBaseUrl),
            modelKeys: Object.fromEntries(this.configs.filter(config => this.followsEndpointConnection(config)
                && sharedEndpointId(config.url || this.globalBaseUrl) === id).map(config => [config.id, {
                    key: isDeletedApiKeyId(config.savedApiKeyId) ? '' : (() => {
                        const saved = getSavedApiKeyById(config.savedApiKeyId)?.key;
                        return saved && !isOtherEndpointKey(saved, this.globalBaseUrl, connections) ? saved : config.key;
                    })(),
                    savedApiKeyId: config.savedApiKeyId,
                }])),
        };
        connections[id]!.knownKeys = [...new Set([
            ...(previous?.knownKeys || []), previous?.globalApiKey, ...Object.values(previous?.modelKeys || {}).map(item => item.key),
            this.globalApiKey, ...Object.values(connections[id]!.modelKeys).map(item => item.key), ...groupKeys,
        ].map(normalizeEndpointKey).filter(Boolean))];
        localStorage.setItem(ENDPOINT_CONNECTIONS_STORAGE_KEY, JSON.stringify(connections));
    }

    private flushEndpointDrafts(): void {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new Event(API_ENDPOINT_WILL_CHANGE_EVENT));
        }
    }

    private applyEndpointBaseUrl(baseUrl: string, syncModels: boolean): void {
        const previous = sharedEndpointId(this.globalBaseUrl);
        this.saveEndpointConnection();
        const next = sharedEndpointId(baseUrl);
        const switchKeys = !!next && next !== previous;
        const connection = next ? loadEndpointConnections()[next] : undefined;
        this.globalBaseUrl = baseUrl;
        if (switchKeys) this.globalApiKey = connection?.globalApiKey || '';
        if (next !== previous) restorePlatformEndpointState(connection?.platform);
        if (syncModels || switchKeys) this.syncModelBaseUrlsFromGlobal(switchKeys ? connection?.modelKeys || {} : undefined);
        if (next) this.activeEndpointId = next;
    }

    /** URL 与当前渠道的模型 Key 一起下发；未配置的渠道保持空 Key。 */
    private syncModelBaseUrlsFromGlobal(modelKeys?: Record<string, ModelEndpointKey>): void {
        this.configs = this.configs.map((config) => {
            if (!this.followsEndpointConnection(config)) return config;
            return { ...config, url: this.globalBaseUrl,
                ...(isThirdPartyGatewayApiConfig(config, this.globalBaseUrl) ? { followGlobalBaseUrl: true } : {}),
                ...(modelKeys ? modelKeys[config.id] || { key: '', savedApiKeyId: undefined } : {}),
            };
        });
    }

    /**
     * 切换活动端点（一键切换 API）
     */
    switchEndpoint(endpointId: string): void {
        const endpoint = API_ENDPOINTS.find(e => e.id === endpointId);
        if (!endpoint) return;
        this.flushEndpointDrafts();

        // 与 applyGlobalBaseUrlFromPicker 相同规则：点选/切换时才批量同步模型
        if (endpoint.baseUrl) {
            const sharedId = sharedEndpointId(endpoint.baseUrl);
            const remembered = sharedId ? loadEndpointConnections()[sharedId] : undefined;
            const nextBase = (remembered?.baseUrl || endpoint.baseUrl).trim().replace(/\/+$/, '');
            this.applyEndpointBaseUrl(nextBase || DEFAULT_BASE_URL, true);
        }
        this.activeEndpointId = endpointId;
        this.saveToStorage();
        this.notifyListeners();
    }

    /** 即梦智能超清工具：设置独立官方接口 URL（不与其他模型共用）。 */
    setJimengSuperResUrl(url: string): void {
        this.jimengSuperResUrl = (url || '').trim().replace(/\/+$/, '');
        this.saveToStorage();
        this.notifyListeners();
    }

    /** 即梦智能超清工具：设置独立官方接口 API Key（不与其他模型共用）。 */
    setJimengSuperResApiKey(key: string): void {
        this.jimengSuperResApiKey = key || '';
        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 添加自定义配置
     */
    addCustomConfig(config: Omit<ApiConfig, 'isCustom'>): void {
        const newConfig: ApiConfig = {
            ...config,
            isCustom: true,
        };
        this.configs.push(newConfig);
        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 删除自定义配置
     */
    removeCustomConfig(id: string): void {
        const config = this.getConfigById(id);
        if (!config?.isCustom) return; // 只能删除自定义配置

        this.configs = this.configs.filter(c => c.id !== id);
        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 重置为默认配置
     */
    resetToDefaults(): void {
        this.configs = [...DEFAULT_API_CONFIGS];
        this.activeEndpointId = 'comfly';
        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * 与默认配置合并，补充应用更新后新增的默认模型。
     */
    syncWithDefaults(): void {
        let merged = this.mergeConfigsWithDefaults(this.configs);
        const { configs: baseFixed } = this.fixBaseUrls(merged);
        merged = baseFixed;
        const { configs: mimoKeyFixed } = this.fixMimoOfficialApiKeys(merged);
        this.configs = mimoKeyFixed.map(adaptLegacyProviderModel);
        this.saveToStorage();
        this.saveDefaultConfigsRevision();
        this.notifyListeners();
    }

    // ============================================
    // 监听器
    // ============================================

    /**
     * 添加配置变更监听器
     */
    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    /**
     * 通知所有监听器
     */
    private notifyListeners(): void {
        syncCustomModelTemplates(this.configs);
        this.listeners.forEach(listener => listener());
    }
}

// 导出单例实例
export const apiConfigManager = new ApiConfigManager();
