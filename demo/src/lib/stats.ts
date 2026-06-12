import type { Document } from "vpype-js";

export const PX_PER_MM = 96 / 25.4;

/** Plot speed assumptions for the time estimate. */
export const DRAW_SPEED_MM_S = 50;
export const TRAVEL_SPEED_MM_S = 100;

export interface DocStats {
  layers: number;
  paths: number;
  segments: number;
  drawMm: number;
  penUpMm: number;
  plotSeconds: number;
}

export function computeStats(doc: Document): DocStats {
  let paths = 0;
  for (const layer of doc.layers.values()) paths += layer.count;
  const drawMm = doc.length() / PX_PER_MM;
  const penUpMm = doc.penUpLength() / PX_PER_MM;
  return {
    layers: doc.count(),
    paths,
    segments: doc.segmentCount(),
    drawMm,
    penUpMm,
    plotSeconds: drawMm / DRAW_SPEED_MM_S + penUpMm / TRAVEL_SPEED_MM_S,
  };
}

/** Format a length in mm as mm / cm / m. */
export function fmtLength(mm: number): string {
  if (mm >= 10_000) return `${(mm / 1000).toFixed(1)} m`;
  if (mm >= 100) return `${(mm / 10).toFixed(1)} cm`;
  return `${mm.toFixed(1)} mm`;
}

/** Format seconds as m:ss (or h:mm:ss). */
export function fmtTime(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function fmtCount(n: number): string {
  return n.toLocaleString("en-US");
}

/** Signed percentage delta, e.g. "-87%". */
export function fmtDelta(before: number, after: number): string | null {
  if (before === 0) return null;
  const pct = ((after - before) / before) * 100;
  if (Math.abs(pct) < 0.05) return "±0%";
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}%`;
}
