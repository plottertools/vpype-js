import type { LineCollection } from "../model/line-collection";
import { pointCount } from "../types";

/** numpy-compatible rounding (round half to even). */
function roundHalfEven(v: number): number {
  const rounded = Math.round(v);
  // Math.round rounds half away from zero for positives and toward +inf for
  // negatives; correct exact-.5 cases to the nearest even integer
  if (Math.abs(v % 1) === 0.5) return 2 * Math.round(v / 2);
  return rounded;
}

/**
 * Snap all points to a grid with the given pitch; deduplicate consecutive
 * identical points; drop resulting paths with fewer than 2 points.
 */
export function snap(lines: LineCollection, pitch: number): LineCollection {
  lines.scale(1 / pitch);

  const newLines = lines.clone();
  for (const line of lines) {
    const n = pointCount(line);
    const out: number[] = [];
    let prevX = NaN;
    let prevY = NaN;
    for (let i = 0; i < n; i++) {
      const x = roundHalfEven(line[2 * i]);
      const y = roundHalfEven(line[2 * i + 1]);
      if (i === 0 || x !== prevX || y !== prevY) {
        out.push(x, y);
        prevX = x;
        prevY = y;
      }
    }
    if (out.length > 2) newLines.append(Float64Array.from(out));
  }

  newLines.scale(pitch);
  return newLines;
}
