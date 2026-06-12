import { describe, expect, it } from "vitest";

import { Document } from "../../src/model/document";
import { LineCollection } from "../../src/model/line-collection";
import {
  filterLines,
  layout,
  lcopy,
  ldelete,
  linesimplify,
  linesort,
  lmove,
  lswap,
  multipass,
  pagerotate,
  pagesize,
  reverse,
  rotate,
  scale,
  scaleto,
  snap,
  splitall,
  splitdist,
  squiggles,
  trim,
} from "../../src/ops";
import { setSeed } from "../../src/rng";
import { linePoints } from "../../src/types";

describe("linesort", () => {
  it("reduces pen-up distance with greedy sorting", () => {
    const lc = new LineCollection([
      [0, 0, 10, 0],
      [100, 0, 110, 0],
      [10, 0, 20, 0],
      [110, 0, 120, 0],
    ]);
    const before = lc.penUpLength()[0];
    const sorted = linesort(lc.clone(lc.lines.map((l) => l.slice())));
    expect(sorted.penUpLength()[0]).toBeLessThanOrEqual(before);
  });

  it("never increases pen-up distance", () => {
    setSeed(1234);
    for (let trial = 0; trial < 5; trial++) {
      const lines: number[][] = [];
      for (let i = 0; i < 50; i++) {
        lines.push([
          Math.random() * 100,
          Math.random() * 100,
          Math.random() * 100,
          Math.random() * 100,
        ]);
      }
      const lc = new LineCollection(lines);
      const before = lc.penUpLength()[0];
      const sorted = linesort(lc.clone(lc.lines.map((l) => l.slice())));
      expect(sorted.penUpLength()[0]).toBeLessThanOrEqual(before + 1e-9);
    }
  });

  it("two-opt further reduces or equals greedy pen-up distance", () => {
    const lines: number[][] = [];
    for (let i = 0; i < 60; i++) {
      lines.push([
        Math.random() * 100,
        Math.random() * 100,
        Math.random() * 100,
        Math.random() * 100,
      ]);
    }
    const greedy = linesort(new LineCollection(lines.map((l) => [...l])));
    const optimized = linesort(new LineCollection(lines.map((l) => [...l])), {
      twoOpt: true,
      passes: 50,
    });
    expect(optimized.penUpLength()[0]).toBeLessThanOrEqual(greedy.penUpLength()[0] + 1e-9);
    expect(optimized.count).toBe(lines.length);
    // total drawn length is preserved
    const lengthOf = (lc: LineCollection) => lc.length();
    expect(lengthOf(optimized)).toBeCloseTo(lengthOf(new LineCollection(lines)), 6);
  });

  it("keeps single-line collections untouched", () => {
    const lc = new LineCollection([[0, 0, 1, 1]]);
    expect(linesort(lc)).toBe(lc);
  });
});

describe("linesimplify", () => {
  it("removes collinear points", () => {
    const lc = new LineCollection([[0, 0, 1, 0, 2, 0, 3, 0, 10, 0]]);
    const out = linesimplify(lc, { tolerance: 0.01 });
    expect(linePoints(out.at(0))).toEqual([
      [0, 0],
      [10, 0],
    ]);
  });

  it("keeps deviating points beyond tolerance", () => {
    const lc = new LineCollection([[0, 0, 5, 3, 10, 0]]);
    const out = linesimplify(lc, { tolerance: 1 });
    expect(out.at(0).length / 2).toBe(3);
  });

  it("respects the tolerance", () => {
    const lc = new LineCollection([[0, 0, 5, 0.5, 10, 0]]);
    const out = linesimplify(lc, { tolerance: 1 });
    expect(linePoints(out.at(0))).toEqual([
      [0, 0],
      [10, 0],
    ]);
  });
});

describe("multipass", () => {
  it("doubles each line with a mirrored copy", () => {
    const lc = new LineCollection([[0, 0, 5, 0, 10, 0]]);
    const out = multipass(lc, { count: 2 });
    expect(linePoints(out.at(0))).toEqual([
      [0, 0],
      [5, 0],
      [10, 0],
      [5, 0],
      [0, 0],
    ]);
  });

  it("alternates direction for higher counts", () => {
    const lc = new LineCollection([[0, 0, 10, 0]]);
    const out = multipass(lc, { count: 3 });
    expect(linePoints(out.at(0))).toEqual([
      [0, 0],
      [10, 0],
      [0, 0],
      [10, 0],
    ]);
  });

  it("returns input unchanged for count < 2", () => {
    const lc = new LineCollection([[0, 0, 10, 0]]);
    expect(multipass(lc, { count: 1 })).toBe(lc);
  });
});

describe("splitall", () => {
  it("splits paths into segments and drops zero-length ones", () => {
    const lc = new LineCollection([[0, 0, 5, 0, 5, 0, 10, 0]]);
    const out = splitall(lc);
    expect(out.count).toBe(2);
    expect(linePoints(out.at(0))).toEqual([
      [0, 0],
      [5, 0],
    ]);
    expect(linePoints(out.at(1))).toEqual([
      [5, 0],
      [10, 0],
    ]);
  });
});

describe("filterLines", () => {
  it("filters by length", () => {
    const lc = new LineCollection([
      [0, 0, 1, 0],
      [0, 0, 10, 0],
      [0, 0, 100, 0],
    ]);
    filterLines(lc, { minLength: 5, maxLength: 50 });
    expect(lc.count).toBe(1);
    expect(lc.at(0)[2]).toBe(10);
  });

  it("filters by closed-ness", () => {
    const lc = new LineCollection([
      [0, 0, 10, 0, 10, 10, 0, 0],
      [0, 0, 10, 0],
    ]);
    const closedOnly = lc.clone(lc.lines.map((l) => l.slice()));
    filterLines(closedOnly, { closed: true });
    expect(closedOnly.count).toBe(1);

    filterLines(lc, { notClosed: true });
    expect(lc.count).toBe(1);
  });
});

describe("snap", () => {
  it("snaps points to grid and deduplicates", () => {
    const lc = new LineCollection([[0.1, 0.1, 0.9, 0.2, 1.1, 0.1, 2.2, 1.9]]);
    const out = snap(lc, 1);
    expect(linePoints(out.at(0))).toEqual([
      [0, 0],
      [1, 0],
      [2, 2],
    ]);
  });

  it("drops degenerate paths", () => {
    const lc = new LineCollection([[0.1, 0.1, 0.2, 0.2]]);
    const out = snap(lc, 1);
    expect(out.count).toBe(0);
  });

  it("uses round-half-to-even like numpy", () => {
    const lc = new LineCollection([[0.5, 1.5, 2.5, 3.5]]);
    const out = snap(lc, 1);
    // np.round: 0.5->0, 1.5->2, 2.5->2, 3.5->4
    expect(linePoints(out.at(0))).toEqual([
      [0, 2],
      [2, 4],
    ]);
  });
});

describe("reverse", () => {
  it("reverses line order, optionally flipping", () => {
    const lc = new LineCollection([
      [0, 0, 1, 1],
      [2, 2, 3, 3],
    ]);
    reverse(lc);
    expect(linePoints(lc.at(0))).toEqual([
      [2, 2],
      [3, 3],
    ]);
    reverse(lc, true);
    expect(linePoints(lc.at(0))).toEqual([
      [1, 1],
      [0, 0],
    ]);
  });
});

describe("trim", () => {
  it("trims by margins relative to bounds", () => {
    const doc = new Document();
    doc.add(
      new LineCollection([
        [0, 0, 100, 50],
        [0, 50, 100, 0],
      ]),
      1
    );
    trim(doc, 10, 5);
    expect(doc.bounds()).toEqual([10, 5, 90, 45]);
  });

  it("collapses when margins exceed dimensions", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 1);
    trim(doc, 20, 20);
    expect(doc.layer(1).count).toBe(0);
  });
});

describe("splitdist", () => {
  it("splits layers by cumulative distance", () => {
    const doc = new Document();
    doc.add(
      new LineCollection([
        [0, 0, 10, 0],
        [0, 1, 10, 1],
        [0, 2, 10, 2],
      ]),
      1
    );
    const out = splitdist(doc, 15);
    // 10 + 10 >= 15 -> first layer gets 2 lines; remaining line goes to a new layer
    expect(out.layer(1).count).toBe(2);
    expect(out.count()).toBe(2);
  });
});

describe("pagesize / layout / pagerotate", () => {
  it("sets page size with orientation", () => {
    const doc = new Document();
    pagesize(doc, [100, 200]);
    expect(doc.pageSize).toEqual([100, 200]);
    pagesize(doc, [100, 200], true);
    expect(doc.pageSize).toEqual([200, 100]);
  });

  it("centers content on the page", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 1);
    layout(doc, [100, 100]);
    expect(doc.pageSize).toEqual([100, 100]);
    expect(doc.bounds()).toEqual([45, 45, 55, 55]);
  });

  it("fits to margins", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 1);
    layout(doc, [100, 100], { margin: 10 });
    const b = doc.bounds()!;
    expect(b[0]).toBeCloseTo(10);
    expect(b[1]).toBeCloseTo(10);
    expect(b[2]).toBeCloseTo(90);
    expect(b[3]).toBeCloseTo(90);
  });

  it("handles tight page size", () => {
    const doc = new Document();
    doc.add(new LineCollection([[5, 5, 15, 25]]), 1);
    layout(doc, [0, 0], { margin: 10 });
    expect(doc.pageSize![0]).toBeCloseTo(30);
    expect(doc.pageSize![1]).toBeCloseTo(40);
  });

  it("rotates the page", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 0]]), 1);
    doc.pageSize = [100, 200];
    pagerotate(doc); // counter-clockwise
    expect(doc.pageSize).toEqual([200, 100]);
    const b = doc.bounds()!;
    expect(b[0]).toBeCloseTo(0);
    expect(b[1]).toBeCloseTo(90);
  });
});

describe("transforms", () => {
  it("scales about the bbox center", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 1);
    scale(doc, 2, 2);
    expect(doc.bounds()).toEqual([-5, -5, 15, 15]);
  });

  it("scales to dimensions homogeneously", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 20]]), 1);
    scaleto(doc, 100, 100);
    const b = doc.bounds()!;
    expect(b[2] - b[0]).toBeCloseTo(50);
    expect(b[3] - b[1]).toBeCloseTo(100);
  });

  it("scales to dimensions with distortion when fitDimensions", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 20]]), 1);
    scaleto(doc, 100, 100, { fitDimensions: true });
    const b = doc.bounds()!;
    expect(b[2] - b[0]).toBeCloseTo(100);
    expect(b[3] - b[1]).toBeCloseTo(100);
  });

  it("rotates about the bbox center", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 0]]), 1);
    rotate(doc, 90);
    const b = doc.bounds()!;
    expect(b[0]).toBeCloseTo(5);
    expect(b[1]).toBeCloseTo(-5);
    expect(b[2]).toBeCloseTo(5);
    expect(b[3]).toBeCloseTo(5);
  });
});

describe("layer operations", () => {
  function makeDoc(): Document {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 1, 1]]), 1);
    doc.add(new LineCollection([[2, 2, 3, 3]]), 2);
    return doc;
  }

  it("lcopy copies layers", () => {
    const doc = makeDoc();
    lcopy(doc, [1], "new");
    expect(doc.count()).toBe(3);
    expect(doc.layer(3).count).toBe(1);
  });

  it("lmove moves layers and removes empty sources", () => {
    const doc = makeDoc();
    lmove(doc, [1], 2);
    expect(doc.exists(1)).toBe(false);
    expect(doc.layer(2).count).toBe(2);
  });

  it("ldelete deletes layers", () => {
    const doc = makeDoc();
    ldelete(doc, [1]);
    expect(doc.exists(1)).toBe(false);
    expect(doc.exists(2)).toBe(true);
  });

  it("ldelete --keep inverts the selection", () => {
    const doc = makeDoc();
    ldelete(doc, [1], { keep: true });
    expect(doc.exists(1)).toBe(true);
    expect(doc.exists(2)).toBe(false);
  });

  it("lswap swaps content and metadata", () => {
    const doc = makeDoc();
    doc.layer(1).setProperty("vp_name", "one");
    doc.layer(2).setProperty("vp_name", "two");
    lswap(doc, 1, 2);
    expect(linePoints(doc.layer(1).at(0))).toEqual([
      [2, 2],
      [3, 3],
    ]);
    expect(doc.layer(1).property("vp_name")).toBe("two");
  });
});

describe("squiggles", () => {
  it("perturbs lines within amplitude bounds and preserves count", () => {
    setSeed(42);
    const lc = new LineCollection([[0, 0, 100, 0]]);
    const out = squiggles(lc, { amplitude: 2, period: 12, quantization: 1 });
    expect(out.count).toBe(1);
    const pts = linePoints(out.at(0));
    expect(pts.length).toBeGreaterThan(50);
    for (const [, y] of pts) {
      expect(Math.abs(y)).toBeLessThanOrEqual(2.5);
    }
  });

  it("is reproducible with a fixed seed", () => {
    setSeed(7);
    const a = squiggles(new LineCollection([[0, 0, 50, 0]]));
    setSeed(7);
    const b = squiggles(new LineCollection([[0, 0, 50, 0]]));
    expect(linePoints(a.at(0))).toEqual(linePoints(b.at(0)));
  });
});
