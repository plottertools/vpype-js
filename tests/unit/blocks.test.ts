import { describe, expect, it } from "vitest";

import "../../src/cli/commands/index";
import { execute } from "../../src/cli/runner";
import { linePoints } from "../../src/types";

const MM = 96 / 25.4;

describe("repeat", () => {
  it("repeats the enclosed commands", async () => {
    const doc = await execute("repeat 3 line 0 0 10 10 end");
    expect(doc.layer(1).count).toBe(3);
  });

  it("exposes _i and _n", async () => {
    const doc = await execute("repeat 3 line -l '%_i+1%' 0 0 10 '%_n%' end");
    expect([...doc.ids()].sort()).toEqual([1, 2, 3]);
    for (const lid of [1, 2, 3]) {
      expect(linePoints(doc.layer(lid).at(0))[1][1]).toBe(3);
    }
  });

  it("works with explicit begin", async () => {
    const doc = await execute("begin repeat 2 line 0 0 10 10 end");
    expect(doc.layer(1).count).toBe(2);
  });
});

describe("grid", () => {
  it("creates an NX x NY grid with offsets", async () => {
    const doc = await execute("grid -o 10 20 3 2 circle 5 5 2 end");
    expect(doc.layer(1).count).toBe(6);
    const bounds = doc.bounds()!;
    expect(bounds[0]).toBeCloseTo(3);
    expect(bounds[2]).toBeCloseTo(27); // 2*10 + 5 + 2
    expect(bounds[3]).toBeCloseTo(27); // 1*20 + 5 + 2
  });

  it("sets the page size from the grid dimensions", async () => {
    const doc = await execute("grid -o 10 20 3 2 line 0 0 1 1 end");
    expect(doc.pageSize).toEqual([30, 40]);
  });

  it("keeps the page size with -k", async () => {
    const doc = await execute("pagesize 100x200 grid -k -o 10 20 3 2 line 0 0 1 1 end");
    expect(doc.pageSize).toEqual([100, 200]);
  });

  it("exposes _x, _y, _i variables", async () => {
    const doc = await execute("grid -o 100 100 2 2 line -l '%_i+1%' '%_x%' '%_y%' 1 1 end");
    expect(doc.count()).toBe(4);
    // layer 4 = cell (1,1) translated by (100, 100): starts at (1+100, 1+100)
    expect(linePoints(doc.layer(4).at(0))[0]).toEqual([101, 101]);
  });
});

describe("forlayer", () => {
  it("iterates over layers in isolation", async () => {
    const doc = await execute(
      "line -l 1 0 0 10 10 line -l 2 20 20 30 30 forlayer translate '%_lid*100%' 0 end"
    );
    expect(linePoints(doc.layer(1).at(0))[0][0]).toBe(100);
    expect(linePoints(doc.layer(2).at(0))[0][0]).toBe(220);
  });

  it("exposes layer metadata variables", async () => {
    const doc = await execute(
      "line -l 1 0 0 10 10 name -l 1 alpha line -l 2 0 0 10 10 name -l 2 beta " +
        "forlayer name -l '%_lid%' '%_name%-%_i%-%_n%' end"
    );
    expect(doc.layer(1).property("vp_name")).toBe("alpha-0-2");
    expect(doc.layer(2).property("vp_name")).toBe("beta-1-2");
  });

  it("supports _prop read/write", async () => {
    const doc = await execute(
      "line 0 0 10 10 penwidth 3 forlayer eval '_prop.test = _prop.vp_pen_width * 2' end"
    );
    expect(doc.layer(1).property("test")).toBe(6);
  });
});

describe("nested blocks", () => {
  it("supports a grid of repeats", async () => {
    const doc = await execute("grid -o 50 50 2 1 repeat 2 line 0 '%_i*10%' 10 10 end end");
    // 2 cells x 2 repeats = 4 lines
    expect(doc.layer(1).count).toBe(4);
  });
});

describe("block error handling", () => {
  it("errors when begin is not followed by a block command", async () => {
    await expect(execute("begin line 0 0 10 10 end")).rejects.toThrow(
      /block command must always follow 'begin'/
    );
  });

  it("errors on end without begin", async () => {
    await expect(execute("line 0 0 10 10 end")).rejects.toThrow(/matching 'begin'/);
  });

  it("errors on missing end", async () => {
    await expect(execute("repeat 3 line 0 0 10 10")).rejects.toThrow(/missing its 'end'/);
  });
});

describe("forfile", () => {
  it("iterates over matching files", async () => {
    const doc = await execute(
      "forfile 'tests/fixtures/test_svg/misc/multilayer*.svg' read -m '%_path%' end"
    );
    // multilayer.svg, multilayer_by_attributes.svg, multilayer_empty_layer.svg,
    // multilayer_named_layers.svg
    expect(doc.layer(1).count).toBeGreaterThan(0);
  });

  it("exposes file variables", async () => {
    const doc = await execute(
      "forfile 'tests/fixtures/test_svg/misc/multilayer.svg' eval 'gprop.stem = _stem; gprop.n = _n' end"
    );
    expect(doc.property("stem")).toBe("multilayer");
    expect(doc.property("n")).toBe(1);
  });
});

describe("page size propagation in blocks (Python semantics)", () => {
  it("grid overwrites a read page size unless -k", async () => {
    const doc = await execute(`pagesize a4 grid -o '1cm' '1cm' 2 2 line 0 0 1 1 end`);
    expect(doc.pageSize![0]).toBeCloseTo(2 * 10 * MM);
    expect(doc.pageSize![1]).toBeCloseTo(2 * 10 * MM);
  });
});
