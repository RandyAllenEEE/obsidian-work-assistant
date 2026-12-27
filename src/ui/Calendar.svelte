<script lang="ts">
  import type { Moment } from "moment";
  import { Calendar as CalendarBase } from "../calendar-ui";
  import type { ICalendarSource } from "../calendar-ui";
  import { onDestroy } from "svelte";
  import type { Locale } from "moment";

  import { activeFile, settings } from "./stores";
  import WeatherBanner from "../weather/WeatherBanner.svelte";
  import WeatherWarningBanner from "../weather/WeatherWarningBanner.svelte";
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
  $: hasDedicatedTasksWidget = widgetOrder.includes("tasks");

  function normalizeWidgetOrder(configuredOrder: string[] | undefined): string[] {
    const order = configuredOrder || ["flipClock", "calendar", "tasks", "weather"];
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

{#each widgetOrder as widget (widget)}
  <div class="widget-container">
    {#if widget === "calendar"}
      {#if $settings.assistant.calendar.enabled}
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
        {#if $settings.assistant.tasks?.enabled && !hasDedicatedTasksWidget}
          <TaskList {taskSyncManager} todayDate={today.format("YYYY-MM-DD")} />
        {/if}
      {/if}
    {:else if widget === "flipClock"}
      {#if $settings.assistant.flipClock.enabled}
        <FlipClock />
      {/if}
    {:else if widget === "tasks"}
      {#if $settings.assistant.tasks?.enabled}
        <TaskList {taskSyncManager} todayDate={today.format("YYYY-MM-DD")} />
      {/if}
    {:else if widget === "weather"}
      {#if $settings.assistant.weather.enabled}
        <div class="weather-container">
          {#if $settings.assistant.weather.warnings}
            <WeatherWarningBanner {weatherService} />
          {/if}
          <WeatherBanner {weatherService} />
        </div>
      {/if}
    {/if}
  </div>
{/each}

<style>
  .widget-container {
    margin-bottom: 16px; /* Consistent spacing */
    width: 100%;
    display: flex;
    justify-content: center;
    flex-direction: column;
    align-items: stretch;
  }
  .widget-container:last-child {
    margin-bottom: 0;
  }
  .weather-container {
    width: 100%;
  }
</style>
