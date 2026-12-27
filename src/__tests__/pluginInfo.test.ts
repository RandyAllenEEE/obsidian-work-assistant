/** @jest-environment jsdom */
import { readFileSync } from "node:fs";
import { getLanguage as hostLanguage, type PluginManifest, type PluginSettingTab } from "obsidian";
import { getLanguage, setLanguageOverride, translations } from "../i18n";
import { bindPluginInfo } from "../i18n/pluginInfo";

jest.mock("obsidian", () => ({ getLanguage: jest.fn() }));
const language = jest.mocked(hostLanguage);
const installed: PluginManifest = JSON.parse(readFileSync("manifest.json", "utf8"));

afterEach(() => {
  language.mockReset();
  setLanguageOverride();
  localStorage.clear();
});

function load(overrides: Partial<PluginManifest> = {}) {
  const manifest = { ...installed, ...overrides };
  const callbacks: (() => void)[] = [];
  const refresh = bindPluginInfo({ manifest, register: fn => { callbacks.push(fn); } });
  refresh();
  const tab = { name: "Work Assistant" } as PluginSettingTab & { name: string };
  refresh(tab);
  return { manifest, tab, refresh: () => refresh(tab), unload: () => callbacks.forEach(fn => fn()) };
}

test.each(["zh", "zh-cn", "ZH_HANS", "zh-TW", "zh-Hant"])("localizes both plugin surfaces in %s", locale => {
  language.mockReturnValue(locale);
  const { manifest, tab, unload } = load();
  expect(tab.name).toBe("工作助手");
  expect(manifest).toEqual({ ...installed, name: "工作助手", description: translations["zh-cn"]["plugin-description"] });
  unload();
  expect(manifest).toEqual(installed);
});

test.each(["en", "en-GB", "de", "zhx"])("uses English in %s even with a stale local language", locale => {
  language.mockReturnValue(locale);
  localStorage.setItem("language", "zh");
  const { manifest, tab } = load();
  expect(manifest).toEqual(installed);
  expect(tab.name).toBe("Work Assistant");
});

test("updates the same tab when the plugin override changes, then follows the app again", () => {
  language.mockReturnValue("zh");
  setLanguageOverride("en");
  const { tab, manifest, refresh, unload } = load();
  expect(tab.name).toBe("Work Assistant");
  setLanguageOverride("system-default");
  refresh();
  expect(tab.name).toBe("工作助手");
  language.mockReturnValue("en");
  refresh();
  expect(tab.name).toBe("Work Assistant");
  expect(manifest).toEqual(installed);
  setLanguageOverride("zh-cn");
  refresh();
  expect(tab.name).toBe("工作助手");
  manifest.description = "A replacement description";
  unload();
  expect(manifest).toEqual({ ...installed, description: "A replacement description" });
});

test("respects custom installed labels and tolerates getter-only tab names", () => {
  language.mockReturnValue("zh");
  const { tab, manifest, refresh } = load({ name: "Custom" });
  expect(tab.name).toBe("Custom");
  expect(manifest.description).toBe(installed.description);
  Object.defineProperty(tab, "name", { get: () => "Host label" });
  expect(refresh).not.toThrow();
});

test("falls back to the app preference when the language API is unavailable", () => {
  language.mockImplementation(() => { throw new Error("offline"); });
  localStorage.setItem("language", "zh-CN");
  expect(getLanguage()).toBe("zh-cn");
  expect(load().tab.name).toBe("工作助手");
});

test("manifest strings and translation keys agree, including all replacement tokens", () => {
  const en = translations.en, zh = translations["zh-cn"];
  expect(en["plugin-name"]).toBe(installed.name);
  expect(en["plugin-description"]).toBe(installed.description);
  expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
  const tokens = (s: string) => (s.match(/\{[\w-]+\}/g) ?? []).sort();
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    expect(zh[key].trim()).toBeTruthy();
    expect([key, tokens(zh[key])]).toEqual([key, tokens(en[key])]);
  }
});

test("refreshes just the cached name in our existing navigation element", () => {
  language.mockReturnValue("en");
  const { tab, refresh } = load();
  const navEl = document.createElement("div");
  const title = document.createElement("span");
  title.className = "vertical-tab-nav-item-title";
  title.textContent = "Work Assistant";
  const icon = document.createElement("i");
  navEl.append(icon, title);
  Object.assign(tab, { navEl });
  setLanguageOverride("zh-cn");
  refresh();
  expect(title.textContent).toBe("工作助手");
  expect(icon.parentNode).toBe(navEl);
  setLanguageOverride("en");
  refresh();
  expect(title.textContent).toBe("Work Assistant");
  title.textContent = "Custom label";
  setLanguageOverride("zh-cn");
  refresh();
  expect(title.textContent).toBe("Custom label");
});
