/** Small line-level operations: reverse, lineshuffle, crop, circlecrop. */

import type { LineCollection } from "../model/line-collection";
import { shuffle } from "../rng";

/** Reverse the order of lines (optionally also flipping each line's direction). */
export function reverse(lines: LineCollection, flip = false): LineCollection {
  lines.reverse();
  if (flip) lines.flipLines();
  return lines;
}

/** Randomize the line order within the layer. */
export function lineshuffle(lines: LineCollection): LineCollection {
  shuffle(lines.lines);
  return lines;
}

/** Crop to a rectangle defined by top-left corner and dimensions. */
export function crop(
  lines: LineCollection,
  x: number,
  y: number,
  width: number,
  height: number
): LineCollection {
  lines.crop(x, y, x + width, y + height);
  return lines;
}

/** Crop to a circular area. */
export function circlecrop(
  lines: LineCollection,
  x: number,
  y: number,
  r: number,
  quantization = 0.1 * (96.0 / 25.4)
): LineCollection {
  lines.circleCrop(x, y, r, quantization);
  return lines;
}
