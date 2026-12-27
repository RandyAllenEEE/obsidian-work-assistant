<script lang="ts">
  import { actionButton } from "../ui/nativeControls";
  import { onMount } from "svelte";
  import { getLanguage, t } from "../i18n";
  import { cityTomorrow } from "./forecast";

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
  $: lastUpdate = Math.min(...[weatherCache?.lastWeatherFetch, weatherCache?.lastHourlyFetch,
    weatherCache?.lastDailyFetch].filter(Boolean));
  $: errors = [weatherCache?.failures?.current, weatherCache?.failures?.hourly, weatherCache?.failures?.daily].filter(Boolean);
  $: sources = [...new Set([...(weatherCache?.attributions?.current || []),
    ...(weatherCache?.attributions?.hourly || []), ...(weatherCache?.attributions?.daily || [])])];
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

  let visible = true; // Default true, update on mount
  let bannerEl: HTMLElement;
  let mounted = false;
  function weatherContext(weather: typeof $settings.assistant.weather, locale: string) {
    return JSON.stringify([weather.city, weather.warnings, weather.tokenSecretId, weather.hostSecretId, locale, getLanguage()]);
  }
  let lastContext = weatherContext($settings.assistant.weather, $settings.localeOverride);

  let pending = 0;
  export async function refresh(force = false) {
    if (!weatherService) return;
    if (
      !$settings.assistant.weather.enabled ||
      !$settings.assistant.weather.city
    )
      return;
    // Only fetch if visible
    if (!visible && !force) return;
    pending++;
    try {
      await weatherService.getWeather(force);
      now = Date.now();
    } finally {
      pending--;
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

  // Tomorrow Icon (Side)
  let tomorrowIconEl: HTMLElement;
  $: if (tomorrow && tomorrowIconEl && tomorrow.iconDay) {
    tomorrowIconEl.innerHTML = getIconSvg(tomorrow.iconDay);
  }

  onMount(() => {
    mounted = true;
    const clock = window.setInterval(() => now = Date.now(), 60_000);
    // Visibility Observer
    const observer = new IntersectionObserver((entries) => {
      const isVisible = entries[0].isIntersecting;
      if (isVisible && !visible) {
        // Became visible, trigger refresh if needed?
        // Weather service handles throttling internally, so just calling refresh() is safe.
        visible = true;
        refresh();
      } else {
        visible = isVisible;
      }
    });
    if (bannerEl) observer.observe(bannerEl);

    refresh(); // Initial fetch

    return () => {
      mounted = false;
      window.clearInterval(clock);
      observer.disconnect();
      if (refreshTimer) clearInterval(refreshTimer);
    };
  });

  let refreshTimer: number;

  // React to settings changes for interval
  $: if ($settings.assistant.weather.refreshInterval) {
    if (refreshTimer) clearInterval(refreshTimer);
    const intervalMs = Math.min($settings.assistant.weather.refreshInterval || 60,
      ($settings.assistant.weather.dailyRefreshInterval || 4) * 60) * 60_000;
    refreshTimer = window.setInterval(() => {
      refresh();
    }, intervalMs);
  }

  $: context = weatherContext($settings.assistant.weather, $settings.localeOverride);
  $: if (mounted && context !== lastContext) {
    lastContext = context;
    visible = true;
    refresh();
  }
</script>

<div bind:this={bannerEl}>
{#if $settings.assistant.weather.enabled && (displayList.length || tomorrow)}
  <div class="weather-banner compact">
    <!-- Left: Horizontal Scroll (Now + Hourly) -->
    <div class="weather-scroll-area">
      {#each displayList as item}
        <div class="weather-item {item.isCurrent ? 'is-current' : ''}">
          <span class="w-time">{item.time}</span>
          <div class="w-icon" use:renderIcon={item.icon}></div>
          <span class="w-temp">{item.temp}°C</span>
          <span class="w-text" title={item.text}>{item.text}</span>
        </div>
      {/each}
    </div>

    <!-- Right: City + Tomorrow -->
    {#if tomorrow}
      <div class="weather-side-compact">
        <div class="side-city" title={$settings.assistant.weather.city}>
          {t("weather-tomorrow")} · {$settings.assistant.weather.city}
        </div>
        <div class="side-content">
          <div class="side-icon-sm" bind:this={tomorrowIconEl}></div>
          <div class="side-info">
            <div class="side-range">
              <span class="max">{tomorrow.tempMax}°</span>
              <span class="sep">/</span>
              <span class="min">{tomorrow.tempMin}°</span>
            </div>
            <div class="side-text">{tomorrow.textDay}</div>
          </div>
        </div>
      </div>
    {/if}
  </div>
{/if}
{#if errors.length}
  <div class="wa-weather-status" role="status">
    {errors.includes("429") ? t("weather-limited") : current ? t("weather-stale") : t("weather-unavailable")}
  </div>
{/if}
{#if displayList.length || tomorrow}
  <div class="wa-weather-source">
    {weatherCache.locationName} · {t("weather-source")}
    {#if Number.isFinite(lastUpdate)} · {t("weather-last-update")} {new Intl.DateTimeFormat(getLanguage(), { timeZone: zone, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(lastUpdate)}{/if}
    {#each sources as source}<div>{source}</div>{/each}
  </div>
{/if}

{#if $settings.assistant.weather.city?.trim()}
  <span class="wa-weather-refresh" use:actionButton={{
      label: t("weather-refresh"), tooltip: t("weather-refresh"), icon: "refresh-cw",
      disabled: pending > 0, click: () => refresh(true)
  }}></span>
{/if}
</div>

<style>
  .wa-weather-refresh { display: block; width: 24px; margin: 4px 8px 0 auto; color: var(--text-muted); }
  .weather-banner.compact {
    margin-top: 12px;
    background-color: var(--background-secondary);
    border-radius: 12px;
    display: flex;
    overflow: hidden;
    border: 1px solid var(--background-modifier-border);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    height: 98px; /* Fixed compact height */
  }

  /* Left Scroll Area */
  .weather-scroll-area {
    flex: 1;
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
    gap: 3px;
    min-width: 44px;
    padding: 4px 0;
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
    margin: 2px 0;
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
