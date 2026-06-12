/**
 * Plugin loading (vpype-js's take on vpype's entry-point plugins, Node-only).
 *
 * Plugins are loaded from the repeatable `--plugin <module-or-path>` global
 * option and/or the VPYPE_JS_PLUGINS environment variable (comma-separated).
 * A plugin module either:
 *  - default-exports `function (api) { ... }` receiving the vpype-js plugin
 *    API (registerCommand, option types, model classes), or
 *  - self-registers by importing vpype-js directly (works when vpype-js is
 *    resolvable from the plugin).
 *
 * A broken plugin prints a warning instead of killing the CLI (mirroring
 * vpype's _BrokenCommand behavior).
 */

import { Color } from "../color";
import { Document } from "../model/document";
import { LineCollection } from "../model/line-collection";
import * as units from "../units";
import * as optionTypes from "./option-types";
import { registerCommand } from "./registry";

export interface PluginApi {
  registerCommand: typeof registerCommand;
  optionTypes: typeof optionTypes;
  Document: typeof Document;
  LineCollection: typeof LineCollection;
  Color: typeof Color;
  units: typeof units;
}

export function pluginApi(): PluginApi {
  return { registerCommand, optionTypes, Document, LineCollection, Color, units };
}

/** Load one plugin module (path or bare module specifier). */
async function loadPlugin(spec: string): Promise<void> {
  const { nodeUrl, ensureNodeModules } = await import("./node-symbols");
  const { pathToFileURL } = await nodeUrl();
  const { fs, path } = await ensureNodeModules();

  let target = spec;
  const resolved = path.resolve(spec);
  if (fs.existsSync(resolved)) target = pathToFileURL(resolved).href;

  const module = (await import(/* @vite-ignore */ /* webpackIgnore: true */ target)) as {
    default?: (api: PluginApi) => void | Promise<void>;
  };
  if (typeof module.default === "function") {
    await module.default(pluginApi());
  }
}

/** Load all plugins from --plugin specs and VPYPE_JS_PLUGINS. */
export async function loadPlugins(specs: string[]): Promise<void> {
  const fromEnv = (process.env.VPYPE_JS_PLUGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const spec of [...fromEnv, ...specs]) {
    try {
      await loadPlugin(spec);
    } catch (err) {
      console.error(
        `warning: could not load plugin '${spec}': ${err instanceof Error ? err.message : err}`
      );
    }
  }
}
