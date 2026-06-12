import { describe, expect, it } from "vitest";

import {
  crop,
  cropHalfPlane,
  interpolate,
  isClosed,
  lineLength,
  reloop,
} from "../../src/geometry";
import { asLine, linePoints } from "../../src/types";

describe("lineLength", () => {
  it("computes polyline length", () => {
    expect(lineLength(asLine([0, 0, 10, 0, 10, 10]))).toBeCloseTo(20);
    expect(lineLength(asLine([0, 0, 3, 4]))).toBeCloseTo(5);
  });
});

describe("isClosed", () => {
  it("detects closed paths within tolerance", () => {
    expect(isClosed(asLine([0, 0, 10, 0, 10, 10, 0, 0]), 0.01)).toBe(true);
    expect(isClosed(asLine([0, 0, 10, 0, 10, 10, 0.05, 0]), 0.1)).toBe(true);
    expect(isClosed(asLine([0, 0, 10, 0, 10, 10]), 0.1)).toBe(false);
  });
});

describe("interpolate", () => {
  it("resamples by max segment length", () => {
    const out = interpolate(asLine([0, 0, 10, 0]), 1);
    expect(out.length / 2).toBe(11);
    expect(out[0]).toBe(0);
    expect(out[out.length - 2]).toBe(10);
    // all segments have equal length 1
    for (let i = 2; i < out.length; i += 2) {
      expect(Math.hypot(out[i] - out[i - 2], out[i + 1] - out[i - 1])).toBeCloseTo(1);
    }
  });

  it("keeps endpoints exactly", () => {
    const out = interpolate(asLine([0, 0, 3.3, 4.7]), 0.37);
    expect(out[out.length - 2]).toBe(3.3);
    expect(out[out.length - 1]).toBe(4.7);
  });
});

describe("cropHalfPlane", () => {
  it("keeps a fully-inside line untouched", () => {
    const line = asLine([0, 0, 10, 0]);
    const result = cropHalfPlane(line, 20, 0, true);
    expect(result).toHaveLength(1);
    expect(result[0]).toBe(line);
  });

  it("discards a fully-outside line", () => {
    expect(cropHalfPlane(asLine([0, 0, 10, 0]), -5, 0, true)).toHaveLength(0);
  });

  it("cuts at the boundary with interpolation", () => {
    const result = cropHalfPlane(asLine([0, 0, 10, 0]), 5, 0, true);
    expect(result).toHaveLength(1);
    expect(linePoints(result[0])).toEqual([
      [0, 0],
      [5, 0],
    ]);
  });

  it("produces multiple pieces for zigzag crossings", () => {
    // zigzag crossing y=5 twice, keep y <= 5
    const result = cropHalfPlane(asLine([0, 0, 10, 10, 20, 0]), 5, 1, true);
    expect(result).toHaveLength(2);
    expect(linePoints(result[0])).toEqual([
      [0, 0],
      [5, 5],
    ]);
    expect(linePoints(result[1])).toEqual([
      [15, 5],
      [20, 0],
    ]);
  });

  it("handles points exactly on the boundary", () => {
    // segment endpoint exactly at the cut location must not be duplicated
    const result = cropHalfPlane(asLine([0, 0, 5, 0, 10, 0]), 5, 0, true);
    expect(result).toHaveLength(1);
    expect(linePoints(result[0])).toEqual([
      [0, 0],
      [5, 0],
    ]);
  });
});

describe("crop", () => {
  it("crops to a rectangle", () => {
    const result = crop(asLine([-5, 5, 15, 5]), 0, 0, 10, 10);
    expect(result).toHaveLength(1);
    expect(linePoints(result[0])).toEqual([
      [0, 5],
      [10, 5],
    ]);
  });

  it("returns nothing when fully outside", () => {
    expect(crop(asLine([20, 20, 30, 30]), 0, 0, 10, 10)).toHaveLength(0);
  });
});

describe("reloop", () => {
  it("re-seams a closed path at the given location", () => {
    const line = asLine([0, 0, 10, 0, 10, 10, 0, 10, 0, 0]);
    const result = reloop(line, 2);
    // new seam at point index 2 (10, 10); start/end averaged (unchanged here)
    expect(linePoints(result)).toEqual([
      [10, 10],
      [0, 10],
      [0, 0],
      [10, 0],
      [10, 10],
    ]);
  });

  it("averages mismatched endpoints", () => {
    const line = asLine([0, 0, 10, 0, 10, 10, 0.2, 0.2]);
    const result = reloop(line, 1);
    const pts = linePoints(result);
    // seam moved to index 1; original endpoints replaced by their average
    expect(pts[pts.length - 1]).toEqual(pts[0]);
    expect(pts).toContainEqual([0.1, 0.1]);
  });
});
