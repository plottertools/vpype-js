/** Port of vpype/filters.py: Perlin-noise-based squiggle filter. */

import { interpolate } from "../geometry";
import type { LineCollection } from "../model/line-collection";
import { PerlinNoise } from "../noise";
import { randInt } from "../rng";

export interface SquigglesOptions {
  /** Squiggle amplitude (px); default 0.5mm. */
  amplitude?: number;
  /** Squiggle period (px); default 3mm. */
  period?: number;
  /** Resampling quantization (px); default 0.05mm. */
  quantization?: number;
}

/**
 * Apply a squiggle filter: densely resample the lines, then displace all
 * points with 2D Perlin noise. Small amplitude/period gives a "shaky hand"
 * style; larger values a liquid-like effect.
 */
export function squiggles(lines: LineCollection, options: SquigglesOptions = {}): LineCollection {
  const MM = 96.0 / 25.4;
  const ampl = options.amplitude ?? 0.5 * MM;
  const period = options.period ?? 3 * MM;
  const quantization = options.quantization ?? 0.05 * MM;

  const noise = new PerlinNoise(randInt(2 ** 16));
  const freq = 1.0 / period;

  const newLines = lines.clone();
  for (const original of lines) {
    const line = interpolate(original, quantization);
    for (let i = 0; i < line.length; i += 2) {
      const nx = noise.perlin(freq * line[i], freq * line[i + 1], 0);
      const ny = noise.perlin(freq * line[i], freq * line[i + 1], 1000);
      line[i] += ampl * 2.0 * (nx - 0.5);
      line[i + 1] += ampl * 2.0 * (ny - 0.5);
    }
    newLines.append(line);
  }
  return newLines;
}
