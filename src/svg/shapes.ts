/** Conversion of SVG shape elements to path segment lists. */

import type { Matrix } from "./transform";
import { apply } from "./transform";
import type { PathSegment } from "./path";
import { dToSegments } from "./path";
import { parseSvgLength } from "./style";
import type { XmlElement } from "./xml";

function attr(elem: XmlElement, name: string): string | undefined {
  return elem.attributes[name];
}

function lengthAttr(elem: XmlElement, name: string, fallback = 0): number {
  return parseSvgLength(attr(elem, name)) ?? fallback;
}

/** Parse a points="" attribute (polyline/polygon). */
function parsePoints(value: string | undefined): number[] {
  if (!value) return [];
  return value
    .trim()
    .split(/[\s,]+/)
    .filter((s) => s.length > 0)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
}

/**
 * Convert a shape element to path segments with the transform applied.
 * Returns null for non-shape or degenerate elements.
 */
export function shapeToSegments(elem: XmlElement, matrix: Matrix): PathSegment[] | null {
  switch (elem.localName) {
    case "path": {
      const d = attr(elem, "d");
      if (!d) return null;
      const segments = dToSegments(d, matrix);
      return segments.length > 0 ? segments : null;
    }

    case "line": {
      const x1 = lengthAttr(elem, "x1");
      const y1 = lengthAttr(elem, "y1");
      const x2 = lengthAttr(elem, "x2");
      const y2 = lengthAttr(elem, "y2");
      return dToSegments(`M ${x1} ${y1} L ${x2} ${y2}`, matrix);
    }

    case "rect": {
      const x = lengthAttr(elem, "x");
      const y = lengthAttr(elem, "y");
      const w = lengthAttr(elem, "width");
      const h = lengthAttr(elem, "height");
      if (w <= 0 || h <= 0) return null;

      // rx/ry auto-resolution per SVG spec
      let rx = parseSvgLength(attr(elem, "rx"));
      let ry = parseSvgLength(attr(elem, "ry"));
      if (rx === undefined && ry === undefined) {
        rx = ry = 0;
      } else {
        rx = rx ?? ry!;
        ry = ry ?? rx;
      }
      rx = Math.min(Math.abs(rx), w / 2);
      ry = Math.min(Math.abs(ry), h / 2);

      let d: string;
      if (rx === 0 || ry === 0) {
        d = `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
      } else {
        d =
          `M ${x + rx} ${y} H ${x + w - rx} ` +
          `A ${rx} ${ry} 0 0 1 ${x + w} ${y + ry} V ${y + h - ry} ` +
          `A ${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h} H ${x + rx} ` +
          `A ${rx} ${ry} 0 0 1 ${x} ${y + h - ry} V ${y + ry} ` +
          `A ${rx} ${ry} 0 0 1 ${x + rx} ${y} Z`;
      }
      return dToSegments(d, matrix);
    }

    case "circle":
    case "ellipse": {
      const cx = lengthAttr(elem, "cx");
      const cy = lengthAttr(elem, "cy");
      let rx: number;
      let ry: number;
      if (elem.localName === "circle") {
        rx = ry = lengthAttr(elem, "r");
      } else {
        rx = lengthAttr(elem, "rx");
        ry = lengthAttr(elem, "ry");
      }
      if (rx <= 0 || ry <= 0) return null;

      // four quarter arcs, clockwise on screen, starting east (like svgelements)
      const d =
        `M ${cx + rx} ${cy} ` +
        `A ${rx} ${ry} 0 0 1 ${cx} ${cy + ry} ` +
        `A ${rx} ${ry} 0 0 1 ${cx - rx} ${cy} ` +
        `A ${rx} ${ry} 0 0 1 ${cx} ${cy - ry} ` +
        `A ${rx} ${ry} 0 0 1 ${cx + rx} ${cy} Z`;
      return dToSegments(d, matrix);
    }

    case "polyline":
    case "polygon": {
      const nums = parsePoints(attr(elem, "points"));
      const n = nums.length - (nums.length % 2);
      if (n < 4) return null;
      const points = new Float64Array(n);
      for (let i = 0; i < n; i += 2) {
        const [tx, ty] = apply(matrix, nums[i], nums[i + 1]);
        points[i] = tx;
        points[i + 1] = ty;
      }
      const closed = elem.localName === "polygon";
      // mirror svgelements: a Move to the first point, the points
      // pass-through, and a Close for polygons
      const segments: PathSegment[] = [
        { type: "move", x: points[0], y: points[1] },
        { type: "points", points, closed },
      ];
      if (closed) {
        segments.push({
          type: "close",
          x0: points[n - 2],
          y0: points[n - 1],
          x: points[0],
          y: points[1],
        });
      }
      return segments;
    }

    default:
      return null;
  }
}

/** Tags treated as shapes. */
export const SHAPE_TAGS = new Set([
  "path",
  "line",
  "rect",
  "circle",
  "ellipse",
  "polyline",
  "polygon",
]);
