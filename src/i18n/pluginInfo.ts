import type { Plugin, PluginSettingTab } from "obsidian";
import { getLanguage, t } from "./index";

// Obsidian reads the in-memory manifest when creating the community plugin
// list and copies its name into the settings tab during registration.
export function bindPluginInfo(plugin: Pick<Plugin, "manifest" | "register">): (tab?: PluginSettingTab) => void {
  const { manifest } = plugin;
  const original = { name: manifest.name, description: manifest.description };
  const owned = { ...original };
  function restore(): void {
    if (manifest.name === owned.name && owned.name !== original.name) Reflect.set(manifest, "name", original.name);
    if (manifest.description === owned.description && owned.description !== original.description) {
      Reflect.set(manifest, "description", original.description);
    }
  }
  plugin.register(restore);

  return (tab) => {
    const language = getLanguage();
    // Respect custom names and other extensions' changes. Nothing is saved
    // to manifest.json, so the public plugin identity stays stable.
    if (original.name === t("plugin-name", "en") && manifest.name === owned.name) {
      owned.name = t("plugin-name", language);
      if (manifest.name !== owned.name) Reflect.set(manifest, "name", owned.name);
      if (manifest.description === owned.description && original.description === t("plugin-description", "en")) {
        owned.description = t("plugin-description", language);
        if (manifest.description !== owned.description) Reflect.set(manifest, "description", owned.description);
      }
    }
    // Obsidian 1.16 caches the navigation label when registering a tab.
    // Neither property is in the public SDK. Restrict the fallback to our
    // own title element and leave labels customized by other plugins alone.
    if (!tab) return;
    const previous = Reflect.get(tab, "name");
    if (previous === manifest.name || !Reflect.set(tab, "name", manifest.name)) return;
    const nav: HTMLElement | undefined = Reflect.get(tab, "navEl");
    const title = nav?.querySelector<HTMLElement>(".vertical-tab-nav-item-title");
    if (title && title.textContent === previous) title.textContent = manifest.name;
  };
}
