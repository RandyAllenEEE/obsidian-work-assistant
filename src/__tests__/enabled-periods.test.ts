import { enabledPeriods } from "../periodic/enabled-periods";

const day = { enabled: true, openAtStartup: false, format: "", folder: "" };
const off = { ...day, enabled: false };
const config = {
  enabled: true, wordsPerDot: 100, calendarLinkage: true, timelineComplication: false,
  day, week: off, month: day, quarter: off, year: off,
};

test("word thresholds and paths preserve periodic commands and ribbon priority", () => {
  expect(enabledPeriods(config)).toEqual(["day", "month"]);
  expect(enabledPeriods({ ...config, wordsPerDot: 123, day: { ...day, folder: "new" } }))
    .toEqual(enabledPeriods(config));
});

test("only enabled periods in an active module can own commands or the ribbon", () => {
  expect(enabledPeriods({ ...config, enabled: false })).toEqual([]);
  expect(enabledPeriods({ ...config, day: off, week: day })).toEqual(["week", "month"]);
});
