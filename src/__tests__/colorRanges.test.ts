import { SaveQueue, commitSettings } from "../utils/settings/save-queue";
import { changeBoundary, defaultRanges, heatmapLevel, validRanges } from "../colorRanges";

test("editing a shared boundary never changes the live intervals before save", () => {
  const original = defaultRanges();
  const draft = original.map(range => ({ ...range }));
  expect([0, 149, 150, 1500].map(n => heatmapLevel(n, original))).toEqual([-1, 0, 1, 4]);
  changeBoundary(draft, 0, 199);
  expect(validRanges(draft)).toBe(true);
  expect([199, 200].map(n => heatmapLevel(n, draft))).toEqual([0, 1]);
  expect(original).toEqual(defaultRanges());
  expect(draft[4].max).toBe(Infinity);
});

test.each([{ min: 1 }, { max: NaN }, { max: 150 }, { max: 148 }, { max: 1.5 }, { opacity: -0.1 }, { opacity: 1.01 }])(
  "rejects gaps, overlaps and invalid values %j", patch => {
    const ranges = defaultRanges();
    Object.assign(ranges[0], patch);
    expect(validRanges(ranges)).toBe(false);
  }
);

test("a failed reset restores the five saved levels before the next write", async () => {
  const edited = defaultRanges();
  changeBoundary(edited, 0, 199);
  const state = { ranges: defaultRanges(), enabled: false };
  const writes: typeof state[] = [];
  const writer = new SaveQueue(() => state, async snapshot => {
    writes.push(snapshot);
    if (writes.length === 1) throw Error("disk full");
  }, undefined, value => structuredClone(value));
  const reset = commitSettings(undo => writer.request(0, undo), () => { state.ranges = edited; });
  state.enabled = true;
  const next = writer.request();
  await expect(reset).rejects.toThrow();
  await next;
  expect(writes[1].ranges[0].max).toBe(199);
  expect(writes[1].ranges[4].max).toBe(Infinity);
  expect(writes[1].enabled).toBe(true);
});
