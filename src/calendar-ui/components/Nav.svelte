<script lang="ts">
  import { actionButton } from "src/ui/nativeControls";
  import type { Moment } from "moment";

  import Arrow from "./Arrow.svelte";

  export let displayedMonth: Moment;
  export let today: Moment;

  export let resetDisplayedMonth: () => void;
  export let incrementDisplayedMonth: () => void;
  export let decrementDisplayedMonth: () => void;

  export let onClickMonth: (
    e: MouseEvent | KeyboardEvent,
    date: Moment,
  ) => void = undefined;
  export let onClickYear: (
    e: MouseEvent | KeyboardEvent,
    date: Moment,
  ) => void = undefined;

  // Get the word 'Today' but localized to the current language
  const todayDisplayStr = today.calendar().split(/\d|\s/)[0];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let isMobile = (window.app as any).isMobile;
</script>

<div class="nav" class:is-mobile={isMobile}>
  <h3 class="title">
    <span class="month" use:actionButton={{ click: e => onClickMonth?.(e, displayedMonth) }}><span>{displayedMonth.format("MMM")}</span></span>
    <span class="year" use:actionButton={{ click: e => onClickYear?.(e, displayedMonth) }}><span>{displayedMonth.format("YYYY")}</span></span>
  </h3>
  <div class="right-nav">
    <Arrow
      direction="left"
      onClick={decrementDisplayedMonth}
      tooltip="Previous Month"
    />
    <div class="reset-button" use:actionButton={{ click: resetDisplayedMonth }}><span>{todayDisplayStr}</span></div>
    <Arrow
      direction="right"
      onClick={incrementDisplayedMonth}
      tooltip="Next Month"
    />
  </div>
</div>

<style>
  .nav {
    align-items: center;
    display: flex;
    margin: 0.6em 0 1em;
    padding: 0 8px;
    width: 100%;
  }

  .nav.is-mobile {
    padding: 0;
  }

  .title {
    color: var(--color-text-title);
    font-size: 1.5em;
    margin: 0;
    min-width: 0;
  }

  .is-mobile .title {
    font-size: clamp(1rem, 5vw, 1.3em);
  }

  .month {
    font-weight: 500;
    text-transform: capitalize;
  }

  .year {
    color: var(--interactive-accent);
  }

  .month,
  .year {
    cursor: pointer;
  }
  .month:hover,
  .year:hover {
    opacity: 0.8;
  }

  .right-nav {
    display: flex;
    justify-content: center;
    margin-left: auto;
    flex-shrink: 0;
  }

  .reset-button {
    cursor: pointer;
    border-radius: 4px;
    color: var(--text-muted);
    font-size: 0.7em;
    font-weight: 600;
    letter-spacing: 1px;
    margin: 0 4px;
    padding: 0px 4px;
    text-transform: uppercase;
  }

  .is-mobile .reset-button {
    display: none;
  }
</style>
