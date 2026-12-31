# Release notes

## 5.1.7

- Align tomorrow’s forecast with the current weather in four rows, using a thin divider and the same card background.

## 5.1.6

- Let the active theme style the calendar year and month. Keep the weather and task headings unchanged.

## 5.1.5

- Restore the original Tasks heading size and weight across the calendar, weather and task cards. Restore the 5.1.0 Tomorrow column with its original spacing and background. The city stays in the QWeather link.

## 5.1.4

- Match the weather, tasks and calendar headings to Minimal’s calendar typography. Show the city in the QWeather link and restore the stacked icon, temperatures and conditions in the Tomorrow column.

## 5.1.3

- Load component styles through Obsidian’s plugin stylesheet so updated card layouts and warning colors take effect when reloading the plugin without restarting Obsidian.

## 5.1.2

- Match the flip clock, calendar, tasks and weather cards across light and dark themes. Keep narrow sidebars usable and skip disabled widgets without gaps.
- Use one borderless, tinted row per weather alert. Select the headline to read the alert, instructions and attribution or dismiss that alert. Remove the repeated city header, timestamp and duplicate sender.
- Update the development dependencies glob and js-yaml.

## 5.1.1

- Display the calendar year and month on one line as `YYYY/MM`. Select either part to open its corresponding note.
- Place the QWeather source link and refresh button in the top corners of the weather card. Hover over the link to see the update time. Keep warnings and fetch errors visible without reserving space for empty alerts.
- Update the test tools' minimatch dependency.

## 5.1.0

- Find **工作助手** in the Chinese settings sidebar and installed plugins list. Use **Language and region** to switch languages or follow Obsidian. The plugin ID remains `obsidian-work-assistant`.
- Use ISO 8601 weeks throughout the calendar, periodic notes and weekly statistics. Weeks run Monday to Sunday. The old first-day setting is retired. Legacy weekly filename patterns remain supported.
- Expand a task title to read its details. Only the checkbox completes a task. CalDAV publication matches whole tags, so `#sync` excludes `#sync/course` and `#syncing`. Partial DAV reports stop reconciliation.
- Use QWeather v1 for current, hourly and daily forecasts and alerts. Show the city's local dates, keep valid cached data on errors and distinguish a failed alert check from an all-clear.
- Count Chinese characters consistently across the editor, worker and calendar. Retain historical writing statistics and preserve paused Pomodoro time across reloads.
- Requires Obsidian 1.13.4 or later. Keep existing settings, task state and customized templates when upgrading.

## 5.0.1

- Edit word count ranges in a native dialog. Changing an upper bound updates the next lower bound. The final range stays open-ended.
- Choose vault folders and Markdown templates for periodic notes, preview date formats and select the word count report file.
- Use Obsidian secret references for weather and CalDAV, and native controls for calendar and task actions.
- Requires Obsidian 1.13.4 or later.

## 5.0.0

- Find calendar, Pomodoro, word count, media and assistant panel settings through native search.
- Apply changes separately from disk writes, including edits made while an earlier change is being applied.
- Avoid registering duplicate calendar commands or ribbon buttons when editing display settings. Handle save errors in heatmap controls.
- Keep existing settings and minimum Obsidian version (1.11.4). Pending edits are flushed on close. Failed writes show a notice and can be retried without discarding changes in memory.

## 4.5.2

- Use compact native-style settings rows and consistent disclosure controls.
- Show Windows Media Control as a standalone switch row.

## 4.5.1

- Initialize local views and commands before remote task discovery. Defer the first task query until the layout is ready.

## 4.5.0

- Use CalDAV as the source for the sidebar. Publish eligible local tasks once and coordinate completion without copying remote tasks into notes.
