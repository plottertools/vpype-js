import { describe, expect, it } from "vitest";

import { LineIndex } from "../../src/line-index";
import { asLine, type Line } from "../../src/types";

function randomLine(n: number): Line {
  const out = new Float64Array(2 * n);
  for (let i = 0; i < out.length; i++) out[i] = Math.random() * 10;
  return out;
}

describe("LineIndex", () => {
  it("pops front in order", () => {
    const lines = [randomLine(5), randomLine(3), randomLine(7)];
    const idx = new LineIndex(lines);
    expect(idx.popFront()).toBe(lines[0]);
    expect(idx.popFront()).toBe(lines[1]);
    expect(idx.popFront()).toBe(lines[2]);
    expect(idx.size).toBe(0);
  });

  it("pops by index and returns null for consumed lines", () => {
    const lines = [randomLine(5), randomLine(3), randomLine(7)];
    const idx = new LineIndex(lines);
    expect(idx.pop(2)).toBe(lines[2]);
    expect(idx.pop(2)).toBeNull();
    expect(idx.pop(0)).toBe(lines[0]);
    expect(idx.pop(0)).toBeNull();
    expect(idx.pop(1)).toBe(lines[1]);
    expect(idx.size).toBe(0);
  });

  it("finds nearest within distance (port of test_find_nearest_within)", () => {
    // lines starting at x = 1, 1.2, 1.3 (all at y=1), ending at (10, 0)
    const lines = [
      asLine([1, 1, 10, 0]),
      asLine([1.2, 1, 10, 0]),
      asLine([1.3, 1, 10, 0]),
    ];
    const idx = new LineIndex(lines);

    expect(idx.findNearestWithin(1.05, 1, 0.01)[0]).toBeNull();
    expect(idx.findNearestWithin(1.05, 1, 0.051)).toEqual([0, false]);
    expect(idx.findNearestWithin(1.05, 1, 0.16)).toEqual([0, false]);
    idx.pop(0);
    expect(idx.findNearestWithin(1.05, 1, 0.16)).toEqual([1, false]);
    expect(idx.findNearestWithin(1.05, 1, 0.051)[0]).toBeNull();
  });

  it("finds nearest with reverse index (port of test_find_nearest_within_reverse)", () => {
    // line 0: (10,0) -> (0,0); line 1: (20,0) -> (10.1,0)
    const lines = [asLine([10, 0, 0, 0]), asLine([20, 0, 10.1, 0])];
    const idx = new LineIndex(lines);
    const ridx = new LineIndex(lines, true);

    expect(idx.findNearestWithin(0.1, 0, 0.5)[0]).toBeNull();
    expect(ridx.findNearestWithin(0.1, 0, 0.5)).toEqual([0, true]);
    expect(ridx.findNearestWithin(10.01, 0, 0.5)).toEqual([0, false]);
    expect(ridx.findNearestWithin(10.09, 0, 0.5)).toEqual([1, true]);
  });

  it("throws when popping from an empty index", () => {
    const idx = new LineIndex([]);
    expect(() => idx.popFront()).toThrow();
  });

  it("findNearest returns the closest available line over many points", () => {
    const lines: Line[] = [];
    for (let i = 0; i < 200; i++) lines.push(randomLine(3));
    const idx = new LineIndex(lines, true);

    // brute-force check
    const [found, reverse] = idx.findNearest(5, 5);
    let bestDist = Infinity;
    let bestIdx = -1;
    let bestRev = false;
    for (let i = 0; i < lines.length; i++) {
      const ds = Math.hypot(lines[i][0] - 5, lines[i][1] - 5);
      const de = Math.hypot(lines[i][lines[i].length - 2] - 5, lines[i][lines[i].length - 1] - 5);
      if (ds < bestDist) {
        bestDist = ds;
        bestIdx = i;
        bestRev = false;
      }
      if (de < bestDist) {
        bestDist = de;
        bestIdx = i;
        bestRev = true;
      }
    }
    expect(found).toBe(bestIdx);
    expect(reverse).toBe(bestRev);
  });
});
