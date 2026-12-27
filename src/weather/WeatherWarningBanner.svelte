<script lang="ts">
  import { onMount } from "svelte";
  import { actionButton } from "src/ui/nativeControls";
  import { settings, pluginCache } from "../ui/stores";
  import { t } from "../i18n";
  import type { QWeatherService } from "./QWeatherService";

  export let weatherService: QWeatherService;
  let now = Date.now();
  onMount(() => {
    const timer = window.setInterval(() => now = Date.now(), 60_000);
    return () => window.clearInterval(timer);
  });
  $: cache = $settings.assistant.weather.warnings &&
    $pluginCache.weather?.locationName?.trim() === $settings.assistant.weather.city?.trim()
    ? $pluginCache.weather : undefined;
  $: active = cache?.feedLanguages?.alerts ? (cache.warningData ?? []).filter(w => Date.parse(w.endTime) > now) : [];
  $: visible = active.filter(w => !cache?.dismissedWarningIds?.includes(w.id));
  $: unavailable = cache?.failures?.alerts || (cache?.lastWarningFetch && now - cache.lastWarningFetch > 30 * 60_000);
</script>

{#if unavailable}
  <div class="wa-weather-status" role="status">{t("weather-alerts-failed")}</div>
{:else if cache?.feedLanguages?.alerts && cache.lastWarningFetch && !active.length}
  <div class="wa-weather-source">{t("weather-empty")}</div>
{/if}
{#if visible.length}
  <div class="warning-banner">
    <div class="warning-header">{t("weather-alerts")} · {cache.locationName}</div>
    {#each visible as warning (warning.id)}
      <div class="warning-item">
        <details>
          <summary>{warning.title}</summary>
          <div>{warning.text}</div>
          {#if warning.instruction}<div>{warning.instruction}</div>{/if}
        </details>
        <span class="dismiss-btn"
          use:actionButton={{ click: () => weatherService?.dismissWarning(warning.id), label: t("weather-dismiss"), icon: "x" }}
        ></span>
      </div>
      <div class="wa-weather-source">{warning.sender} · {warning.pubTime}</div>
    {/each}
  </div>
{/if}
{#if cache?.feedLanguages?.alerts && cache.lastWarningFetch && (visible.length || !active.length)}
  <div class="wa-weather-source">{t("weather-source")} · {t("weather-last-update")}
    {new Date(cache.lastWarningFetch).toLocaleString(undefined, { timeZone: cache.timeZone })}
    {#each cache.attributions?.alerts || [] as source}<div>{source}</div>{/each}
  </div>
{/if}

<style>
  .warning-banner {
    margin-top: 8px;
    padding: 8px 12px;
    background-color: rgba(220, 38, 38, 0.15);
    border: 1px solid rgba(220, 38, 38, 0.4);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .warning-header {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: bold;
    color: var(--text-error);
    font-size: 0.9em;
  }
  .warning-item {
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--background-primary);
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 0.85em;
  }
  .dismiss-btn {
    background: none;
    border: none;
    color: var(--text-muted);
    cursor: pointer;
    font-size: 1.2em;
    line-height: 1;
    padding: 0 4px;
    opacity: 0.6;
  }
  .dismiss-btn:hover {
    opacity: 1;
    color: var(--text-error);
  }
</style>
