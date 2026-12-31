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

<div class="weather-container" bind:this={bannerEl}>
  {#if alertsFailed}
    <div class="wa-weather-status" role="status">{t("weather-alerts-failed")}</div>
  {/if}
  {#if visibleAlerts.length}
    <WeatherWarningBanner {weatherService} warnings={visibleAlerts} sources={credits.alertSources} />
  {/if}
  <div class="weather-banner wa-assistant-card" aria-busy={refreshing}>
    <div class="weather-toolbar">
      <h3 class="wa-card-title">
        <a class="weather-provider" href={credits.href} title={updated || undefined}
          target="_blank" rel="noopener noreferrer">{t("weather-source")} · {$settings.assistant.weather.city.trim()}</a>
      </h3>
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
            <div class="side-city">{t("weather-tomorrow")}</div>
            <div class="side-content">
              <div class="side-icon-sm" use:renderIcon={tomorrow.iconDay}></div>
              <div class="side-info">
                <div class="side-range">
                  <span class="max">{tomorrow.tempMax}°</span>
                  <span class="sep">/</span>
                  <span class="min">{tomorrow.tempMin}°</span>
                </div>
                <div class="side-text" title={tomorrow.textDay}>{tomorrow.textDay}</div>
              </div>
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
    flex: none;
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
  .weather-toolbar .wa-card-title {
    min-width: 0;
  }
  .weather-provider {
    display: block;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-decoration: none;
  }
  .weather-provider:hover, .weather-provider:focus-visible {
    color: var(--text-accent);
    text-decoration: underline;
  }
  .weather-banner {
    overflow: hidden;
  }
  .weather-forecast {
    display: flex;
  }

  /* Left Scroll Area */
  .weather-scroll-area {
    flex: 1;
    min-width: 0;
    display: flex;
    overflow-x: auto;
    align-items: center;
    line-height: 1.15;
    padding: 1px 10px 6px;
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
    /* The 5.1.0 forecast was 98px tall including two 1px borders. */
    min-height: 96px;
    flex-shrink: 0;
    background-color: var(--background-primary-alt);
    border-left: 1px solid var(--background-modifier-border);
    display: flex;
    flex-direction: column;
    padding: 6px 4px;
    justify-content: center;
    align-items: center;
    gap: 4px;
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

  .side-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .side-icon-sm {
    color: var(--text-accent);
    width: 26px;
    height: 26px;
    display: flex;
    justify-content: center;
    align-items: center;
    margin-bottom: 2px;
  }
  :global(.side-icon-sm svg) {
    width: 100%;
    height: 100%;
  }

  .side-info {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.1;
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
  .max {
    color: var(--text-normal);
  }
  .min {
    color: var(--text-muted);
  }

  .side-text {
    font-size: 0.65em;
    color: var(--text-muted);
    text-align: center;
    white-space: nowrap;
  }
</style>
