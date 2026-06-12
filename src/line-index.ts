/**
 * Port of vpype/line_index.py: spatial index over line start (and optionally
 * end) points, with cheap deletion via an availability mask.
 */

import { KDTree2 } from "./kdtree";
import type { Line } from "./types";

export class LineIndex {
  readonly lines: Line[];
  readonly reverse: boolean;
  private available: Uint8Array;
  private count: number;
  private frontCursor = 0;
  private index: KDTree2;
  private rindex: KDTree2 | null = null;

  constructor(lines: Iterable<Line>, reverse = false) {
    this.lines = [...lines].filter((line) => line.length > 0);
    this.reverse = reverse;

    const n = this.lines.length;
    this.available = new Uint8Array(n).fill(1);
    this.count = n;

    const sx = new Float64Array(n);
    const sy = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      sx[i] = this.lines[i][0];
      sy[i] = this.lines[i][1];
    }
    this.index = new KDTree2(sx, sy);

    if (reverse) {
      const ex = new Float64Array(n);
      const ey = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const line = this.lines[i];
        ex[i] = line[line.length - 2];
        ey[i] = line[line.length - 1];
      }
      this.rindex = new KDTree2(ex, ey);
    }
  }

  get size(): number {
    return this.count;
  }

  getLine(idx: number): Line {
    return this.lines[idx];
  }

  /** Pop the first still-available line. */
  popFront(): Line {
    if (this.count === 0) throw new Error("LineIndex is empty");
    while (!this.available[this.frontCursor]) this.frontCursor++;
    this.available[this.frontCursor] = 0;
    this.count--;
    return this.lines[this.frontCursor];
  }

  /** Pop a line by index; returns null if it was already consumed. */
  pop(idx: number): Line | null {
    if (!this.available[idx]) return null;
    this.available[idx] = 0;
    this.count--;
    return this.lines[idx];
  }

  /**
   * Find the closest available line within `maxDist` of point (x, y).
   * Returns [idx, reverse] where idx is null if nothing is found and
   * `reverse` indicates a line *ending* was matched instead of a start
   * (always false if the index was created with reverse=false).
   */
  findNearestWithin(x: number, y: number, maxDist: number): [number | null, boolean] {
    const accept = (i: number) => this.available[i] === 1;
    const hit = this.index.nearest(x, y, maxDist, accept);
    if (this.rindex) {
      const rhit = this.rindex.nearest(x, y, maxDist, accept);
      if (hit === null && rhit === null) return [null, false];
      if (hit !== null && rhit === null) return [hit.index, false];
      if (hit === null && rhit !== null) return [rhit.index, true];
      if (rhit!.dist < hit!.dist) return [rhit!.index, true];
      return [hit!.index, false];
    }
    return [hit ? hit.index : null, false];
  }

  /** Find the closest available line (unbounded distance). */
  findNearest(x: number, y: number): [number, boolean] {
    if (this.count === 0) throw new Error("LineIndex is empty");
    const accept = (i: number) => this.available[i] === 1;
    const hit = this.index.nearest(x, y, Infinity, accept)!;
    if (this.rindex) {
      const rhit = this.rindex.nearest(x, y, Infinity, accept)!;
      if (rhit.dist < hit.dist) return [rhit.index, true];
    }
    return [hit.index, false];
  }
}
