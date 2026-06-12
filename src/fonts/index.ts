/**
 * Hershey font registry: all 33 fonts from vpype, lazily loaded so the core
 * bundle stays small (each font is its own chunk under code splitting).
 */

import { FONT_LOADERS, FONT_NAMES } from "./loaders";
import type { Font, FontData, Glyph } from "./types";

export { FONT_NAMES };
export type { Font, FontData, Glyph };

const fontCache = new Map<string, Font>();

/** Build a runtime Font from raw data (port of _Font.__init__). */
export function buildFont(name: string, data: FontData): Font {
  const glyphs: Glyph[] = data.map(([lt, rt, lines]) => ({
    lt,
    rt,
    lines: lines.map((coords) => Float64Array.from(coords)),
  }));

  // overall height across all glyphs
  let minY = Infinity;
  let maxY = -Infinity;
  for (const glyph of glyphs) {
    for (const line of glyph.lines) {
      for (let i = 1; i < line.length; i += 2) {
        if (line[i] < minY) minY = line[i];
        if (line[i] > maxY) maxY = line[i];
      }
    }
  }
  const maxHeight = maxY > minY ? maxY - minY : 0;

  return { name, glyphs, maxHeight };
}

/** Load a font by name (cached). */
export async function loadFont(name: string): Promise<Font> {
  const cached = fontCache.get(name);
  if (cached) return cached;

  const loader = FONT_LOADERS[name];
  if (!loader) throw new Error(`font '${name}' could not be found`);

  const { default: data } = await loader();
  const font = buildFont(name, data);
  fontCache.set(name, font);
  return font;
}
