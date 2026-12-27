# Work Assistant

Requires Obsidian 1.13.4 or later for native, searchable settings.

## Unreleased changes

- Click a task title or activate it with Enter or Space to expand read-only notes, dates, priority and tags. Only the checkbox requests completion.
- Calendar rows, weekly notes, timeline navigation, task markers and statistics now use ISO 8601 weeks from Monday through Sunday. Hover or focus a day or week to see its statistics.
- Weather uses the current QWeather APIs and the selected city's time zone. Current conditions, hourly forecasts, daily forecasts and alerts refresh independently.
- Chinese text is counted character by character, including runs starting with 一. The editor, background worker and calendar use the same counter. Running timers can recover their previous state, and a paused timer keeps its remaining duration on unload.

### Upgrading existing vaults

The plugin ignores the old `weekStart` preference. The weekly format defaults to `GGGG-[W]WW`. Legacy `gggg-[W]ww` and `gg[W]ww` patterns use the same ISO numbering while preserving their widths and separators. For example, 2026-12-28 through 2027-01-03 all resolve to `2026-W53`. The following Monday starts `2027-W01`. Existing notes and private templates stay in place. If multiple notes match one week, or a weekly template's Monday conflicts with its filename, check the dates before creating another note.

Historical columns in `stats.md` are preserved. A Markdown comment tracks which of today's older baselines still need conversion. On the first reading of a tracked note the counter adjusts its baseline for the algorithm change.

## What's New in v5.0.1

Edit a heatmap range and preview the next threshold before saving. Choose periodic note templates from your vault and manage weather and CalDAV secrets through Obsidian.

## What's New in v5.0.0

Use native settings search in Obsidian 1.13 and later. Calendar and widget changes use a serialized save queue. Existing preferences and statistics files remain compatible.

## Installation

1. Download `obsidian-work-assistant-<version>.zip` from the [latest release](https://github.com/RandyAllenEEE/obsidian-work-assistant/releases/latest).
2. Extract its `obsidian-work-assistant/` folder into `.obsidian/plugins/` in your vault.
3. Restart Obsidian and enable Work Assistant.

Use the ZIP for a complete installation with the default periodic note templates and Windows media bridge. When upgrading, keep your existing `data.json`, `cache.json`, and `task-state.json`.
When migrating an existing `work-assistant` identity, retain the folder's `data.json`,
`cache.json`, `task-state.json`, and secret IDs. Migrate the enabled-plugin list,
command references, and Assistant startup/status-bar preferences using
`migratePluginIdentity` from `scripts/plugin-id-migration.mjs`. Existing view types
remain compatible. Reload plugin manifests after updating the ID.

This is a comprehensive productivity center for [Obsidian](https://obsidian.md/), perfectly integrating **Calendar**, **Periodic Notes**, **Word Count Heatmap**, **Pomodoro Timer**, and **System Media Control** into a high-performance, modular efficiency ecosystem.

![screenshot-hero](https://raw.githubusercontent.com/liamcain/obsidian-calendar-plugin/master/images/screenshot-full.png)
*(Note: Due to rich functionality, the actual interface includes enhanced periodic notes integration and heatmap display)*

## Version 4.5.1 Update: Responsive Startup

Local views, settings, and commands initialize before the first CalDAV request.
Initial task coordination runs after layout readiness in the background. The task
panel remains loading until a live query confirms its data. Unloading or replacing
the task manager invalidates pending startup callbacks and stale failure results.

## Version 4.5.0 Update: CalDAV-Authoritative Tasks

Tasks now use a deliberately narrower, more reliable CalDAV workflow:

*   **CalDAV Is the Sidebar Authority**: The task sidebar is populated only after a live server query. Local scans and disk state never publish guessed task entries.
*   **Create Once, Then Complete Only**: Tagged local Tasks entries create a VTODO once. After association, only monotonic completion is coordinated; local title, body, date, tag, and priority edits never overwrite cloud data.
*   **No Remote Markdown Imports**: VTODOs created by other clients remain server-side entries. They appear in the sidebar but do not create or alter Markdown notes.
*   **Durable Coordination Ledger**: `task-state.json` keeps only mappings, create intents, completion retries, and tombstones. It never stores a server task snapshot; `cache.json` remains for weather, media, and timer state.
*   **Safer Retry Semantics**: A create intent is saved before network I/O, UID collisions are re-queried by stable source identity, and completed state converges without rolling back the already-successful side.

---

## Version 4.4.0 Update: Stability, Data Safety, and Performance

This release strengthens the plugin's core data flows and reduces background work across desktop and mobile:

*   **📊 Reliable Word Count History**: Statistics now keep the newest date first, preserve deleted-note history in the broken-links aggregate, and protect an existing `stats.md` from accidental overwrite after read or parse failures.
*   **📁 Robust File Lifecycles**: Create, rename, move, and delete events now update word-count, task, and periodic-note state consistently, including folder operations and delayed worker results.
*   **✅ Correct Task Dates and Safer Sync**: Task grouping follows the current day across midnight, handles mixed start/scheduled/due dates correctly, and CalDAV coordination safely retries after partial failures.
*   **⚡ Event-Driven Calendar**: The calendar no longer performs a full refresh every two seconds; shared note metrics, indexed task dates, scan cancellation, and bounded concurrency reduce repeated reads and parsing.
*   **🧭 Restored Timeline Lifecycle**: Timeline complications now use the Svelte 5 mounting API and cleanly release view components and listeners when disabled or unloaded.
*   **🎵 Desktop-Only SMTC Runtime**: Windows media modules load only on supported desktop environments, with chunk-safe album art, restart backoff, empty-media persistence, and mobile-safe entry validation.
*   **🌤️ Coordinated Cache and Weather Updates**: Domain-level cache patches and single-flight weather requests prevent concurrent widgets from overwriting one another or issuing duplicate network calls.

---

## Version 4.3.0 Update: CalDAV Task Sync

This release adds a real bidirectional task workflow on top of the existing calendar and productivity panel:

*   **✅ CalDAV VTODO Sync**: Synchronize Obsidian Tasks markdown tasks with a single configured CalDAV calendar, including Radicale-compatible VTODO read/write flows.
*   **Historical note**: This initial bidirectional model has been superseded by the CalDAV-authoritative workflow described in version 4.5.0.
*   **📋 Sidebar Task List**: The assistant panel can now show open, selected-date, and future tasks beneath the calendar.
*   **🧩 Runtime Tasks Integration**: Uses the Obsidian Tasks plugin at runtime for cache access, date parsing, and completion toggles instead of bundling Tasks itself.
*   **🚫 Task Exclusions**: Configure files, folders, or regex patterns whose tasks should stay out of the sidebar and CalDAV sync.
*   **🔐 Secret Storage**: CalDAV passwords are stored through Obsidian secret storage; plugin data only stores the secret ID.

---

## 🚀 Version 3.2.0 Update: Performance and Stability Leap

This update focuses on refining core experiences, bringing you a smoother and more reliable workflow:

*   **🍅 Smart Pomodoro Timer**: New **automatic pause on exit** feature. When closing Obsidian, an ongoing Pomodoro session automatically pauses and saves its state, allowing seamless resumption next time without losing time.
*   **⚡ Extreme Performance**: Word count core rebuilt with background **Worker threads** and I/O debouncing, completely eliminating typing lag and reducing disk writes by 99%.
*   **🛡️ System Robustness**: Rewrote weather service and cache system lifecycle management, eliminating memory leaks and zombie timers, with lower resource consumption.

---

## 🌟 Core Features

### 📅 1. Modular Calendar View (Central Hub)
Your time management command center.
-   **Master Switch**: Not only displays the calendar but serves as the switch for the entire plugin. Closing the calendar automatically unloads related sub-features, ensuring zero resource consumption.
-   **Smart Integration**: Disabling the calendar automatically locks dependent features like heatmaps, preventing configuration conflicts.

### 🔁 2. Periodic Notes System
-   **Full Dimension Management**: Supports **Daily, Weekly, Monthly, Quarterly, Yearly** note management.
-   **Calendar Interaction**: Click calendar dates to directly create or jump to corresponding notes.
-   **On-Demand Loading**: File caching system activates only when this feature is enabled, consuming no memory when unused.

### 📊 3. Word Count & Heatmap
-   **Dual Architecture**:
    -   **Status Bar**: Real-time "Today's Word Count" display, lightweight and unobtrusive.
    -   **Calendar Heatmap**: Intuitive visualization of your writing habits, with deeper colors indicating higher productivity.
-   **Background Processing**: Calculation logic runs entirely in independent threads, never blocking the main interface.
-   **Smart Threshold Filter**: Implements shock detection to prevent abnormal jumps in word counts from distorting statistics.
-   **Persistent Storage**: Uses a single `stats.md` file with tabular format to store all word count history.
-   **Rename Resilience**: Handles file renames robustly with proper deduplication based on modification times.
-   **Broken Links Organization**: When files are deleted or become inaccessible, their word count changes are tracked in a dedicated "Broken Links" row, ensuring daily totals remain accurate and consistent.
-   **Ignore File Filtering**: Supports excluding specific files or patterns from word count tracking, perfect for filtering out large reference documents or temporary files.

### 🍅 4. Pomodoro Timer
-   **Immersive Experience**: Status bar resident display (`🍅 25:00`), not occupying screen space.
-   **Auto Logging**: Upon completion, automatically records achievements in the day's journal.
-   **State Persistence**: Whether restarting software or computer sleep, your focus progress is safely preserved.
-   **Audio Feedback**: Includes customizable sound notifications for completed sessions.

### 🎵 5. Native Media Control (Windows Only)
-   **SMTC Bridge**: Built-in high-performance C# bridge integrating Windows System Media Transport Controls directly into Obsidian.
-   **Zero Configuration**: No manual installation of dependencies required; the plugin handles all environmental configurations automatically.
-   **Lightning Fast Response**: Optimized thumbnail caching and polling mechanisms, many times faster than traditional solutions.

### 🌤️ 6. Weather Service
Select the API Host and API Key secret IDs in Obsidian and enter a city or location ID. Use the HTTPS host from the QWeather console. The key travels in the [authentication header](https://dev.qweather.com/docs/configuration/authentication/). [City lookup](https://dev.qweather.com/docs/api/geoapi/city-lookup/) supplies coordinates and the time zone without requesting device location.

The panel uses [current conditions](https://dev.qweather.com/docs/api/weather/weather-current/), [24 hourly forecasts](https://dev.qweather.com/docs/api/weather/weather-hourly-forecast/), [three daily forecasts](https://dev.qweather.com/docs/api/weather/weather-daily-forecast/) and optional [weather alerts](https://dev.qweather.com/docs/api/warning/weather-alert/). A failed refresh leaves same-city data visible with a timestamp. An alert service error is shown separately from an all-clear. Use the refresh button to retry. Authorization or rate-limit errors pause requests to the affected feed for 15 minutes.

### ✅ 7. Tasks & CalDAV Sync

The Obsidian tag matches a complete tag, ignoring case. With `#sync`, tasks tagged only `#syncing` or `#sync/course` stay local. Set `#sync/course` to match that exact nested tag. A blank filter allows all otherwise eligible tasks. A lone `#` matches none. The Tasks global filter cannot bypass this check. Earlier substring matches under that filter keep their association paused until the exact tag is present.

The integration uses native DAV XML parsing. Incomplete queries stop reconciliation to protect existing links. Both recurrence orders supported by Tasks keep the old ID and note block on the completed occurrence. New occurrences receive their own ID.


-   **Obsidian Tasks Runtime Dependency**: Reads tasks from the Obsidian Tasks plugin cache and uses its toggle API for completions.
-   **Single CalDAV Calendar**: Configure one CalDAV server/calendar pair. A live server query is the sole source for sidebar tasks.
-   **One-Way Creation, Coordinated Completion**: Eligible local tasks are published once. Third-party CalDAV tasks are displayed but never written into Markdown; only completion can propagate for an existing association.
-   **Date-Aware Sidebar**: Tasks are grouped into open, selected-date, and future sections, and calendar dots mark dates with synced tasks.
-   **Exclude Paths**: Skip local publication from selected files, folders, or regex patterns without deleting cloud tasks.

### 📁 8. File Management Utilities
-   **Custom Templates**: Support for custom templates in periodic notes creation.
-   **Flexible Paths**: Customizable paths for different note types (daily, weekly, monthly, etc.).
-   **Smart Linking**: Automatic linking between related notes and calendar entries.

---

## ⚙️ Configuration & Architecture

The settings panel has been restructured to reflect strict hierarchical relationships:

1.  **Calendar View - Master Switch**
    *   Controls sidebar view.
    *   *When disabled*: Heatmap and calendar integration features will be disabled.

2.  **Periodic Notes**
    *   **Calendar Linkage**: Allows note operations through calendar clicks.
    *   **Granular Configuration**: Customize paths and templates for each level (daily/weekly/monthly/etc.).

3.  **Word Count**
    *   **Status Bar Component**: Toggle bottom status display.
    *   **Heatmap**: Toggle calendar background rendering.
        *   *Color Thresholds*: Customize colors representing your effort levels.
    *   **Storage Path**: Configure the location of the `stats.md` file.
    *   **Shock Threshold**: Set sensitivity for detecting significant word count changes.
    *   **Ignore Files**: Configure file paths or patterns to exclude from word count tracking.

4.  **Pomodoro Timer**
    *   **Timer Durations**: Customize work, break, and long break intervals.
    *   **Notification Settings**: Configure sound and system notifications.
    *   **Automatic Cycles**: Option for continuous or manual session management.

5.  **Media Control**
    *   **System Integration**: Enable native Windows media controls.
    *   **White Noise**: Background noise options for focus.

6.  **Tasks**
    *   **CalDAV Calendar**: Configure server URL, calendar name, username, password secret ID, Obsidian tag, and CalDAV category.
    *   **Sync Behavior**: Set the server query interval, optional first-publication Obsidian links, and background sync notifications.
    *   **Exclude Paths**: Keep selected local task files/folders out of first-time CalDAV publication. Existing cloud tasks remain intact.

---

## Build and release

With Node.js 24, run `npm ci` and `npm run build`. The installable files and supporting folders are in `dist/`.

### Publishing

Run the checks in [the release workflow](.github/workflows/release.yml) and push the updated default branch. Once its checks pass, push only the `X.Y.Z` tag that matches `manifest.json`. The tag run rebuilds, packages, and verifies the attachments before publishing the GitHub Release.

## 🏗️ Technical Architecture

### Key Design Decisions:
-   **Web Workers Offline Computing**: Heavy computational tasks like word count calculations are moved to background Worker threads to avoid blocking the main UI thread.
-   **I/O Debouncing**: Reduces frequent disk write operations, lowering resource consumption.
-   **Lifecycle Strict Management**: Cache and service lifecycles are rewritten to prevent memory leaks and zombie timers.

### Architecture Patterns:
-   **Modular/Plugin Pattern**: Feature decoupling through configuration switches to dynamically enable/disable modules.
-   **Observer Pattern**: Using Svelte Stores and Obsidian event systems for automatic UI updates when data changes.
-   **Singleton Pattern**: Used for managing service instances (such as CacheManager, WhiteNoiseService).
-   **Bridge Pattern**: Establishing communication bridges between JS/TS environments and native C# code (SMTC Bridge).

---

## 🤝 Acknowledgments

This project is built upon the excellent work of the open-source community. We especially thank the creators of the following plugins, whose work laid the foundation for this project:

1.  **[Liam Cain](https://github.com/liamcain)** - Creator of **calendar-plugin** and **periodic-notes**
    *   The core logic of our calendar view and periodic notes management functionality deeply integrates his pioneering work.
    
2.  **[Richardsl](https://github.com/Richardsl/heatmap-calendar-obsidian)** - Creator of **heatmap-calendar-obsidian**
    *   Provided core inspiration for our high-performance background word count and heatmap rendering.

3.  **[josecoelho](https://github.com/josecoelho/obsidian-tasks-caldav)** - Creator of **obsidian-tasks-caldav**
    *   The CalDAV task integration in Work Assistant is implemented with sincere appreciation for this project's ideas around VTODO mapping and Obsidian Tasks integration.

The current changes draw on [Tasks CalDAV 1.7.0](https://github.com/josecoelho/obsidian-tasks-caldav/releases/tag/1.7.0), the [Tasks priority definitions](https://github.com/obsidian-tasks-group/obsidian-tasks/blob/8.8.0/src/Task/Priority.ts) and [Better Word Count](https://github.com/lukeleppan/better-word-count).

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
