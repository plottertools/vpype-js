/** Port of vpype's LineCollection (vpype/model.py). */

import { crop as cropLine, cropHalfPlaneSigned, reloop as reloopLine } from "../geometry";
import { LineIndex } from "../line-index";
import { circle as circlePrimitive } from "../primitives";
import type { Bounds, Line, LineLike } from "../types";
import { asLine, flippedLine, pointCount } from "../types";
import type { Metadata } from "./properties";
import { PropertyContainer } from "./properties";

export type LineCollectionLike = Iterable<LineLike> | LineCollection;

/**
 * Encapsulates a list of piecewise linear paths, modelling a single layer.
 * Lines are interleaved Float64Arrays ([x0, y0, x1, y1, ...]); operations
 * mutate in place, mirroring the numpy semantics of the Python original.
 */
export class LineCollection extends PropertyContainer implements Iterable<Line> {
  private _lines: Line[] = [];

  constructor(lines: LineCollectionLike = [], metadata?: Metadata | Record<string, unknown>) {
    super(metadata);
    this.extend(lines);
  }

  get lines(): Line[] {
    return this._lines;
  }

  /** Number of lines (equivalent of len() in Python). */
  get count(): number {
    return this._lines.length;
  }

  [Symbol.iterator](): Iterator<Line> {
    return this._lines[Symbol.iterator]();
  }

  at(index: number): Line {
    return this._lines[index];
  }

  /** Create a new LineCollection with the same metadata, optionally adding lines. */
  clone(lines: LineCollectionLike = []): LineCollection {
    return new LineCollection(lines, this._metadata);
  }

  /** Append a single line; lines with fewer than 2 points are dropped. */
  append(line: LineLike): void {
    const arr = asLine(line);
    if (pointCount(arr) > 1) this._lines.push(arr);
  }

  extend(lines: LineCollectionLike): void {
    for (const line of lines) this.append(line);
  }

  isEmpty(): boolean {
    return this._lines.length === 0;
  }

  /** Reverse the order of the lines. */
  reverse(): void {
    this._lines.reverse();
  }

  /** Flip the direction of all lines. */
  flipLines(): void {
    this._lines = this._lines.map((line) => flippedLine(line));
  }

  translate(dx: number, dy: number): void {
    for (const line of this._lines) {
      for (let i = 0; i < line.length; i += 2) {
        line[i] += dx;
        line[i + 1] += dy;
      }
    }
  }

  /** Scale about the origin. */
  scale(sx: number, sy?: number): void {
    const fy = sy === undefined ? sx : sy;
    for (const line of this._lines) {
      for (let i = 0; i < line.length; i += 2) {
        line[i] *= sx;
        line[i + 1] *= fy;
      }
    }
  }

  /** Rotate about the origin by `angle` radians (positive rotates clockwise on screen). */
  rotate(angle: number): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const line of this._lines) {
      for (let i = 0; i < line.length; i += 2) {
        const x = line[i];
        const y = line[i + 1];
        line[i] = x * cos - y * sin;
        line[i + 1] = x * sin + y * cos;
      }
    }
  }

  /** Skew along X and Y axes by angular amounts (radians), about the origin. */
  skew(ax: number, ay: number): void {
    const tx = Math.tan(ax);
    const ty = Math.tan(ay);
    for (const line of this._lines) {
      for (let i = 0; i < line.length; i += 2) {
        const x = line[i];
        const y = line[i + 1];
        line[i] = x + tx * y;
        line[i + 1] = y + ty * x;
      }
    }
  }

  /** Randomize the seam of closed paths (first/last point closer than tolerance). */
  reloop(tolerance: number): void {
    for (let i = 0; i < this._lines.length; i++) {
      const line = this._lines[i];
      const n = line.length;
      const dx = line[n - 2] - line[0];
      const dy = line[n - 1] - line[1];
      if (Math.hypot(dx, dy) <= tolerance) {
        this._lines[i] = reloopLine(line);
      }
    }
  }

  /** Crop all lines to a rectangular area. */
  crop(x1: number, y1: number, x2: number, y2: number): void {
    if (x1 > x2) [x1, x2] = [x2, x1];
    if (y1 > y2) [y1, y2] = [y2, y1];
    if (x1 === x2 || y1 === y2) {
      this._lines = [];
      return;
    }
    const newLines: Line[] = [];
    for (const line of this._lines) newLines.push(...cropLine(line, x1, y1, x2, y2));
    this._lines = newLines;
  }

  /**
   * Crop all lines to a circular area. As in vpype (which intersects with a
   * Shapely polygon built from a quantized circle), the clip region is the
   * polygonal approximation of the circle, not the analytic circle.
   */
  circleCrop(x: number, y: number, r: number, quantization = 0.1): void {
    if (r <= 0) {
      this._lines = [];
      return;
    }
    const poly = circlePrimitive(x, y, r, quantization);
    const m = pointCount(poly) - 1; // last point closes the loop

    // polygon orientation via signed area (shoelace)
    let area = 0;
    for (let i = 0; i < m; i++) {
      area += poly[2 * i] * poly[2 * i + 3] - poly[2 * i + 2] * poly[2 * i + 1];
    }
    const sign = area > 0 ? 1 : -1;

    // successively clip against each edge half-plane (the polygon is convex)
    let lines = this._lines;
    for (let i = 0; i < m && lines.length > 0; i++) {
      const ax = poly[2 * i];
      const ay = poly[2 * i + 1];
      const bx = poly[2 * i + 2];
      const by = poly[2 * i + 3];
      const next: Line[] = [];
      for (const line of lines) {
        next.push(
          ...cropHalfPlaneSigned(line, (px, py) => {
            // positive (discarded) side is outside the polygon
            return sign * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * -1;
          })
        );
      }
      lines = next;
    }
    this._lines = lines.filter((line) => pointCount(line) > 1);
  }

  /** Remove lines for which `key` returns false. */
  filter(key: (line: Line) => boolean): void {
    this._lines = this._lines.filter((line) => key(line));
  }

  /**
   * Merge lines whose endings overlap or are very close (KD-tree based,
   * faithful port of LineCollection.merge).
   *
   * Args: tolerance is the max distance between line endings that may be
   * merged; flip allows reversing line direction for further merging.
   */
  merge(tolerance: number, flip = true): void {
    if (this._lines.length < 2) return;

    const index = new LineIndex(this._lines, true);
    const newLines: Line[] = [];

    const mergeLine = (line: Line, idx: number, reverse: boolean, prepend: boolean): Line => {
      let other = index.pop(idx)!;
      if (reverse) other = flippedLine(other);
      const out = new Float64Array(line.length + other.length);
      if (prepend) {
        out.set(other, 0);
        out.set(line, other.length);
      } else {
        out.set(line, 0);
        out.set(other, line.length);
      }
      return out;
    };

    while (index.size > 0) {
      let line = index.popFront();

      // append/prepend until nothing else can be merged to this line
      for (;;) {
        // try appending after the line's end
        let [idx, reverse] = index.findNearestWithin(
          line[line.length - 2],
          line[line.length - 1],
          tolerance
        );
        if (idx !== null && (!reverse || flip)) {
          line = mergeLine(line, idx, reverse, false);
          continue;
        }

        // try prepending before the line's start
        [idx, reverse] = index.findNearestWithin(line[0], line[1], tolerance);
        if (idx !== null && (reverse || flip)) {
          line = mergeLine(line, idx, !reverse, true);
          continue;
        }

        break;
      }

      newLines.push(line);
    }

    this._lines = newLines;
  }

  /** Bounding box [xmin, ymin, xmax, ymax], or null when empty. */
  bounds(): Bounds | null {
    if (this._lines.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const line of this._lines) {
      for (let i = 0; i < line.length; i += 2) {
        if (line[i] < minX) minX = line[i];
        if (line[i] > maxX) maxX = line[i];
        if (line[i + 1] < minY) minY = line[i + 1];
        if (line[i + 1] > maxY) maxY = line[i + 1];
      }
    }
    return [minX, minY, maxX, maxY];
  }

  width(): number {
    const b = this.bounds();
    return b ? b[2] - b[0] : 0.0;
  }

  height(): number {
    const b = this.bounds();
    return b ? b[3] - b[1] : 0.0;
  }

  /** Total path length. */
  length(): number {
    let sum = 0;
    for (const line of this._lines) {
      for (let i = 2; i < line.length; i += 2) {
        sum += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
      }
    }
    return sum;
  }

  /** Pen-up trajectories (line end -> next line start) as a new LineCollection. */
  penUpTrajectories(): LineCollection {
    const lc = new LineCollection();
    for (let i = 0; i < this._lines.length - 1; i++) {
      const a = this._lines[i];
      const b = this._lines[i + 1];
      lc.append(Float64Array.from([a[a.length - 2], a[a.length - 1], b[0], b[1]]));
    }
    return lc;
  }

  /** Pen-up distance statistics: [total, mean, median]. */
  penUpLength(): [number, number, number] {
    if (this._lines.length < 2) return [0.0, 0.0, 0.0];
    const dists: number[] = [];
    for (let i = 0; i < this._lines.length - 1; i++) {
      const a = this._lines[i];
      const b = this._lines[i + 1];
      dists.push(Math.hypot(b[0] - a[a.length - 2], b[1] - a[a.length - 1]));
    }
    const total = dists.reduce((s, d) => s + d, 0);
    const mean = total / dists.length;
    const sorted = [...dists].sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    const median = sorted.length % 2 === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
    return [total, mean, median];
  }

  /** Total number of segments across all lines. */
  segmentCount(): number {
    let sum = 0;
    for (const line of this._lines) sum += Math.max(0, pointCount(line) - 1);
    return sum;
  }
}
