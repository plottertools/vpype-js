/** Port of vpype/geometry.py: low-level polyline operations. */

import { randInt } from "./rng";
import type { Line } from "./types";
import { pointCount } from "./types";

/** Compute the length of a line. */
export function lineLength(line: Line): number {
  let sum = 0;
  for (let i = 2; i < line.length; i += 2) {
    sum += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  }
  return sum;
}

/** Check if a line is closed (start/end distance within tolerance). */
export function isClosed(line: Line, tolerance: number): boolean {
  const n = line.length;
  return n > 2 && Math.hypot(line[n - 2] - line[0], line[n - 1] - line[1]) <= tolerance;
}

/**
 * Compute a linearly interpolated version of the line with segments of
 * `step` length or less. X and Y are interpolated independently against the
 * cumulative arc length, matching np.interp on complex arrays.
 */
export function interpolate(line: Line, step: number): Line {
  const n = pointCount(line);
  const curv = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    curv[i] =
      curv[i - 1] +
      Math.hypot(line[2 * i] - line[2 * i - 2], line[2 * i + 1] - line[2 * i - 1]);
  }
  const total = curv[n - 1];
  const count = 1 + Math.ceil(total / step);
  const out = new Float64Array(count * 2);

  let j = 0;
  for (let k = 0; k < count; k++) {
    const t = count === 1 ? 0 : (total * k) / (count - 1);
    while (j < n - 2 && curv[j + 1] < t) j++;
    const span = curv[j + 1] - curv[j];
    const r = span > 0 ? Math.min(Math.max((t - curv[j]) / span, 0), 1) : 0;
    out[2 * k] = line[2 * j] + (line[2 * j + 2] - line[2 * j]) * r;
    out[2 * k + 1] = line[2 * j + 1] + (line[2 * j + 3] - line[2 * j + 1]) * r;
  }
  // last sample lands exactly on the final point
  out[2 * count - 2] = line[2 * n - 2];
  out[2 * count - 1] = line[2 * n - 1];
  return out;
}

/** Interpolate between two points at the crossing of an axis-aligned boundary. */
function interpolateCrop(
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  loc: number,
  axis: 0 | 1
): [number, number] {
  const startDim = axis === 0 ? sx : sy;
  const stopDim = axis === 0 ? ex : ey;
  const diff = stopDim - startDim;
  if (diff === 0) throw new Error("cannot interpolate line parallel to axis");
  const r = (loc - startDim) / diff;
  if (r < 0.5) {
    return [sx + (ex - sx) * r, sy + (ey - sy) * r];
  }
  return [ex - (ex - sx) * (1.0 - r), ey - (ey - sy) * (1.0 - r)];
}

/**
 * Core streak-based cropping: given per-point outside flags and a crossing
 * interpolator for segment i (between points i and i+1), return the kept
 * sub-lines. This mirrors the diff/nonzero logic of vpype's crop_half_plane.
 */
function cropStreaks(
  line: Line,
  outside: Uint8Array,
  allOut: boolean,
  allIn: boolean,
  crossing: (i: number) => [number, number]
): Line[] {
  const n = pointCount(line);
  if (allOut) return [];
  if (allIn) return [line];

  // transitions: -1 = outside->inside (start of kept streak), +1 = inside->outside (stop)
  const startIdx: number[] = [];
  const stopIdx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const d = outside[i + 1] - outside[i];
    if (d === -1) startIdx.push(i);
    else if (d === 1) stopIdx.push(i);
  }
  const inf = n;
  if (startIdx.length === 0) startIdx.push(-1);
  if (stopIdx.length === 0) stopIdx.push(inf);
  if (startIdx[0] > stopIdx[0]) startIdx.unshift(-1);
  if (stopIdx[stopIdx.length - 1] < startIdx[startIdx.length - 1]) stopIdx.push(inf);

  const result: Line[] = [];
  for (let k = 0; k < startIdx.length; k++) {
    const start = startIdx[k];
    const stop = stopIdx[k];
    let sub: number[];

    if (start === -1) {
      // beginning of line is kept; interpolate the exit crossing
      sub = Array.from(line.subarray(0, 2 * (stop + 1)));
      const [cx, cy] = crossing(stop);
      sub.push(cx, cy);
    } else if (stop === inf) {
      // end of line is kept; interpolate the entry crossing
      const [cx, cy] = crossing(start);
      sub = [cx, cy, ...line.subarray(2 * (start + 1))];
    } else {
      const [ex0, ey0] = crossing(start);
      const [ex1, ey1] = crossing(stop);
      sub = [ex0, ey0, ...line.subarray(2 * (start + 1), 2 * (stop + 1)), ex1, ey1];
    }

    // drop interpolated points that coincide with the boundary point
    const m = sub.length / 2;
    const subStart = sub[0] === sub[2] && sub[1] === sub[3] ? 1 : 0;
    const subStop =
      sub[sub.length - 2] === sub[sub.length - 4] && sub[sub.length - 1] === sub[sub.length - 3]
        ? m - 1
        : m;
    if (subStop >= subStart + 2) {
      result.push(Float64Array.from(sub.slice(2 * subStart, 2 * subStop)));
    }
  }
  return result;
}

/**
 * Crop a path at an axis-aligned location (x=loc for axis=0, y=loc for
 * axis=1). `keepSmaller` controls which side is kept (coordinates <= loc when
 * true). Returns a list of paths.
 */
export function cropHalfPlane(
  line: Line,
  loc: number,
  axis: 0 | 1,
  keepSmaller: boolean
): Line[] {
  const n = pointCount(line);
  const outside = new Uint8Array(n);
  let allOut = true;
  let allIn = true;
  for (let i = 0; i < n; i++) {
    const c = axis === 0 ? line[2 * i] : line[2 * i + 1];
    const o = keepSmaller ? c > loc : c < loc;
    outside[i] = o ? 1 : 0;
    if (o) allIn = false;
    else allOut = false;
  }
  return cropStreaks(line, outside, allOut, allIn, (i) =>
    interpolateCrop(
      line[2 * i],
      line[2 * i + 1],
      line[2 * i + 2],
      line[2 * i + 3],
      loc,
      axis
    )
  );
}

/**
 * Crop a path against an arbitrary half-plane defined by a signed distance
 * function (linear along segments). Points with sd > 0 are discarded. Used to
 * clip against convex polygons (e.g. quantized circles for circlecrop).
 */
export function cropHalfPlaneSigned(line: Line, sd: (x: number, y: number) => number): Line[] {
  const n = pointCount(line);
  const outside = new Uint8Array(n);
  const s = new Float64Array(n);
  let allOut = true;
  let allIn = true;
  for (let i = 0; i < n; i++) {
    s[i] = sd(line[2 * i], line[2 * i + 1]);
    const o = s[i] > 0;
    outside[i] = o ? 1 : 0;
    if (o) allIn = false;
    else allOut = false;
  }
  return cropStreaks(line, outside, allOut, allIn, (i) => {
    const diff = s[i + 1] - s[i];
    const sx = line[2 * i];
    const sy = line[2 * i + 1];
    const ex = line[2 * i + 2];
    const ey = line[2 * i + 3];
    if (diff === 0) throw new Error("cannot interpolate line parallel to boundary");
    const r = -s[i] / diff;
    if (r < 0.5) return [sx + (ex - sx) * r, sy + (ey - sy) * r];
    return [ex - (ex - sx) * (1.0 - r), ey - (ey - sy) * (1.0 - r)];
  });
}

function cropHalfPlaneMult(
  lines: Line[],
  loc: number,
  axis: 0 | 1,
  keepSmaller: boolean
): Line[] {
  const out: Line[] = [];
  for (const line of lines) out.push(...cropHalfPlane(line, loc, axis, keepSmaller));
  return out;
}

/** Crop a polyline to a rectangular area. */
export function crop(line: Line, x1: number, y1: number, x2: number, y2: number): Line[] {
  let lines = cropHalfPlaneMult([line], x1, 0, false);
  lines = cropHalfPlaneMult(lines, x2, 0, true);
  lines = cropHalfPlaneMult(lines, y1, 1, false);
  return cropHalfPlaneMult(lines, y2, 1, true);
}

/**
 * Change the seam of a closed path. Closed-ness is not checked. Start and end
 * points are averaged (mutating the input, like the Python original) and the
 * path is re-seamed at `loc` (random if not provided).
 */
export function reloop(line: Line, loc?: number): Line {
  const n = pointCount(line);
  if (loc === undefined) loc = randInt(n - 1);
  const ex = 0.5 * (line[0] + line[2 * n - 2]);
  const ey = 0.5 * (line[1] + line[2 * n - 1]);
  line[0] = ex;
  line[1] = ey;
  line[2 * n - 2] = ex;
  line[2 * n - 1] = ey;

  // hstack(line[loc:], line[1:min(loc+1, n)])
  const tailCount = n - loc;
  const headCount = Math.min(loc + 1, n) - 1;
  const out = new Float64Array((tailCount + headCount) * 2);
  out.set(line.subarray(2 * loc), 0);
  out.set(line.subarray(2, 2 * (headCount + 1)), 2 * tailCount);
  return out;
}
