import { getNoteMetrics, invalidateNoteMetrics } from "../ui/sources/noteMetrics";
import { getWeeklyMetadata } from "../calendar-ui/metadata";
import moment from "moment";
import { get } from "svelte/store";

import { dailyNoteChecklistSource, getNumberOfRemainingTasks } from "../ui/sources/dailyNoteChecklist";
import { tasksSource } from "../ui/sources/tasks";
import { dailyNotes, tasksStore } from "../ui/stores";

jest.mock("svelte/store", () => ({
  writable: (initial: unknown) => {
    let value = initial;
    const subscribers = new Set<(next: unknown) => void>();
    return {
      set: (next: unknown) => {
        value = next;
        subscribers.forEach((subscriber) => subscriber(value));
      },
      update: (updater: (current: unknown) => unknown) => {
        value = updater(value);
        subscribers.forEach((subscriber) => subscriber(value));
      },
      subscribe: (subscriber: (next: unknown) => void) => {
        subscriber(value);
        subscribers.add(subscriber);
        return () => subscribers.delete(subscriber);
      },
      __get: () => value,
    };
  },
  get: (store: { __get(): unknown }) => store.__get(),
}));

jest.mock("obsidian-daily-notes-interface", () => ({
  getDailyNote: jest.fn((_date, notes) => notes["2026-06-06"] ?? null),
  getWeeklyNote: jest.fn(() => null),
}));

describe("task calendar sources", () => {
  beforeEach(() => {
    (global as any).window = {
      app: {
        vault: {
          cachedRead: jest.fn(async () => "- [ ] open\n- [x] done\n* [ ] also open"),
        },
      },
      moment,
    };
    tasksStore.set({
      tasks: [],
      ready: true,
      loading: false,
      syncing: false,
    });
    dailyNotes.reindex({
      "2026-06-06": { path: "Daily/2026-06-06.md" } as any,
    });
  });

  test("renamed daily note checklist source keeps old hollow dot behavior", async () => {
    const count = await getNumberOfRemainingTasks({ path: "Daily/2026-06-06.md" } as any);
    const metadata = await dailyNoteChecklistSource.getDailyMetadata(moment("2026-06-06"));

    expect(count).toBe(2);
    expect(metadata.dots).toHaveLength(1);
    expect(metadata.dots[0].className).toBe("task");
    expect(metadata.dots[0].isFilled).toBe(false);
  });

  test("calendar consumers share one read per file revision", async () => {
    const note = get(dailyNotes)["2026-06-06"];
    invalidateNoteMetrics(note.path);
    await Promise.all(Array.from({ length: 100 }, () => getNoteMetrics(note)));
    expect(window.app.vault.cachedRead).toHaveBeenCalledTimes(1);
    invalidateNoteMetrics(note.path);
    await getNoteMetrics(note);
    expect(window.app.vault.cachedRead).toHaveBeenCalledTimes(2);
  });

  test("a failed calendar source leaves other metadata available", async () => {
    const result = await getWeeklyMetadata([
      { getWeeklyMetadata: async () => { throw new Error("missing file"); } },
      { getWeeklyMetadata: async () => ({ dataAttributes: { "aria-label": "7 words" } }) },
    ], moment("2027-01-03"));
    expect(result.dataAttributes["aria-label"]).toBe("7 words");
  });

  test("new tasks source marks dates with open synced tasks", async () => {
    tasksStore.set({
      ready: true,
      loading: false,
      syncing: false,
      tasks: [
        {
          uid: "1",
          title: "Due today",
          status: "TODO",
          dueDate: "2026-06-06",
          startDate: null,
          scheduledDate: null,
          completedDate: null,
          priority: "none",
          tags: [],
          recurrenceRule: "",
          body: "",
        },
      ],
    });

    const metadata = await tasksSource.getDailyMetadata(moment("2026-06-06"));

    expect(get(tasksStore).tasks).toHaveLength(1);
    expect(metadata.dots).toHaveLength(1);
    expect(metadata.dots[0].className).toBe("caldav-task");
    const sunday = moment("2027-01-03").locale("en");
    tasksStore.update(state => ({ ...state, tasks: [{ ...state.tasks[0], dueDate: "2026-12-28" }] }));
    expect((await tasksSource.getWeeklyMetadata(sunday)).dots).toHaveLength(1);
    expect((await tasksSource.getWeeklyMetadata(sunday.clone().add(1, "day"))).dots).toBeUndefined();
  });
});
