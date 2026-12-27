import { ObsidianMapper } from "../services/caldav/tasks/obsidianMapper";
import type { ObsidianTask } from "../services/caldav/tasks/obsidianTasksWrapper";

function fakeTask(overrides: Partial<ObsidianTask> = {}): ObsidianTask {
  return {
    description: "Write proposal #sync",
    status: { configuration: { symbol: " ", name: "Todo", type: "TODO" } },
    isDone: false,
    priority: "1",
    tags: ["sync", "client"],
    taskLocation: { path: "Inbox.md" },
    originalMarkdown: "- [ ] Write proposal #sync",
    createdDate: { format: () => "2026-06-01" },
    startDate: null,
    scheduledDate: null,
    dueDate: { format: () => "2026-06-08" },
    doneDate: null,
    cancelledDate: null,
    recurrence: { toText: () => "every week" },
    id: "20260606-abc",
    ...overrides,
  };
}

describe("ObsidianMapper", () => {
  test.each(["highest", "high", "medium", "none", "low", "lowest"].map((name, i) => [String(i), name]))(
    "maps priority %s to %s", (priority, label) => {
      expect(new ObsidianMapper().toCommonTask(fakeTask({ priority }), "id").priority).toBe(label);
    });
  test("preserves references and anchors when removing tags", () => {
    const description = "查看 #42 https://a.test/#ref [[笔记#标题]] #研究/保护 #sync";
    expect(new ObsidianMapper().toCommonTask(fakeTask({ description }), "id").title)
      .toBe("查看 #42 https://a.test/#ref [[笔记#标题]]");
  });

  test("maps obsidian-tasks cache objects to CommonTask", () => {
    const mapper = new ObsidianMapper();

    const common = mapper.toCommonTask(fakeTask(), "20260606-abc", "Body line");

    expect(common.uid).toBe("20260606-abc");
    expect(common.title).toBe("Write proposal");
    expect(common.dueDate).toBe("2026-06-08");
    expect(common.createdDate).toBe("2026-06-01");
    expect(common.priority).toBe("high");
    expect(common.tags).toEqual(["sync", "client"]);
    expect(common.recurrenceRule).toBe("FREQ=WEEKLY");
    expect(common.body).toBe("Body line");
  });
});
