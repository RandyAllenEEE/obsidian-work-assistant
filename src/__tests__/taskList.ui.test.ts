/** @jest-environment jsdom */
import { TextDecoder, TextEncoder } from "util";
Object.assign(globalThis, { TextDecoder, TextEncoder });
import { nodeResolve } from "@rollup/plugin-node-resolve";
import { compile } from "svelte/compiler";
import { readFileSync } from "fs";
import { actionButton } from "../ui/nativeControls";
import * as grouping from "../ui/taskGrouping";
import moment from "moment";

jest.mock("obsidian", () => ({
  ButtonComponent: class {
    buttonEl = document.createElement("button");
    constructor(host: HTMLElement) { host.append(this.buttonEl); }
    setClass(name: string) { this.buttonEl.classList.add(name); return this; }
    onClick(fn: EventListener) { this.buttonEl.addEventListener("click", fn); return this; }
    setDisabled(value: boolean) { this.buttonEl.disabled = value; return this; }
  },
}));

// Use the same Svelte 5 client compiler as the production bundle. The test
// replaces only the host boundary and the tasks store, with no vault access.
async function mountList(completeTask: jest.Mock) {
  const source = readFileSync("src/ui/TaskList.svelte", "utf8");
  const panel = compile(source, { generate: "client" }).js.code;
  const { rollup } = await import("rollup");
  const build = await rollup({
    input: "entry",
    makeAbsoluteExternalsRelative: false,
    external: ["src/ui/nativeControls", "./taskGrouping", "../i18n", "obsidian"],
    onwarn(warning, warn) { if (warning.code !== "CIRCULAR_DEPENDENCY") warn(warning); },
    plugins: [{
      name: "sidebar-test",
      resolveId: id => ["entry", "panel", "./stores"].includes(id) ? id : null,
      load(id) {
        if (id === "panel") return panel;
        if (id === "./stores") return 'import {writable} from "svelte/store"; export const tasksStore = writable({tasks:[],ready:true})';
        if (id === "entry") return 'import {mount, flushSync, unmount} from "svelte"; import Panel from "panel"; import {tasksStore} from "./stores"; export {Panel,mount,flushSync,unmount,tasksStore};';
        return null;
      },
    }, nodeResolve({ browser: true })],
  });
  const { output } = await build.generate({ format: "cjs" });
  await build.close();
  const deps = { "src/ui/nativeControls": { actionButton }, "./taskGrouping": grouping,
    "../i18n": { t: (key: string) => key }, obsidian: { Notice: jest.fn() } };
  const run = new Function("exports", "require", output[0].code + "\nreturn exports;");
  const client = run({}, (id: keyof typeof deps) => {
    if (!deps[id]) throw new Error("Missing dependency " + id);
    return deps[id];
  });
  const view = client.mount(client.Panel, { target: document.body, props: {
    todayDate: "2027-01-03", taskSyncManager: { completeTask },
  } });
  return { ...client, view };
}

test("title only expands, remains attached across groups, and checkbox retries after failure", async () => {
  Object.assign(window, { moment });
  const complete = jest.fn();
  let finish: (value: boolean) => void;
  complete.mockImplementationOnce(() => new Promise(resolve => finish = resolve)).mockResolvedValueOnce(true);
  const { view, tasksStore, flushSync, unmount } = await mountList(complete);
  const task = { uid: "abc", title: "整理实验", status: "TODO", body: "记录波形", tags: ["研究"], priority: "none" };
  const publish = (dueDate: string | null) => flushSync(() => tasksStore.set({ ready: true, tasks: [{ ...task, dueDate }] }));
  publish(null);
  const title = () => document.querySelector<HTMLButtonElement>(".task-action button");
  const check = () => document.querySelector<HTMLInputElement>('input[type="checkbox"]');
  expect(title().textContent).toContain("整理实验");
  title().click();
  flushSync();
  expect(title().getAttribute("aria-expanded")).toBe("true");
  expect(document.body.textContent).toContain("记录波形");
  title().click();
  flushSync();
  expect(document.body.textContent).not.toContain("记录波形");
  title().click();
  publish("2027-01-04");
  expect(document.body.textContent).toContain("记录波形");
  expect(complete).not.toHaveBeenCalled();
  check().click();
  flushSync();
  expect(check().disabled).toBe(true);
  check().click();
  expect(complete).toHaveBeenCalledTimes(1);
  finish(false);
  await Promise.resolve();
  flushSync();
  expect(check().disabled).toBe(false);
  expect(check().checked).toBe(false);
  expect(title().getAttribute("aria-expanded")).toBe("true");
  check().click();
  await Promise.resolve();
  flushSync();
  expect(complete).toHaveBeenCalledTimes(2);
  expect(title().getAttribute("aria-expanded")).toBe("false");
  await unmount(view);
}, 15_000);
