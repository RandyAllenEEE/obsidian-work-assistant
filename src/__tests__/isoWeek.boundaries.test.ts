import moment from "moment";
import "moment/locale/zh-cn";
import { getMonth, getDaysOfWeek } from "../calendar-ui/utils";

// Independent oracle: week 1 contains January 4. Work in UTC whole dates
// so local 23/25-hour DST days cannot skew the reference calculation.
function monday(year: number, month: number, day: number) {
  const time = Date.UTC(year, month, day);
  return time - (new Date(time).getUTCDay() + 6) % 7 * 86400000;
}

test.each(["en", "zh-cn"])("calendar rows agree with ISO week dates for a century (%s)", locale => {
  const differences: string[] = [];
  for (let year = 2000; year < 2100; year++) {
    for (const month of [0, 2, 9, 10, 11]) {
      const input = moment([year, month, 1, 12]).locale(locale);
      const original = input.valueOf();
      const weeks = getMonth(input);
      expect(weeks).toHaveLength(6);
      expect(getDaysOfWeek(input)[0].full).toBe(input.clone().isoWeekday(1).format("ddd"));
      expect(input.valueOf()).toBe(original);
      for (const [index, week] of weeks.entries()) {
        const start = monday(year, month, 1) + index * 7 * 86400000;
        const weekYear = new Date(start + 3 * 86400000).getUTCFullYear();
        const number = (start - monday(weekYear, 0, 4)) / (7 * 86400000) + 1;
        if (week.weekNum !== number || week.days.length !== 7 || week.days.some((day, i) =>
          day.isoWeekYear() !== weekYear || day.hour() !== 0 ||
          day.format("YYYY-MM-DD") !== new Date(start + i * 86400000).toISOString().slice(0, 10))) {
          differences.push(new Date(start).toISOString());
        }
      }
    }
  }
  expect(differences).toEqual([]);
});
