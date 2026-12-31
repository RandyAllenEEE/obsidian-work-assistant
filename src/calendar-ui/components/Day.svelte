<script lang="ts">
  import { actionButton } from "src/ui/nativeControls";
  import type { Moment } from "moment";
  import { getDateUID } from "obsidian-daily-notes-interface";

  import Dot from "./Dot.svelte";
  import MetadataResolver from "./MetadataResolver.svelte";
  import type { IDayMetadata } from "../types";
  import { isMetaPressed } from "../utils";

  // Properties
  export let date: Moment;
  export let metadata: Promise<IDayMetadata> | null;
  export let onHover: (
    date: Moment,
    targetEl: EventTarget,
    isMetaPressed: boolean,
  ) => void;
  export let onClick: (date: Moment, isMetaPressed: boolean) => void;
  export let onContextMenu: (date: Moment, event: MouseEvent) => void;

  // Global state
  export let today: Moment;
  export let displayedMonth: Moment = null;
  export let selectedId: string = null;
</script>

<td>
  <MetadataResolver {metadata} let:metadata>
    <div
      class={`day ${metadata.classes.join(" ")}`}
      class:active={selectedId === getDateUID(date, "day")}
      class:adjacent-month={!date.isSame(displayedMonth, "month")}
      class:today={date.isSame(today, "day")}
      use:actionButton={{
        tooltip: [date.format("YYYY-MM-DD"), metadata.dataAttributes?.["aria-label"]].filter(Boolean).join("\n"),
        click: e => onClick?.(date, isMetaPressed(e)) }}
      on:contextmenu={onContextMenu && ((e) => onContextMenu(date, e))}
      on:pointerover={onHover &&
        ((e) => onHover(date, e.target, isMetaPressed(e)))}
      {...metadata.dataAttributes || {}}
    >
      <span>{date.format("D")}
      <span class="dot-container">
        {#each metadata.dots as dot}
          <Dot {...dot} />
        {/each}
      </span></span>
    </div>
  </MetadataResolver>
</td>

<style>
  .day {
    background-color: var(--color-background-day);
    border-radius: 4px;
    color: var(--color-text-day);
    cursor: pointer;
    font-size: 0.8em;
    height: 100%;
    padding: 4px clamp(1px, 1.4cqi, 4px);
    position: relative;
    text-align: center;
    transition:
      background-color 0.1s ease-in,
      color 0.1s ease-in;
    vertical-align: baseline;
  }
  .day:hover {
    background-color: var(--interactive-hover);
  }

  .day.active:hover {
    background-color: var(--interactive-accent-hover);
  }

  .adjacent-month {
    opacity: 0.25;
  }

  .today {
    color: var(--color-text-today);
  }

  .day:active,
  .active,
  .active.today {
    color: var(--text-on-accent);
    background-color: var(--interactive-accent);
  }

  .dot-container {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    line-height: 6px;
    min-height: 6px;
  }
</style>
