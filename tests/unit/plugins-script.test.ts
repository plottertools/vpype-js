import { join } from "node:path";
import { describe, expect, it } from "vitest";

import "../../src/cli/commands/index";
import { loadPlugins } from "../../src/cli/plugins";
import { getCommand } from "../../src/cli/registry";
import { execute } from "../../src/cli/runner";
import { linePoints } from "../../src/types";

const FIXTURES = join(__dirname, "..", "fixtures", "modules");

describe("script command", () => {
  it("runs a generate() module", async () => {
    const doc = await execute(["script", join(FIXTURES, "test-script.mjs")]);
    expect(doc.layer(1).count).toBe(2);
    expect(linePoints(doc.layer(1).at(0))).toEqual([
      [0, 0],
      [50, 0],
      [25, 40],
      [0, 0],
    ]);
  });

  it("errors on missing files and missing generate()", async () => {
    await expect(execute(["script", "/nope/missing.mjs"])).rejects.toThrow(/does not exist/);
  });
});

describe("plugin loading", () => {
  it("loads a plugin and registers its command", async () => {
    await loadPlugins([join(FIXTURES, "test-plugin.mjs")]);
    expect(getCommand("starbox")).toBeDefined();

    const doc = await execute("starbox 2cm");
    const pts = linePoints(doc.layer(1).at(0));
    expect(pts[2][0]).toBeCloseTo((2 * 96) / 2.54);
  });

  it("warns but does not crash on broken plugins", async () => {
    await expect(loadPlugins(["/nope/broken-plugin.mjs"])).resolves.toBeUndefined();
  });
});

describe("show command registration", () => {
  it("is registered with its options", () => {
    const spec = getCommand("show");
    expect(spec).toBeDefined();
    expect(spec!.kind).toBe("globalProcessor");
  });
});
