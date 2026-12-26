# Release notes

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
