import { describe, expect, it } from "vitest";

import { Color } from "../../src/color";
import { Document } from "../../src/model/document";
import { LineCollection } from "../../src/model/line-collection";
import { asLine, linePoints, type Line } from "../../src/types";

/** Canonical representation of a line set ignoring direction (port of _line_set_unoriented). */
function lineSetUnoriented(lines: Iterable<Line>): Set<string> {
  const set = new Set<string>();
  for (const line of lines) {
    const fwd = linePoints(line).map((p) => p.join(",")).join(";");
    const rev = linePoints(line).reverse().map((p) => p.join(",")).join(";");
    set.add(fwd < rev ? fwd : rev);
  }
  return set;
}

function lineSetOriented(lines: Iterable<Line>): Set<string> {
  const set = new Set<string>();
  for (const line of lines) {
    set.add(linePoints(line).map((p) => p.join(",")).join(";"));
  }
  return set;
}

describe("LineCollection", () => {
  it("appends lines and drops degenerate ones", () => {
    const lc = new LineCollection();
    lc.append([0, 0, 10, 10]);
    lc.append([[0, 10], [5, 5]]);
    expect(lc.count).toBe(2);
    lc.append([3, 3]); // single point, dropped
    expect(lc.count).toBe(2);
  });

  it("computes bounds", () => {
    const lc = new LineCollection([
      [0, 0, 10, 10],
      [-3, 7, 5, 5],
    ]);
    expect(lc.bounds()).toEqual([-3, 0, 10, 10]);
    expect(lc.width()).toBe(13);
    expect(lc.height()).toBe(10);
  });

  it("returns null bounds when empty", () => {
    expect(new LineCollection().bounds()).toBeNull();
  });

  it("computes pen-up length", () => {
    const lc = new LineCollection([
      [0, 0, 10, 0],
      [10, 5, 0, 5],
      [0, 10, 10, 10],
    ]);
    const [total, mean, median] = lc.penUpLength();
    expect(total).toBeCloseTo(10);
    expect(mean).toBeCloseTo(5);
    expect(median).toBeCloseTo(5);
  });

  it("generates pen-up trajectories", () => {
    const lc = new LineCollection([
      [0, 0, 10, 0],
      [10, 5, 0, 5],
    ]);
    const traj = lc.penUpTrajectories();
    expect(traj.count).toBe(1);
    expect(linePoints(traj.at(0))).toEqual([
      [10, 0],
      [10, 5],
    ]);
  });

  it("reverses line order", () => {
    const a = asLine([0, 0, 1, 1]);
    const b = asLine([2, 2, 3, 3]);
    const lc = new LineCollection([a, b]);
    lc.reverse();
    expect(lc.at(0)).toBe(b);
    expect(lc.at(1)).toBe(a);
  });

  it("flips line directions", () => {
    const lc = new LineCollection([[0, 0, 1, 1, 2, 2]]);
    lc.flipLines();
    expect(linePoints(lc.at(0))).toEqual([
      [2, 2],
      [1, 1],
      [0, 0],
    ]);
  });

  it("clones with metadata", () => {
    const lc = new LineCollection([[0, 0, 1, 1]]);
    lc.setProperty("vp_color", new Color("red"));
    const clone = lc.clone();
    expect(clone.count).toBe(0);
    expect((clone.property("vp_color") as Color).asHex()).toBe("#ff0000");
  });

  it("transforms geometry", () => {
    const lc = new LineCollection([[-1, 1, 1, 1]]);
    lc.translate(0, -1);
    lc.scale(1.2);
    lc.translate(0, 1);
    expect(linePoints(lc.at(0))).toEqual([
      [-1.2, 1],
      [1.2, 1],
    ]);
  });

  it("rotates clockwise (y-down)", () => {
    const lc = new LineCollection([[1, 0, 2, 0]]);
    lc.rotate(Math.PI / 2);
    const pts = linePoints(lc.at(0));
    expect(pts[0][0]).toBeCloseTo(0);
    expect(pts[0][1]).toBeCloseTo(1);
  });

  it("skews", () => {
    const lc = new LineCollection([[0, 1, 0, 2]]);
    lc.skew(Math.PI / 4, 0);
    const pts = linePoints(lc.at(0));
    expect(pts[0][0]).toBeCloseTo(1);
    expect(pts[0][1]).toBeCloseTo(1);
    expect(pts[1][0]).toBeCloseTo(2);
    expect(pts[1][1]).toBeCloseTo(2);
  });

  it("merges lines (port of test_line_collection_merge)", () => {
    const cases: [number[][], number[][]][] = [
      [
        [
          [0, 0, 10, 0],
          [30, 0, 40, 0],
        ],
        [
          [0, 0, 10, 0],
          [30, 0, 40, 0],
        ],
      ],
      [
        [
          [0, 0, 10, 0],
          [10, 0, 20, 0],
          [30, 0, 40, 0],
        ],
        [
          [0, 0, 10, 0, 10, 0, 20, 0],
          [30, 0, 40, 0],
        ],
      ],
      [
        [
          [10, 0, 0, 0],
          [20, 0, 10, 0],
          [40, 0, 30, 0],
        ],
        [
          [0, 0, 10, 0, 10, 0, 20, 0],
          [30, 0, 40, 0],
        ],
      ],
    ];
    for (const [lines, expected] of cases) {
      const lc = new LineCollection(lines);
      lc.merge(0.1);
      expect(lineSetUnoriented(lc)).toEqual(
        lineSetUnoriented(expected.map((l) => asLine(l)))
      );
    }
  });

  it("merges without flipping (port of test_line_collection_merge_no_flip)", () => {
    const cases: [number[][], number[][]][] = [
      [
        [
          [0, 0, 100, 0],
          [100, 0, 200, 100],
        ],
        [[0, 0, 100, 0, 100, 0, 200, 100]],
      ],
      [
        [
          [100, 0, 200, 100],
          [0, 0, 100, 0],
        ],
        [[0, 0, 100, 0, 100, 0, 200, 100]],
      ],
      [
        // first line needs flipping to match -> no merge
        [
          [100, 0, 0, 0],
          [100, 0, 200, 100],
        ],
        [
          [100, 0, 0, 0],
          [100, 0, 200, 100],
        ],
      ],
      [
        [
          [100, 0, 200, 100],
          [100, 0, 0, 0],
        ],
        [
          [100, 0, 0, 0],
          [100, 0, 200, 100],
        ],
      ],
    ];
    for (const [lines, expected] of cases) {
      const lc = new LineCollection(lines);
      lc.merge(0.1, false);
      expect(lineSetOriented(lc)).toEqual(lineSetOriented(expected.map((l) => asLine(l))));
    }
  });

  it("crops", () => {
    const lc = new LineCollection([[-5, 5, 15, 5]]);
    lc.crop(0, 0, 10, 10);
    expect(lc.count).toBe(1);
    expect(linePoints(lc.at(0))).toEqual([
      [0, 5],
      [10, 5],
    ]);
  });

  it("circle-crops", () => {
    const lc = new LineCollection([[-20, 0, 20, 0]]);
    lc.circleCrop(0, 0, 10, 0.01);
    expect(lc.count).toBe(1);
    const pts = linePoints(lc.at(0));
    expect(pts[0][0]).toBeCloseTo(-10, 1);
    expect(pts[pts.length - 1][0]).toBeCloseTo(10, 1);
    // all points inside circle (with polygon quantization slack)
    for (const [x, y] of pts) expect(Math.hypot(x, y)).toBeLessThanOrEqual(10.001);
  });

  it("filters lines", () => {
    const lc = new LineCollection([
      [0, 0, 1, 0],
      [0, 0, 100, 0],
    ]);
    lc.filter((line) => line[line.length - 2] < 50);
    expect(lc.count).toBe(1);
  });
});

describe("Document", () => {
  it("replaces layer content", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 1, 1]]), 1);
    doc.replace(new LineCollection([[2, 2, 3, 3]]), 1);
    expect(doc.layer(1).count).toBe(1);
    expect(linePoints(doc.layer(1).at(0))).toEqual([
      [2, 2],
      [3, 3],
    ]);
    expect(() => doc.replace(new LineCollection(), 2)).toThrow();
  });

  it("swaps layer content keeping metadata", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 1, 1]]), 1);
    doc.add(new LineCollection([[2, 2, 3, 3]]), 2);
    doc.layer(1).setProperty("vp_name", "one");
    doc.layer(2).setProperty("vp_name", "two");
    doc.swapContent(1, 2);
    expect(linePoints(doc.layer(1).at(0))).toEqual([
      [2, 2],
      [3, 3],
    ]);
    expect(doc.layer(1).property("vp_name")).toBe("one");
    expect(doc.layer(2).property("vp_name")).toBe("two");
    expect(() => doc.swapContent(1, 5)).toThrow();
  });

  it("computes bounds across layers", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 1);
    doc.add(new LineCollection([[-5, 5, 5, 5]]), 2);
    expect(doc.bounds()).toEqual([-5, 0, 10, 10]);
    expect(doc.bounds([1])).toEqual([0, 0, 10, 10]);
  });

  it("ignores empty layers in bounds", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 1);
    doc.add(new LineCollection(), 2);
    expect(doc.bounds()).toEqual([0, 0, 10, 10]);
  });

  it("assigns free layer IDs", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 1, 1]]));
    doc.add(new LineCollection([[0, 0, 1, 1]]));
    expect(doc.ids()).toEqual([1, 2]);
    doc.pop(1);
    doc.add(new LineCollection([[0, 0, 1, 1]]));
    expect(doc.ids().sort()).toEqual([1, 2]);
  });

  it("manages page size", () => {
    const doc = new Document();
    expect(doc.pageSize).toBeNull();
    doc.pageSize = [100, 200];
    expect(doc.pageSize).toEqual([100, 200]);
    doc.extendPageSize([150, 100]);
    expect(doc.pageSize).toEqual([150, 200]);
  });

  it("clones with metadata", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 1, 1]]), 1);
    doc.pageSize = [3, 4];
    const clone = doc.clone();
    expect(clone.count()).toBe(0);
    expect(clone.pageSize).toEqual([3, 4]);
    const cloneWithLayers = doc.clone(true);
    expect(cloneWithLayers.count()).toBe(1);
    expect(cloneWithLayers.layer(1).count).toBe(0);
  });

  it("extends from another document", () => {
    const doc1 = new Document();
    doc1.add(new LineCollection([[0, 0, 1, 1]]), 1);
    doc1.pageSize = [100, 100];
    const doc2 = new Document();
    doc2.add(new LineCollection([[2, 2, 3, 3]]), 1);
    doc2.add(new LineCollection([[4, 4, 5, 5]]), 3);
    doc2.pageSize = [50, 200];
    doc1.extend(doc2);
    expect(doc1.layer(1).count).toBe(2);
    expect(doc1.layer(3).count).toBe(1);
    expect(doc1.pageSize).toEqual([100, 200]);
  });

  it("fits page size to content", () => {
    const doc = new Document();
    doc.add(new LineCollection([[5, 5, 15, 25]]), 1);
    doc.fitPageSizeToContent();
    expect(doc.pageSize).toEqual([10, 20]);
    expect(doc.bounds()).toEqual([0, 0, 10, 20]);
  });

  it("handles exists(null)", () => {
    const doc = new Document();
    expect(doc.exists(null)).toBe(false);
    expect(doc.exists(1)).toBe(false);
  });
});

describe("Color", () => {
  it("matches Python Color behavior", () => {
    expect(new Color().asHex()).toBe("#000000");
    expect(new Color(255, 0, 255).asHex()).toBe("#ff00ff");
    expect(new Color(255, 0, 255, 128).asHex()).toBe("#ff00ff80");
    expect(new Color("red").asHex()).toBe("#ff0000");
    expect(new Color(new Color("red")).asHex()).toBe("#ff0000");
    expect(new Color("#0f0").asHex()).toBe("#00ff00");
  });

  it("parses CSS color formats", () => {
    expect(new Color("rgb(255, 0, 0)").asHex()).toBe("#ff0000");
    expect(new Color("rgba(255, 0, 0, 0.5)").alpha).toBe(128);
    expect(new Color("hsl(120, 50%, 50%)").asHex()).toBe("#40bf40");
    expect(new Color("#abcdef").asRgbHex()).toBe("#abcdef");
    expect(() => new Color("notacolor")).toThrow();
  });
});
