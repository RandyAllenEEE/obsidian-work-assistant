import { requestUrl } from "obsidian";
import { QWeatherService } from "../weather/QWeatherService";
import { cityTomorrow, parseAlerts, parseCurrent, parseHourly, parsePlace, weatherCredits } from "../weather/forecast";
import { setLanguageOverride } from "../i18n";
import { showNotification } from "../utils/notifications";
import type { WeatherCache } from "../ui/stores";
import type CalendarPlugin from "../main";

jest.mock("obsidian", () => ({ requestUrl: jest.fn() }));
jest.mock("../utils/notifications", () => ({ showNotification: jest.fn() }));

const now = "2026-12-31T16:30Z";
const condition = { code: "101", text: "多云" };
const temperature = { value: 32, unit: "°F" };
const metadata = { attributions: ["https://example.com/source", "数据声明"] };
const alert = {
  id: "alpha", senderName: "气象台", issuedTime: now, expireTime: "2027-01-01T05:00Z",
  headline: "大风预警", description: "预警原文", eventType: { name: "大风", code: "1006" },
  messageType: { code: "alert" },
};
const place = { id: "101", lat: "31.237", lon: "121.473", tz: "Asia/Shanghai" };
function response(path: string, city = place) {
  if (path.startsWith("/geo")) return { code: "200", location: [city] };
  if (path.includes("/hourly/")) return { metadata, hours: [{ forecastTime: now, condition, temperature, precipitation: { probability: .31 } }] };
  if (path.includes("/daily/")) return { metadata, days: [{ forecastStartTime: "2027-01-01T22:00Z",
    temperatureMax: temperature, temperatureMin: { value: -3, unit: "°C" }, daytime: { condition } }] };
  if (path.includes("weatheralert")) return { metadata, alerts: [alert] };
  return { metadata, validTime: now, condition, temperature };
}

function fixture(cache: WeatherCache = {}) {
  const weather = { city: "上海", hostSecretId: "host", tokenSecretId: "key", warnings: true, enabled: true };
  const config = { host: "test.qweatherapi.com", key: "key-value" };
  const patchWeather = jest.fn(async (patch: Partial<WeatherCache>) => { Object.assign(cache, patch); });
  const plugin = {
    options: { assistant: { weather } }, app: { secretStorage: { getSecret: (id: "host" | "key") => config[id] } },
    cacheManager: { getWeather: () => cache, patchWeather },
  };
  const service = new QWeatherService(plugin as unknown as CalendarPlugin);
  return { service, cache, weather, config, patchWeather };
}

const request = requestUrl as jest.Mock;
beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(now));
  jest.clearAllMocks();
  request.mockImplementation(async ({url}) => ({ status: 200, json: response(new URL(url).pathname) }));
  setLanguageOverride("zh-cn");
});
afterEach(() => { jest.useRealTimers(); setLanguageOverride(); });

test("upgrades a location ID, uses header auth and separates all four v1 feeds", async () => {
  const { service, cache } = fixture({ locationId: "101", locationName: "上海" });
  const result = await service.getWeather();
  expect(result).toMatchObject({ temp: "0", hourly: [{ pop: "31" }], daily: [{ fxDate: "2027-01-02", tempMin: "-3" }] });
  expect(cityTomorrow(Date.now(), place.tz)).toBe("2027-01-02");
  expect(cityTomorrow(Date.now(), "America/New_York")).toBe("2027-01-01");
  expect(cache.attributions?.current).toEqual(metadata.attributions);
  expect(cache.warningData?.[0]).toMatchObject({ title: alert.headline, sender: alert.senderName, text: alert.description });
  expect(request).toHaveBeenCalledTimes(5);
  const urls = request.mock.calls.map(([req]) => {
    expect(req.headers["X-QW-Api-Key"]).toBe("key-value");
    expect(req.url).not.toContain("key-value");
    const url = new URL(req.url);
    expect(url.searchParams.get("lang")).toBe("zh");
    return url;
  });
  expect(urls[0].searchParams.get("location")).toBe("101");
  expect(urls.slice(1).map(u => u.pathname)).toEqual(["/weather/v1/current", "/weather/v1/hourly",
    "/weather/v1/daily", "/weatheralert/v1/current"].map(p => p + "/31.24/121.47"));
  expect(urls[2].searchParams.get("hours")).toBe("24");
  expect(urls[3].searchParams.get("days")).toBe("3");
  expect(JSON.stringify(cache)).not.toContain("key-value");
  await service.getWeather();
  expect(request).toHaveBeenCalledTimes(5);
  setLanguageOverride("en");
  await service.getWeather();
  expect(request.mock.calls[5][0].url).toContain("lang=en");
  expect(showNotification).toHaveBeenCalledTimes(1);
});

test("ignores a late city lookup and hides old data on failure for a different city", async () => {
  const { service, weather, cache } = fixture();
  let resolveOld: (result: unknown) => void;
  request.mockImplementationOnce(() => new Promise(resolve => resolveOld = resolve));
  const old = service.getWeather();
  weather.city = "杭州";
  await service.getWeather();
  resolveOld({ status: 200, json: response("/geo", { ...place, id: "original" }) });
  expect(await old).toBeNull();
  expect(cache.locationName).toBe("杭州");
  expect(cache.locationId).toBe("101");
  weather.city = "南京";
  request.mockRejectedValueOnce(new Error("offline"));
  expect(await service.getWeather()).toBeNull();
  expect(cache.weatherData).toBeUndefined();
  expect(cache.warningData).toBeUndefined();
});

test("retains same-city data and distinguishes rate limits and incomplete alerts from a valid all-clear", async () => {
  const { service, cache } = fixture();
  await service.getWeather();
  await service.dismissWarning("alpha");
  request.mockResolvedValueOnce({ status: 429 });
  await service.getWarnings(true);
  expect(cache.failures?.alerts).toBe("429");
  expect(cache.warningData).toHaveLength(1);
  await service.getWarnings(true);
  expect(request).toHaveBeenCalledTimes(6);
  jest.advanceTimersByTime(16 * 60_000);
  request.mockResolvedValueOnce({ status: 200, json: {} });
  await service.getWarnings();
  expect(cache.warningData).toHaveLength(1);
  expect(cache.failures?.alerts).toBe("unavailable");
  jest.advanceTimersByTime(61_000);
  request.mockResolvedValueOnce({ status: 200, json: { metadata: { zeroResult: true }, alerts: [] } });
  await service.getWarnings();
  expect(cache.warningData).toEqual([]);
  expect(cache.dismissedWarningIds).toEqual([]);
  expect(cache.failures?.alerts).toBeUndefined();
  expect(cache.weatherData?.temp).toBe("0");
});

test("new alert IDs supersede older alerts, cancellation and expiry work regardless of order", async () => {
  const { service, cache } = fixture();
  await service.getWeather();
  await service.dismissWarning("alpha");
  const update = { ...alert, id: "bravo", messageType: { code: "update", supersedes: ["alpha"] } };
  request.mockResolvedValueOnce({ status: 200, json: { metadata, alerts: [update, alert, update] } });
  await service.getWarnings(true);
  expect(cache.warningData?.map(w => w.id)).toEqual(["bravo"]);
  expect(cache.dismissedWarningIds).toEqual([]);
  expect(showNotification).toHaveBeenCalledTimes(2);
  const cancel = { ...alert, id: "charlie", messageType: { code: "cancel", supersedes: ["bravo"] } };
  expect(parseAlerts({ alerts: [cancel, update, alert] }, Date.now())).toEqual([]);
  expect(parseAlerts({ alerts: [alert] }, Date.parse(alert.expireTime))).toEqual([]);
  expect(() => parseCurrent({ condition, validTime: now, temperature: { value: 12, unit: "invalid" } })).toThrow();
});

test.each(["disable", "unload"])("discards in-flight weather on %s", async action => {
  const { service, weather, patchWeather } = fixture();
  const inflight = service.getWeather();
  if (action === "unload") service.unload();
  else weather.warnings = false;
  await inflight;
  expect(patchWeather).not.toHaveBeenCalled();
  expect(showNotification).not.toHaveBeenCalled();
});

test("rejects plaintext HTTP before sending a secret", async () => {
  const { service, config } = fixture();
  config.host = "http://example.test";
  await service.getWeather();
  expect(request).not.toHaveBeenCalled();
});

test("startup polling shares alert freshness with the visible panel", async () => {
  const { service } = fixture();
  await Promise.all([service.getWarnings(), service.getWeather(), service.getWeather()]);
  expect(request).toHaveBeenCalledTimes(5);
  expect(showNotification).toHaveBeenCalledTimes(1);
});

test("a failed hourly feed retains the old forecast without invalidating current weather", async () => {
  const { service, cache } = fixture();
  await service.getWeather();
  const previous = cache.lastHourlyFetch;
  jest.advanceTimersByTime(61 * 60_000);
  request.mockResolvedValueOnce({ status: 200, json: response("/weather/v1/current") }).mockRejectedValueOnce(new Error("offline"));
  const result = await service.getWeather();
  expect(result.hourly).toHaveLength(1);
  expect(cache.lastHourlyFetch).toBe(previous);
  expect(cache.lastWeatherFetch).toBe(Date.now());
  expect(cache.failures).toEqual({ hourly: "unavailable" });
});

test.each([
  ["2026-03-08T04:30Z", "2026-03-08"],
  ["2026-11-01T04:30Z", "2026-11-02"],
])("tomorrow is a local calendar day across DST at %s", (instant, expected) => {
  expect(cityTomorrow(Date.parse(instant), "America/New_York")).toBe(expected);
});

test.each([{ lat: "91" }, { lon: "-181" }, { lat: " " }, { tz: "wrong/zone" }])(
  "rejects bad city metadata %p", patch => {
    expect(() => parsePlace({ code: "200", location: [{ ...place, ...patch }] })).toThrow();
  });

test.each([[0, "0"], [1, "100"], [1.3, undefined], [-1, undefined]] as const)(
  "only valid hourly probabilities are displayed (%p)", (probability, expected) => {
    const [hour] = parseHourly({ hours: [{ forecastTime: now, condition, temperature, precipitation: { probability } }] });
    expect(hour.pop).toBe(expected);
  });

test("only unambiguous empty responses clear warnings", () => {
  const metadata = { zeroResult: true };
  expect(parseAlerts({ metadata }, Date.now())).toEqual([]);
  expect(() => parseAlerts({ metadata, alerts: {} as never }, Date.now())).toThrow();
  expect(() => parseAlerts({ metadata, alerts: [alert] }, Date.now())).toThrow();
  expect(() => parseAlerts({ metadata: { zeroResult: false }, alerts: [] }, Date.now())).toThrow();
});

test("one provider link replaces duplicate attribution URLs while other visible credits remain", () => {
  const href = "https://developer.qweather.com/attribution.html";
  const sources = { current: [href], daily: [href, "数据声明"], hourly: ["数据声明"], alerts: [href, "预警发布机构", "预警声明", "数据声明"] };
  expect(weatherCredits(sources, true, false)).toEqual({ href, extra: ["数据声明"], alertSources: [] });
  expect(weatherCredits(sources, true, true)).toEqual({ href, extra: ["数据声明"], alertSources: ["预警发布机构", "预警声明"] });
  expect(weatherCredits(sources, false, true)).toEqual({ href, extra: [], alertSources: ["预警发布机构", "预警声明", "数据声明"] });
  expect(weatherCredits({ current: ["javascript:invalid"] }, true, false).href).toBe(href);
});

test("minute checks respect feed intervals while a manual refresh skips fresh cache", async () => {
  const { service } = fixture();
  await service.getWeather();
  request.mockClear();
  for (let i = 0; i < 14; i++) {
    jest.advanceTimersByTime(60_000);
    await service.getWeather();
  }
  expect(request).not.toHaveBeenCalled();
  jest.advanceTimersByTime(60_000);
  await service.getWeather();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0].url).toContain("/weatheralert/v1/current");
  request.mockClear();
  await service.getWeather(true);
  expect(request).toHaveBeenCalledTimes(4);
});

test.each(["white", "gray", "green", "blue", "yellow", "amber", "orange", "red", "purple", "black"])(
  "preserves the explicit %s alert color regardless of severity", color => {
    const [parsed] = parseAlerts({ alerts: [{ ...alert, severity: "minor", color: { code: color.toUpperCase() } }] }, Date.now());
    expect(parsed.severityColor).toBe(color);
  });

test("keeps simultaneous alerts separate and never guesses a color from the text or severity", () => {
  const warnings = parseAlerts({ alerts: [
    { ...alert, color: { code: "blue" } },
    { ...alert, id: "two", color: { code: "yellow" } },
    { ...alert, id: "three", headline: "红色预警", severity: "extreme" },
    { ...alert, id: "four", color: { code: "var(--text-error)" } },
  ] }, Date.now());
  expect(warnings.map(w => w.severityColor)).toEqual(["blue", "yellow", "", ""]);
});
