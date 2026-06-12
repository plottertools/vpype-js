import type { LineCollection } from "../model/line-collection";
import { pointCount } from "../types";

/** Split all paths into their constituent segments (identical-endpoint segments dropped). */
export function splitall(lines: LineCollection): LineCollection {
  const newLines = lines.clone();
  for (const line of lines) {
    const n = pointCount(line);
    for (let i = 0; i < n - 1; i++) {
      if (line[2 * i] !== line[2 * i + 2] || line[2 * i + 1] !== line[2 * i + 3]) {
        newLines.append(line.slice(2 * i, 2 * i + 4));
      }
    }
  }
  return newLines;
}
