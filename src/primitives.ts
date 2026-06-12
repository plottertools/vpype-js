/** Port of vpype/primitives.py: basic shape path generators. */

import type { Line } from "./types";

/** Build a line from two points. */
export function line(x0: number, y0: number, x1: number, y1: number): Line {
  return Float64Array.from([x0, y0, x1, y1]);
}

/**
 * Build an elliptical arc path. Zero angle is east of the unit circle,
 * positive values extend counter-clockwise.
 */
export function arc(
  x: number,
  y: number,
  rw: number,
  rh: number,
  start: number,
  stop: number,
  quantization = 0.1
): Line {
  const normalizeAngle = (a: number) => {
    while (a > 360) a -= 360;
    while (a < 0) a += 360;
    return a;
  };

  start = normalizeAngle(start);
  stop = normalizeAngle(stop);
  if (stop < start) stop += 360;
  else if (start === stop) throw new Error("start and stop angles must have different values");

  const n = Math.max(
    3,
    Math.ceil((((stop - start) / 180) * Math.PI * Math.max(rw, rh)) / quantization)
  );
  const out = new Float64Array((n + 1) * 2);
  for (let i = 0; i <= n; i++) {
    let angle = start + ((stop - start) * i) / n;
    if (angle === 360) angle = 0;
    const a = (angle * Math.PI) / 180;
    out[2 * i] = rw * Math.cos(-a) + x;
    out[2 * i + 1] = rh * Math.sin(-a) + y;
  }
  return out;
}

/** Build a rectangular path with optional rounded corners. */
export function rect(
  x: number,
  y: number,
  width: number,
  height: number,
  tl = 0,
  tr = 0,
  br = 0,
  bl = 0,
  quantization = 0.1
): Line {
  // corner radius normalization, faithful to vpype (including its quirk of
  // rescaling tr/tl in the br+bl>width case)
  if (tr + tl > width) {
    const scale = width / (tr + tl);
    tr *= scale;
    tl *= scale;
  }
  if (br + bl > width) {
    const scale = width / (br + bl);
    tr *= scale;
    tl *= scale;
  }
  if (tl + bl > height) {
    const scale = height / (tl + bl);
    tl *= scale;
    bl *= scale;
  }
  if (tr + br > height) {
    const scale = height / (tr + br);
    tr *= scale;
    br *= scale;
  }

  const p1 = tl !== 0 ? arc(x + tl, y + tl, tl, tl, 90, 180, quantization) : Float64Array.from([x, y]);
  const p2 =
    bl !== 0
      ? arc(x + bl, y + height - bl, bl, bl, 180, 270, quantization)
      : Float64Array.from([x, y + height]);
  const p3 =
    br !== 0
      ? arc(x + width - br, y + height - br, br, br, 270, 360, quantization)
      : Float64Array.from([x + width, y + height]);
  const p4 =
    tr !== 0
      ? arc(x + width - tr, y + tr, tr, tr, 0, 90, quantization)
      : Float64Array.from([x + width, y]);

  const out = new Float64Array(p1.length + p2.length + p3.length + p4.length + 2);
  let off = 0;
  for (const p of [p1, p2, p3, p4]) {
    out.set(p, off);
    off += p.length;
  }
  out[off] = p1[0];
  out[off + 1] = p1[1];
  return out;
}

/** Build a circular path. */
export function circle(x: number, y: number, radius: number, quantization = 0.1): Line {
  return arc(x, y, radius, radius, 0, 360, quantization);
}

/** Build an elliptical path (w/h are half-width and half-height). */
export function ellipse(x: number, y: number, w: number, h: number, quantization = 0.1): Line {
  return arc(x, y, w, h, 0, 360, quantization);
}
