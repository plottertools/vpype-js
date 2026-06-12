/**
 * A polyline stored as an interleaved Float64Array: [x0, y0, x1, y1, ...].
 * This is the JS equivalent of vpype's 1D numpy complex arrays (x=real, y=imag).
 */
export type Line = Float64Array;

/** Inputs accepted wherever a line is expected. */
export type LineLike =
  | Line
  | number[] // flat interleaved [x0, y0, x1, y1, ...]
  | [number, number][] // point tuples
  | { x: number; y: number }[];

/** Bounding box: [minX, minY, maxX, maxY]. */
export type Bounds = [number, number, number, number];

/** Page size: [width, height] in CSS pixels. */
export type PageSize = [number, number];

/** Number of points in a line. */
export function pointCount(line: Line): number {
  return line.length >>> 1;
}

/** Convert any accepted line input into an interleaved Float64Array. */
export function asLine(input: LineLike): Line {
  if (input instanceof Float64Array) return input;
  if (input.length === 0) return new Float64Array(0);
  const first = input[0];
  if (typeof first === "number") {
    if (input.length % 2 !== 0) throw new Error("flat line array must have even length");
    return Float64Array.from(input as number[]);
  }
  const out = new Float64Array(input.length * 2);
  if (Array.isArray(first)) {
    const pts = input as [number, number][];
    for (let i = 0; i < pts.length; i++) {
      out[2 * i] = pts[i][0];
      out[2 * i + 1] = pts[i][1];
    }
  } else {
    const pts = input as { x: number; y: number }[];
    for (let i = 0; i < pts.length; i++) {
      out[2 * i] = pts[i].x;
      out[2 * i + 1] = pts[i].y;
    }
  }
  return out;
}

/**
 * Reverse the order of points in place, keeping (x, y) pairs intact.
 * Equivalent to numpy's np.flip() on a complex array. Never use plain
 * Float64Array.reverse() on a line: it corrupts coordinate pairs.
 */
export function flipLineInPlace(line: Line): Line {
  const n = line.length >>> 1;
  for (let i = 0, j = n - 1; i < j; i++, j--) {
    const xi = line[2 * i];
    const yi = line[2 * i + 1];
    line[2 * i] = line[2 * j];
    line[2 * i + 1] = line[2 * j + 1];
    line[2 * j] = xi;
    line[2 * j + 1] = yi;
  }
  return line;
}

/** Return a reversed copy of a line. */
export function flippedLine(line: Line): Line {
  return flipLineInPlace(line.slice());
}

/** Convert a line to an array of [x, y] point tuples (for tests/debug/JSON). */
export function linePoints(line: Line): [number, number][] {
  const n = line.length >>> 1;
  const pts: [number, number][] = new Array(n);
  for (let i = 0; i < n; i++) pts[i] = [line[2 * i], line[2 * i + 1]];
  return pts;
}
