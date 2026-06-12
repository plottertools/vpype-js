/**
 * Path flattening: convert segment lists to polylines, faithful port of
 * vpype's _flattened_paths_to_line_collection / _process_path (vpype/io.py).
 * Curved segments are sampled with ceil(length/quantization) points, uniform
 * in parameter t (not arc length), exactly like svgelements' npoint().
 */

import { simplifyLine } from "../simplify";
import type { Line } from "../types";
import type { PathSegment } from "./path";
import { arcPoint, cubicPoint, quadPoint, segmentLength } from "./path";

/** Growable interleaved coordinate stack (port of _ComplexStack). */
class PointStack {
  private buf = new Float64Array(200);
  private len = 0; // in doubles

  get pointCount(): number {
    return this.len >>> 1;
  }

  private ensure(extra: number): void {
    if (this.len + extra > this.buf.length) {
      const next = new Float64Array(Math.max(this.buf.length * 2, this.len + extra));
      next.set(this.buf.subarray(0, this.len));
      this.buf = next;
    }
  }

  push(x: number, y: number): void {
    this.ensure(2);
    this.buf[this.len++] = x;
    this.buf[this.len++] = y;
  }

  extend(coords: ArrayLike<number>, from = 0): void {
    const count = coords.length - from;
    this.ensure(count);
    for (let i = from; i < coords.length; i++) this.buf[this.len++] = coords[i];
  }

  endsWith(x: number, y: number): boolean {
    return this.len > 0 && this.buf[this.len - 2] === x && this.buf[this.len - 1] === y;
  }

  get(): Line {
    return this.buf.slice(0, this.len);
  }
}

/** Sample a curved segment with `step` points, uniform in t. */
function sampleCurve(seg: PathSegment, step: number): Float64Array {
  const out = new Float64Array(step * 2);
  for (let i = 0; i < step; i++) {
    const t = step === 1 ? 0 : i / (step - 1);
    let pt: [number, number];
    if (seg.type === "cubic") pt = cubicPoint(seg, t);
    else if (seg.type === "quad") pt = quadPoint(seg, t);
    else if (seg.type === "arc") pt = arcPoint(seg, t);
    else throw new Error("not a curved segment");
    out[2 * i] = pt[0];
    out[2 * i + 1] = pt[1];
  }
  return out;
}

/**
 * Flatten one path (segment list) into polylines. Mirrors _process_path:
 * Move flushes the current stack; Line/Close append with endpoint dedup;
 * points (polyline/polygon) pass through; curves are quantized.
 */
export function flattenPath(
  segments: PathSegment[],
  quantization: number,
  simplify = false
): Line[] {
  if (segments.length === 0) return [];

  const result: Line[] = [];
  let stack = new PointStack();

  for (const seg of segments) {
    switch (seg.type) {
      case "move": {
        if (stack.pointCount > 0) {
          result.push(stack.get());
          stack = new PointStack();
        }
        stack.push(seg.x, seg.y);
        break;
      }
      case "line":
      case "close": {
        if (!stack.endsWith(seg.x0, seg.y0)) stack.push(seg.x0, seg.y0);
        if (seg.x !== seg.x0 || seg.y !== seg.y0) stack.push(seg.x, seg.y);
        break;
      }
      case "points": {
        const pts = seg.points;
        if (stack.endsWith(pts[0], pts[1])) stack.extend(pts, 2);
        else stack.extend(pts);
        break;
      }
      default: {
        // curved segment
        const step = Math.max(2, Math.ceil(segmentLength(seg) / quantization));
        let line = sampleCurve(seg, step);
        if (simplify) line = simplifyLine(line, quantization);
        if (stack.endsWith(line[0], line[1])) stack.extend(line, 2);
        else stack.extend(line);
        break;
      }
    }
  }

  if (stack.pointCount > 0) result.push(stack.get());
  return result;
}
