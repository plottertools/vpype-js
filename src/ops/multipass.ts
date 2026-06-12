import type { LineCollection } from "../model/line-collection";
import { flippedLine } from "../types";

export interface MultipassOptions {
  /** Number of passes for each line (default 2). */
  count?: number;
}

/** Extend each line with mirrored copies of itself (for multi-pass plotting). */
export function multipass(lines: LineCollection, options: MultipassOptions = {}): LineCollection {
  const count = options.count ?? 2;
  if (count < 2) return lines;

  const newLines = lines.clone();
  for (const line of lines) {
    const parts: Float64Array[] = [line];
    for (let i = 0; i < count - 1; i++) {
      if (i % 2 === 0) {
        // reversed line without its (original) last point
        parts.push(flippedLine(line).subarray(2));
      } else {
        // line without its first point
        parts.push(line.subarray(2));
      }
    }
    const total = parts.reduce((s, p) => s + p.length, 0);
    const merged = new Float64Array(total);
    let off = 0;
    for (const p of parts) {
      merged.set(p, off);
      off += p.length;
    }
    newLines.append(merged);
  }
  return newLines;
}
