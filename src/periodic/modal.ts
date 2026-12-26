import { Menu } from "obsidian";
import type { App, Point } from "obsidian";
import type PeriodicNotesPlugin from "src/main";

import { displayConfigs, getOpenPresentLabel } from "./commands";
import type { Granularity, PeriodicNotesConfig } from "./types";

export function showFileMenu(
  _app: App,
  plugin: PeriodicNotesPlugin,
  position: Point
): void {
  const contextMenu = new Menu();

  const enabledGranularities = Object.keys(displayConfigs).filter(
    (g) => (plugin.options.periodicNotes as PeriodicNotesConfig)[g as keyof typeof displayConfigs]?.enabled
  ) as Granularity[];

  enabledGranularities.forEach((granularity) => {
    contextMenu.addItem((item) =>
      item
        .setTitle(getOpenPresentLabel(granularity))
        .setIcon(`calendar-${granularity}`)
        .onClick(() => {
          plugin.openPeriodicNote(granularity, window.moment());
        })
    );
  });

  contextMenu.showAtPosition(position);
}
