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
      <div class="weather-forecast" class:has-tomorrow={!!tomorrow}>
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
            <span class="w-time">{t("weather-tomorrow")}</span>
            <div class="w-icon" use:renderIcon={tomorrow.iconDay}></div>
            <div class="w-temp side-range">
              <span>{tomorrow.tempMax}°</span>
              <span class="sep">/</span>
              <span class="min">{tomorrow.tempMin}°</span>
            </div>
            <span class="w-text" title={tomorrow.textDay}>{tomorrow.textDay}</span>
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
    line-height: 1.15;
  }
  .weather-forecast.has-tomorrow {
    min-height: 94px;
  }

  /* Left Scroll Area */
  .weather-scroll-area {
    flex: 1;
    min-width: 0;
    display: flex;
    overflow-x: auto;
    align-items: center;
    padding: 1px 10px 6px;
    gap: 16px;
    scrollbar-width: none;
    /* Ensure text doesn't break layout */
    white-space: nowrap;
  }
  .weather-scroll-area::-webkit-scrollbar {
    display: none;
  }

  /* Use the same four rows and insets for Now and Tomorrow. */
  .has-tomorrow .weather-scroll-area,
  .weather-side-compact {
    padding-block: 4px 9px;
  }

  .weather-item,
  .weather-side-compact {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
  }

  .weather-item {
    min-width: 44px;
    opacity: 0.75;
    transition: opacity 0.2s;
  }

  .weather-item.is-current {
    opacity: 1;
    min-width: 50px; /* Slightly larger */
  }
  .weather-item.is-current .w-icon,
  .weather-side-compact .w-icon {
    color: var(--text-accent); /* Highlight Icon */
    transform: scale(1.15);
  }
  .weather-item.is-current .w-time,
  .weather-side-compact .w-time {
    font-weight: 700;
    color: var(--text-normal);
  }
  .weather-item.is-current .w-temp,
  .weather-side-compact .w-temp {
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

  .weather-side-compact {
    position: relative;
    width: 90px;
    flex-shrink: 0;
    padding-inline: 4px;
    white-space: nowrap;
    overflow: hidden;
  }

  .weather-side-compact::before {
    content: "";
    position: absolute;
    inset: 8px auto 13px 0;
    width: 1px;
    background: var(--background-modifier-border);
  }

  .weather-side-compact .w-time,
  .weather-side-compact .w-text {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .side-range {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 2px;
    font-variant-numeric: tabular-nums;
  }
  .sep {
    margin: 0 1px;
    color: var(--text-faint);
    font-weight: 400;
  }
  .min {
    color: var(--text-muted);
    font-weight: 500;
  }
</style>
