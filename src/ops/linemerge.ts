import type { LineCollection } from "../model/line-collection";

export interface LinemergeOptions {
  /** Maximum distance between line endings that may be merged (px). */
  tolerance?: number;
  /** Allow reversing stroke direction for further merging. */
  flip?: boolean;
}

/** Merge lines whose endings and starts overlap or are very close. */
export function linemerge(lines: LineCollection, options: LinemergeOptions = {}): LineCollection {
  lines.merge(options.tolerance ?? 0.05 * (96.0 / 25.4), options.flip ?? true);
  return lines;
}
