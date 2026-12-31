import type { WeatherWarning, WeatherData, HourlyForecast, DailyForecast } from "./QWeatherService";

export type Feed = "current" | "hourly" | "daily" | "alerts";
export interface Place {
    locationId: string;
    latitude: string;
    longitude: string;
    timeZone: string;
}

interface Temperature { value: number; unit: string }
interface Condition { code: string; text: string }
interface Hour {
    forecastTime: string;
    temperature: Temperature;
    condition: Condition;
    precipitation?: { probability?: number };
}
interface Day {
    forecastStartTime: string;
    temperatureMax: Temperature;
    temperatureMin: Temperature;
    daytime: { condition: Condition };
}
interface Alert {
    id: string;
    senderName?: string;
    issuedTime: string;
    expireTime: string;
    effectiveTime?: string;
    onsetTime?: string;
    headline: string;
    description: string;
    instruction?: string;
    messageType: { code: string; supersedes?: string[] };
    eventType: { name: string; code: string };
    severity?: string;
    color?: { code: string };
}
export interface ResponseData {
    code?: string;
    location?: { id: string; lat: string; lon: string; tz: string }[];
    metadata?: { zeroResult?: boolean; attributions?: string[] };
    validTime?: string;
    condition?: Condition;
    temperature?: Temperature;
    hours?: Hour[];
    days?: Day[];
    alerts?: Alert[];
}

function required(value: string): string {
    if (typeof value !== "string" || !value.trim()) throw new Error("Missing weather field");
    return value;
}

function timestamp(value: string): string {
    if (!Number.isFinite(Date.parse(required(value)))) throw new Error("Invalid forecast time");
    return value;
}

export function cityDate(time: string | number, timeZone: string): string {
    return new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
        .format(new Date(time));
}

export function cityTomorrow(now: number, timeZone: string): string {
    // Add a calendar day to the city's date, including on DST changeovers.
    const day = new Date(cityDate(now, timeZone) + "T00:00:00Z");
    day.setUTCDate(day.getUTCDate() + 1);
    return day.toISOString().slice(0, 10);
}

export function parsePlace(data: ResponseData): Place {
    const place = data.location?.[0];
    if (data.code !== "200" || !place) throw new Error("City not found");
    const lat = Number(required(place.lat)), lon = Number(required(place.lon));
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new Error("Invalid city coordinates");
    cityDate(0, required(place.tz));
    return { locationId: required(place.id), latitude: lat.toFixed(2), longitude: lon.toFixed(2), timeZone: place.tz };
}

function celsius(temp: Temperature): string {
    if (!Number.isFinite(temp?.value) || !["°C", "°F"].includes(temp.unit)) throw new Error("Invalid temperature");
    return String(Math.round(temp.unit === "°F" ? (temp.value - 32) * 5 / 9 : temp.value));
}

export function parseCurrent(data: ResponseData): WeatherData {
    return { temp: celsius(data.temperature), icon: required(data.condition?.code),
        text: required(data.condition?.text), obsTime: timestamp(data.validTime) };
}

export function parseHourly(data: ResponseData): HourlyForecast[] {
    if (!Array.isArray(data.hours) || !data.hours.length) throw new Error("Missing hourly forecast");
    return data.hours.map(hour => {
        const probability = hour.precipitation?.probability;
        return { fxTime: timestamp(hour.forecastTime), temp: celsius(hour.temperature),
            text: required(hour.condition.text), icon: required(hour.condition.code),
            pop: Number.isFinite(probability) && probability >= 0 && probability <= 1
                ? String(Math.round(probability * 100)) : undefined };
    });
}

export function parseDaily(data: ResponseData, timeZone: string): DailyForecast[] {
    if (!Array.isArray(data.days) || !data.days.length) throw new Error("Missing daily forecast");
    return data.days.map(day => ({
        fxDate: cityDate(timestamp(day.forecastStartTime), timeZone),
        tempMax: celsius(day.temperatureMax), tempMin: celsius(day.temperatureMin),
        iconDay: required(day.daytime.condition.code), textDay: required(day.daytime.condition.text),
    }));
}

// Use only the issuer's explicit color code. Severity and color are different
// fields, and different regions can use different scales.
export function alertColor(code?: string): string {
    const color = typeof code === "string" ? code.trim().toLowerCase() : "";
    return /^(white|gray|green|blue|yellow|amber|orange|red|purple|black)$/.test(color) ? color : "";
}

export function parseAlerts(data: ResponseData, now: number): WeatherWarning[] {
    if (data.metadata?.zeroResult === true) {
        if (data.alerts === undefined || (Array.isArray(data.alerts) && data.alerts.length === 0)) return [];
        throw new Error("Inconsistent alert response");
    }
    if (!Array.isArray(data.alerts) || (!data.alerts.length && data.metadata?.zeroResult === false)) {
        throw new Error("Incomplete alert response");
    }
    const removed = new Set<string>();
    const active = new Map<string, WeatherWarning>();
    for (const alert of data.alerts) {
        const { code, supersedes } = alert.messageType;
        if (!["alert", "update", "cancel"].includes(code)) throw new Error("Invalid alert type");
        if (code !== "alert") {
            if (!Array.isArray(supersedes)) throw new Error("Missing superseded alert IDs");
            supersedes.forEach(id => removed.add(required(id)));
        }
        if (code === "cancel" || Date.parse(timestamp(alert.expireTime)) <= now) continue;
        const color = alert.color?.code;
        active.set(required(alert.id), {
            id: alert.id, sender: alert.senderName || "", pubTime: timestamp(alert.issuedTime),
            title: required(alert.headline), text: required(alert.description), instruction: alert.instruction,
            startTime: alert.onsetTime || alert.effectiveTime || alert.issuedTime, endTime: alert.expireTime,
            status: code, level: color || alert.severity || "", severity: alert.severity || "",
            severityColor: alertColor(color),
            type: alert.eventType.code, typeName: alert.eventType.name,
        });
    }
    return [...active.values()].filter(alert => !removed.has(alert.id));
}

// The API commonly supplies the same attribution link for every feed. Use
// that URL as the provider link and keep other providers' statements intact.
export function weatherCredits(
    sources: Partial<Record<Feed, string[]>> | undefined,
    forecast: boolean,
    alerts: boolean
): { href: string; extra: string[]; alertSources: string[] } {
    const feeds: Feed[] = forecast ? ["current", "hourly", "daily"] : [];
    const extra = new Set(feeds.flatMap(feed => sources?.[feed] ?? []));
    const href = "https://developer.qweather.com/attribution.html";
    extra.delete(href);
    const alertSources = new Set(alerts ? sources?.alerts : []);
    alertSources.delete(href);
    for (const source of extra) alertSources.delete(source);
    return { href, extra: [...extra], alertSources: [...alertSources] };
}
