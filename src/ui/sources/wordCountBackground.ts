import type { Moment } from "moment";
import type { ICalendarSource, IDayMetadata } from "../../calendar-ui/types";
import { getDailyNote, getWeeklyNote } from "obsidian-daily-notes-interface";
import { get } from "svelte/store";

import { dailyNotes, settings, weeklyNotes } from "../stores";
import WordCountStats from "../../wordCountStats";

// Default color mapping configuration
import { defaultRanges, heatmapLevel } from "../../colorRanges";

const DEFAULT_COLOR_MAPPING = defaultRanges();

export class WordCountBackgroundSource {
  private getWordCountStats: () => WordCountStats | null;

  constructor(wordCountStats: WordCountStats | (() => WordCountStats | null)) {
    this.getWordCountStats = typeof wordCountStats === "function"
      ? wordCountStats
      : () => wordCountStats;
  }

  private getColorMapping(): Array<{ min: number; max: number; opacity: number }> {
    const currentSettings = get(settings);
    return currentSettings?.wordCount?.heatmap?.colorRanges ?? DEFAULT_COLOR_MAPPING;
  }

  getDailyMetadata: (date: Moment) => Promise<IDayMetadata> = async (date: Moment) => {
    const wordCountStats = this.getWordCountStats();
    const currentSettings = get(settings);
    if (!wordCountStats || currentSettings.wordCount?.heatmap?.enabled === false) return {};
    const file = getDailyNote(date, get(dailyNotes));

    // Get word count for this date
    const dateString = date.format("YYYY-MM-DD"); // Match the format used in wordCountStats
    const wordCount = Math.max(0, wordCountStats.getWordCountForDate(dateString));
    const colorMapping = this.getColorMapping();

    // Check if we should ignore 0 word counts.
    // Logic update: If wordCount is 0, we treat it as "no data" (transparent), unless explicitly mapped otherwise.
    // However, the user complained about future dates (0 words) being grey. 
    // So we force level -1 if wordCount is 0.
    const level = heatmapLevel(wordCount, colorMapping);

    const classes = file ? ["has-note"] : [];

    const dataAttributes: Record<string, string> = {
      "data-heatmap-level": level !== -1 ? level.toString() : undefined
    };

    // Robustness: Inject inline style via dataAttributes to mimic the referenced project's approach.
    // We use the CSS variables we set up in view.ts to maintain reactivity to settings (opacity changes).
    if (level !== -1) {
      dataAttributes["style"] = `background-color: rgba(var(--calendar-word-count-color), var(--heatmap-opacity-${level})) !important;`;
    }

    return {
      classes,
      dataAttributes
    };
  };

  getWeeklyMetadata: (date: Moment) => Promise<IDayMetadata> = async (date: Moment) => {
    const file = getWeeklyNote(date, get(weeklyNotes));

    const classes = file ? ["has-note"] : [];

    // Weekly heatmap logic removed
    const dataAttributes: Record<string, string> = {};

    return {
      classes,
      dataAttributes
    };
  };
}

// Export a factory function to create the source with word count stats
export function createWordCountBackgroundSource(getStats: () => WordCountStats | null): ICalendarSource {
  const source = new WordCountBackgroundSource(getStats);

  return {
    getDailyMetadata: source.getDailyMetadata,
    getWeeklyMetadata: source.getWeeklyMetadata
  };
}
