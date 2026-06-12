import { describe, expect, it } from "vitest";

import "../../src/cli/commands/index";
import { FONT_NAMES, loadFont } from "../../src/fonts";
import { textBlock, textLine } from "../../src/text";
import { execute } from "../../src/cli/runner";

describe("fonts", () => {
  it("lists the bundled fonts", () => {
    expect(FONT_NAMES).toContain("futural");
    expect(FONT_NAMES).toContain("timesib");
    expect(FONT_NAMES.length).toBeGreaterThanOrEqual(30);
  });

  it("lazy-loads and caches fonts", async () => {
    const font = await loadFont("futural");
    expect(font.glyphs.length).toBe(96);
    expect(font.maxHeight).toBeGreaterThan(0);
    expect(await loadFont("futural")).toBe(font);
  });

  it("rejects unknown fonts", async () => {
    await expect(loadFont("nope")).rejects.toThrow(/could not be found/);
  });
});

describe("textLine", () => {
  it("renders text with glyph geometry", async () => {
    const font = await loadFont("futural");
    const lc = textLine("Hi", font, { size: 18 });
    expect(lc.count).toBeGreaterThan(2);
    const bounds = lc.bounds()!;
    expect(bounds[3] - bounds[1]).toBeLessThanOrEqual(18.0001);
  });

  it("applies alignment", async () => {
    const font = await loadFont("futural");
    const left = textLine("Hello", font);
    const right = textLine("Hello", font, { align: "right" });
    const center = textLine("Hello", font, { align: "center" });
    // right-align translates by -width: xmax becomes the left layout's xmin
    expect(right.bounds()![2]).toBeCloseTo(left.bounds()![0], 5);
    expect(center.bounds()![0]).toBeCloseTo(left.bounds()![0] - left.width() / 2, 5);
  });
});

describe("textBlock", () => {
  it("wraps text to the width", async () => {
    const font = await loadFont("futural");
    const lc = textBlock("aaa bbb ccc ddd eee fff", 80, font, { size: 18 });
    const bounds = lc.bounds()!;
    expect(bounds[2]).toBeLessThanOrEqual(80);
    expect(bounds[3]).toBeGreaterThan(18); // multiple lines
  });

  it("handles explicit newlines and empty lines", async () => {
    const font = await loadFont("futural");
    const single = textBlock("one", 500, font);
    const multi = textBlock("one\n\ntwo", 500, font);
    expect(multi.bounds()![3]).toBeGreaterThan(single.bounds()![3] + 18);
  });
});

describe("text command", () => {
  it("generates positioned text", async () => {
    const doc = await execute("text -p 2cm 3cm -s 12 Hello");
    const bounds = doc.bounds()!;
    expect(bounds[0]).toBeGreaterThanOrEqual((2 * 96) / 2.54 - 1);
    expect(doc.layer(1).count).toBeGreaterThan(3);
  });

  it("targets a layer like other generators", async () => {
    const doc = await execute("text -l 3 Hi");
    expect(doc.ids()).toEqual([3]);
  });
});
