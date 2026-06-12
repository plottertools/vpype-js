/**
 * SVG affine transforms as [a, b, c, d, e, f] matrices:
 *   x' = a*x + c*y + e
 *   y' = b*x + d*y + f
 */

export type Matrix = [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export function isIdentity(m: Matrix): boolean {
  return m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;
}

/** Compose: returns the matrix equivalent to applying m2 first, then m1. */
export function multiply(m1: Matrix, m2: Matrix): Matrix {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

export function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** X-axis scale factor of the matrix (used for stroke-width scaling, like svgelements). */
export function scaleFactorX(m: Matrix): number {
  return Math.hypot(m[0], m[1]);
}

const TRANSFORM_RE = /([a-zA-Z]+)\s*\(([^)]*)\)/g;

/** Parse an SVG transform attribute into a matrix. */
export function parseTransform(transform: string | undefined): Matrix {
  if (!transform) return [...IDENTITY] as Matrix;

  let result: Matrix = [...IDENTITY] as Matrix;
  TRANSFORM_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TRANSFORM_RE.exec(transform)) !== null) {
    const name = match[1].toLowerCase();
    const args = match[2]
      .split(/[\s,]+/)
      .filter((s) => s.length > 0)
      .map(Number);

    let m: Matrix;
    switch (name) {
      case "matrix":
        if (args.length !== 6) continue;
        m = args as Matrix;
        break;
      case "translate":
        m = [1, 0, 0, 1, args[0] ?? 0, args[1] ?? 0];
        break;
      case "scale":
        m = [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1, 0, 0];
        break;
      case "rotate": {
        const a = ((args[0] ?? 0) * Math.PI) / 180;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        m = [cos, sin, -sin, cos, 0, 0];
        if (args.length >= 3) {
          const cx = args[1];
          const cy = args[2];
          m = multiply(multiply([1, 0, 0, 1, cx, cy], m), [1, 0, 0, 1, -cx, -cy]);
        }
        break;
      }
      case "skewx":
        m = [1, 0, Math.tan(((args[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
        break;
      case "skewy":
        m = [1, Math.tan(((args[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
        break;
      default:
        continue;
    }
    result = multiply(result, m);
  }
  return result;
}

/**
 * Compute the viewBox -> viewport transform with preserveAspectRatio
 * (default "xMidYMid meet").
 */
export function viewboxTransform(
  viewBox: [number, number, number, number],
  width: number,
  height: number,
  preserveAspectRatio = "xMidYMid meet"
): Matrix {
  const [vbX, vbY, vbW, vbH] = viewBox;
  if (vbW === 0 || vbH === 0) return [...IDENTITY] as Matrix;

  const parts = preserveAspectRatio.trim().split(/\s+/);
  const align = parts[0] ?? "xMidYMid";
  const meetOrSlice = parts[1] ?? "meet";

  let sx = width / vbW;
  let sy = height / vbH;

  if (align !== "none") {
    const s = meetOrSlice === "slice" ? Math.max(sx, sy) : Math.min(sx, sy);
    sx = sy = s;
  }

  let tx = -vbX * sx;
  let ty = -vbY * sy;

  if (align.includes("xMid")) tx += (width - vbW * sx) / 2;
  else if (align.includes("xMax")) tx += width - vbW * sx;
  if (align.includes("YMid")) ty += (height - vbH * sy) / 2;
  else if (align.includes("YMax")) ty += height - vbH * sy;

  return [sx, 0, 0, sy, tx, ty];
}
