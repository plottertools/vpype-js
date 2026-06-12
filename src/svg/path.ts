/**
 * Conversion of SVG path data (d-strings) into a flat segment list, with
 * transforms applied. Parsing/normalization is delegated to svgpath (abs +
 * unshort + matrix, which correctly transforms arc parameters); arcs are kept
 * as arcs and converted to center parameterization here (like svgelements,
 * which samples arcs natively rather than converting them to cubics).
 */

import svgpathFactory from "svgpath";

import type { Matrix } from "./transform";
import { isIdentity } from "./transform";

export type PathSegment =
  | { type: "move"; x: number; y: number }
  | { type: "line"; x0: number; y0: number; x: number; y: number }
  | { type: "close"; x0: number; y0: number; x: number; y: number }
  | {
      type: "cubic";
      x0: number;
      y0: number;
      cx1: number;
      cy1: number;
      cx2: number;
      cy2: number;
      x: number;
      y: number;
    }
  | { type: "quad"; x0: number; y0: number; cx: number; cy: number; x: number; y: number }
  | {
      type: "arc";
      x0: number;
      y0: number;
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      phi: number; // x-axis rotation, radians
      theta1: number; // start angle, radians
      dtheta: number; // sweep, radians (signed)
      x: number;
      y: number;
    }
  /** Polyline/polygon points pass-through (not quantized, like svgelements). */
  | { type: "points"; points: Float64Array; closed: boolean };

/**
 * Convert an SVG arc from endpoint to center parameterization (W3C SVG spec
 * appendix B.2.4/F.6.5). Returns null for degenerate arcs (coincident
 * endpoints) and a "line" marker for zero radii.
 */
export function arcEndpointToCenter(
  x0: number,
  y0: number,
  rx: number,
  ry: number,
  phiDeg: number,
  largeArc: boolean,
  sweep: boolean,
  x: number,
  y: number
): Omit<Extract<PathSegment, { type: "arc" }>, "type"> | null {
  if (x0 === x && y0 === y) return null;

  const phi = (phiDeg * Math.PI) / 180;
  rx = Math.abs(rx);
  ry = Math.abs(ry);

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  // step 1: half the vector between endpoints, rotated into the ellipse frame
  const dx2 = (x0 - x) / 2;
  const dy2 = (y0 - y) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  // correct out-of-range radii
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }

  // step 2: center in the rotated frame
  const rxSq = rx * rx;
  const rySq = ry * ry;
  let num = rxSq * rySq - rxSq * y1p * y1p - rySq * x1p * x1p;
  if (num < 0) num = 0;
  const den = rxSq * y1p * y1p + rySq * x1p * x1p;
  let coef = den > 0 ? Math.sqrt(num / den) : 0;
  if (largeArc === sweep) coef = -coef;
  const cxp = (coef * (rx * y1p)) / ry;
  const cyp = (-coef * (ry * x1p)) / rx;

  // step 3: center in the original frame
  const cx = cosPhi * cxp - sinPhi * cyp + (x0 + x) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y0 + y) / 2;

  // step 4: angles
  const angle = (ux: number, uy: number, vx: number, vy: number): number => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    let a = Math.acos(Math.min(1, Math.max(-1, dot / len)));
    if (ux * vy - uy * vx < 0) a = -a;
    return a;
  };

  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dtheta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dtheta > 0) dtheta -= 2 * Math.PI;
  else if (sweep && dtheta < 0) dtheta += 2 * Math.PI;

  return { x0, y0, cx, cy, rx, ry, phi, theta1, dtheta, x, y };
}

/** Evaluate an arc segment at parameter t in [0, 1]. */
export function arcPoint(
  seg: Extract<PathSegment, { type: "arc" }>,
  t: number
): [number, number] {
  // exact endpoints, avoiding accumulation of trigonometric error
  if (t === 0) return [seg.x0, seg.y0];
  if (t === 1) return [seg.x, seg.y];
  const theta = seg.theta1 + t * seg.dtheta;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const cosPhi = Math.cos(seg.phi);
  const sinPhi = Math.sin(seg.phi);
  return [
    seg.cx + seg.rx * cosT * cosPhi - seg.ry * sinT * sinPhi,
    seg.cy + seg.rx * cosT * sinPhi + seg.ry * sinT * cosPhi,
  ];
}

/**
 * Parse a d-string, normalize (absolute, no shorthands), apply the transform,
 * and produce the segment list.
 */
export function dToSegments(d: string, matrix: Matrix): PathSegment[] {
  let sp = svgpathFactory(d).abs().unshort();
  if (!isIdentity(matrix)) {
    sp = sp.matrix([...matrix]).abs();
  }

  const segments: PathSegment[] = [];
  let cx = 0; // current point
  let cy = 0;
  let startX = 0; // subpath start
  let startY = 0;

  // collect segments via iterate(), which forces svgpath to apply the
  // queued (lazy) transform stack first
  const spSegments: (string | number)[][] = [];
  sp.iterate((segment: (string | number)[]) => {
    spSegments.push(segment);
  });
  for (const seg of spSegments) {
    const cmd = seg[0] as string;
    switch (cmd) {
      case "M": {
        cx = seg[1] as number;
        cy = seg[2] as number;
        startX = cx;
        startY = cy;
        segments.push({ type: "move", x: cx, y: cy });
        break;
      }
      case "L": {
        const x = seg[1] as number;
        const y = seg[2] as number;
        segments.push({ type: "line", x0: cx, y0: cy, x, y });
        cx = x;
        cy = y;
        break;
      }
      case "H": {
        const x = seg[1] as number;
        segments.push({ type: "line", x0: cx, y0: cy, x, y: cy });
        cx = x;
        break;
      }
      case "V": {
        const y = seg[1] as number;
        segments.push({ type: "line", x0: cx, y0: cy, x: cx, y });
        cy = y;
        break;
      }
      case "C": {
        const [, cx1, cy1, cx2, cy2, x, y] = seg as [string, ...number[]];
        segments.push({
          type: "cubic",
          x0: cx,
          y0: cy,
          cx1: cx1 as number,
          cy1: cy1 as number,
          cx2: cx2 as number,
          cy2: cy2 as number,
          x: x as number,
          y: y as number,
        });
        cx = x as number;
        cy = y as number;
        break;
      }
      case "Q": {
        const [, qx, qy, x, y] = seg as [string, ...number[]];
        segments.push({
          type: "quad",
          x0: cx,
          y0: cy,
          cx: qx as number,
          cy: qy as number,
          x: x as number,
          y: y as number,
        });
        cx = x as number;
        cy = y as number;
        break;
      }
      case "A": {
        const [, rx, ry, rot, largeArc, sweep, x, y] = seg as [string, ...number[]];
        if (rx === 0 || ry === 0) {
          // zero-radius arc behaves as a line (svgelements special case)
          segments.push({ type: "line", x0: cx, y0: cy, x: x as number, y: y as number });
        } else {
          const arc = arcEndpointToCenter(
            cx,
            cy,
            rx as number,
            ry as number,
            rot as number,
            Boolean(largeArc),
            Boolean(sweep),
            x as number,
            y as number
          );
          if (arc !== null) segments.push({ type: "arc", ...arc });
        }
        cx = x as number;
        cy = y as number;
        break;
      }
      case "Z":
      case "z": {
        segments.push({ type: "close", x0: cx, y0: cy, x: startX, y: startY });
        cx = startX;
        cy = startY;
        break;
      }
      default:
        break;
    }
  }
  return segments;
}

/** Evaluate a cubic Bezier at t. */
export function cubicPoint(
  seg: Extract<PathSegment, { type: "cubic" }>,
  t: number
): [number, number] {
  const mt = 1 - t;
  const a = mt * mt * mt;
  const b = 3 * mt * mt * t;
  const c = 3 * mt * t * t;
  const d = t * t * t;
  return [
    a * seg.x0 + b * seg.cx1 + c * seg.cx2 + d * seg.x,
    a * seg.y0 + b * seg.cy1 + c * seg.cy2 + d * seg.y,
  ];
}

/** Evaluate a quadratic Bezier at t. */
export function quadPoint(
  seg: Extract<PathSegment, { type: "quad" }>,
  t: number
): [number, number] {
  const mt = 1 - t;
  const a = mt * mt;
  const b = 2 * mt * t;
  const c = t * t;
  return [a * seg.x0 + b * seg.cx + c * seg.x, a * seg.y0 + b * seg.cy + c * seg.y];
}

/** Estimate the length of a curved segment by recursive subdivision. */
export function segmentLength(seg: PathSegment): number {
  switch (seg.type) {
    case "line":
    case "close":
      return Math.hypot(seg.x - seg.x0, seg.y - seg.y0);
    case "cubic":
      return sampledLength((t) => cubicPoint(seg, t));
    case "quad":
      return sampledLength((t) => quadPoint(seg, t));
    case "arc":
      return sampledLength((t) => arcPoint(seg, t));
    default:
      return 0;
  }
}

/** Adaptive piecewise-linear length estimate of a parametric curve. */
function sampledLength(point: (t: number) => [number, number]): number {
  // refine until the length estimate converges
  let n = 16;
  let prev = polylineLength(point, n);
  for (let iter = 0; iter < 5; iter++) {
    n *= 2;
    const next = polylineLength(point, n);
    if (Math.abs(next - prev) < 1e-6 * next + 1e-12) return next;
    prev = next;
  }
  return prev;
}

function polylineLength(point: (t: number) => [number, number], n: number): number {
  let len = 0;
  let [px, py] = point(0);
  for (let i = 1; i <= n; i++) {
    const [x, y] = point(i / n);
    len += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return len;
}
