/**
 * Hershey text rendering (port of vpype/text.py, itself adapted from
 * Michael Fogleman's axi library, MIT licensed). The Font objects come from
 * the lazy-loading registry in src/fonts.
 */

import type { Font } from "./fonts/types";
import { LineCollection } from "./model/line-collection";

export interface TextLineOptions {
  /** Font size (default 18). */
  size?: number;
  /** Horizontal alignment (default "left"). */
  align?: "left" | "right" | "center";
  /** Additional spacing after each character. */
  spacing?: number;
}

export interface TextBlockOptions extends TextLineOptions {
  /** Line spacing multiplier (default 1). */
  lineSpacing?: number;
  /** Justify the wrapped text. */
  justify?: boolean;
}

/** Render a single line of glyphs (port of _text_line). */
function renderTextLine(txt: string, font: Font, spacing = 0.0, extra = 0.0): LineCollection {
  const result = new LineCollection();
  let x = 0.0;
  for (const ch of txt) {
    const index = ch.charCodeAt(0) - 32;
    if (index < 0 || index >= 96) {
      x += spacing;
      continue;
    }
    const glyph = font.glyphs[index];
    if (!glyph) {
      x += spacing;
      continue;
    }
    const dx = x - glyph.lt;
    for (const line of glyph.lines) {
      const copy = line.slice();
      for (let i = 0; i < copy.length; i += 2) copy[i] += dx;
      result.append(copy);
    }
    x += glyph.rt - glyph.lt + spacing;
    if (index === 0) x += extra; // space: justification extra
  }
  return result;
}

/**
 * Create a line of text starting at (0, 0), extending right, left or both
 * depending on alignment. Port of vpype's text_line.
 */
export function textLine(txt: string, font: Font, options: TextLineOptions = {}): LineCollection {
  const size = options.size ?? 18.0;
  const align = options.align ?? "left";

  const lc = renderTextLine(txt, font, options.spacing ?? 0.0);
  lc.scale(size / font.maxHeight);

  if (align === "right") lc.translate(-lc.width(), 0);
  else if (align === "center") lc.translate(-lc.width() / 2, 0);
  else if (align !== "left") throw new Error(`unknown value for align ('${align}')`);

  return lc;
}

/** Break a paragraph into lines fitting the width (port of _word_wrap, no hyphenation). */
function wordWrap(
  paragraph: string,
  width: number,
  measure: (txt: string) => number
): string[] {
  const result: string[] = [];
  for (const line of paragraph.split("\n")) {
    if (line === "") {
      result.push("\n");
      continue;
    }

    // split into alternating runs of non-space/space characters
    const fields: string[] = [];
    let current = "";
    let currentIsSpace: boolean | null = null;
    for (const c of line) {
      const isSpace = /\s/.test(c);
      if (currentIsSpace === null || isSpace === currentIsSpace) {
        current += c;
      } else {
        fields.push(current);
        current = c;
      }
      currentIsSpace = isSpace;
    }
    if (current !== "") fields.push(current);
    if (fields.length % 2 === 1) fields.push("");

    let x = "";
    for (let k = 0; k < fields.length; k += 2) {
      const a = fields[k];
      const b = fields[k + 1] ?? "";
      const w = measure(x + a);
      if (w > width) {
        if (x === "") {
          // single word exceeds width
          result.push(a);
          continue;
        }
        result.push(x);
        x = "";
        x += a + b;
      } else {
        x += a + b;
      }
    }
    if (x !== "") result.push(x + "\n");
  }
  return result;
}

/** Render a line with justification (port of _justify_text). */
function justifyText(txt: string, font: Font, width: number): LineCollection {
  const stripped = txt.trim();
  const d = renderTextLine(stripped, font);
  const bounds = d.bounds();
  const w = bounds ? bounds[2] : 0.0;
  const spaces = (stripped.match(/ /g) ?? []).length;
  if (spaces === 0 || w >= width) return d;
  const extra = (width - w) / spaces;
  return renderTextLine(stripped, font, 0.0, extra);
}

/**
 * Create a wrapped block of text of the provided width, starting at (0, 0)
 * and extending right and down. Port of vpype's text_block (hyphenation is
 * not supported in vpype-js).
 */
export function textBlock(
  paragraph: string,
  width: number,
  font: Font,
  options: TextBlockOptions = {}
): LineCollection {
  const size = options.size ?? 18.0;
  const align = options.align ?? "left";
  const lineSpacing = options.lineSpacing ?? 1;
  const justify = options.justify ?? false;

  const scaleFactor = size / font.maxHeight;
  const scaledWidth = width / scaleFactor;

  const measure = (txt: string): number => {
    const bounds = renderTextLine(txt, font).bounds();
    return bounds ? bounds[2] : 0.0;
  };

  const lines = wordWrap(paragraph, scaledWidth, measure);

  const lcArr = lines.map((line) =>
    justify && !line.endsWith("\n")
      ? justifyText(line, font, scaledWidth)
      : renderTextLine(line, font)
  );

  const spacing = lineSpacing * font.maxHeight;
  const result = new LineCollection();
  let y = 0.0;
  for (const lc of lcArr) {
    const bounds = lc.bounds();
    const w = bounds ? bounds[2] : 0.0;
    let x: number;
    if (align === "left") x = 0.0;
    else if (align === "right") x = scaledWidth - w;
    else if (align === "center") x = scaledWidth / 2 - w / 2;
    else throw new Error(`unknown value for align ('${align}')`);

    for (const line of lc) {
      const copy = line.slice();
      for (let i = 0; i < copy.length; i += 2) {
        copy[i] += x;
        copy[i + 1] += y;
      }
      result.append(copy);
    }
    y += spacing;
  }

  result.scale(scaleFactor);
  return result;
}
