/** Port of vpype's linesort command (vpype_cli/operations.py). */

import { LineIndex } from "../line-index";
import type { LineCollection } from "../model/line-collection";
import { flipLineInPlace, flippedLine, type Line } from "../types";

export interface LinesortOptions {
  /** Allow reversing stroke direction for optimization (default true). */
  flip?: boolean;
  /** Run the two-opt algorithm for additional optimization. */
  twoOpt?: boolean;
  /** Max number of two-opt passes (default 250). */
  passes?: number;
}

/** Sort lines to minimize pen-up travel distance (greedy, optionally two-opt). */
export function linesort(lines: LineCollection, options: LinesortOptions = {}): LineCollection {
  const flip = options.flip ?? true;
  const twoOpt = options.twoOpt ?? false;
  const passes = options.passes ?? 250;

  if (lines.count < 2) return lines;

  // greedy nearest-neighbor ordering
  const lineIndex = new LineIndex(lines.lines.slice(1), flip);
  let newLines = lines.clone([lines.at(0)]);

  while (lineIndex.size > 0) {
    const last = newLines.at(newLines.count - 1);
    const [idx, reverse] = lineIndex.findNearest(last[last.length - 2], last[last.length - 1]);
    let line = lineIndex.pop(idx);
    if (line !== null) {
      if (reverse) line = flippedLine(line);
      newLines.append(line);
    }
  }

  // keep the original ordering if the greedy result is worse
  const original = lines.penUpLength();
  let replacement = newLines.penUpLength();
  if (original[0] < replacement[0]) {
    newLines = lines;
    replacement = original;
  }

  if (twoOpt) {
    twoOptOptimize(newLines, passes);
  }

  return newLines;
}

/**
 * Two-opt pen-up optimization, faithful port of the numpy implementation.
 * Each row holds (start, end) coordinates and a code: `i` for line i in
 * forward direction, `~i` for line i reversed. Flipping a range reverses row
 * order, swaps start/end, and maps code -> ~code (mirroring np.flip on both
 * axes of the complex endpoint matrix).
 */
function twoOptOptimize(newLines: LineCollection, passes: number): void {
  const minValue = -1e-10; // do not swap on rounding error
  const length = newLines.count;
  if (length < 2) return;

  const sx = new Float64Array(length);
  const sy = new Float64Array(length);
  const ex = new Float64Array(length);
  const ey = new Float64Array(length);
  const code = new Int32Array(length);
  for (let i = 0; i < length; i++) {
    const line = newLines.at(i);
    sx[i] = line[0];
    sy[i] = line[1];
    ex[i] = line[line.length - 2];
    ey[i] = line[line.length - 1];
    code[i] = i;
  }

  const flipRange = (a: number, b: number): void => {
    let i = a;
    let j = b;
    while (i < j) {
      // swap rows i and j while flipping each (start<->end, code -> ~code)
      const tsx = sx[i];
      const tsy = sy[i];
      const tex = ex[i];
      const tey = ey[i];
      const tc = code[i];
      sx[i] = ex[j];
      sy[i] = ey[j];
      ex[i] = sx[j];
      ey[i] = sy[j];
      code[i] = ~code[j];
      sx[j] = tex;
      sy[j] = tey;
      ex[j] = tsx;
      ey[j] = tsy;
      code[j] = ~tc;
      i++;
      j--;
    }
    if (i === j) {
      // middle row: flip in place
      const tsx = sx[i];
      const tsy = sy[i];
      sx[i] = ex[i];
      sy[i] = ey[i];
      ex[i] = tsx;
      ey[i] = tsy;
      code[i] = ~code[i];
    }
  };

  let currentPass = 1;
  let improved = true;
  while (improved) {
    improved = false;

    // try moving the path start: flip rows [0..index]
    {
      const firstX = sx[0];
      const firstY = sy[0];
      let minDelta = Infinity;
      let minIndex = -1;
      for (let j = 0; j < length - 1; j++) {
        const delta =
          Math.hypot(firstX - sx[j + 1], firstY - sy[j + 1]) -
          Math.hypot(ex[j] - sx[j + 1], ey[j] - sy[j + 1]);
        if (delta < minDelta) {
          minDelta = delta;
          minIndex = j;
        }
      }
      if (minDelta < minValue) {
        flipRange(0, minIndex);
        improved = true;
      }
    }

    // middle segments: for each mid, try flipping rows [mid..mid+index]
    for (let mid = 1; mid < length - 1; mid++) {
      const msx = ex[mid - 1];
      const msy = ey[mid - 1];
      const mdx = sx[mid];
      const mdy = sy[mid];
      const base = Math.hypot(msx - mdx, msy - mdy);
      let minDelta = Infinity;
      let minIndex = -1;
      for (let j = mid; j < length - 1; j++) {
        const delta =
          Math.hypot(msx - ex[j], msy - ey[j]) +
          Math.hypot(mdx - sx[j + 1], mdy - sy[j + 1]) -
          Math.hypot(ex[j] - sx[j + 1], ey[j] - sy[j + 1]) -
          base;
        if (delta < minDelta) {
          minDelta = delta;
          minIndex = j - mid;
        }
      }
      if (minDelta < minValue) {
        flipRange(mid, mid + minIndex);
        improved = true;
      }
    }

    // try moving the path end: flip rows [index+1..length-1]
    {
      const lastX = ex[length - 1];
      const lastY = ey[length - 1];
      let minDelta = Infinity;
      let minIndex = -1;
      for (let j = 0; j < length - 1; j++) {
        const delta =
          Math.hypot(ex[j] - lastX, ey[j] - lastY) -
          Math.hypot(ex[j] - sx[j + 1], ey[j] - sy[j + 1]);
        if (delta < minDelta) {
          minDelta = delta;
          minIndex = j;
        }
      }
      if (minDelta < minValue) {
        flipRange(minIndex + 1, length - 1);
        improved = true;
      }
    }

    if (currentPass >= passes) break;
    currentPass++;
  }

  // apply the new order to the actual lines
  const source = newLines.lines;
  const reordered: Line[] = new Array(length);
  for (let i = 0; i < length; i++) {
    let pos = code[i];
    if (pos < 0) {
      pos = ~pos;
      flipLineInPlace(source[pos]);
    }
    reordered[i] = source[pos];
  }
  source.length = 0;
  source.push(...reordered);
}
