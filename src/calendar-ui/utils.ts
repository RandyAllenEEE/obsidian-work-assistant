import type { Locale, Moment } from "moment";

import type { IMonth, IWeek } from "./types";

function isMacOS() {
  return navigator.appVersion.indexOf("Mac") !== -1;
}

export function isMetaPressed(e: MouseEvent | KeyboardEvent): boolean {
  return isMacOS() ? e.metaKey : e.ctrlKey;
}

export function getDaysOfWeek(today = window.moment(), locale: Locale = today.localeData()): { full: string; short: string }[] {
  const monday = today.clone().startOf("isoWeek");
  return Array.from({ length: 7 }, (_, i) => {
    const day = monday.clone().add(i, "days");
    return { full: locale.weekdaysShort(day), short: locale.weekdaysMin(day) };
  });
}

export function isWeekend(date: Moment): boolean {
  return date.isoWeekday() === 6 || date.isoWeekday() === 7;
}

export function getStartOfWeek(days: Moment[]): Moment {
  return days[0].clone().startOf("isoWeek");
}

/**
 * Generate a 2D array of daily information to power
 * the calendar view.
 */
export function getMonth(displayedMonth: Moment, ..._args: unknown[]): IMonth {
  const month = [];
  let week: IWeek;

  let date = displayedMonth.clone().startOf("month").startOf("isoWeek");

  for (let _day = 0; _day < 42; _day++) {
    if (_day % 7 === 0) {
      week = {
        days: [],
        weekNum: date.isoWeek(),
      };
      month.push(week);
    }

    week.days.push(date);
    date = date.clone().add(1, "days");
  }

  return month;
}
