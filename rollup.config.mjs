import svelte from "rollup-plugin-svelte";
import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import typescript from "@rollup/plugin-typescript";
import autoPreprocess from "svelte-preprocess";
import { env } from "process";
import * as fs from "fs";
import * as path from "path";

const DIST_DIR = "dist";

function copyDirectory(src, dest) {
  if (!fs.existsSync(src)) return;

  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  fs.readdirSync(src, { withFileTypes: true }).forEach((entry) => {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
      return;
    }

    if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  });
}

function isSvelteCircularDependency(warning) {
  if (warning.code !== "CIRCULAR_DEPENDENCY") return false;
  const ids = Array.isArray(warning.ids) ? warning.ids : [];
  if (ids.length > 0) {
    return ids.every((id) => id.includes("node_modules/svelte/"));
  }
  return typeof warning.message === "string" && warning.message.includes("node_modules/svelte/");
}

// Let Obsidian load and unload all styles with the plugin. Svelte's injected
// styles survive reloads and can shadow updates to the same component.
function pluginStyles() {
  return {
    name: "plugin-styles",
    buildStart() {
      this.addWatchFile("styles.css");
    },
    transform(code, id) {
      if (!id.endsWith(".css")) return null;
      return { code: "", meta: { componentCss: code } };
    },
    generateBundle() {
      const styles = [fs.readFileSync("styles.css", "utf8")];
      for (const id of [...this.getModuleIds()].sort()) {
        const css = this.getModuleInfo(id).meta.componentCss;
        if (css) styles.push(css);
      }
      this.emitFile({ type: "asset", fileName: "styles.css", source: styles.join("\n") });
    },
  };
}

function copyAssets() {
  return {
    name: "copy-assets",
    writeBundle() {
      if (!fs.existsSync(DIST_DIR)) {
        fs.mkdirSync(DIST_DIR);
      }

      // Copy manifest.json
      if (fs.existsSync("manifest.json")) {
        fs.copyFileSync("manifest.json", path.join(DIST_DIR, "manifest.json"));
      }

      copyDirectory("bin", path.join(DIST_DIR, "bin"));
      copyDirectory("periodic_note_templates", path.join(DIST_DIR, "periodic_note_templates"));

      console.log(`[Build] Output generated in ${DIST_DIR}/`);
    }
  }
}

function assertMobileSafeEntry() {
  const desktopModules = "child_process|fs|path|crypto";
  const topLevelRequire = new RegExp(
    `^(?:var|let|const)\\s+[^\\n=]+?=\\s*require\\(["'](?:${desktopModules})["']\\)`,
    "m"
  );
  return {
    name: "assert-mobile-safe-entry",
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type !== "chunk" || !output.isEntry) continue;
        if (topLevelRequire.test(output.code)) {
          throw new Error(
            "Mobile-unsafe top-level Node module import found in the plugin entry bundle."
          );
        }
      }
    },
  };
}

export default {
  input: "src/main.ts",
  output: {
    format: "cjs",
    file: `${DIST_DIR}/main.js`,
    exports: "default",
    inlineDynamicImports: true,
  },
  external: ["obsidian", "fs", "os", "path", "crypto", "child_process"],
  onwarn(warning, warn) {
    if (isSvelteCircularDependency(warning)) return;
    warn(warning);
  },
  plugins: [
    svelte({
      emitCss: true,
      compilerOptions: {
        cssHash: ({ filename, hash }) => `wa-${hash(filename)}`,
      },
      preprocess: autoPreprocess(),
    }),
    pluginStyles(),
    typescript({ sourceMap: env.env === "DEV" }),
    resolve({
      browser: true,
      dedupe: ["svelte"],
    }),
    commonjs({
      include: "node_modules/**",
    }),
    assertMobileSafeEntry(),
    copyAssets(),
  ],
};
