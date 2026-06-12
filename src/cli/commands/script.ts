/**
 * script command (vpype-js's take on vpype's Python script command):
 * dynamic-imports a JS module and calls its exported generate() function,
 * which must return geometry acceptable to LineCollection (an array of lines
 * as interleaved arrays, point tuples, or {x, y} objects). Node-only.
 */

import { LineCollection } from "../../model/line-collection";
import type { LineLike } from "../../types";
import { CliError, PathType } from "../option-types";
import { registerCommand } from "../registry";

registerCommand({
  name: "script",
  group: "Generators",
  kind: "generator",
  help: "Call a JS module's generate() function to generate geometries (coordinates in px).",
  args: [{ name: "file", type: PathType }],
  execute: async (opts) => {
    const { nodeUrl, ensureNodeModules } = await import("../node-symbols");
    const { pathToFileURL } = await nodeUrl();
    const { fs, path } = await ensureNodeModules();

    const file = opts.file as string;
    const resolved = path.resolve(file);
    if (!fs.existsSync(resolved)) {
      throw new CliError(`script: file '${file}' does not exist`);
    }

    // cache-bust so repeated runs in the same process pick up edits
    const url = pathToFileURL(resolved).href + "?t=" + Date.now();
    let module: { generate?: () => unknown };
    try {
      module = (await import(/* @vite-ignore */ /* webpackIgnore: true */ url)) as {
        generate?: () => unknown;
      };
    } catch (err) {
      throw new CliError(
        `script: failed to load '${file}': ${err instanceof Error ? err.message : err}`
      );
    }

    if (typeof module.generate !== "function") {
      throw new CliError(`script: '${file}' must export a generate() function`);
    }

    let result: unknown;
    try {
      result = await module.generate();
    } catch (err) {
      throw new CliError(
        `script: generate() failed: ${err instanceof Error ? err.message : err}`
      );
    }

    if (result instanceof LineCollection) return result;
    try {
      return new LineCollection(result as Iterable<LineLike>);
    } catch (err) {
      throw new CliError(
        `script: generate() returned unsupported geometry: ` +
          `${err instanceof Error ? err.message : err}`
      );
    }
  },
});
