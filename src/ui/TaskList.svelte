<script lang="ts">
  import { Notice } from "obsidian";
  import { actionButton } from "src/ui/nativeControls";
  import type { CommonTask } from "src/services/caldav/sync/types";
  import type { TaskSyncManager } from "../services/caldav/TaskSyncManager";
  import { t } from "../i18n";
  import { groupTasks, isOpenTask } from "./taskGrouping";
  import { tasksStore } from "./stores";

  export let taskSyncManager: TaskSyncManager | null = null;
  export let todayDate = window.moment().format("YYYY-MM-DD");

  const panelId = "wa-task-" + crypto.randomUUID();
  let expandedUid: string | null = null;
  let toggling = new Set<string>();
  $: if (expandedUid && !$tasksStore.tasks.some(t => t.uid === expandedUid && isOpenTask(t))) {
    expandedUid = null;
  }

  function details(task: CommonTask): [string, string][] {
    const rows: [string, string][] = [
      [t("task-start"), task.startDate],
      [t("task-scheduled"), task.scheduledDate],
      [t("task-due"), task.dueDate],
      [t("task-priority"), task.priority === "none" ? "" : t(priorityLabels[task.priority])],
      [t("task-tags"), task.tags.join(" · ")],
      [t("task-notes"), task.body?.trim()],
    ];
    return rows.filter(([, value]) => !!value);
  }
  const priorityLabels = {
    highest: "task-highest", high: "task-high", medium: "task-medium",
    low: "task-low", lowest: "task-lowest",
  } as const;


  $: groupedTasks = groupTasks($tasksStore.tasks, todayDate);
  $: openTasks = groupedTasks.open;
  $: todayTasks = groupedTasks.today;
  $: futureTasks = groupedTasks.future;
  $: groups = [
    { title: t("tasks-open"), tasks: openTasks },
    { title: t("tasks-today"), tasks: todayTasks },
    { title: t("tasks-future"), tasks: futureTasks },
  ];
  $: hasTasks = openTasks.length > 0 || todayTasks.length > 0 || futureTasks.length > 0;

  async function completeTask(task: CommonTask) {
    if (!taskSyncManager || toggling.has(task.uid)) return;
    toggling = new Set(toggling).add(task.uid);
    try {
      const completed = await taskSyncManager.completeTask(task);
      if (completed && expandedUid === task.uid) expandedUid = null;
    } catch {
      new Notice(t("task-completion-pending"));
    } finally {
      toggling.delete(task.uid);
      toggling = new Set(toggling);
    }
  }

  function getDateRangeLabel(task: CommonTask): string {
    const start = task.startDate ?? task.scheduledDate ?? null;
    const due = task.dueDate ?? null;

    if (start && due) {
      const formattedStart = formatCompactDate(start);
      const formattedDue = formatCompactDate(due);
      return formattedStart === formattedDue ? formattedDue : `${formattedStart}~${formattedDue}`;
    }

    if (start) return `${formatCompactDate(start)}~`;
    if (due) return `~${formatCompactDate(due)}`;
    return "";
  }

  function formatCompactDate(date: string): string {
    const parsed = window.moment(date, "YYYY-MM-DD", true);
    return parsed.isValid() ? parsed.format("YY-MM-DD") : date;
  }

  function getTitleClass(task: CommonTask, date: string): string {
    if (task.dueDate && task.dueDate < date) return "is-overdue";
    if (task.priority === "highest") return "is-priority-highest";
    if (task.priority === "high") return "is-priority-high";
    if (task.priority === "medium") return "is-priority-medium";
    if (task.priority === "low" || task.priority === "lowest") return "is-priority-low";
    return "";
  }
</script>

<section class="task-list" aria-label={t("tasks-title")}>
  <div class="task-list-header">
    <div>
      <h3>{t("tasks-title")}</h3>
    </div>
    {#if $tasksStore.syncing}
      <span class="task-sync-state">{t("tasks-syncing")}</span>
    {:else if $tasksStore.loading}
      <span class="task-sync-state">{t("tasks-loading")}</span>
    {/if}
  </div>

  {#if $tasksStore.error && $tasksStore.tasks.length === 0}
    <p class="task-empty">{t("tasks-error")}: {$tasksStore.error}</p>
  {:else if !$tasksStore.ready && $tasksStore.tasks.length === 0}
    <p class="task-empty">{t("tasks-requires-tasks-plugin")}</p>
  {:else}
    {#if $tasksStore.stale}
      <p class="task-warning">{t("tasks-stale")}: {$tasksStore.error}</p>
    {:else if $tasksStore.warning}
      <p class="task-warning">{$tasksStore.warning}</p>
    {/if}
    {#if !hasTasks}
      <p class="task-empty">{t("tasks-empty")}</p>
    {:else}
      {#each groups as group}
        <div class="task-group">
          <div class="task-group-title">
            <span>{group.title}</span>
            <span>{group.tasks.length}</span>
          </div>
          {#if group.tasks.length === 0}
            <p class="task-group-empty">{t("tasks-group-empty")}</p>
          {:else}
            <ul>
              {#each group.tasks as task (task.uid)}
                {@const pending = toggling.has(task.uid)}
                {@const expanded = expandedUid === task.uid}
                {@const detailId = panelId + "-" + encodeURIComponent(task.uid)}
                <li>
                  <div class="task-row" class:toggling={pending}>
                    <input class="task-toggle" type="checkbox" aria-label={t("task-complete") + " " + task.title}
                      disabled={pending || !taskSyncManager} checked={pending}
                      on:change={() => completeTask(task)} />
                    <span class="task-action" use:actionButton={{
                      click: () => expandedUid = expanded ? null : task.uid,
                      expanded, controls: detailId
                    }}>
                    <span class="task-content">
                      <span class="task-title {getTitleClass(task, todayDate)}">{task.title}</span>
                      <span class="task-meta">
                        {#if getDateRangeLabel(task)}
                          <span>{getDateRangeLabel(task)}</span>
                        {/if}
                      </span>
                    </span>
                    </span>
                  </div>
                  <div class="task-details" id={detailId} hidden={!expanded}>
                    {#if expanded}
                      <dl>
                        {#each details(task) as [label, value]}
                          <dt>{label}</dt><dd>{value}</dd>
                        {:else}
                          <dd>{t("task-no-details")}</dd>
                        {/each}
                      </dl>
                    {/if}
                  </div>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/each}
    {/if}
  {/if}
</section>

<style>
  .task-list {
    border-top: 1px solid var(--background-modifier-border);
    margin: 8px 8px 0;
    padding-top: 10px;
  }

  .task-list-header {
    align-items: flex-start;
    display: flex;
    gap: 8px;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  h3 {
    color: var(--text-normal);
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.2;
    margin: 0;
  }

  .task-list-header span,
  .task-sync-state,
  .task-meta,
  .task-group-title {
    color: var(--text-muted);
    font-size: 0.72rem;
  }

  .task-sync-state {
    white-space: nowrap;
  }

  .task-group {
    margin-top: 10px;
  }

  .task-group-title {
    align-items: center;
    display: flex;
    font-weight: 600;
    justify-content: space-between;
    margin-bottom: 4px;
    text-transform: uppercase;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li + li {
    margin-top: 2px;
  }

  .task-row {
    align-items: flex-start;
    border-radius: 4px;
    display: flex;
    gap: 8px;
    padding: 4px 2px;
  }

  .task-row:hover {
    background: var(--background-modifier-hover);
  }

  .task-row.toggling {
    opacity: 0.6;
  }

  .task-toggle {
    flex: 0 0 auto;
    margin-top: 2px;
  }

  .task-action { min-width: 0; flex: 1; }

  .task-details dl {
    margin: 2px 4px 8px 26px;
    padding: 6px 10px;
    border-left: 2px solid var(--interactive-accent);
    font-size: var(--font-ui-smaller);
    display: grid;
    grid-template-columns: minmax(0, auto) minmax(0, 1fr);
    gap: 4px 10px;
    overflow-wrap: anywhere;
  }
  .task-details dt { color: var(--text-muted); }
  .task-details dd { margin: 0; white-space: pre-wrap; user-select: text; }
  .task-details dd:only-child { grid-column: 1 / -1; }

  .task-content {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
  }

  .task-title {
    color: var(--text-normal);
    font-size: 0.82rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .task-title.is-overdue,
  .task-title.is-priority-highest {
    color: var(--text-error);
  }

  .task-title.is-priority-high {
    color: var(--text-warning, var(--color-orange));
  }

  .task-title.is-priority-medium {
    color: var(--text-accent);
  }

  .task-title.is-priority-low {
    color: var(--text-muted);
  }

  .task-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    line-height: 1.3;
    margin-top: 2px;
  }

  .task-empty,
  .task-warning,
  .task-group-empty {
    color: var(--text-muted);
    font-size: 0.78rem;
    line-height: 1.4;
    margin: 6px 0 0;
  }

  .task-warning {
    color: var(--text-warning, var(--color-orange));
  }

  .task-group-empty {
    font-size: 0.72rem;
  }
</style>
