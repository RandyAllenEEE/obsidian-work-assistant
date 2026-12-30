<script lang="ts">
  import { actionButton } from "src/ui/nativeControls";
  import { t } from "../i18n";
  import type { QWeatherService, WeatherWarning } from "./QWeatherService";

  export let weatherService: QWeatherService;
  export let city: string;
  export let warnings: WeatherWarning[];
</script>

<div class="warning-banner">
  <div class="warning-header">{t("weather-alerts")} · {city}</div>
  {#each warnings as warning (warning.id)}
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

<style>
  .warning-banner {
    margin-bottom: 6px;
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
