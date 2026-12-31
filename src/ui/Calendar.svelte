<script lang="ts">
  import type { Moment } from "moment";
  import { Calendar as CalendarBase } from "../calendar-ui";
  import type { ICalendarSource } from "../calendar-ui";
  import { onDestroy } from "svelte";
  import type { Locale } from "moment";

  import { activeFile, settings } from "./stores";
  import WeatherBanner from "../weather/WeatherBanner.svelte";
  import FlipClock from "./FlipClock.svelte";
  import TaskList from "./TaskList.svelte";
  import type { QWeatherService } from "../weather/QWeatherService";
  import type { TaskSyncManager } from "../services/caldav/TaskSyncManager";

  export let today: Moment = window.moment();
  export let localeData: Locale = today.localeData();

  export let displayedMonth: Moment = undefined;
  export let weatherService: QWeatherService = undefined;
  export let taskSyncManager: TaskSyncManager | null = null;
  export let sources: ICalendarSource[] = [];
  export let onHoverDay: (
    date: Moment,
    targetEl: EventTarget,
    isMetaPressed: boolean,
  ) => void = () => {};
  export let onHoverWeek: (
    date: Moment,
    targetEl: EventTarget,
    isMetaPressed: boolean,
  ) => void = () => {};
  export let onClickDay: (
    date: Moment,
    isMetaPressed: boolean,
  ) => void = () => {};
  export let onClickWeek: (
    date: Moment,
    isMetaPressed: boolean,
  ) => void = () => {};
  export let onContextMenuDay: (
    date: Moment,
    event: MouseEvent,
  ) => void = () => {};
  export let onContextMenuWeek: (
    date: Moment,
    event: MouseEvent,
  ) => void = () => {};

  export let onClickMonth: (
    e: MouseEvent | KeyboardEvent,
    date: Moment,
  ) => void = () => {};
  export let onClickYear: (
    e: MouseEvent | KeyboardEvent,
    date: Moment,
  ) => void = () => {};

  $: showWeekNums = true;

  export function tick() {
    today = window.moment();
  }

  $: widgetOrder = normalizeWidgetOrder($settings.assistant.widgetOrder);

  function normalizeWidgetOrder(configuredOrder: string[] | undefined): string[] {
    const order = [...new Set(configuredOrder || ["flipClock", "calendar", "tasks", "weather"])];
    if ($settings.assistant.tasks?.enabled && !order.includes("tasks")) {
      return [...order, "tasks"];
    }
    return order;
  }

  // 1 minute heartbeat to keep `today` reflecting the current day
  let heartbeat = setInterval(() => {
    const previousToday = today.clone();
    const wasViewingCurrentMonth = displayedMonth?.isSame(previousToday, "month") ?? false;
    tick();

    if (wasViewingCurrentMonth && !displayedMonth.isSame(today, "month")) {
      // if it's midnight on the last day of the month, this will
      // update the display to show the new month.
      displayedMonth = today;
    }
  }, 1000 * 60);

  onDestroy(() => {
    clearInterval(heartbeat);
  });
</script>

<div class="wa-assistant-panel">
  {#each widgetOrder as widget (widget)}
    {#if widget === "calendar" && $settings.assistant.calendar.enabled}
      <CalendarBase
        {sources}
        selectedId={$activeFile}
        today={$settings.localeOverride === "system-default" ? today : today.clone().locale($settings.localeOverride)}
        {onHoverDay}
        {onHoverWeek}
        {onContextMenuDay}
        {onContextMenuWeek}
        {onClickDay}
        {onClickWeek}
        bind:displayedMonth
        localeData={$settings.localeOverride === "system-default" ? localeData : today.clone().locale($settings.localeOverride).localeData()}
        {showWeekNums}
        {onClickMonth}
        {onClickYear}
      />
    {:else if widget === "flipClock" && $settings.assistant.flipClock.enabled}
      <FlipClock />
    {:else if widget === "tasks" && $settings.assistant.tasks?.enabled}
      <TaskList {taskSyncManager} todayDate={today.format("YYYY-MM-DD")} />
    {:else if widget === "weather" && $settings.assistant.weather.enabled && $settings.assistant.weather.city?.trim()}
      <WeatherBanner {weatherService} />
    {/if}
  {/each}
</div>

<style>
  .wa-assistant-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    width: 100%;
  }

  /* Some themes style the year and month separately via the calendar ID. */
  .wa-assistant-panel :global(.wa-card-title),
  .wa-assistant-panel :global(#calendar-container :is(.wa-card-title, .year, .month)) {
    color: var(--text-normal);
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.2;
    margin: 0;
  }

  .wa-assistant-panel :global(.wa-assistant-card) {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    background-color: var(--background-secondary);
    border: 1px solid var(--background-modifier-border);
    border-radius: 12px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }
</style>
