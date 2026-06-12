import { describe, expect, it } from "vitest";

import {
  convertAngle,
  convertLength,
  convertPageSize,
  formatLength,
  PAGE_SIZES,
} from "../../src/units";

describe("convertLength", () => {
  const cases: [string, string][] = [
    ["10cm", "1e-1m"],
    ["10cm", "100mm"],
    ["1km", "1000m"],
    ["1km", "+1e+6mm"],
    ["1km", "100000cm"],
    ["6in", ".5ft"],
    ["-18in", "-.5yd"],
    ["1mi", "63360in"],
    ["69in", "69inch"],
  ];
  it.each(cases)("convertLength(%s) == convertLength(%s)", (lf, rt) => {
    expect(convertLength(lf)).toBeCloseTo(convertLength(rt), 8);
  });

  it("fails on invalid values", () => {
    expect(() => convertLength("invalid")).toThrow();
    expect(() => convertLength("")).toThrow();
    expect(() => convertLength("3in3")).toThrow();
  });

  it("accepts plain numbers and unit-only strings", () => {
    expect(convertLength(42)).toBe(42);
    expect(convertLength("mm")).toBeCloseTo(96 / 25.4);
    expect(convertLength("3mm")).toBeCloseTo((3 * 96) / 25.4);
  });
});

describe("convertAngle", () => {
  it("converts angle units to degrees", () => {
    expect(convertAngle(90)).toBe(90);
    expect(convertAngle("90deg")).toBe(90);
    expect(convertAngle("0.25turn")).toBeCloseTo(90);
    expect(convertAngle("100grad")).toBeCloseTo(90);
    expect(convertAngle(`${Math.PI / 2}rad`)).toBeCloseTo(90);
  });
});

describe("convertPageSize", () => {
  it("matches Python doctest values", () => {
    expect(convertPageSize("a3")).toEqual([1122.5196850393702, 1587.4015748031497]);
    expect(convertPageSize("100x200")).toEqual([100.0, 200.0]);
    expect(convertPageSize("1inx2in")).toEqual([96.0, 192.0]);
  });

  it("uses the other dimension's unit when only one is provided", () => {
    const [w, h] = convertPageSize("10x20cm");
    expect(w).toBeCloseTo((10 * 96) / 2.54, 10);
    expect(h).toBeCloseTo((20 * 96) / 2.54, 10);
  });

  it("fails on unknown sizes", () => {
    expect(() => convertPageSize("xyz")).toThrow();
  });

  it("knows the standard page sizes", () => {
    for (const name of ["a6", "a5", "a4", "a3", "a2", "a1", "a0", "letter", "legal"]) {
      expect(PAGE_SIZES[name]).toBeDefined();
    }
  });
});

describe("formatLength", () => {
  it("matches Python full-precision output", () => {
    expect(formatLength(1000.12345657, "metric")).toBe("26.461599788414585cm");
    expect(formatLength(1000.12345657, "imperial")).toBe("10.417952672604168in");
    expect(formatLength(1000000.12345657, "imperial")).toBe("0.16440448157627216mi");
    expect(formatLength(10000.12345657, "imperial")).toBe("2.8935542409056714yd");
    expect(formatLength(1000000.12345657, "mm")).toBe("264583.36599788413mm");
  });

  it("matches Python limited-precision output", () => {
    expect(formatLength(1000.12345657, "metric", false)).toBe("26.462cm");
    expect(formatLength(1000000.12345657, "metric", false)).toBe("0.265km");
    expect(formatLength(0.12345657, "metric", false)).toBe("0.03266mm");
  });

  it("handles zero", () => {
    expect(formatLength(0, "px")).toBe("0px");
  });

  it("fails on unknown units", () => {
    expect(() => formatLength(50, "au")).toThrow();
  });
});
