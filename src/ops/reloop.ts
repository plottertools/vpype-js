import type { LineCollection } from "../model/line-collection";

export interface ReloopOptions {
  /** Max start/end distance for a path to be considered closed (px). */
  tolerance?: number;
}

/** Randomize the seam location of closed paths. */
export function reloop(lines: LineCollection, options: ReloopOptions = {}): LineCollection {
  lines.reloop(options.tolerance ?? 0.05 * (96.0 / 25.4));
  return lines;
}
