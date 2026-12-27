import { requestUrl } from "obsidian";
import { getLanguage } from "../i18n";
import { showNotification } from "../utils/notifications";
import { parsePlace, parseCurrent, parseHourly, parseDaily, parseAlerts, type Feed, type ResponseData } from "./forecast";
import type CalendarPlugin from "../main";
import { type WeatherCache } from "../ui/stores";

export interface WeatherWarning {
    id: string;
    sender: string;
    instruction?: string;
    pubTime: string;
    title: string;
    startTime: string;
    endTime: string;
    status: string;
    level: string;
    severity: string;
    severityColor: string;
    type: string;
    typeName: string;
    text: string;
}

export interface HourlyForecast {
    fxTime: string;
    temp: string;
    icon: string;
    text: string;
    pop?: string; // Precipitation probability
}

export interface DailyForecast {
    fxDate: string;
    tempMax: string;
    tempMin: string;
    iconDay: string;
    textDay: string;
    sunrise?: string;
    sunset?: string;
}

export interface WeatherData {
    temp: string;
    icon: string;
    text: string;
    windDir?: string;
    windScale?: string;
    humidity?: string;
    obsTime?: string;
    warning?: WeatherWarning[];
    hourly?: HourlyForecast[];
    daily?: DailyForecast[];
}

const MINUTE = 60_000;

function apiOrigin(host: string): string {
    const url = new URL(host.includes("://") ? host : "https://" + host);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
        throw new Error("Invalid API host");
    }
    return url.origin;
}

export class QWeatherService {
    private generation = 0;
    private context = "";
    private stopped = false;
    private retryAt = new Map<string, number>();
    private notified = new Map<string, number>();
    private plugin: CalendarPlugin;
    private activeFetch: {
        type: 'all' | 'warnings-only';
        forceRefresh: boolean;
        promise: Promise<WeatherData | null>;
    } | null = null;
    private queuedFetch: {
        type: 'all' | 'warnings-only';
        forceRefresh: boolean;
        waiters: Array<{
            resolve: (value: WeatherData | null) => void;
            reject: (reason: unknown) => void;
        }>;
    } | null = null;

    constructor(plugin: CalendarPlugin) {
        this.plugin = plugin;
    }

    private warningIntervalId: number | null = null;

    async getWeather(forceRefresh = false): Promise<WeatherData | null> {
        return this.requestFetch(forceRefresh, 'all');
    }

    async getWarnings(forceRefresh = false): Promise<WeatherData | null> {
        return this.requestFetch(forceRefresh, 'warnings-only');
    }

    startWarningPolling(): void {
        // Strict check: only start if BOTH weather and warnings are enabled
        const { enabled, warnings } = this.plugin.options.assistant.weather;
        if (!enabled || !warnings) {
            if (this.currentContext() !== this.context) this.invalidate();
            this.stopWarningPolling();
            return;
        }

        if (this.warningIntervalId) {
            if (this.currentContext() !== this.context) void this.getWarnings();
            return;
        }

        // Default check every 15 minutes for background warnings
        const interval = 15 * 60 * 1000;

        console.log("[Work Assistant] Starting background weather warning polling.");
        this.warningIntervalId = window.setInterval(() => {
            this.getWarnings(false);
        }, interval);

        // Initial fetch
        this.getWarnings(false);
    }

    unload(): void {
        this.stopped = true;
        this.invalidate();
        this.stopWarningPolling();
    }

    stopWarningPolling(): void {
        if (this.warningIntervalId) {
            window.clearInterval(this.warningIntervalId);
            this.warningIntervalId = null;
        }
    }

    private currentContext(): string {
        const assistant = this.plugin.options?.assistant;
        const weather = assistant?.weather;
        return JSON.stringify([assistant?.enabled, weather?.enabled, weather?.warnings, weather?.city?.trim(),
            weather?.hostSecretId, weather?.tokenSecretId, getLanguage()]);
    }

    private invalidate(): void {
        this.generation++;
        this.activeFetch = null;
        this.queuedFetch?.waiters.forEach(waiter => waiter.resolve(null));
        this.queuedFetch = null;
        this.retryAt.clear();
    }

    private requestFetch(
        forceRefresh: boolean,
        type: 'all' | 'warnings-only'
    ): Promise<WeatherData | null> {
        if (this.stopped) return Promise.resolve(null);
        const context = this.currentContext();
        if (this.context !== context) {
            this.invalidate();
            this.context = context;
        }
        const active = this.activeFetch;
        if (!active) return this.startFetch(forceRefresh, type);

        const activeCoversType = active.type === 'all' || active.type === type;
        if (activeCoversType && (!forceRefresh || active.forceRefresh)) {
            return active.promise;
        }

        return new Promise((resolve, reject) => {
            if (!this.queuedFetch) {
                this.queuedFetch = { type, forceRefresh, waiters: [] };
            } else {
                if (type === 'all') this.queuedFetch.type = 'all';
                this.queuedFetch.forceRefresh ||= forceRefresh;
            }
            this.queuedFetch.waiters.push({ resolve, reject });
        });
    }

    private startFetch(
        forceRefresh: boolean,
        type: 'all' | 'warnings-only'
    ): Promise<WeatherData | null> {
        const promise = this.fetchData(forceRefresh, type);
        this.activeFetch = { type, forceRefresh, promise };
        void promise.then(
            () => this.drainQueuedFetch(promise),
            () => this.drainQueuedFetch(promise)
        );
        return promise;
    }

    private drainQueuedFetch(completed: Promise<WeatherData | null>): void {
        if (this.activeFetch?.promise !== completed) return;
        this.activeFetch = null;
        const queued = this.queuedFetch;
        this.queuedFetch = null;
        if (!queued) return;
        void this.startFetch(queued.forceRefresh, queued.type).then(
            (value) => queued.waiters.forEach(({ resolve }) => resolve(value)),
            (error) => queued.waiters.forEach(({ reject }) => reject(error))
        );
    }

    private async request(origin: string, path: string, token: string, params: Record<string, string>): Promise<ResponseData> {
        const url = new URL(path, origin);
        url.search = new URLSearchParams(params).toString();
        const response = await requestUrl({
            url: url.href, method: "GET", throw: false, headers: { "X-QW-Api-Key": token },
        });
        if (response.status !== 200) throw response.status;
        return response.json;
    }

    private async fetchData(forceRefresh: boolean, type: 'all' | 'warnings-only'): Promise<WeatherData | null> {
        const options = this.plugin.options.assistant.weather;
        const { enabled, warnings, tokenSecretId, hostSecretId } = options;
        const city = options.city?.trim();
        if (this.plugin.options.assistant.enabled === false || !enabled || !city || (type === "warnings-only" && !warnings)) return null;
        const generation = this.generation;
        const valid = () => !this.stopped && generation === this.generation && this.context === this.currentContext();
        const now = Date.now();
        const lang = getLanguage() === "zh-cn" ? "zh" : "en";
        const manager = this.plugin.cacheManager;
        const old = manager.getWeather() ?? {};
        const sameCity = city === old.locationName?.trim();
        const cache: WeatherCache = sameCity ? { ...old } : {};
        const patch: WeatherCache = sameCity ? {} : {
            locationName: city, locationId: undefined, latitude: undefined, longitude: undefined, timeZone: undefined,
            weatherData: undefined, hourlyData: undefined, dailyData: undefined, warningData: undefined,
            lastWeatherFetch: undefined, lastHourlyFetch: undefined, lastDailyFetch: undefined,
            lastWarningFetch: undefined, dismissedWarningIds: [],
        };
        const failures = { ...cache.failures };
        const feedLanguages = { ...cache.feedLanguages };
        const attributions = { ...cache.attributions };
        const feeds: Feed[] = [];
        const due = (feed: Feed, last: number, interval: number) => {
            if ((this.retryAt.get(feed) ?? 0) > now) return;
            if (forceRefresh || failures[feed] || lang !== feedLanguages[feed] || !last || now - last >= interval) feeds.push(feed);
        };
        if (type === "all") {
            const interval = (options.refreshInterval || 60) * MINUTE;
            due("current", cache.lastWeatherFetch, interval);
            due("hourly", cache.lastHourlyFetch, interval);
            due("daily", cache.lastDailyFetch, (options.dailyRefreshInterval || 4) * 60 * MINUTE);
        }
        if (warnings) due("alerts", cache.lastWarningFetch, 15 * MINUTE);
        const result = (data: WeatherCache): WeatherData | null => data.weatherData ? {
            ...data.weatherData, hourly: data.hourlyData, daily: data.dailyData,
            warning: warnings ? data.warningData?.filter(w => Date.parse(w.endTime) > Date.now()) : [],
        } : null;
        if (!feeds.length) return result(cache);

        const failed = (feed: Feed, error: unknown) => {
            // Do not propagate network exception messages, request URLs or credentials.
            failures[feed] = typeof error === "number" ? String(error) : "unavailable";
            this.retryAt.set(feed, Date.now() + ([401, 403, 429].includes(Number(error)) ? 15 : 1) * MINUTE);
        };
        let origin: string;
        let token: string;
        try {
            const storage = this.plugin.app.secretStorage;
            token = tokenSecretId && storage?.getSecret(tokenSecretId)?.trim();
            const host = hostSecretId && storage?.getSecret(hostSecretId)?.trim();
            if (!token || !host) throw new Error("Incomplete configuration");
            origin = apiOrigin(host);
            if (!cache.latitude || !cache.longitude || !cache.timeZone || !cache.locationId) {
                const geo = await this.request(origin, "/geo/v2/city/lookup", token, { location: cache.locationId || city, lang });
                if (!valid()) return null;
                Object.assign(patch, parsePlace(geo), { locationName: city });
            }
        } catch (error) {
            if (!valid()) return null;
            feeds.forEach(feed => failed(feed, error));
            await manager.patchWeather({ ...patch, failures, feedLanguages, attributions });
            return result(cache);
        }

        const place = { ...cache, ...patch };
        const path = "/" + place.latitude + "/" + place.longitude;
        await Promise.all(feeds.map(async feed => {
            const endpoint = feed === "alerts" ? "/weatheralert/v1/current" : "/weather/v1/" + feed;
            const query: Record<string, string> = { lang, localTime: "true" };
            if (feed === "hourly") query.hours = "24";
            if (feed === "daily") query.days = "3";
            try {
                const data = await this.request(origin, endpoint + path, token, query);
                if (!valid()) return;
                const sources = data.metadata?.attributions ?? [];
                if (!Array.isArray(sources) || sources.some(item => typeof item !== "string")) throw new Error("Invalid attribution");
                switch (feed) {
                    case "current":
                        patch.weatherData = parseCurrent(data);
                        patch.lastWeatherFetch = now;
                        break;
                    case "hourly":
                        patch.hourlyData = parseHourly(data);
                        patch.lastHourlyFetch = now;
                        break;
                    case "daily":
                        patch.dailyData = parseDaily(data, place.timeZone);
                        patch.lastDailyFetch = now;
                        break;
                    case "alerts":
                        patch.warningData = parseAlerts(data, Date.now());
                        patch.lastWarningFetch = now;
                        break;
                }
                feedLanguages[feed] = lang;
                attributions[feed] = sources;
                delete failures[feed];
                this.retryAt.delete(feed);
            } catch (error) {
                if (valid()) failed(feed, error);
            }
        }));
        if (!valid()) return null;
        if (patch.warningData) {
            const latest = manager.getWeather();
            const dismissed = latest?.locationName?.trim() === city ? latest.dismissedWarningIds ?? [] : [];
            patch.dismissedWarningIds = dismissed.filter(id => patch.warningData.some(w => w.id === id));
        }
        await manager.patchWeather({ ...patch, failures, feedLanguages, attributions });
        if (!valid()) return null;
        if (patch.warningData) {
            for (const [key, expiry] of this.notified) if (expiry <= now) this.notified.delete(key);
            for (const warning of patch.warningData) {
                const key = place.locationId + "/" + warning.id;
                if (this.notified.has(key) || cache.warningData?.some(w => w.id === warning.id)
                    || patch.dismissedWarningIds?.includes(warning.id) || Date.parse(warning.endTime) <= Date.now()) continue;
                this.notified.set(key, Date.parse(warning.endTime));
                showNotification(warning.title, [city, warning.sender, warning.title, "QWeather", ...(attributions.alerts ?? [])]
                    .filter(Boolean).join("\n"));
            }
        }
        return result({ ...cache, ...patch });
    }

    async dismissWarning(id: string): Promise<void> {
        const cache = this.plugin.cacheManager.getWeather();
        if (!cache?.warningData?.some(warning => warning.id === id) || cache.dismissedWarningIds?.includes(id)) return;
        await this.plugin.cacheManager.patchWeather({ dismissedWarningIds: [...(cache.dismissedWarningIds || []), id] });
    }
}
