<script lang="ts">
  import { actionButton } from "src/ui/nativeControls";
  import { t } from "../i18n";
  import type { QWeatherService, WeatherWarning } from "./QWeatherService";
  import { alertColor } from "./forecast";

  export let weatherService: QWeatherService;
  export let warnings: WeatherWarning[];
  export let sources: string[];
</script>

{#each warnings as warning (warning.id)}
  <details class="wa-weather-alert" data-color={alertColor(warning.severityColor || warning.level)}>
    <summary>{warning.title}</summary>
    <div class="alert-body">
      <div>{warning.text}</div>
      {#if warning.instruction && warning.instruction !== warning.text}
        <div>{warning.instruction}</div>
      {/if}
      <div class="alert-footer">
        <div class="alert-sources">
          {#if warning.sender && !warning.title.includes(warning.sender) && !warning.text.includes(warning.sender) && !sources.includes(warning.sender)}
            <div>{warning.sender}</div>
          {/if}
          {#each sources as source}<div>{source}</div>{/each}
        </div>
        <span class="dismiss-btn"
          use:actionButton={{
            click: () => weatherService?.dismissWarning(warning.id),
            label: t("weather-dismiss"), tooltip: t("weather-dismiss"), icon: "x"
          }}
        ></span>
      </div>
    </div>
  </details>
{/each}

<style>
  .wa-weather-alert {
    --alert-color: var(--text-muted);
    background-color: var(--background-secondary);
    background-color: color-mix(in srgb, var(--alert-color) 16%, var(--background-secondary));
    color: var(--text-normal);
    margin: 0 0 6px;
    border-radius: var(--radius-m, 8px);
    font-size: var(--font-ui-small);
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .wa-weather-alert[data-color="white"]  { --alert-color: white; }
  .wa-weather-alert[data-color="gray"]   { --alert-color: gray; }
  .wa-weather-alert[data-color="green"]  { --alert-color: var(--color-green, #16a34a); }
  .wa-weather-alert[data-color="blue"]   { --alert-color: var(--color-blue, #2580ed); }
  .wa-weather-alert[data-color="yellow"] { --alert-color: var(--color-yellow, #facc15); }
  .wa-weather-alert[data-color="amber"]  { --alert-color: #f5aa00; }
  .wa-weather-alert[data-color="orange"] { --alert-color: var(--color-orange, #f97316); }
  .wa-weather-alert[data-color="red"]    { --alert-color: var(--color-red, #e53636); }
  .wa-weather-alert[data-color="purple"] { --alert-color: var(--color-purple, #9955dd); }
  .wa-weather-alert[data-color="black"]  { --alert-color: black; }

  summary {
    padding: 7px 12px;
    cursor: pointer;
    font-weight: 500;
    border-radius: inherit;
  }

  .alert-body {
    padding: 0 12px 8px;
    white-space: pre-wrap;
    user-select: text;
  }

  .alert-body > div + div { margin-top: 6px; }

  .alert-footer {
    display: flex;
    align-items: flex-end;
    gap: 6px;
  }

  .alert-sources {
    flex: 1;
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
  }

  .dismiss-btn :global(button.work-inline-button) {
    width: 24px;
    height: 24px;
    color: var(--text-muted);
    --icon-size: 14px;
  }
</style>
