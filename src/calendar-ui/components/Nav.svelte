<script lang="ts">
  import { Platform } from "obsidian";
  import { actionButton } from "src/ui/nativeControls";
  import type { Moment } from "moment";
  import { t } from "../../i18n";

  import Arrow from "./Arrow.svelte";

  export let displayedMonth: Moment;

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
</script>

<div class="nav" class:is-mobile={Platform.isMobile}>
  <h3 class="title">
    <span class="year" use:actionButton={{
      click: e => onClickYear?.(e, displayedMonth),
      label: t("periodic-note-heading-year") + " " + displayedMonth.format("YYYY")
    }}><span>{displayedMonth.format("YYYY")}</span></span>
    <span class="separator" aria-hidden="true">/</span>
    <span class="month" use:actionButton={{
      click: e => onClickMonth?.(e, displayedMonth),
      label: t("periodic-note-heading-month") + " " + displayedMonth.format("YYYY/MM")
    }}><span>{displayedMonth.format("MM")}</span></span>
  </h3>
  <div class="right-nav">
    <Arrow
      direction="left"
      onClick={decrementDisplayedMonth}
      tooltip={t("calendar-prev-month")}
    />
    <div class="reset-button" use:actionButton={{ click: resetDisplayedMonth }}><span>{t("relative-today")}</span></div>
    <Arrow
      direction="right"
      onClick={incrementDisplayedMonth}
      tooltip={t("calendar-next-month")}
    />
  </div>
</div>

<style>
  .nav {
    align-items: center;
    display: flex;
    margin: 0 0 0.35em;
    padding: 0 4px;
    min-height: 28px;
    width: 100%;
  }

  .nav.is-mobile {
    padding: 0;
  }

  .title {
    display: inline-flex;
    align-items: baseline;
    flex: none;
    white-space: nowrap;
    color: var(--color-text-title);
    font-variant-numeric: tabular-nums;
    font-size: 1.2em;
    font-weight: 600;
    line-height: 1.25;
    margin: 0;
  }

  .title :global(button.work-inline-button) {
    width: auto;
    white-space: nowrap;
  }

  .separator {
    color: var(--text-muted);
    font-weight: 400;
    margin: 0 0.08em;
  }

  @container (max-width: 220px) {
    .title { font-size: 1em; }
    .nav { padding: 0; }
  }

  @container (max-width: 160px) {
    :global(#calendar-container) .reset-button { padding-inline: 0; }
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
    align-items: center;
    margin-left: auto;
    flex-shrink: 0;
  }

  .reset-button {
    cursor: pointer;
    border-radius: 4px;
    color: var(--text-muted);
    font-size: var(--font-ui-small);
    font-weight: 600;
    padding: 0 4px;
  }

  .reset-button :global(button.work-inline-button) { white-space: nowrap; }

  .is-mobile .reset-button {
    display: none;
  }
</style>
