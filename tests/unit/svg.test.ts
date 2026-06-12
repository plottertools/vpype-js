import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { Color } from "../../src/color";
import { readMultilayerSvg, readSvg, readSvgByAttributes } from "../../src/svg/reader";
import { writeSvg } from "../../src/svg/writer";
import { Document } from "../../src/model/document";
import { LineCollection } from "../../src/model/line-collection";
import { linePoints } from "../../src/types";

const FIXTURES = join(__dirname, "..", "fixtures", "test_svg");

function fixture(rel: string): string {
  return readFileSync(join(FIXTURES, rel), "utf-8");
}

function svgDoc(content: string, attrs = 'width="1000" height="1000"'): string {
  return `<?xml version="1.0"?>
<svg xmlns:xlink="http://www.w3.org/1999/xlink" xmlns="http://www.w3.org/2000/svg" ${attrs}>
${content}
</svg>`;
}

describe("readSvg basics", () => {
  it("reads a simple line", () => {
    const { lines } = readSvg(svgDoc('<line x1="0" y1="0" x2="10" y2="10"/>'), 0.1);
    expect(lines.count).toBe(1);
    expect(linePoints(lines.at(0))).toEqual([
      [0, 0],
      [10, 10],
    ]);
  });

  it("reads rects as closed paths", () => {
    const { lines } = readSvg(svgDoc('<rect x="10" y="10" width="100" height="50"/>'), 0.1);
    expect(lines.count).toBe(1);
    const pts = linePoints(lines.at(0));
    expect(pts[0]).toEqual(pts[pts.length - 1]); // closed
    expect(pts).toContainEqual([10, 10]);
    expect(pts).toContainEqual([110, 60]);
  });

  it("reads polylines without quantization", () => {
    const { lines } = readSvg(svgDoc('<polyline points="0,0 10,5 20,0 30,5"/>'), 0.1);
    expect(lines.count).toBe(1);
    expect(linePoints(lines.at(0))).toEqual([
      [0, 0],
      [10, 5],
      [20, 0],
      [30, 5],
    ]);
  });

  it("closes polygons", () => {
    const { lines } = readSvg(svgDoc('<polygon points="0,0 10,0 10,10"/>'), 0.1);
    const pts = linePoints(lines.at(0));
    expect(pts[pts.length - 1]).toEqual([0, 0]);
  });

  it("quantizes circles", () => {
    const { lines } = readSvg(svgDoc('<circle cx="500" cy="500" r="100"/>'), 1.0);
    expect(lines.count).toBe(1);
    const pts = linePoints(lines.at(0));
    expect(pts.length).toBeGreaterThan(300); // 2*pi*100 / 1.0 ≈ 628 sample points
    for (const [x, y] of pts) {
      expect(Math.hypot(x - 500, y - 500)).toBeCloseTo(100, 1);
    }
    // closed
    expect(pts[0]).toEqual(pts[pts.length - 1]);
  });

  it("flattens cubic bezier paths within quantization", () => {
    const { lines } = readSvg(svgDoc('<path d="M 0 0 C 0 100 100 100 100 0"/>'), 0.5);
    expect(lines.count).toBe(1);
    const pts = linePoints(lines.at(0));
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[pts.length - 1]).toEqual([100, 0]);
    expect(pts.length).toBeGreaterThan(100);
  });

  it("applies nested transforms", () => {
    const { lines } = readSvg(
      svgDoc(
        '<g transform="translate(100, 0)"><g transform="scale(2)"><line x1="0" y1="0" x2="10" y2="0"/></g></g>'
      ),
      0.1
    );
    expect(linePoints(lines.at(0))).toEqual([
      [100, 0],
      [120, 0],
    ]);
  });

  it("applies viewBox transform (port of test_read_with_viewbox)", () => {
    const { lines, width, height } = readSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="50 50 10 10">
        <line x1="50" y1="50" x2="60" y2="60" />
      </svg>`,
      0.1
    );
    expect(width).toBe(100);
    expect(height).toBe(100);
    expect(lines.count).toBe(1);
    const pts = linePoints(lines.at(0));
    expect(pts[0][0]).toBeCloseTo(0);
    expect(pts[0][1]).toBeCloseTo(0);
    expect(pts[1][0]).toBeCloseTo(100);
    expect(pts[1][1]).toBeCloseTo(100);
  });

  it("crops to the SVG bounds by default", () => {
    const { lines } = readSvg(
      svgDoc('<line x1="-100" y1="500" x2="2000" y2="500"/>'),
      0.1
    );
    expect(linePoints(lines.at(0))).toEqual([
      [0, 500],
      [1000, 500],
    ]);
  });

  it("respects crop: false", () => {
    const { lines } = readSvg(svgDoc('<line x1="-100" y1="500" x2="2000" y2="500"/>'), 0.1, {
      crop: false,
    });
    expect(linePoints(lines.at(0))).toEqual([
      [-100, 500],
      [2000, 500],
    ]);
  });

  it("resolves <use> references", () => {
    const { lines } = readSvg(
      svgDoc(
        '<defs><line id="seg" x1="0" y1="0" x2="10" y2="0"/></defs>' +
          '<use href="#seg" x="100" y="50"/>'
      ),
      0.1
    );
    expect(lines.count).toBe(1);
    expect(linePoints(lines.at(0))).toEqual([
      [100, 50],
      [110, 50],
    ]);
  });

  it("extracts stroke color and width metadata", () => {
    const { lines } = readSvg(
      svgDoc('<g stroke="red" stroke-width="2.5"><line x1="0" y1="0" x2="10" y2="0"/></g>'),
      0.1
    );
    expect((lines.property("vp_color") as Color).asHex()).toBe("#ff0000");
    expect(lines.property("vp_pen_width")).toBe(2.5);
  });
});

describe("readSvg visibility (port of test_read_svg_visibility)", () => {
  const cases: [string, number][] = [
    ['<line x1="0" y1="0" x2="10" y2="10"/>', 1],
    ['<line x1="0" y1="0" x2="10" y2="10" style="visibility: hidden"/>', 0],
    ['<line x1="0" y1="0" x2="10" y2="10" visibility="collapse"/>', 0],
    ['<g visibility="hidden"><line x1="0" y1="0" x2="10" y2="10"/></g>', 0],
    ['<g visibility="hidden"><line x1="0" y1="0" x2="10" y2="10" visibility="visible"/></g>', 1],
    ['<g style="display: none"><circle cx="500" cy="500" r="40" style="visibility:visible"/></g>', 0],
  ];
  it.each(cases)("%s -> %d lines", (content, count) => {
    const { lines } = readSvg(svgDoc(content), 1.0);
    expect(lines.count).toBe(count);
  });
});

describe("readSvg width/height (port of test_read_svg_width_height)", () => {
  const DEFAULT_WIDTH = 666;
  const DEFAULT_HEIGHT = 999;
  const cases: [string, [number, number]][] = [
    ['width="1200" height="2000"', [1200, 2000]],
    ["", [DEFAULT_WIDTH, DEFAULT_HEIGHT]],
    ['width="1200" height="2000" viewBox="0 0 100 200"', [1200, 2000]],
  ];
  it.each(cases)("attrs %s -> %o", (attrs, expected) => {
    const { width, height } = readSvg(svgDoc("", attrs), 0.1, {
      defaultWidth: DEFAULT_WIDTH,
      defaultHeight: DEFAULT_HEIGHT,
    });
    expect(width).toBe(expected[0]);
    expect(height).toBe(expected[1]);
  });

  it("uses viewBox when no width/height and no defaults", () => {
    const { width, height } = readSvg(svgDoc("", 'viewBox="0 0 30 40"'), 0.1);
    expect(width).toBe(30);
    expect(height).toBe(40);
  });

  it("falls back to 1000x1000", () => {
    const { width, height } = readSvg(svgDoc("", ""), 0.1);
    expect(width).toBe(1000);
    expect(height).toBe(1000);
  });
});

describe("readMultilayerSvg", () => {
  it("maps top-level groups to layers via labels (multilayer.svg fixture)", () => {
    const doc = readMultilayerSvg(fixture("misc/multilayer.svg"), 0.1);
    // top-level line -> layer 1; labels "3" and "2" -> layers 3 and 2
    expect([...doc.ids()].sort()).toEqual([1, 2, 3]);
    expect(doc.layer(3).count).toBe(1);
    // both polygons cross the page boundary and are split by the crop,
    // matching Python vpype (path count 4 in layer 2)
    expect(doc.layer(2).count).toBe(4);
    expect(doc.pageSize![0]).toBeCloseTo(600, 0);
    expect(doc.layer(3).property("vp_name")).toBe("3");
  });

  it("assigns occurrence-order IDs without labels", () => {
    const doc = readMultilayerSvg(
      svgDoc(
        "<g><line x1='0' y1='0' x2='10' y2='0'/></g><g><line x1='0' y1='5' x2='10' y2='5'/></g>"
      ),
      0.1
    );
    expect([...doc.ids()].sort()).toEqual([1, 2]);
  });

  it("extracts layer color metadata", () => {
    const doc = readMultilayerSvg(fixture("misc/multilayer.svg"), 0.1);
    expect((doc.layer(3).property("vp_color") as Color).asHex()).toBe("#0000ff");
  });
});

describe("readSvgByAttributes", () => {
  it("groups by stroke attribute", () => {
    const doc = readSvgByAttributes(
      svgDoc(
        '<line stroke="red" x1="0" y1="0" x2="10" y2="0"/>' +
          '<line stroke="blue" x1="0" y1="5" x2="10" y2="5"/>' +
          '<line stroke="red" x1="0" y1="10" x2="10" y2="10"/>'
      ),
      ["stroke"],
      0.1
    );
    expect(doc.count()).toBe(2);
    expect(doc.layer(1).count).toBe(2);
    expect(doc.layer(2).count).toBe(1);
  });
});

describe("fixture smoke tests", () => {
  const fixtures = [
    "misc/all_shapes.svg",
    "misc/few_beziers.svg",
    "misc/few_circles.svg",
    "misc/few_quad_beziers.svg",
    "misc/color_width_opacity.svg",
    "misc/multilayer_named_layers.svg",
  ];
  it.each(fixtures)("reads %s without error", (rel) => {
    const { lines } = readSvg(fixture(rel), 0.1);
    expect(lines.count).toBeGreaterThan(0);
    expect(lines.length()).toBeGreaterThan(0);
  });

  it("handles empty SVGs", () => {
    const { lines } = readSvg(fixture("misc/empty.svg"), 0.1);
    expect(lines.count).toBe(0);
    const { lines: lines2 } = readSvg(fixture("misc/empty_path.svg"), 0.1);
    expect(lines2.count).toBe(0);
  });
});

describe("writeSvg", () => {
  it("round-trips geometry", () => {
    const doc = new Document();
    doc.add(
      new LineCollection([
        [10, 10, 100, 10, 100, 100, 10, 10], // closed -> polygon
        [20, 20, 80, 80], // 2 points -> line
        [10, 50, 50, 50, 90, 60], // polyline
      ]),
      1
    );
    doc.pageSize = [200, 200];

    const svg = writeSvg(doc, { setDate: false });
    expect(svg).toContain("<polygon");
    expect(svg).toContain("<line");
    expect(svg).toContain("<polyline");

    const doc2 = readMultilayerSvg(svg, 0.1);
    expect(doc2.layer(1).count).toBe(3);
    // cm round-trip incurs svgelements' rounded cm constant (Python does too)
    expect(doc2.pageSize![0]).toBeCloseTo(200, 2);
    // geometry preserved (within the cm-roundtrip scale artifact ~5e-7 rel)
    const sortByLen = (lc: LineCollection) =>
      lc.lines.map((l) => linePoints(l)).sort((a, b) => a.length - b.length);
    const expected = sortByLen(doc.layer(1));
    const received = sortByLen(doc2.layer(1));
    expect(received.length).toBe(expected.length);
    for (let i = 0; i < expected.length; i++) {
      expect(received[i].length).toBe(expected[i].length);
      for (let j = 0; j < expected[i].length; j++) {
        expect(received[i][j][0]).toBeCloseTo(expected[i][j][0], 3);
        expect(received[i][j][1]).toBeCloseTo(expected[i][j][1], 3);
      }
    }
  });

  it("does not mutate the document when centering (regression)", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 1);
    doc.pageSize = [100, 100];
    const before = linePoints(doc.layer(1).at(0));
    writeSvg(doc, { center: true });
    writeSvg(doc, { center: true });
    expect(linePoints(doc.layer(1).at(0))).toEqual(before);
  });

  it("uses layer color metadata", () => {
    const doc = new Document();
    const lc = new LineCollection([[0, 0, 10, 10]]);
    lc.setProperty("vp_color", new Color("red"));
    lc.setProperty("vp_pen_width", 2.5);
    doc.add(lc, 1, true);
    const svg = writeSvg(doc, { setDate: false });
    expect(svg).toContain('stroke="#ff0000"');
    expect(svg).toContain('stroke-width="2.5"');
  });

  it("respects layer label format", () => {
    const doc = new Document();
    doc.add(new LineCollection([[0, 0, 10, 10]]), 4);
    const svg = writeSvg(doc, { layerLabelFormat: "Pen %d", setDate: false });
    expect(svg).toContain('inkscape:label="Pen 4"');
  });

  it("adds pen-up trajectories when requested", () => {
    const doc = new Document();
    doc.add(
      new LineCollection([
        [0, 0, 10, 0],
        [20, 0, 30, 0],
      ]),
      1
    );
    const svg = writeSvg(doc, { showPenUp: true, setDate: false });
    expect(svg).toContain("pen_up_trajectories");
  });
});
