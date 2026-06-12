/** Port of vpype/utils.py: units, page sizes, and conversion helpers. */

import type { PageSize } from "./types";

function mmToPx(x: number, y: number): PageSize {
  return [(x * 96.0) / 25.4, (y * 96.0) / 25.4];
}

/** Conversion factors to CSS pixels. */
export const UNITS: Record<string, number> = {
  px: 1.0,
  in: 96.0,
  inch: 96.0,
  ft: 12.0 * 96.0,
  yd: 36.0 * 96.0,
  mi: 1760.0 * 36.0 * 96.0,
  mm: 96.0 / 25.4,
  cm: 96.0 / 2.54,
  m: (100.0 * 96.0) / 2.54,
  km: (100_000.0 * 96.0) / 2.54,
  pc: 16.0,
  pt: 96.0 / 72.0,
};

export const UNIT_SYSTEMS: Record<string, string[]> = {
  metric: ["mm", "cm", "m", "km"],
  imperial: ["in", "ft", "yd", "mi"],
};

/** Conversion factors to degrees. */
export const ANGLE_UNITS: Record<string, number> = {
  deg: 1.0,
  grad: 9.0 / 10.0,
  rad: 180.0 / Math.PI,
  turn: 360.0,
};

/** Page sizes in CSS pixels. */
export const PAGE_SIZES: Record<string, PageSize> = {
  tight: mmToPx(0, 0),
  a6: mmToPx(105.0, 148.0),
  a5: mmToPx(148.0, 210.0),
  a4: mmToPx(210.0, 297.0),
  a3: mmToPx(297.0, 420.0),
  a2: mmToPx(420.0, 594.0),
  a1: mmToPx(594.0, 841.0),
  a0: mmToPx(841.0, 1189.0),
  letter: mmToPx(215.9, 279.4),
  legal: mmToPx(215.9, 355.6),
  executive: mmToPx(185.15, 266.7),
  tabloid: mmToPx(279.4, 431.8),
};

const FLOAT_WITH_UNIT_RE = /^([+\-0-9.e]*)([a-z]*)$/i;

function convertUnit(value: string | number, units: Record<string, number>): number {
  if (typeof value === "number") return value;

  const mo = FLOAT_WITH_UNIT_RE.exec(value.trim().toLowerCase());
  if (mo !== null && value !== "") {
    const numberStr = mo[1];
    const unit = mo[2];
    const number = numberStr ? Number(numberStr) : 1.0;
    if (!Number.isNaN(number) && (!unit || unit in units)) {
      return number * (unit ? units[unit] : 1.0);
    }
  }
  throw new Error(`cannot convert value '${value}'`);
}

/** Convert a length optionally expressed as a string with unit (e.g. "0.5mm") to pixels. */
export function convertLength(value: string | number): number {
  return convertUnit(value, UNITS);
}

/** Convert an angle optionally expressed as a string with unit (e.g. "1turn") to degrees. */
export function convertAngle(value: string | number): number {
  return convertUnit(value, ANGLE_UNITS);
}

/**
 * Convert a page size string to dimensions in pixels. Accepts a named size
 * ("a4", "letter", ...) or a "WxH" descriptor where W and H may carry units
 * (e.g. "100x200mm", "1inx2in").
 */
export function convertPageSize(value: string): PageSize {
  if (value in PAGE_SIZES) return [...PAGE_SIZES[value]];

  const unitsAlt = Object.keys(UNITS).join("|");
  const match = new RegExp(`^(\\d+\\.?\\d*)(${unitsAlt})?x(\\d+\\.?\\d*)(${unitsAlt})?$`).exec(
    value
  );
  if (!match) throw new Error(`page size '${value}' unknown`);

  const [, x, xUnitIn, y, yUnitIn] = match;
  let xUnit = xUnitIn;
  let yUnit = yUnitIn;
  if (!xUnit) xUnit = yUnit ? yUnit : "px";
  if (!yUnit) yUnit = xUnit;

  return [Number(x) * convertLength(xUnit), Number(y) * convertLength(yUnit)];
}

/** Format a %.Ng-style representation (matches Python's general format closely enough). */
function formatG(value: number, precision: number): string {
  if (value === 0) return "0";
  const exp = Math.floor(Math.log10(Math.abs(value)));
  if (exp < -4 || exp >= precision) {
    return value.toExponential(precision - 1).replace(/\.?0+e/, "e");
  }
  return Number(value.toPrecision(precision)).toString();
}

/**
 * Convert a length in pixels to a display string using the provided unit or
 * unit system ("metric"/"imperial" pick the best-scaled unit).
 */
export function formatLength(value: number, unit: string, fullPrecision = true): string {
  let units: string[];
  if (unit in UNITS) units = [unit];
  else if (unit in UNIT_SYSTEMS) units = UNIT_SYSTEMS[unit];
  else throw new Error(`unknown unit '${unit}'`);

  const scaled = units.map((u) => ({ value: value / UNITS[u], unit: u }));
  scaled.sort((a, b) => {
    const ka = Math.abs(a.value) > 0 ? Math.abs(Math.log10(Math.abs(a.value)) - 0.5) : 0;
    const kb = Math.abs(b.value) > 0 ? Math.abs(Math.log10(Math.abs(b.value)) - 0.5) : 0;
    return ka - kb;
  });
  const picked = scaled[0];

  if (fullPrecision) return picked.value.toString() + picked.unit;
  if (picked.value < 0.1) return formatG(picked.value, 4) + picked.unit;
  return picked.value.toFixed(3) + picked.unit;
}

/** Returns true if every predicate returns true for the line (port of vpype.union). */
export function union<T>(line: T, keys: ((line: T) => boolean)[]): boolean {
  for (const key of keys) if (!key(line)) return false;
  return true;
}
