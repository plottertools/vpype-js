import type { LineCollection } from "../model/line-collection";
import { simplifyLine } from "../simplify";

export interface LinesimplifyOptions {
  /** Max distance simplified points may lie from the original geometry (px). */
  tolerance?: number;
}

/** Reduce the number of segments while respecting the tolerance. */
export function linesimplify(
  lines: LineCollection,
  options: LinesimplifyOptions = {}
): LineCollection {
  if (lines.count < 1) return lines;
  const tolerance = options.tolerance ?? 0.05 * (96.0 / 25.4);
  return lines.clone(lines.lines.map((line) => simplifyLine(line, tolerance)));
}
