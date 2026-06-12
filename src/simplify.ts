/**
 * Douglas-Peucker polyline simplification, equivalent to Shapely's
 * simplify(tolerance, preserve_topology=False) applied per line (which is how
 * vpype's linesimplify uses it). No radial pre-pass: pure DP, endpoints kept.
 */

import type { Line } from "./types";
import { pointCount } from "./types";

function pointSegmentDistanceSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0) {
    t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

/** Simplify a single line with the Douglas-Peucker algorithm. */
export function simplifyLine(line: Line, tolerance: number): Line {
  const n = pointCount(line);
  if (n <= 2) return line;

  const tolSq = tolerance * tolerance;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  let kept = 2;

  const stack: number[] = [0, n - 1];
  while (stack.length > 0) {
    const b = stack.pop()!;
    const a = stack.pop()!;
    const ax = line[2 * a];
    const ay = line[2 * a + 1];
    const bx = line[2 * b];
    const by = line[2 * b + 1];

    let maxDistSq = -1;
    let maxIdx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = pointSegmentDistanceSq(line[2 * i], line[2 * i + 1], ax, ay, bx, by);
      if (d > maxDistSq) {
        maxDistSq = d;
        maxIdx = i;
      }
    }

    if (maxDistSq > tolSq) {
      keep[maxIdx] = 1;
      kept++;
      stack.push(a, maxIdx, maxIdx, b);
    }
  }

  const out = new Float64Array(kept * 2);
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (keep[i]) {
      out[j++] = line[2 * i];
      out[j++] = line[2 * i + 1];
    }
  }
  return out;
}
