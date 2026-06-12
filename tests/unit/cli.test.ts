import { describe, expect, it } from "vitest";

import "../../src/cli/commands/index";
import { parsePipeline, tokenize } from "../../src/cli/parser";
import { execute } from "../../src/cli/runner";
import { Document } from "../../src/model/document";
import { LineCollection } from "../../src/model/line-collection";
import { linePoints } from "../../src/types";

describe("tokenize", () => {
  it("splits on whitespace and honors quotes", () => {
    expect(tokenize("read in.svg linemerge -t 0.1mm")).toEqual([
      "read",
      "in.svg",
      "linemerge",
      "-t",
      "0.1mm",
    ]);
    expect(tokenize("name 'my layer' propset -g key \"some value\"")).toEqual([
      "name",
      "my layer",
      "propset",
      "-g",
      "key",
      "some value",
    ]);
  });
});

describe("parsePipeline", () => {
  it("parses chained commands with options", () => {
    const commands = parsePipeline(
      tokenize("line 0 0 10 10 linemerge -t 0.5mm linesort --two-opt -p 10")
    );
    expect(commands.map((c) => c.spec.name)).toEqual(["line", "linemerge", "linesort"]);
    expect(commands[1].opts.tolerance).toBeCloseTo((0.5 * 96) / 25.4);
    expect(commands[2].opts.twoOpt).toBe(true);
    expect(commands[2].opts.passes).toBe(10);
  });

  it("fails fast on unknown commands", () => {
    expect(() => parsePipeline(tokenize("line 0 0 10 10 linesrot"))).toThrow(/no such command/);
  });

  it("fails on unknown options", () => {
    expect(() => parsePipeline(tokenize("linemerge --bogus"))).toThrow(/no such option/);
  });

  it("handles negative numbers as positional values", () => {
    const commands = parsePipeline(tokenize("translate -5mm 0"));
    expect(commands[0].opts.offset).toEqual([(-5 * 96) / 25.4, 0]);
  });

  it("handles the end-of-options marker", () => {
    const commands = parsePipeline(tokenize("translate -- -2cm 3cm"));
    const [dx, dy] = commands[0].opts.offset as [number, number];
    expect(dx).toBeCloseTo((-2 * 96) / 2.54);
    expect(dy).toBeCloseTo((3 * 96) / 2.54);
  });

  it("parses multi-value options", () => {
    const commands = parsePipeline(tokenize("rect -r 1 2 3 4 0 0 100 100"));
    expect(commands[0].opts.radii).toEqual([1, 2, 3, 4]);
    expect(commands[0].opts.x).toBe(0);
    expect(commands[0].opts.height).toBe(100);
  });

  it("collects repeated options", () => {
    const commands = parsePipeline(tokenize("read -a stroke -a stroke-width file.svg"));
    expect(commands[0].opts.attr).toEqual(["stroke", "stroke-width"]);
  });

  it("parses layer options", () => {
    const commands = parsePipeline(tokenize("linemerge -l 1,3 translate -l all 0 0"));
    expect(commands[0].opts.layer).toEqual([1, 3]);
    expect(commands[1].opts.layer).toBe("all");
  });

  it("allows positional values that match command names", () => {
    const commands = parsePipeline(tokenize("name circle"));
    expect(commands).toHaveLength(1);
    expect(commands[0].opts.name).toBe("circle");
  });
});

describe("execute", () => {
  it("runs a generation pipeline", async () => {
    const doc = await execute("line 0 0 100 100 circle 50 50 30");
    expect(doc.count()).toBe(1);
    expect(doc.layer(1).count).toBe(2);
  });

  it("targets layers with -l", async () => {
    const doc = await execute("line -l 2 0 0 10 10 line -l 4 0 0 5 5");
    expect([...doc.ids()].sort()).toEqual([2, 4]);
  });

  it("stacks generators on the target layer by default", async () => {
    const doc = await execute("line -l 3 0 0 10 10 line 5 5 8 8");
    expect(doc.ids()).toEqual([3]);
    expect(doc.layer(3).count).toBe(2);
  });

  it("operates on a provided document", async () => {
    const input = new Document();
    input.add(
      new LineCollection([
        [0, 0, 10, 0],
        [10, 0, 20, 0],
      ]),
      1
    );
    const doc = await execute("linemerge -t 0.01", input);
    expect(doc.layer(1).count).toBe(1);
  });

  it("applies layer processors to selected layers only", async () => {
    const doc = await execute(
      "line -l 1 0 0 10 10 line -l 2 20 20 30 30 translate -l 2 100 0"
    );
    expect(linePoints(doc.layer(1).at(0))[0]).toEqual([0, 0]);
    expect(linePoints(doc.layer(2).at(0))[0]).toEqual([120, 20]);
  });

  it("runs transforms and layout", async () => {
    const doc = await execute("rect 0 0 100 100 layout -m 1cm a4");
    expect(doc.pageSize![0]).toBeCloseTo((210 * 96) / 25.4);
    const bounds = doc.bounds()!;
    expect(bounds[0]).toBeCloseTo((1 * 96) / 2.54);
  });

  it("sets metadata via commands", async () => {
    const doc = await execute("line 0 0 10 10 color red penwidth 0.3mm name test");
    expect(String(doc.layer(1).property("vp_color"))).toBe("#ff0000");
    expect(doc.layer(1).property("vp_pen_width")).toBeCloseTo((0.3 * 96) / 25.4);
    expect(doc.layer(1).property("vp_name")).toBe("test");
  });

  it("applies pen configurations", async () => {
    const doc = await execute("line 0 0 10 10 pens cmyk");
    expect(doc.layer(1).property("vp_name")).toBe("cyan");
    expect(doc.count()).toBe(4);
  });

  it("performs layer operations", async () => {
    const doc = await execute("line -l 1 0 0 10 10 lcopy 1 new lmove 1 2");
    expect(doc.exists(1)).toBe(false);
    expect(doc.layer(2).count).toBe(2);
  });
});
