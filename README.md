# Work Assistant

[简体中文](README_zh-CN.md) · [Release notes](release-notes.md) · [Downloads](https://github.com/RandyAllenEEE/obsidian-work-assistant/releases)

Work Assistant adds an [Obsidian](https://obsidian.md/) sidebar with a calendar, periodic notes, CalDAV tasks and weather. You can also track writing, run a Pomodoro timer and control playback on Windows. Requires Obsidian **1.13.4 or later**.

## Install or upgrade

1. Download `obsidian-work-assistant-<version>.zip` from [Releases](https://github.com/RandyAllenEEE/obsidian-work-assistant/releases). The complete ZIP includes the default templates and the Windows media bridge.
2. Extract `obsidian-work-assistant/` into your vault's `.obsidian/plugins/`. When upgrading, keep `data.json`, `cache.json`, `task-state.json` and customized templates. Back up your plugin folder first.
3. Restart Obsidian and enable **Work Assistant** in **Settings → Community plugins**. Use **Open view** to reveal the sidebar.

The settings entry follows Obsidian's interface language by default. Choose **Language and region** to override the calendar locale and interface language. Chinese locales use **工作助手** and other locales use **Work Assistant**. Before the plugin loads, including during delayed startup, Obsidian can show the English name from `manifest.json`. On Obsidian 1.15.0 the installed plugins list may cache its first label until restart. The settings sidebar updates immediately.

For installations still using `work-assistant`, keep a single plugin folder under `obsidian-work-assistant` and preserve your data files and secret IDs. The [migration helper](scripts/plugin-id-migration.mjs) exports `migratePluginIdentity` for parsed configuration objects. It converts enabled lists, command references and Workspace Assistant startup and status bar IDs. It does not edit files. Saved view types remain compatible.

The flip clock, calendar, tasks and weather use matching cards. The active theme styles the calendar year and month. Weather and Tasks share the same heading size and weight. Reorder or disable individual widgets in settings. Hidden widgets leave no blank space.

## Calendar and periodic notes

Enable daily, weekly, monthly, quarterly or yearly notes and choose folders, filename formats and templates. With calendar linkage enabled, select a day or week number to open its note. Hover or focus a date or week for statistics. The header shows `YYYY/MM` in one row. Select the year or month separately to open its note.

All weeks run **Monday through Sunday**. The week containing January 4 is ISO week 1. Calendar rows, navigation, weekly notes, task markers and statistics use the same seven dates. For example, December 28, 2026 through January 3, 2027 belong to `2026-W53`. January 4 begins `2027-W01`.

- The weekly format defaults to `GGGG-[W]WW`. Legacy `gggg-[W]ww` and `gg[W]ww` preserve their separators and widths with ISO week numbering. Use `YYYY-MM-DD` for calendar dates.
- The old `weekStart` option has been retired. Existing notes are left in place. Check the Monday date and filename if multiple notes correspond to the same week.

## Tasks and CalDAV

Configure one VTODO calendar, the server URL, calendar name, username and an Obsidian password secret. Use the [Tasks plugin](https://github.com/obsidian-tasks-group/obsidian-tasks) for publishing Markdown tasks and completing linked local tasks. Use **Preview task sync** to review eligible tasks.

| Action | Result |
| --- | --- |
| Click a task title or press Enter or Space | Expand or collapse read-only details, including the body, dates, priority and tags. |
| Check the box | Request completion. If it fails, retry with the same checkbox. |
| Publish an eligible Markdown task | Create a VTODO once. Later edits to local text, dates or priority leave the server copy unchanged. Only completion propagates for linked tasks. |
| Create a task in another CalDAV client | View it in the sidebar without creating a local Markdown task. |

The sidebar uses the server calendar. File, folder and regular expression exclusions limit local publication. The sync tag matches **one whole tag**, ignoring case. With `#sync`, both `#sync/course` and `#syncing` are excluded. Configure `#sync/course` explicitly to include that tag. An empty filter allows all otherwise eligible tasks. A lone `#` matches none. The Tasks global filter cannot bypass this rule. Links created by earlier partial matches stay paused until the exact tag is present.

Incomplete DAV reports stop reconciliation. An optional Obsidian link in a published task can expose the vault name and file path to the configured server.

## QWeather

Store the HTTPS API Host and API Key from your QWeather console as Obsidian secrets. Select both secret IDs and enter a city name or location ID. Use the host alone, without an endpoint path. The key is sent in an [authentication header](https://dev.qweather.com/docs/configuration/authentication/). [City lookup](https://dev.qweather.com/docs/api/geoapi/city-lookup/) supplies the coordinates and time zone. The plugin does not request device location.

[Current weather](https://dev.qweather.com/docs/api/weather/weather-current/), [24 hourly forecasts](https://dev.qweather.com/docs/api/weather/weather-hourly-forecast/), [three daily forecasts](https://dev.qweather.com/docs/api/weather/weather-daily-forecast/) and optional [alerts](https://dev.qweather.com/docs/api/warning/weather-alert/) refresh independently. Dates use the city's time zone. The top-left QWeather link includes the city. Open it for data sources or hover for the last update. A thin divider separates tomorrow’s forecast from the hourly list. Tomorrow’s heading, icon, temperature range and conditions line up with the current weather. The top-right button refreshes the card. Failed requests keep the last valid same-city data. Only active warnings and errors take extra space. HTTP 401, 403 and 429 pause the affected feed for 15 minutes, including manual retries.

Each alert has its own tinted background using the issuer's [color code](https://dev.qweather.com/docs/api/warning/weather-alert/). Unspecified colors use a neutral tint. Select a headline to read the full alert, instructions and source statements. Select it again to collapse it, or use × in the details to dismiss that alert.

## Writing, focus and media

- **Writing** — Configure the Markdown report (default `stats.md`), exclusions, large-change threshold and heatmap ranges. Chinese characters count individually. The first read of an older daily baseline adjusts for the counting change. Keep the migration comment in the report until conversion is complete. Historical columns are preserved.
- **Pomodoro** — Set work and break durations and start, pause or stop from the command palette. Paused sessions retain their remaining time when the plugin unloads.
- **Windows media** — Enable media controls separately. The Windows bridge is in `bin/`. Install the complete ZIP if this folder is missing.

## Build and test

Use Node.js 24 in the repository root.

```sh
npm ci
node .github/scripts/release.mjs verify
npm audit --omit=optional
npx tsc --noEmit
npm test -- --runInBand
npm run test:identity
npm run build
```

The build verifies the media bridge hashes, checks Svelte and TypeScript lint rules, then writes `dist/`. Deploy `dist/styles.css` alongside `dist/main.js` and `dist/manifest.json`. The build combines the base and component styles so Obsidian can refresh them together on reload. The tests use simulated CalDAV and QWeather responses. For release checks, repeat the suite with `TZ` set to `Asia/Shanghai`, `America/New_York` and `UTC`. In a disposable vault, verify both plugin lists in Chinese and English, switch the locale back to Obsidian's default, and reload the plugin.

For a complete local ZIP, choose an unused output directory and run the following commands with Python 3 available.

```sh
node .github/scripts/release.mjs stage dist release-output
python .github/scripts/package-work-assistant.py dist release-output
```

Keep `manifest.json`, `package.json`, `package-lock.json` and `versions.json` aligned. Add a version heading to [release notes](release-notes.md). A push to `master` runs the [build workflow](.github/workflows/release.yml). Publishing a GitHub Release is a separate step triggered by the matching `X.Y.Z` tag after the branch passes CI.

## Credits and license

The calendar and note workflows build on Liam Cain's [Calendar](https://github.com/liamcain/obsidian-calendar-plugin) and [Periodic Notes](https://github.com/liamcain/obsidian-periodic-notes). Writing statistics draw on [Heatmap Calendar](https://github.com/Richardsl/heatmap-calendar-obsidian) and [Better Word Count](https://github.com/lukeleppan/better-word-count). Task handling draws on [Tasks CalDAV 1.7.0](https://github.com/josecoelho/obsidian-tasks-caldav/releases/tag/1.7.0) and [Tasks priority definitions](https://github.com/obsidian-tasks-group/obsidian-tasks/blob/8.8.0/src/Task/Priority.ts).

[MIT license](LICENSE)
