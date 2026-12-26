import { confirmAction } from "./utils/settings/confirm";
import { observe } from "./utils/settings/lifecycle";
import { fieldsFor } from "./utils/settings/fields";
import { SettingsAccess } from "./utils/settings/access";
import { normalizePath, Platform } from "obsidian";
import { SearchableTab, SettingsTree } from "./searchable-settings";
import type { Fields } from "./searchable-settings";
import type { App } from "obsidian";
import type { IWeekStartOption } from "./calendar-ui/localization";
import { DEFAULT_WORDS_PER_DOT, DEFAULT_REFRESH_INTERVAL } from "src/constants";
import { t, getLanguage } from "./i18n";
import type { Language } from "./i18n";
import type { PeriodicConfig } from "src/periodic/types";
import { RangeModal } from "./ui/RangeModal";
import { defaultRanges } from "./colorRanges";

import type CalendarPlugin from "./main";
import { DEFAULT_FORMAT, DEFAULT_PERIODIC_CONFIG, DEFAULT_PERIODIC_TEMPLATE_PATH } from "./periodic/constants";

export interface TaskCalendarSettings {
  obsidianTag: string;
  caldavCategory: string;
  calendarName: string;
  serverUrl: string;
  username: string;
  passwordSecretId: string;
}

export interface TaskSyncSettings {
  enabled: boolean;
  calendar: TaskCalendarSettings;
  syncInterval: number;
  excludedPaths: string[];
  includeObsidianLink: boolean;
  showAutoSyncNotifications: boolean;
}

export function createDefaultTaskCalendarSettings(): TaskCalendarSettings {
  return {
    obsidianTag: "sync",
    caldavCategory: "sync",
    calendarName: "",
    serverUrl: "",
    username: "",
    passwordSecretId: ""
  };
}

export interface ISettings {
  installedVersion: string;
  localeOverride: string; // Moved to Top Level

  assistant: {
    enabled: boolean;
    widgetOrder: string[];
    flipClock: {
      enabled: boolean;
    };
    calendar: {
      enabled: boolean;
      weekStart: IWeekStartOption;
      shouldConfirmBeforeCreate: boolean;
    };
    weather: {
      enabled: boolean;
      warnings: boolean;
      tokenSecretId: string;
      hostSecretId: string;
      city: string;
      refreshInterval: number;
      dailyRefreshInterval: number;
    };
    tasks: TaskSyncSettings;
  };

  periodicNotes: {
    enabled: boolean;
    calendarLinkage: boolean;
    wordsPerDot: number;
    day: PeriodicConfig;
    week: PeriodicConfig;
    month: PeriodicConfig;
    quarter: PeriodicConfig;
    year: PeriodicConfig;
    timelineComplication: boolean;
  };

  wordCount: {
    enabled: boolean;
    statusBar: boolean;
    statsMdPath: string;
    shockThreshold: number;
    debounceDelay: number; // 防抖延迟时间（毫秒）
    autoSaveInterval: number; // 自动保存间隔（毫秒）
    ignoredFiles: string[]; // 忽略计数的文件/文件夹列表

    heatmap: {
      enabled: boolean;
      refreshInterval: number;
      colorRanges: Array<{ min: number; max: number; opacity: number }>;
    };
  };

  pomodoro: {
    enabled: boolean;
    work: number;
    shortBreak: number;
    longBreak: number;
    longBreakInterval: number;
    continuous: boolean;
    autoCycles: number;
    notification: {
      sound: boolean;
      system: boolean;
    };
  };

  media: {
    enabled: boolean;
    trustedExeHash?: string; // Hash of the locally compiled/verified exe
  };
}

export const defaultSettings: ISettings = {
  installedVersion: "1.0.0",
  localeOverride: "system-default",

  assistant: {
    enabled: true,
    widgetOrder: ["flipClock", "calendar", "tasks", "weather"],
    flipClock: {
      enabled: false
    },
    calendar: {
      enabled: true,
      weekStart: "locale",
      shouldConfirmBeforeCreate: true
    },
    weather: {
      enabled: false,
      warnings: false,
      tokenSecretId: "",
      hostSecretId: "",
      city: "",
      refreshInterval: 60,
      dailyRefreshInterval: 4
    },
    tasks: {
      enabled: false,
      calendar: createDefaultTaskCalendarSettings(),
      syncInterval: 5,
      excludedPaths: [],
      includeObsidianLink: false,
      showAutoSyncNotifications: false
    }
  },

  periodicNotes: {
    enabled: true,
    calendarLinkage: true,
    wordsPerDot: DEFAULT_WORDS_PER_DOT,
    day: { ...DEFAULT_PERIODIC_CONFIG, enabled: true },
    week: { ...DEFAULT_PERIODIC_CONFIG },
    month: { ...DEFAULT_PERIODIC_CONFIG },
    quarter: { ...DEFAULT_PERIODIC_CONFIG },
    year: { ...DEFAULT_PERIODIC_CONFIG },
    timelineComplication: true
  },

  wordCount: {
    enabled: true,
    statusBar: true,
    statsMdPath: "stats.md",
    shockThreshold: 1000,
    debounceDelay: 2000, // 防抖延迟时间（毫秒）
    autoSaveInterval: 30000, // 自动保存间隔（毫秒）
    ignoredFiles: [], // 忽略计数的文件/文件夹列表

    heatmap: {
      enabled: true,
      refreshInterval: DEFAULT_REFRESH_INTERVAL,
      colorRanges: defaultRanges()
    }
  },

  pomodoro: {
    enabled: true,
    work: 25,
    shortBreak: 5,
    longBreak: 15,
    longBreakInterval: 4,
    continuous: false,
    autoCycles: 0,
    notification: {
      sound: true,
      system: false
    }
  },

  media: {
    enabled: false,
    trustedExeHash: ""
  }
};

export class CalendarSettingsTab extends SearchableTab {
  private plugin: CalendarPlugin;
  private readonly access = new SettingsAccess(
    () => this.plugin.options,
    next => this.plugin.writeOptions(() => next),
    { immutable: true, isClosed: () => this.plugin.settingsWriter.isClosed() }
  );

  constructor(app: App, plugin: CalendarPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  protected defineSettings(): SettingsTree {
    const tree = new SettingsTree(
      (key) => t(key as Parameters<typeof t>[0]),
      (key) => t(key as Parameters<typeof t>[0], "en")
    );
    this.buildSections(tree);
    return tree;
  }
  private buildSections(root: SettingsTree): void {
    const lang = getLanguage();
    const { periodicNotes } = this.plugin.options;
    this.addLocaleOverrideSetting(
      root.group(root.items, "general"),
      lang
    );

    // 2. Assistant Panel
    this.addAssistantSettings(root, lang);

    // 2. Periodic Notes
    this.addSection(
      root,
      "settings-periodic-notes-section",
      () => this.plugin.options.periodicNotes.enabled,
      (enabled) =>
        this.plugin.writeOptions((old) => ({
          ...old,
          periodicNotes: { ...old.periodicNotes, enabled }
        })),
      (container) => {
        // Calendar Linkage
        this.addSection(
          container,
          "settings-calendar-linkage-title",
          () => this.plugin.options.periodicNotes.calendarLinkage,
          (val) =>
            this.plugin.writeOptions((old) => ({
              ...old,
              periodicNotes: { ...old.periodicNotes, calendarLinkage: val }
            })),
          (_contentEl) => {
            // No additional settings for calendar linkage
          }
        );

        // Periodic Note Configurations
        this.addSection(
          container,
          "settings-periodic-note-configs",
          () => true,
          null, // No state persistence - use internal state for collapsing
          (configsContainer) => {
            // Daily Notes
            this.addPeriodicNoteSetting(
              configsContainer,
              "day",
              "label-periodicity-daily",
              periodicNotes.day,
              lang
            );

            // Weekly Notes
            this.addPeriodicNoteSetting(
              configsContainer,
              "week",
              "label-periodicity-weekly",
              periodicNotes.week,
              lang
            );

            // Monthly Notes
            this.addPeriodicNoteSetting(
              configsContainer,
              "month",
              "label-periodicity-monthly",
              periodicNotes.month,
              lang
            );

            // Quarterly Notes
            this.addPeriodicNoteSetting(
              configsContainer,
              "quarter",
              "label-periodicity-quarterly",
              periodicNotes.quarter,
              lang
            );

            // Yearly Notes
            this.addPeriodicNoteSetting(
              configsContainer,
              "year",
              "label-periodicity-yearly",
              periodicNotes.year,
              lang
            );
          }
        );

        // Timeline Complication
        fieldsFor(container, this.access).field({
          name: "settings-timeline-title",
          desc: "settings-timeline-desc",
          control: { type: "toggle" },
          path: "periodicNotes.timelineComplication"
        });
      }
    );

    // 3. Word Count
    this.addSection(
      root,
      "settings-word-count-section-title",
      () => this.plugin.options.wordCount.enabled,
      (enabled) =>
        this.plugin.writeOptions((old) => ({
          ...old,
          wordCount: { ...old.wordCount, enabled }
        })),
      (container) => {
        // 3.1 Status Bar
        fieldsFor(container, this.access).field({
          name: "settings-word-count-status-bar-title",
          desc: "settings-word-count-status-bar-desc",
          control: { type: "toggle" },
          path: "wordCount.statusBar"
        });

        this.addWordCountStatsMdPathSetting(container, lang);
        this.addWordCountShockThresholdSetting(container, lang);
        this.addWordCountDebounceDelaySetting(container, lang);
        this.addWordCountAutoSaveIntervalSetting(container, lang);
        this.addWordCountIgnoredFilesSetting(container, lang);

        // 3.2 Heatmap
        this.addSection(
          container,
          "settings-word-count-bg-title",
          () => this.plugin.options.wordCount.heatmap.enabled,
          (val) =>
            this.plugin.writeOptions((old) => ({
              ...old,
              wordCount: {
                ...old.wordCount,
                heatmap: { ...old.wordCount.heatmap, enabled: val }
              }
            })),
          (contentEl) => {
            this.addWordCountColorRangeSettings(contentEl, lang);
            this.addHeatmapRefreshIntervalSetting(contentEl, lang);
          }
        );
      }
    );

    this.addMediaSettings(root, lang);
    this.addPomodoroSettings(root, lang);
  }

  private addAssistantSettings(root: SettingsTree, lang: Language): void {

    this.addSection(
      root,
      "settings-assistant-panel-title",
      () => this.plugin.options.assistant.enabled, // Master toggle
      (enabled) => {
        return this.plugin.writeOptions((old) => ({
          ...old,
          assistant: { ...old.assistant, enabled }
        }));
      },
      (container) => {
        // Add individual settings under Assistant Panel

        // Widget Order
        container.field(
          "settings-widget-order",
          "settings-widget-order-desc",
          { type: "textarea", rows: 3 },
          () => this.plugin.options.assistant.widgetOrder.join(", "),
          async (value) => {
            const newOrder = value
              .split(",")
              .map((s) => s.trim())
              .filter((s) => s.length > 0);
            await this.plugin.writeOptions((old) => ({
              ...old,
              assistant: {
                ...old.assistant,
                widgetOrder: newOrder
              }
            }));
          }
        );

        // Flip Clock
        this.addSection(
          container,
          "settings-show-flip-clock",
          () => this.plugin.options.assistant.flipClock.enabled,
          (value) => {
            return this.plugin.writeOptions((old) => ({
              ...old,
              assistant: {
                ...old.assistant,
                flipClock: {
                  ...old.assistant.flipClock,
                  enabled: value
                }
              }
            }));
          },
          (_contentEl) => {
            // No additional settings for Flip Clock currently, but placeholder for future expansion
          }
        );

        // Calendar View
        this.addSection(
          container,
          "settings-calendar-view-title",
          () => this.plugin.options.assistant.calendar.enabled,
          (value) => {
            return this.plugin.writeOptions((old) => ({
              ...old,
              assistant: {
                ...old.assistant,
                calendar: {
                  ...old.assistant.calendar,
                  enabled: value
                }
              }
            }));
          },
          (contentEl) => {
            this.addDotThresholdSetting(contentEl, lang);
            this.addWeekStartSetting(contentEl, lang);
            this.addConfirmCreateSetting(contentEl, lang);
          }
        );

        // Tasks
        this.addSection(
          container,
          "settings-tasks-title",
          () => this.plugin.options.assistant.tasks.enabled,
          (value) => {
            return this.plugin.writeOptions((old) => ({
              ...old,
              assistant: {
                ...old.assistant,
                tasks: {
                  ...old.assistant.tasks,
                  enabled: value
                }
              }
            }));
          },
          (contentEl) => {
            this.addTaskSyncSettings(contentEl, lang);
          }
        );

        // Weather
        this.addSection(
          container,
          "settings-weather-title",
          () => this.plugin.options.assistant.weather.enabled,
          (value) => {
            return this.plugin.writeOptions((old) => ({
              ...old,
              assistant: {
                ...old.assistant,
                weather: {
                  ...old.assistant.weather,
                  enabled: value
                }
              }
            }));
          },
          (contentEl) => {
            // City
            fieldsFor(contentEl, this.access).field({
              name: "settings-weather-city",
              desc: "settings-weather-city-desc",
              control: { type: "text", placeholder: "Beijing, Shanghai" },
              path: "assistant.weather.city"
            });

            fieldsFor(contentEl, this.access).field({
              name: "settings-weather-token",
              desc: "settings-weather-token-desc",
              control: { type: "secret" },
              path: "assistant.weather.tokenSecretId",
              fromStorage: value => value ?? ""
            });

            fieldsFor(contentEl, this.access).field({
              name: "settings-weather-host",
              desc: "settings-weather-host-desc",
              control: { type: "secret" },
              path: "assistant.weather.hostSecretId",
              fromStorage: value => value ?? ""
            });

            // Refresh Interval
            fieldsFor(contentEl, this.access).field({
              name: "settings-weather-interval",
              desc: "settings-weather-interval-desc",
              control: { type: "number", min: 1, step: 1 },
              validate: value => Number.isSafeInteger(value) && value >= 1,
              validationMessage: t("range-minimum").replace("{min}", "1"),
              path: "assistant.weather.refreshInterval"
            });

            // Daily Refresh Interval
            fieldsFor(contentEl, this.access).field({
              name: "settings-weather-daily-interval",
              desc: "settings-weather-daily-interval-desc",
              control: { type: "number", min: 1, step: 1 },
              validate: value => Number.isSafeInteger(value) && value >= 1,
              validationMessage: t("range-minimum").replace("{min}", "1"),
              path: "assistant.weather.dailyRefreshInterval"
            });

            // Warnings
            fieldsFor(contentEl, this.access).field({
              name: "settings-weather-warnings-enable",
              desc: "settings-weather-warnings-desc",
              control: { type: "toggle" },
              path: "assistant.weather.warnings"
            });
          }
        );
      }
    );
  }

  addDotThresholdSetting(container: Fields, _lang: Language): void {
    fieldsFor(container, this.access).field({
      name: "settings-words-per-dot",
      desc: "settings-words-per-dot-desc",
      control: { type: "number", placeholder: String(DEFAULT_WORDS_PER_DOT), min: 1, step: 1 },
      validate: value => Number.isSafeInteger(value) && value >= 1,
      validationMessage: t("range-minimum").replace("{min}", "1"),
      path: "periodicNotes.wordsPerDot"
    });
  }

  addWeekStartSetting(container: Fields, lang: Language): void {
    const { moment } = window;
    const localizedWeekdays = moment.weekdays();
    const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const localeWeekStartNum = window._bundledLocaleWeekSpec?.dow ?? (moment.localeData() as any)._week?.dow ?? 0;
    const localeWeekStart = moment.weekdays()[localeWeekStartNum];

    const options: Record<string, string> = {
      locale: t("settings-locale-default", lang).replace("{day}", localeWeekStart)
    };
    localizedWeekdays.forEach((day, i) => {
      options[weekdays[i]] = day;
    });
    fieldsFor(container, this.access).field({
      name: "settings-start-week",
      desc: "settings-start-week-desc",
      control: { type: "dropdown", options },
      path: "assistant.calendar.weekStart"
    });
  }

  addLocaleOverrideSetting(container: Fields, lang: Language): void {
    const sysLocale = navigator.language?.toLowerCase();

    const options: Record<string, string> = {
      "system-default": t("settings-locale-default", lang).replace("{day}", sysLocale)
    };
    window.moment.locales().forEach((locale) => {
      options[locale] = locale;
    });
    container.field(
      "settings-override-locale",
      "settings-override-locale-desc",
      { type: "dropdown", options },
      () => this.plugin.options.localeOverride,
      async (value) => {
        await this.plugin.writeOptions((old) => ({
          ...old,
          localeOverride: value
        }));
        window.moment.locale(value === "system-default" ? sysLocale : value);

        // Refresh to apply locale-based defaults (like Weather city placeholder)
        this.refreshSettings();
      }
    );
  }

  addConfirmCreateSetting(container: Fields, _lang: Language): void {
    fieldsFor(container, this.access).field({
      name: "settings-confirm-create",
      desc: "settings-confirm-create-desc",
      control: { type: "toggle" },
      path: "assistant.calendar.shouldConfirmBeforeCreate"
    });
  }

  addWordCountColorRangeSettings(container: Fields, lang: Language): void {
    const { colorRanges } = this.plugin.options.wordCount.heatmap;

    container.parent.push({
      type: "list",
      heading: t("settings-color-range", lang),
      items: colorRanges.map((range, index) => ({
        name: t("settings-color-range", lang) + " " + (index + 1),
        desc: t("settings-color-range-desc", lang)
          .replace("{min}", String(range.min))
          .replace("{max}", range.max === Infinity ? t("word-count-range-infinity", lang) : String(range.max))
          .replace("{opacity}", String(range.opacity)),
        aliases: ["opacity", "heatmap", "Color Range", "不透明度", "颜色范围"],
        action: () => {
          const current = this.plugin.options.wordCount.heatmap.colorRanges;
          new RangeModal(this.app, current, index, async draft => {
            await this.plugin.saveColorRanges(current, draft);
            if (!this.plugin.settingsWriter.isClosed()) this.refreshSettings();
          }).open();
        }
      }))
    });
    container.parent.push({
      name: t("settings-reset-ranges", lang),
      desc: t("settings-reset-ranges-desc", lang),
      render: row => {
        let busy = false;
        row.addButton(button => button.setButtonText(t("placeholder-reset", lang)).onClick(observe(async () => {
          if (busy) return;
          const before = this.plugin.options.wordCount.heatmap.colorRanges;
          busy = true;
          button.setDisabled(true);
          try {
            if (!await confirmAction(this.app, t("settings-reset-ranges", lang),
              t("settings-reset-ranges-desc", lang), t("placeholder-reset", lang),
              t("modal-cancel", lang), this.plugin.settingsWriter.signal)) return;
            await this.plugin.saveColorRanges(before, defaultRanges());
            if (!this.plugin.settingsWriter.isClosed()) this.refreshSettings();
          } finally {
            button.setDisabled(false);
            busy = false;
          }
        })));
      }
    });
  }

  addHeatmapRefreshIntervalSetting(container: Fields, _lang: Language): void {
    fieldsFor(container, this.access).field({
      name: "settings-heatmap-refresh-interval",
      desc: "settings-heatmap-refresh-interval-desc",
      control: { type: "number", placeholder: String(DEFAULT_REFRESH_INTERVAL), min: 100, step: 1 },
      validate: value => Number.isSafeInteger(value) && value >= 100,
      validationMessage: t("range-minimum").replace("{min}", "100"),
      path: "wordCount.heatmap.refreshInterval"
    });
  }

  addWordCountStatsMdPathSetting(container: Fields, _lang: Language): void {
    fieldsFor(container, this.access).field({
      name: "settings-word-count-stats-md-path",
      desc: "settings-word-count-stats-md-path-desc",
      control: { type: "file", placeholder: "stats.md", filter: file => file.extension.toLowerCase() === "md" },
      path: "wordCount.statsMdPath",
      toStorage: (value: string) => value.trim() ? normalizePath(value.trim()) : ""
    });
  }

  addWordCountShockThresholdSetting(container: Fields, lang: Language): void {
    fieldsFor(container, this.access).field({
      name: "settings-word-count-shock-threshold",
      desc: "settings-word-count-shock-threshold-desc",
      control: { type: "number", placeholder: "1000", min: -1, step: 1 },
      path: "wordCount.shockThreshold",
      validate: value => value === -1 || Number.isSafeInteger(value) && value > 0,
      validationMessage: t("settings-word-count-shock-threshold-desc", lang)
    });
  }

  addWordCountDebounceDelaySetting(container: Fields, _lang: Language): void {
    fieldsFor(container, this.access).field({
      name: "settings-word-count-debounce-delay",
      desc: "settings-word-count-debounce-delay-desc",
      control: { type: "number", placeholder: "2000", min: 0, step: 1 },
      validate: value => Number.isSafeInteger(value) && value >= 0,
      validationMessage: t("range-minimum").replace("{min}", "0"),
      path: "wordCount.debounceDelay"
    });
  }

  addWordCountAutoSaveIntervalSetting(container: Fields, _lang: Language): void {
    fieldsFor(container, this.access).field({
      name: "settings-word-count-auto-save-interval",
      desc: "settings-word-count-auto-save-interval-desc",
      control: { type: "number", placeholder: "30000", min: 1, step: 1 },
      validate: value => Number.isSafeInteger(value) && value >= 1,
      validationMessage: t("range-minimum").replace("{min}", "1"),
      path: "wordCount.autoSaveInterval"
    });
  }

  addWordCountIgnoredFilesSetting(container: Fields, _lang: Language): void {
    const placeholder = `Inbox/example.md    # Exact file match
Inbox/              # Folder prefix match (includes subfolders)
/^tmp-.*$/         # Regex (wrapped in / /)`;

    // Debounce helper - waits for user to stop typing before applying
    container.field(
      "settings-word-count-ignored-files",
      "settings-word-count-ignored-files-desc",
      { type: "textarea", placeholder, rows: 5 },
      () => this.plugin.options.wordCount.ignoredFiles?.join("\n") ?? "",
      async (value) => {
        const lines = value
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0);
        await this.plugin.writeOptions((old) => ({
          ...old,
          wordCount: {
            ...old.wordCount,
            ignoredFiles: lines
          }
        }));
      }
    );
  }

  private addTaskSyncSettings(container: Fields, lang: Language): void {
    const tasks = this.plugin.options.assistant.tasks;

    fieldsFor(container, this.access).field({
      name: "settings-tasks-sync-interval",
      desc: "settings-tasks-sync-interval-desc",
      control: { type: "number", placeholder: "5", min: 0, step: 1 },
      validate: value => Number.isSafeInteger(value) && value >= 0,
      validationMessage: t("range-minimum").replace("{min}", "0"),
      path: "assistant.tasks.syncInterval",
      toStorage: value => Math.max(0, Math.trunc(value) || 0)
    });

    this.addTaskExcludedPathsSetting(container, lang);

    fieldsFor(container, this.access).field({
      name: "settings-tasks-include-link",
      desc: "settings-tasks-include-link-desc",
      control: { type: "toggle" },
      path: "assistant.tasks.includeObsidianLink"
    });

    fieldsFor(container, this.access).field({
      name: "settings-tasks-auto-notices",
      desc: "settings-tasks-auto-notices-desc",
      control: { type: "toggle" },
      path: "assistant.tasks.showAutoSyncNotifications"
    });

    this.addTaskCalendarSettings(container, lang, tasks.calendar);
  }

  private addTaskCalendarSettings(container: Fields, lang: Language, calendar: TaskCalendarSettings): void {
    container = container.section("settings-tasks-calendar");

    this.addTaskCalendarTextSetting(
      container,
      "calendarName",
      "settings-tasks-calendar-name",
      "settings-tasks-calendar-name-desc",
      "Work"
    );
    this.addTaskCalendarTextSetting(
      container,
      "serverUrl",
      "settings-tasks-server-url",
      "settings-tasks-server-url-desc",
      "https://caldav.example.com"
    );
    this.addTaskCalendarTextSetting(container, "username", "settings-tasks-username", "", "username");
    this.addTaskPasswordSetting(container, lang, calendar);
    this.addTaskCalendarTextSetting(
      container,
      "obsidianTag",
      "settings-tasks-obsidian-tag",
      "settings-tasks-obsidian-tag-desc",
      "sync"
    );
    this.addTaskCalendarTextSetting(
      container,
      "caldavCategory",
      "settings-tasks-caldav-category",
      "settings-tasks-caldav-category-desc",
      "sync"
    );
  }

  private addTaskCalendarTextSetting(
    container: Fields,
    key: keyof Pick<
      TaskCalendarSettings,
      "calendarName" | "serverUrl" | "username" | "obsidianTag" | "caldavCategory"
    >,
    name: string,
    desc: string,
    placeholder: string
  ): void {
    fieldsFor(container, this.access).field({
      name, desc: desc || undefined, control: { type: "text", placeholder },
      path: `assistant.tasks.calendar.${key}` as const
    });
  }

  private addTaskPasswordSetting(container: Fields, _lang: Language, calendar: TaskCalendarSettings): void {
    container.field("settings-tasks-password", "settings-tasks-password-desc", { type: "secret" },
      () => calendar.passwordSecretId || "", value => this.updateTaskCalendar({ passwordSecretId: value }));
  }

  private addTaskExcludedPathsSetting(container: Fields, _lang: Language): void {
    const placeholder = `Inbox/example.md    # Exact file match
Inbox/              # Folder prefix match (includes subfolders)
/^tmp-.*$/         # Regex (wrapped in / /)`;
    container.field(
      "settings-tasks-excluded-paths",
      "settings-tasks-excluded-paths-desc",
      { type: "textarea", placeholder, rows: 5 },
      () => this.plugin.options.assistant.tasks.excludedPaths?.join("\n") ?? "",
      async (value) => {
        const excludedPaths = value
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0);
        await this.plugin.writeOptions((old) => ({
          ...old,
          assistant: {
            ...old.assistant,
            tasks: { ...old.assistant.tasks, excludedPaths }
          }
        }));
      }
    );
  }

  private updateTaskCalendar(patch: Partial<TaskCalendarSettings>): Promise<void> {
    return this.plugin.writeOptions((old) => ({
      ...old,
      assistant: {
        ...old.assistant,
        tasks: {
          ...old.assistant.tasks,
          calendar: { ...old.assistant.tasks.calendar, ...patch }
        }
      }
    }));
  }

  addMediaSettings(root: SettingsTree, lang: Language): void {
    const isWin = Platform.isWin;
    const title = "media-control-title";

    this.addSection(
      root,
      title,
      () => this.plugin.options.media.enabled,
      (val) => {
        return this.plugin.writeOptions((old) => ({
          ...old,
          media: { ...old.media, enabled: val }
        }));
      },
      isWin
        ? null
        : (contentEl) => {
            contentEl.items.push({ name: t("settings-media-windows-only", lang) });
          }
    );
  }

  addPomodoroSettings(root: SettingsTree, _lang: Language): void {
    const title = "pomo-title";

    this.addSection(
      root,
      title,
      () => this.plugin.options.pomodoro.enabled,
      (enabled) =>
        this.plugin.writeOptions((old) => ({
          ...old,
          pomodoro: { ...old.pomodoro, enabled }
        })),
      (container) => {
        // Time Settings (sub-collapsible section with expand/collapse toggle)
        this.addSection(
          container,
          "settings-pomo-time-settings",
          () => true,
          null, // No state change
          (timeContentEl) => {
            fieldsFor(timeContentEl, this.access).field({
              name: "settings-pomo-work",
              desc: "settings-pomo-work-desc",
              control: { type: "number", min: 1, step: 1 },
              validate: value => Number.isSafeInteger(value) && value >= 1,
              validationMessage: t("range-minimum").replace("{min}", "1"),
              path: "pomodoro.work"
            });

            fieldsFor(timeContentEl, this.access).field({
              name: "settings-pomo-short-break",
              desc: "settings-pomo-short-break-desc",
              control: { type: "number", min: 1, step: 1 },
              validate: value => Number.isSafeInteger(value) && value >= 1,
              validationMessage: t("range-minimum").replace("{min}", "1"),
              path: "pomodoro.shortBreak"
            });

            fieldsFor(timeContentEl, this.access).field({
              name: "settings-pomo-long-break",
              desc: "settings-pomo-long-break-desc",
              control: { type: "number", min: 1, step: 1 },
              validate: value => Number.isSafeInteger(value) && value >= 1,
              validationMessage: t("range-minimum").replace("{min}", "1"),
              path: "pomodoro.longBreak"
            });

            fieldsFor(timeContentEl, this.access).field({
              name: "settings-pomo-long-break-interval",
              desc: "settings-pomo-long-break-interval-desc",
              control: { type: "number", min: 1, step: 1 },
              validate: value => Number.isSafeInteger(value) && value >= 1,
              validationMessage: t("range-minimum").replace("{min}", "1"),
              path: "pomodoro.longBreakInterval"
            });

            fieldsFor(timeContentEl, this.access).field({
              name: "settings-pomo-auto-cycles",
              desc: "settings-pomo-auto-cycles-desc",
              control: { type: "number", min: 0, step: 1 },
              validate: value => Number.isSafeInteger(value) && value >= 0,
              validationMessage: t("range-minimum").replace("{min}", "0"),
              path: "pomodoro.autoCycles"
            });

            fieldsFor(timeContentEl, this.access).field({
              name: "settings-pomo-continuous",
              desc: "settings-pomo-continuous-desc",
              control: { type: "toggle" },
              path: "pomodoro.continuous"
            });
          }
        );

        // Notification Settings (sub-collapsible section with expand/collapse toggle)
        this.addSection(
          container,
          "settings-notification-settings",
          () => true,
          null, // No state change
          (notificationContentEl) => {
            fieldsFor(notificationContentEl, this.access).field({
              name: "settings-notification-sound",
              desc: "settings-notification-sound-desc",
              control: { type: "toggle" },
              path: "pomodoro.notification.sound"
            });

            fieldsFor(notificationContentEl, this.access).field({
              name: "settings-use-system-notification",
              desc: "settings-use-system-notification-desc",
              control: { type: "toggle" },
              path: "pomodoro.notification.system"
            });
          }
        );
      }
    );
  }

  private addPeriodicNoteSetting(
    container: Fields,
    granularity: "day" | "week" | "month" | "quarter" | "year",
    label: Parameters<typeof t>[0],
    _config: PeriodicConfig,
    _lang: Language
  ): void {
    this.addSection(
      container,
      label,
      () => this.plugin.options.periodicNotes[granularity].enabled,
      (enabled) => {
        return this.plugin.writeOptions((old) => ({
          ...old,
          periodicNotes: {
            ...old.periodicNotes,
            [granularity]: { ...old.periodicNotes[granularity], enabled }
          }
        }));
      },
      (contentEl) => {
        contentEl.custom("settings-periodic-format", "settings-periodic-format-desc", row => {
          row.addMomentFormat(format => format.setDefaultFormat(DEFAULT_FORMAT[granularity])
            .setSampleEl(row.descEl.createDiv())
            .setValue(this.plugin.options.periodicNotes[granularity].format || "")
            .onChange(observe(async value => {
              await this.plugin.writeOptions(old => ({
                periodicNotes: {
                  ...old.periodicNotes,
                  [granularity]: { ...old.periodicNotes[granularity], format: value }
                }
              }));
            })));
        });
        const normalize = (value: string) => value.trim() ? normalizePath(value.trim()) : "";
        fieldsFor(contentEl, this.access).field({
          name: "settings-periodic-folder",
          desc: "settings-periodic-folder-desc",
          control: { type: "folder", placeholder: "Daily/" },
          path: `periodicNotes.${granularity}.folder` as const,
          toStorage: normalize
        });
        fieldsFor(contentEl, this.access).field({
          name: "template-title-" + granularity,
          desc: "settings-common-template-desc",
          control: { type: "file", placeholder: DEFAULT_PERIODIC_TEMPLATE_PATH[granularity],
            filter: file => file.extension.toLowerCase() === "md" },
          path: `periodicNotes.${granularity}.templatePath` as const,
          fromStorage: value => value ?? "",
          toStorage: normalize
        });

        // Open at Startup
        fieldsFor(contentEl, this.access).field({
          name: "settings-periodic-open-at-startup",
          desc: "settings-periodic-open-at-startup-desc",
          control: { type: "toggle" },
          path: `periodicNotes.${granularity}.openAtStartup` as const
        });
      }
    );
  }

  private addSection(
    parent: SettingsTree | Fields,
    key: Parameters<typeof t>[0],

    readEnabled: () => boolean,
    onToggle: ((enabled: boolean) => Promise<void>) | null,
    contentBuilder: ((container: Fields) => void) | null
  ): void {
    const enabled = readEnabled();
    const group = "page" in parent ? parent.group(parent.page(key), key) : parent.section(key, !onToggle);
    if (onToggle) {
      const aliases: Record<string, string[]> = {
        "settings-assistant-panel-title": [
          t("settings-tasks-title"),
          t("settings-weather-title"),
          "CalDAV",
          "weather",
          "calendar"
        ],
        "settings-tasks-title": ["CalDAV", t("settings-tasks-calendar-name")],
        "settings-word-count-section-title": ["heatmap", t("settings-word-count-bg-title")],
        "settings-weather-title": ["QWeather", t("settings-weather-token")],
        "settings-periodic-notes-section": ["daily", t("settings-periodic-folder")],
        "pomo-title": ["pomodoro", t("settings-notification-settings")]
      };
      group.field(
        key,
        undefined,
        { type: "toggle" },
        readEnabled,
        async (value) => {
          await onToggle(value);
          this.refreshSettings();
        },
        aliases[key]
      );
    }
    if (!onToggle || enabled) contentBuilder?.(group);
  }
}
