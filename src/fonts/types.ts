import type { Line } from "../types";

/**
 * Raw font data: one entry per glyph, [lt, rt, lines] where lt/rt are the
 * left/right bearings and lines are flattened interleaved coordinate arrays.
 */
export type FontData = [number, number, number[][]][];

/** A glyph ready for rendering. */
export interface Glyph {
  lt: number;
  rt: number;
  lines: Line[];
}

/** A loaded font. */
export interface Font {
  name: string;
  glyphs: Glyph[];
  /** Overall glyph height, used for size scaling. */
  maxHeight: number;
}
