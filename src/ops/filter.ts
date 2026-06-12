import { isClosed, lineLength } from "../geometry";
import type { LineCollection } from "../model/line-collection";
import type { Line } from "../types";

export interface FilterOptions {
  /** Keep lines whose length is no shorter than this value (px). */
  minLength?: number;
  /** Keep lines whose length is no greater than this value (px). */
  maxLength?: number;
  /** Keep only closed lines. */
  closed?: boolean;
  /** Reject closed lines. */
  notClosed?: boolean;
  /** Tolerance to determine if a line is closed (default 0.05mm). */
  tolerance?: number;
}

/** Filter paths by length and/or closed-ness (logical AND of all criteria). */
export function filterLines(lines: LineCollection, options: FilterOptions = {}): LineCollection {
  const tolerance = options.tolerance ?? 0.05 * (96.0 / 25.4);
  const keys: ((line: Line) => boolean)[] = [];
  if (options.minLength !== undefined) {
    keys.push((line) => lineLength(line) >= options.minLength!);
  }
  if (options.maxLength !== undefined) {
    keys.push((line) => lineLength(line) <= options.maxLength!);
  }
  if (options.closed) keys.push((line) => isClosed(line, tolerance));
  if (options.notClosed) keys.push((line) => !isClosed(line, tolerance));

  if (keys.length > 0) {
    lines.filter((line) => keys.every((key) => key(line)));
  }
  return lines;
}
