import { createSettingsList } from "./settings-list";
import * as obsidian from "obsidian";
import { Setting, Platform, Notice } from "obsidian";
import { SearchableTab, SettingsTree } from "./searchable-settings";
import { rows, type Target } from "./setting-rows";
import type { App } from "obsidian";
import type { IWeekStartOption } from "./calendar-ui/localization";
import { DEFAULT_WORDS_PER_DOT, DEFAULT_REFRESH_INTERVAL } from "src/constants";
import { t, getLanguage } from "./i18n";
import type { Language } from "./i18n";
import type { PeriodicConfig } from "src/periodic/types";
import { FileSuggest } from "src/periodic/ui/file-suggest";

import type CalendarPlugin from "./main";
import { DEFAULT_PERIODIC_CONFIG, DEFAULT_PERIODIC_TEMPLATE_PATH } from "./periodic/constants";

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
      colorRanges: [
        { min: 0, max: 149, opacity: 0.44 },
        { min: 150, max: 399, opacity: 0.6 },
        { min: 400, max: 749, opacity: 0.76 },
        { min: 750, max: 1499, opacity: 0.92 },
        { min: 1500, max: Infinity, opacity: 1 }
      ]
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
  display(): void {
    this.containerEl.empty();
    this.containerEl.addClass("work-assistant-settings");
    this.buildSections(this.containerEl);
  }
  private buildSections(root: SettingsTree | HTMLElement): void {
    const lang = getLanguage();
    const { periodicNotes, wordCount } = this.plugin.options;
    this.addLocaleOverrideSetting(
      "page" in root ? root.group(root.items, "general") : createSettingsList(root),
      lang
    );

    // 2. Assistant Panel
    this.addAssistantSettings(root, lang);

    // 2. Periodic Notes
    this.addCollapsibleSection(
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
        this.addCollapsibleSection(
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
          },
          false // Default closed
        );

        // Periodic Note Configurations
        this.addCollapsibleSection(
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
          },
          false, // Default closed
          true // Show toggle for collapsing/expanding
        );

        // Timeline Complication
        rows(container).field(
          "settings-timeline-title",
          "settings-timeline-desc",
          { type: "toggle" },
          () => this.plugin.options.periodicNotes.timelineComplication,
          async (value) => {
            await this.plugin.writeOptions((old) => ({
              ...old,
              periodicNotes: { ...old.periodicNotes, timelineComplication: value }
            }));
          }
        );
      }
    );

    // 3. Word Count
    this.addCollapsibleSection(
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
        this.addSubToggle(
          container,
          "settings-word-count-status-bar-title",
          "settings-word-count-status-bar-desc",
          wordCount.statusBar,
          true,
          (val) =>
            this.plugin.writeOptions((old) => ({
              ...old,
              wordCount: { ...old.wordCount, statusBar: val }
            }))
        );

        this.addWordCountStatsMdPathSetting(container, lang);
        this.addWordCountShockThresholdSetting(container, lang);
        this.addWordCountDebounceDelaySetting(container, lang);
        this.addWordCountAutoSaveIntervalSetting(container, lang);
        this.addWordCountIgnoredFilesSetting(container, lang);

        // 3.2 Heatmap
        this.addCollapsibleSection(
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
          },
          false // Default closed
        );
      }
    );

    this.addMediaSettings(root, lang);
    this.addPomodoroSettings(root, lang);
  }

  // Helper for sub-toggles
  private addSubToggle(
    container: Target,
    name: string,
    desc: string,
    _value: boolean,
    _enabled: boolean,
    onChange: (value: boolean) => void
  ): void {
    rows(container).field(name, desc, { type: "toggle" }, () => this.plugin.options.wordCount.statusBar, onChange);
  }

  private addAssistantSettings(root: SettingsTree | HTMLElement, lang: Language): void {
    const { assistant } = this.plugin.options;

    this.addCollapsibleSection(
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
        rows(container).field(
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
        this.addCollapsibleSection(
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
          },
          false // Default closed
        );

        // Calendar View
        this.addCollapsibleSection(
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
          },
          false // 默认收起
        );

        // Tasks
        this.addCollapsibleSection(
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
          },
          false
        );

        // Weather
        this.addCollapsibleSection(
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
            rows(contentEl).field(
              "settings-weather-city",
              "settings-weather-city-desc",
              { type: "text", placeholder: "Beijing, Shanghai" },
              () => this.plugin.options.assistant.weather.city,
              async (value) => {
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  assistant: {
                    ...old.assistant,
                    weather: { ...old.assistant.weather, city: value }
                  }
                }));
              }
            );

            // Token Secret
            rows(contentEl).custom("settings-weather-token", "settings-weather-token-desc", (tokenSetting) => {
              const SecretComponent = (obsidian as any).SecretComponent;
              if (SecretComponent && this.app.secretStorage) {
                const sc = new SecretComponent(this.app, tokenSetting.controlEl);
                sc.setValue(this.plugin.options.assistant.weather.tokenSecretId || "");
                sc.onChange(async (value: string) => {
                  await this.plugin.writeOptions((old) => ({
                    ...old,
                    assistant: { ...old.assistant, weather: { ...old.assistant.weather, tokenSecretId: value } }
                  }));
                });
              } else {
                tokenSetting.addText((text) => {
                  text.inputEl.type = "password";
                  text.setValue(this.plugin.options.assistant.weather.tokenSecretId || "");
                  text.onChange(async (value) => {
                    return this.plugin.writeOptions((old) => ({
                      ...old,
                      assistant: { ...old.assistant, weather: { ...old.assistant.weather, tokenSecretId: value } }
                    }));
                  });
                });
              }
            });

            // Host Secret
            rows(contentEl).custom("settings-weather-host", "settings-weather-host-desc", (hostSetting) => {
              const SecretComponent = (obsidian as any).SecretComponent;
              if (SecretComponent && this.app.secretStorage) {
                const sc = new SecretComponent(this.app, hostSetting.controlEl);
                sc.setValue(this.plugin.options.assistant.weather.hostSecretId || "");
                sc.onChange(async (value: string) => {
                  await this.plugin.writeOptions((old) => ({
                    ...old,
                    assistant: { ...old.assistant, weather: { ...old.assistant.weather, hostSecretId: value } }
                  }));
                });
              } else {
                hostSetting.addText((text) => {
                  text.setPlaceholder("e.g. abc-123.qweatherapi.com");
                  text.setValue(this.plugin.options.assistant.weather.hostSecretId || "");
                  text.onChange(async (value) => {
                    return this.plugin.writeOptions((old) => ({
                      ...old,
                      assistant: { ...old.assistant, weather: { ...old.assistant.weather, hostSecretId: value } }
                    }));
                  });
                });
              }
            });

            // Refresh Interval
            rows(contentEl).field(
              "settings-weather-interval",
              "settings-weather-interval-desc",
              { type: "number", min: 1 },
              () => this.plugin.options.assistant.weather.refreshInterval,
              async (value) => {
                const num = value;
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  assistant: {
                    ...old.assistant,
                    weather: { ...old.assistant.weather, refreshInterval: num }
                  }
                }));
              }
            );

            // Daily Refresh Interval
            rows(contentEl).field(
              "settings-weather-daily-interval",
              "settings-weather-daily-interval-desc",
              { type: "number", min: 1 },
              () => this.plugin.options.assistant.weather.dailyRefreshInterval,
              async (value) => {
                const num = value;
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  assistant: {
                    ...old.assistant,
                    weather: { ...old.assistant.weather, dailyRefreshInterval: num }
                  }
                }));
              }
            );

            // Warnings
            rows(contentEl).field(
              "settings-weather-warnings-enable",
              "settings-weather-warnings-desc",
              { type: "toggle" },
              () => this.plugin.options.assistant.weather.warnings,
              async (value) => {
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  assistant: {
                    ...old.assistant,
                    weather: { ...old.assistant.weather, warnings: value }
                  }
                }));
              }
            );
          },
          false // 默认收起
        );
      }
    );
  }

  addDotThresholdSetting(container: Target, _lang: Language): void {
    rows(container).field(
      "settings-words-per-dot",
      "settings-words-per-dot-desc",
      { type: "number", placeholder: String(DEFAULT_WORDS_PER_DOT), min: 1 },
      () => this.plugin.options.periodicNotes.wordsPerDot,
      async (value) => {
        const num = value;
        await this.plugin.writeOptions((old) => ({
          ...old,
          periodicNotes: { ...old.periodicNotes, wordsPerDot: num }
        }));
      }
    );
  }

  addWeekStartSetting(container: Target, lang: Language): void {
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
    rows(container).field(
      "settings-start-week",
      "settings-start-week-desc",
      { type: "dropdown", options },
      () => this.plugin.options.assistant.calendar.weekStart,
      async (value) => {
        await this.plugin.writeOptions((old) => ({
          ...old,
          assistant: {
            ...old.assistant,
            calendar: { ...old.assistant.calendar, weekStart: value as IWeekStartOption }
          }
        }));
      }
    );
  }

  addLocaleOverrideSetting(container: Target, lang: Language): void {
    const sysLocale = navigator.language?.toLowerCase();

    const options: Record<string, string> = {
      "system-default": t("settings-locale-default", lang).replace("{day}", sysLocale)
    };
    window.moment.locales().forEach((locale) => {
      options[locale] = locale;
    });
    rows(container).field(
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

  addConfirmCreateSetting(container: Target, _lang: Language): void {
    rows(container).field(
      "settings-confirm-create",
      "settings-confirm-create-desc",
      { type: "toggle" },
      () => this.plugin.options.assistant.calendar.shouldConfirmBeforeCreate,
      async (value) => {
        await this.plugin.writeOptions((old) => ({
          ...old,
          assistant: {
            ...old.assistant,
            calendar: { ...old.assistant.calendar, shouldConfirmBeforeCreate: value }
          }
        }));
      }
    );
  }

  addWordCountColorRangeSettings(container: Target, lang: Language): void {
    const { colorRanges } = this.plugin.options.wordCount.heatmap;

    colorRanges.forEach((_range, index) => {
      const draw = (setting: Setting) => {
        const range = this.plugin.options.wordCount.heatmap.colorRanges[index];
        setting.setName(`${t("settings-color-range", lang)} ${index + 1}`).setDesc(
          t("settings-color-range-desc", lang)
            .replace("{min}", range.min.toString())
            .replace("{max}", range.max === Infinity ? t("word-count-range-infinity", lang) : range.max.toString())
            .replace("{opacity}", range.opacity.toString())
        );

        const inputsContainer = setting.controlEl.createDiv();
        inputsContainer.style.display = "flex";
        inputsContainer.style.gap = "10px";
        inputsContainer.style.marginBottom = "10px";
        inputsContainer.style.marginTop = "5px";

        const minInput = inputsContainer.createEl("input", {
          type: "number",
          placeholder: t("placeholder-min-value", lang)
        });
        minInput.style.width = "80px";
        minInput.value = String(range.min);

        if (index === 0) {
          minInput.disabled = true;
          minInput.value = "0";
        }

        minInput.addEventListener("change", (e: Event) => {
          const target = e.target as HTMLInputElement;
          // Deep copy ranges
          const newRanges = this.plugin.options.wordCount.heatmap.colorRanges.map((entry) => ({ ...entry }));
          newRanges[index].min = Number(target.value);
          this.plugin.writeOptions((old) => ({
            ...old,
            wordCount: {
              ...old.wordCount,
              heatmap: { ...old.wordCount.heatmap, colorRanges: newRanges }
            }
          }));
        });

        const maxInput = inputsContainer.createEl("input", {
          type: range.max === Infinity ? "text" : "number",
          placeholder: t("placeholder-max-value", lang)
        });
        maxInput.style.width = "80px";

        if (index === colorRanges.length - 1) {
          maxInput.type = "text";
          maxInput.value = t("word-count-range-infinity", lang);
          maxInput.disabled = true;
        } else {
          maxInput.value = range.max === Infinity ? "" : String(range.max);
        }

        maxInput.addEventListener("change", (e) => {
          const target = e.target as HTMLInputElement;
          const newRanges = this.plugin.options.wordCount.heatmap.colorRanges.map((entry) => ({ ...entry }));
          newRanges[index].max = target.value === "" ? Infinity : Number(target.value);
          this.plugin.writeOptions((old) => ({
            ...old,
            wordCount: {
              ...old.wordCount,
              heatmap: { ...old.wordCount.heatmap, colorRanges: newRanges }
            }
          }));
        });

        const opacityInput = inputsContainer.createEl("input", {
          type: "number",
          placeholder: t("placeholder-opacity", lang)
        });
        opacityInput.setAttr("step", "0.01");
        opacityInput.style.width = "80px";
        opacityInput.value = String(range.opacity);
        opacityInput.addEventListener("change", (e) => {
          const target = e.target as HTMLInputElement;
          const newRanges = this.plugin.options.wordCount.heatmap.colorRanges.map((entry) => ({ ...entry }));
          newRanges[index].opacity = Number(target.value);
          this.plugin.writeOptions((old) => ({
            ...old,
            wordCount: {
              ...old.wordCount,
              heatmap: { ...old.wordCount.heatmap, colorRanges: newRanges }
            }
          }));
        });
      };
      if ("field" in container)
        container.indexed("settings-color-range", index, draw, [
          t("placeholder-min-value", lang),
          t("placeholder-max-value", lang),
          t("placeholder-opacity", lang),
          "opacity"
        ]);
      else draw(new Setting(container));
    });

    // Reset button
    rows(container).custom("settings-reset-ranges", "settings-reset-ranges-desc", (row) => {
      row.addButton((button) => {
        button.setButtonText(t("placeholder-reset", lang));
        button.onClick(async () => {
          const defaultRanges = [
            { min: 0, max: 149, opacity: 0.44 },
            { min: 150, max: 399, opacity: 0.6 },
            { min: 400, max: 749, opacity: 0.76 },
            { min: 750, max: 1499, opacity: 0.92 },
            { min: 1500, max: Infinity, opacity: 1 }
          ];
          this.plugin.writeOptions((old) => ({
            ...old,
            wordCount: {
              ...old.wordCount,
              heatmap: { ...old.wordCount.heatmap, colorRanges: defaultRanges }
            }
          }));
          this.refreshSettings();
        });
      });
    });
  }

  addHeatmapRefreshIntervalSetting(container: Target, _lang: Language): void {
    rows(container).field(
      "settings-heatmap-refresh-interval",
      "settings-heatmap-refresh-interval-desc",
      { type: "number", placeholder: String(DEFAULT_REFRESH_INTERVAL), min: 100 },
      () => this.plugin.options.wordCount.heatmap.refreshInterval,
      async (value) => {
        const num = value;
        await this.plugin.writeOptions((old) => ({
          ...old,
          wordCount: {
            ...old.wordCount,
            heatmap: { ...old.wordCount.heatmap, refreshInterval: num }
          }
        }));
      }
    );
  }

  addWordCountStatsMdPathSetting(container: Target, _lang: Language): void {
    rows(container).field(
      "settings-word-count-stats-md-path",
      "settings-word-count-stats-md-path-desc",
      { type: "text", placeholder: "stats.md" },
      () => this.plugin.options.wordCount.statsMdPath,
      async (value) => {
        await this.plugin.writeOptions((old) => ({ wordCount: { ...old.wordCount, statsMdPath: value.trim() } }));
      }
    );
  }

  addWordCountShockThresholdSetting(container: Target, lang: Language): void {
    rows(container).field(
      "settings-word-count-shock-threshold",
      "settings-word-count-shock-threshold-desc",
      { type: "number", placeholder: "1000" },
      () => this.plugin.options.wordCount.shockThreshold,
      async (value) => {
        const parsed = value;
        const valid = Number.isInteger(parsed) && (parsed === -1 || parsed > 0);
        if (!valid) {
          new Notice(
            lang === "zh-cn"
              ? `大变化阈值必须为 -1（禁用）或正整数，已回退为默认值 ${defaultSettings.wordCount.shockThreshold}`
              : `Shock threshold must be -1 (disable) or a positive integer. Reverted to default: ${defaultSettings.wordCount.shockThreshold}`
          );
        }
        await this.plugin.writeOptions((old) => ({
          wordCount: {
            ...old.wordCount,
            shockThreshold: valid ? parsed : defaultSettings.wordCount.shockThreshold
          }
        }));
      }
    );
  }

  addWordCountDebounceDelaySetting(container: Target, _lang: Language): void {
    rows(container).field(
      "settings-word-count-debounce-delay",
      "settings-word-count-debounce-delay-desc",
      { type: "number", placeholder: "2000" },
      () => this.plugin.options.wordCount.debounceDelay,
      async (value) => {
        const num = value;
        await this.plugin.writeOptions((old) => ({
          ...old,
          wordCount: {
            ...old.wordCount,
            debounceDelay: num
          }
        }));
      }
    );
  }

  addWordCountAutoSaveIntervalSetting(container: Target, _lang: Language): void {
    rows(container).field(
      "settings-word-count-auto-save-interval",
      "settings-word-count-auto-save-interval-desc",
      { type: "number", placeholder: "30000" },
      () => this.plugin.options.wordCount.autoSaveInterval,
      async (value) => {
        const num = value;
        await this.plugin.writeOptions((old) => ({
          ...old,
          wordCount: {
            ...old.wordCount,
            autoSaveInterval: num
          }
        }));
      }
    );
  }

  addWordCountIgnoredFilesSetting(container: Target, _lang: Language): void {
    const placeholder = `Inbox/example.md    # Exact file match
Inbox/              # Folder prefix match (includes subfolders)
/^tmp-.*$/         # Regex (wrapped in / /)`;

    // Debounce helper - waits for user to stop typing before applying
    rows(container).field(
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

  private addTaskSyncSettings(container: Target, lang: Language): void {
    const tasks = this.plugin.options.assistant.tasks;

    rows(container).field(
      "settings-tasks-sync-interval",
      "settings-tasks-sync-interval-desc",
      { type: "number", placeholder: "5" },
      () => this.plugin.options.assistant.tasks.syncInterval,
      async (value) => {
        const syncInterval = Math.max(0, Math.trunc(value) || 0);
        await this.plugin.writeOptions((old) => ({
          ...old,
          assistant: {
            ...old.assistant,
            tasks: { ...old.assistant.tasks, syncInterval }
          }
        }));
      }
    );

    this.addTaskExcludedPathsSetting(container, lang);

    rows(container).field(
      "settings-tasks-include-link",
      "settings-tasks-include-link-desc",
      { type: "toggle" },
      () => this.plugin.options.assistant.tasks.includeObsidianLink,
      async (value) => {
        await this.plugin.writeOptions((old) => ({
          ...old,
          assistant: {
            ...old.assistant,
            tasks: { ...old.assistant.tasks, includeObsidianLink: value }
          }
        }));
      }
    );

    rows(container).field(
      "settings-tasks-auto-notices",
      "settings-tasks-auto-notices-desc",
      { type: "toggle" },
      () => this.plugin.options.assistant.tasks.showAutoSyncNotifications,
      async (value) => {
        await this.plugin.writeOptions((old) => ({
          ...old,
          assistant: {
            ...old.assistant,
            tasks: { ...old.assistant.tasks, showAutoSyncNotifications: value }
          }
        }));
      }
    );

    this.addTaskCalendarSettings(container, lang, tasks.calendar);
  }

  private addTaskCalendarSettings(container: Target, lang: Language, calendar: TaskCalendarSettings): void {
    if ("field" in container) container = container.section("settings-tasks-calendar");
    else
      rows(container).custom("settings-tasks-calendar", undefined, (row) => {
        row.setHeading();
      });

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
    container: Target,
    key: keyof Pick<
      TaskCalendarSettings,
      "calendarName" | "serverUrl" | "username" | "obsidianTag" | "caldavCategory"
    >,
    name: string,
    desc: string,
    placeholder: string
  ): void {
    rows(container).field(
      name,
      desc || undefined,
      { type: "text", placeholder },
      () => this.plugin.options.assistant.tasks.calendar?.[key] ?? "",
      (value) => this.updateTaskCalendar({ [key]: value })
    );
  }

  private addTaskPasswordSetting(container: Target, lang: Language, calendar: TaskCalendarSettings): void {
    rows(container).custom("settings-tasks-password", "settings-tasks-password-desc", (passwordSetting) => {
      const SecretComponent = (obsidian as any).SecretComponent;
      if (SecretComponent && this.app.secretStorage) {
        const sc = new SecretComponent(this.app, passwordSetting.controlEl);
        sc.setValue(calendar.passwordSecretId || "");
        sc.onChange(async (value: string) => {
          await this.updateTaskCalendar({ passwordSecretId: value });
        });
      } else {
        passwordSetting.controlEl.createDiv({
          cls: "setting-item-description",
          text: t("settings-tasks-secret-unavailable", lang)
        });
      }
    });
  }

  private addTaskExcludedPathsSetting(container: Target, _lang: Language): void {
    const placeholder = `Inbox/example.md    # Exact file match
Inbox/              # Folder prefix match (includes subfolders)
/^tmp-.*$/         # Regex (wrapped in / /)`;
    rows(container).field(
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

  addMediaSettings(root: SettingsTree | HTMLElement, lang: Language): void {
    const isWin = Platform.isWin;
    const title = "media-control-title";
    const { enabled } = this.plugin.options.media;

    this.addCollapsibleSection(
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
            if ("field" in contentEl) contentEl.custom("settings-media-windows-only", undefined, () => undefined);
            else
              contentEl.createDiv({
                text: t("settings-media-windows-only", lang),
                cls: "setting-item-description"
              });
          }
    );
  }

  addPomodoroSettings(root: SettingsTree | HTMLElement, _lang: Language): void {
    const title = "pomo-title";
    const pomo = this.plugin.options.pomodoro;

    this.addCollapsibleSection(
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
        this.addCollapsibleSection(
          container,
          "settings-pomo-time-settings",
          () => true,
          null, // No state change
          (timeContentEl) => {
            rows(timeContentEl).field(
              "settings-pomo-work",
              "settings-pomo-work-desc",
              { type: "number", min: 1 },
              () => this.plugin.options.pomodoro.work,
              async (value) => {
                const num = value;
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: { ...old.pomodoro, work: num }
                }));
              }
            );

            rows(timeContentEl).field(
              "settings-pomo-short-break",
              "settings-pomo-short-break-desc",
              { type: "number", min: 1 },
              () => this.plugin.options.pomodoro.shortBreak,
              async (value) => {
                const num = value;
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: { ...old.pomodoro, shortBreak: num }
                }));
              }
            );

            rows(timeContentEl).field(
              "settings-pomo-long-break",
              "settings-pomo-long-break-desc",
              { type: "number", min: 1 },
              () => this.plugin.options.pomodoro.longBreak,
              async (value) => {
                const num = value;
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: { ...old.pomodoro, longBreak: num }
                }));
              }
            );

            rows(timeContentEl).field(
              "settings-pomo-long-break-interval",
              "settings-pomo-long-break-interval-desc",
              { type: "number", min: 1 },
              () => this.plugin.options.pomodoro.longBreakInterval,
              async (value) => {
                const num = value;
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: { ...old.pomodoro, longBreakInterval: num }
                }));
              }
            );

            rows(timeContentEl).field(
              "settings-pomo-auto-cycles",
              "settings-pomo-auto-cycles-desc",
              { type: "number", min: 0 },
              () => this.plugin.options.pomodoro.autoCycles,
              async (value) => {
                const num = value;
                await this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: { ...old.pomodoro, autoCycles: num }
                }));
              }
            );

            rows(timeContentEl).field(
              "settings-pomo-continuous",
              "settings-pomo-continuous-desc",
              { type: "toggle" },
              () => this.plugin.options.pomodoro.continuous,
              (val) =>
                this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: { ...old.pomodoro, continuous: val }
                }))
            );
          },
          false, // Default closed
          true // Show toggle for collapsing/expanding
        );

        // Notification Settings (sub-collapsible section with expand/collapse toggle)
        this.addCollapsibleSection(
          container,
          "settings-notification-settings",
          () => true,
          null, // No state change
          (notificationContentEl) => {
            rows(notificationContentEl).field(
              "settings-notification-sound",
              "settings-notification-sound-desc",
              { type: "toggle" },
              () => this.plugin.options.pomodoro.notification.sound,
              (val) =>
                this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: {
                    ...old.pomodoro,
                    notification: { ...old.pomodoro.notification, sound: val }
                  }
                }))
            );

            rows(notificationContentEl).field(
              "settings-use-system-notification",
              "settings-use-system-notification-desc",
              { type: "toggle" },
              () => this.plugin.options.pomodoro.notification.system,
              (val) =>
                this.plugin.writeOptions((old) => ({
                  ...old,
                  pomodoro: {
                    ...old.pomodoro,
                    notification: { ...old.pomodoro.notification, system: val }
                  }
                }))
            );
          },
          false, // Default closed
          true // Show toggle for collapsing/expanding
        );
      }
    );
  }

  private addPeriodicNoteSetting(
    container: Target,
    granularity: "day" | "week" | "month" | "quarter" | "year",
    label: Parameters<typeof t>[0],
    config: PeriodicConfig,
    _lang: Language
  ): void {
    this.addCollapsibleSection(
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
        // Format
        rows(contentEl).field(
          "settings-periodic-format",
          "settings-periodic-format-desc",
          { type: "text", placeholder: "YYYY-MM-DD" },
          () => this.plugin.options.periodicNotes[granularity].format,
          async (value) => {
            await this.plugin.writeOptions((old) => ({
              ...old,
              periodicNotes: {
                ...old.periodicNotes,
                [granularity]: { ...old.periodicNotes[granularity], format: value }
              }
            }));
          }
        );

        // Folder
        rows(contentEl).field(
          "settings-periodic-folder",
          "settings-periodic-folder-desc",
          { type: "text", placeholder: "Daily/" },
          () => this.plugin.options.periodicNotes[granularity].folder,
          async (value) => {
            await this.plugin.writeOptions((old) => ({
              ...old,
              periodicNotes: {
                ...old.periodicNotes,
                [granularity]: { ...old.periodicNotes[granularity], folder: value }
              }
            }));
          }
        );

        // Template
        const templateTitleKey = `template-title-${granularity}` as Parameters<typeof t>[0];
        rows(contentEl).custom(templateTitleKey, "settings-common-template-desc", (row) => {
          row.addText((textfield) => {
            textfield.setPlaceholder(DEFAULT_PERIODIC_TEMPLATE_PATH[granularity]);
            textfield.setValue(this.plugin.options.periodicNotes[granularity].templatePath ?? "");
            new FileSuggest(this.app, textfield.inputEl);
            textfield.onChange(async (value) => {
              return this.plugin.writeOptions((old) => ({
                ...old,
                periodicNotes: {
                  ...old.periodicNotes,
                  [granularity]: {
                    ...old.periodicNotes[granularity],
                    templatePath: value.trim()
                  }
                }
              }));
            });
          });
        });

        // Open at Startup
        rows(contentEl).field(
          "settings-periodic-open-at-startup",
          "settings-periodic-open-at-startup-desc",
          { type: "toggle" },
          () => this.plugin.options.periodicNotes[granularity].openAtStartup,
          async (value) => {
            await this.plugin.writeOptions((old) => ({
              ...old,
              periodicNotes: {
                ...old.periodicNotes,
                [granularity]: { ...old.periodicNotes[granularity], openAtStartup: value }
              }
            }));
          }
        );
      },
      false // Default closed
    );
  }

  private addCollapsibleSection(
    parent: SettingsTree | Target,
    key: Parameters<typeof t>[0],

    readEnabled: () => boolean,
    onToggle: ((enabled: boolean) => Promise<void>) | null,
    contentBuilder: ((container: Target) => void) | null,
    defaultOpen = false,
    showToggle = true
  ): void {
    const enabled = readEnabled();
    if ("page" in parent || "field" in parent) {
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
      return;
    }
    const title = t(key);
    const list = createSettingsList(parent);
    let section: Setting;
    let currentState = enabled; // Internal state for stateless containers

    if (showToggle) {
      section = new Setting(list).setName(title).addToggle((toggle) => {
        toggle.setValue(currentState).onChange((value) => {
          currentState = value; // Update internal state
          // Only call onToggle if it's provided (not null)
          if (onToggle !== null) {
            onToggle(value);
          }
        });
      });
    } else {
      // Create a pure container/label without toggle
      section = new Setting(list).setName(title);
    }

    section.settingEl.addClass("assistant-settings-section-header", "assistant-work-section-header");
    if (!contentBuilder) {
      section.settingEl.addClass("is-toggle-only");
      return;
    }

    const contentContainer = list.createDiv({ cls: "assistant-work-group-body" });

    let hasBuiltContent = false;

    const toggleContent = () => {
      if (contentContainer.style.display === "none") {
        contentContainer.style.display = "block";
        if (!hasBuiltContent) {
          contentBuilder(contentContainer);
          hasBuiltContent = true;
        }
      } else {
        contentContainer.style.display = "none";
      }
    };

    // If no toggle, always show content
    if (showToggle) {
      section.settingEl.addClass("is-collapsible");
      contentContainer.style.display = defaultOpen ? "block" : "none";

      if (defaultOpen) {
        contentBuilder(contentContainer);
        hasBuiltContent = true;
      }

      section.settingEl.addEventListener("click", toggleContent);
    } else {
      // No toggle - always show content
      contentContainer.style.display = "block";
      contentBuilder(contentContainer);
      hasBuiltContent = true;
    }
  }
}
