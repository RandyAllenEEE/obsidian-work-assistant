<script lang="ts">
  import { actionButton } from "src/ui/nativeControls";
  import WeatherWarningBanner from "./WeatherWarningBanner.svelte";
  import { onMount } from "svelte";
  import { getLanguage, t } from "../i18n";
  import { cityTomorrow, weatherCredits } from "./forecast";

  import type {
    QWeatherService,
    HourlyForecast,
    DailyForecast,
  } from "./QWeatherService";
  import { settings, pluginCache } from "../ui/stores";
  import { QWeatherIcons } from "./qweatherIcons";

  export let weatherService: QWeatherService;

  let now = Date.now();
  $: weatherCache = $pluginCache.weather?.locationName?.trim() === $settings.assistant.weather.city?.trim()
    ? $pluginCache.weather : undefined;
  $: current = weatherCache?.weatherData;
  $: hourlyRaw = weatherCache?.hourlyData || [];
  $: dailyRaw = weatherCache?.dailyData || [];
  $: zone = weatherCache?.timeZone || "UTC";
  $: cityClock = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" });
  $: lastUpdate = weatherCache?.lastWeatherFetch ?? weatherCache?.lastHourlyFetch ?? weatherCache?.lastDailyFetch;
  $: updated = lastUpdate ? t("weather-last-update") + " " +
    new Intl.DateTimeFormat(getLanguage(), { timeZone: zone, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(lastUpdate) : "";
  $: errors = [weatherCache?.failures?.current, weatherCache?.failures?.hourly, weatherCache?.failures?.daily].filter(Boolean);
  $: alerts = $settings.assistant.weather.warnings ? weatherCache : undefined;
  $: visibleAlerts = alerts?.feedLanguages?.alerts ? (alerts.warningData ?? []).filter(w =>
    Date.parse(w.endTime) > now && !alerts.dismissedWarningIds?.includes(w.id)) : [];
  $: alertsFailed = alerts?.failures?.alerts || (alerts?.lastWarningFetch && now - alerts.lastWarningFetch > 30 * 60_000);
  $: hourlyFiltered = hourlyRaw.filter((h: HourlyForecast) => Date.parse(h.fxTime) > now);

  // Combine Current + Hourly
  $: displayList = [
    ...(current ? [{
      time: t("weather-now"), temp: current.temp, icon: current.icon, text: current.text, isCurrent: true,
    }] : []),
    ...hourlyFiltered.map((h: HourlyForecast) => ({
      time: cityClock.format(new Date(h.fxTime)), temp: h.temp, icon: h.icon, text: h.text, isCurrent: false,
    })),
  ];

  // Get Tomorrow's Forecast
  $: tomorrowDate = cityTomorrow(now, zone);
  $: tomorrow = weatherCache?.timeZone && dailyRaw.find((d: DailyForecast) => d.fxDate === tomorrowDate);

  $: hasForecast = !!(displayList.length || tomorrow);
  $: credits = weatherCredits(weatherCache?.attributions, hasForecast, visibleAlerts.length > 0);

  let visible = true;
  let bannerEl: HTMLElement;
  let mounted = false;
  function weatherContext(weather: typeof $settings.assistant.weather, locale: string) {
    return JSON.stringify([weather.city, weather.warnings, weather.tokenSecretId, weather.hostSecretId, locale, getLanguage()]);
  }
  let lastContext = weatherContext($settings.assistant.weather, $settings.localeOverride);

  let refreshing = false;
  async function refresh(manual = false) {
    if (!weatherService || (manual ? refreshing : !visible) ||
        !$settings.assistant.weather.enabled || !$settings.assistant.weather.city?.trim()) return;
    if (manual) refreshing = true;
    try {
      await weatherService.getWeather(manual);
      now = Date.now();
    } finally {
      if (manual) refreshing = false;
    }
  }

  function getIconSvg(code: string): string {
    return QWeatherIcons[code] || QWeatherIcons["999"];
  }

  // Reactive Icon Rendering Action
  function renderIcon(node: HTMLElement, code: string) {
    if (!code) return;
    node.innerHTML = getIconSvg(code);
    return {
      update(newCode: string) {
        node.innerHTML = getIconSvg(newCode);
      },
    };
  }

  onMount(() => {
    mounted = true;
    // One clock handles forecast expiry, alert expiry and retries. The service
    // only requests feeds that are due and observes each feed's retry delay.
    const clock = window.setInterval(() => {
      now = Date.now();
      void refresh();
    }, 60_000);
    const observer = new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = entry.isIntersecting;
      if (visible && !wasVisible) void refresh();
    });
    observer.observe(bannerEl);
    void refresh();

    return () => {
      mounted = false;
      window.clearInterval(clock);
      observer.disconnect();
    };
  });

  $: context = weatherContext($settings.assistant.weather, $settings.localeOverride);
  $: if (mounted && context !== lastContext) {
    lastContext = context;
    void refresh();
  }
</script>

<div bind:this={bannerEl}>
  {#if alertsFailed}
    <div class="wa-weather-status" role="status">{t("weather-alerts-failed")}</div>
  {/if}
  {#if visibleAlerts.length}
    <WeatherWarningBanner {weatherService} city={weatherCache.locationName} warnings={visibleAlerts} />
  {/if}
  {#if $settings.assistant.weather.enabled && $settings.assistant.weather.city?.trim()}
    <div class="weather-banner compact" aria-busy={refreshing}>
      <div class="weather-toolbar">
        <a class="weather-provider" href={credits.href} title={updated || undefined}
          target="_blank" rel="noopener noreferrer">{t("weather-source")}</a>
        <span class="wa-weather-refresh" use:actionButton={{
          label: t("weather-refresh"), tooltip: t("weather-refresh"), icon: "refresh-cw",
          disabled: refreshing || !weatherService, click: () => void refresh(true)
        }}></span>
      </div>
      {#if hasForecast}
        <div class="weather-forecast">
          <div class="weather-scroll-area">
            {#each displayList as item}
              <div class="weather-item" class:is-current={item.isCurrent}>
                <span class="w-time">{item.time}</span>
                <div class="w-icon" use:renderIcon={item.icon}></div>
                <span class="w-temp">{item.temp}°C</span>
                <span class="w-text" title={item.text}>{item.text}</span>
              </div>
            {/each}
          </div>
          {#if tomorrow}
            <div class="weather-side-compact">
              <div class="side-city" title={weatherCache.locationName}>
                {t("weather-tomorrow")} · {weatherCache.locationName}
              </div>
              <div class="side-condition">
                <span class="side-icon-sm" use:renderIcon={tomorrow.iconDay}></span>
                <span class="side-text" title={tomorrow.textDay}>{tomorrow.textDay}</span>
              </div>
              <div class="side-range">
                <span>{tomorrow.tempMax}°</span><span class="sep">/</span><span class="min">{tomorrow.tempMin}°</span>
              </div>
            </div>
          {/if}
        </div>
      {/if}
      {#if errors.length}
        <div class="wa-weather-status" role="status">
          {errors.includes("429") ? t("weather-limited") : hasForecast ? t("weather-stale") : t("weather-unavailable")}
        </div>
      {/if}
      {#each credits.extra as source}
        <div class="wa-weather-source">{source}</div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .weather-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 5px 0 12px;
  }
  .wa-weather-refresh {
    display: flex;
    color: var(--text-muted);
  }
  .wa-weather-refresh :global(button.work-inline-button) {
    width: 24px;
    height: 24px;
    border-radius: var(--radius-s);
    --icon-size: 14px;
  }
  .wa-weather-refresh :global(button.work-inline-button:hover) {
    background-color: var(--background-modifier-hover);
    color: var(--text-normal);
  }
  .wa-weather-refresh :global(button.work-inline-button:disabled) {
    opacity: 0.5;
  }
  .weather-provider {
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
    line-height: 1.4;
    font-weight: 500;
    text-decoration: none;
  }
  .weather-provider:hover, .weather-provider:focus-visible {
    color: var(--text-accent);
    text-decoration: underline;
  }
  .weather-banner.compact {
    background-color: var(--background-secondary);
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid var(--background-modifier-border);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }
  .weather-forecast {
    display: flex;
    line-height: 1.15;
    padding: 1px 0 6px;
  }

  /* Left Scroll Area */
  .weather-scroll-area {
    flex: 1;
    min-width: 0;
    display: flex;
    overflow-x: auto;
    align-items: center;
    padding: 0 10px;
    gap: 16px;
    scrollbar-width: none;
    /* Ensure text doesn't break layout */
    white-space: nowrap;
  }
  .weather-scroll-area::-webkit-scrollbar {
    display: none;
  }

  .weather-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 44px;
    opacity: 0.75;
    transition: opacity 0.2s;
  }

  /* Highlight Current */
  .weather-item.is-current {
    opacity: 1;
    min-width: 50px; /* Slightly larger */
  }
  .weather-item.is-current .w-icon {
    color: var(--text-accent); /* Highlight Icon */
    transform: scale(1.15);
  }
  .weather-item.is-current .w-time {
    font-weight: 700;
    color: var(--text-normal);
  }
  .weather-item.is-current .w-temp {
    font-weight: 700;
    font-size: 0.95em;
  }

  .w-time {
    font-size: 0.7em;
    color: var(--text-muted);
  }

  .w-icon {
    color: var(--text-muted);
    width: 22px;
    height: 22px;
    display: flex;
    justify-content: center;
    align-items: center;
    margin: 1px 0;
  }
  :global(.w-icon svg) {
    width: 100%;
    height: 100%;
  }

  .w-temp {
    font-size: 0.85em;
    font-weight: 600;
    color: var(--text-normal);
    line-height: 1.1;
  }

  .w-text {
    font-size: 0.65em;
    color: var(--text-muted);
    max-width: 54px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Right Side Compact */
  .weather-side-compact {
    width: 90px;
    flex-shrink: 0;
    border-left: 1px solid var(--background-modifier-border);
    display: flex;
    flex-direction: column;
    padding: 0 4px;
    line-height: 1.15;
    justify-content: center;
    align-items: center;
    gap: 3px;
    overflow: hidden;
  }

  .side-city {
    font-size: 0.75em;
    font-weight: 700;
    color: var(--text-normal);
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    width: 100%;
    max-width: 80px;
  }

  .side-condition {
    display: flex;
    max-width: 100%;
    align-items: center;
    gap: 4px;
  }

  .side-icon-sm {
    color: var(--text-accent);
    flex: none;
    width: 20px;
    height: 20px;
  }
  :global(.side-icon-sm svg) {
    width: 100%;
    height: 100%;
  }

  .side-range {
    font-size: 0.85em;
    font-weight: 600;
    white-space: nowrap;
  }
  .sep {
    margin: 0 2px;
    color: var(--text-faint);
  }
  .min {
    color: var(--text-muted);
  }

  .side-text {
    font-size: 0.75em;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
