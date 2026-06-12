/** Port of vpype_cli/transforms.py: translate, scale, scaleto, rotate, skew. */

import type { Document } from "../model/document";
import type { LineCollection } from "../model/line-collection";
import { resolveLayers } from "./docops";

interface OriginResult {
  origin: [number, number];
  layerIds: number[];
  bounds: [number, number, number, number];
}

function computeOrigin(
  document: Document,
  layers: number[] | "all" | undefined,
  originCoords?: [number, number]
): OriginResult | null {
  const layerIds = resolveLayers(document, layers);
  const bounds = document.bounds(layerIds);
  if (!bounds) return null;

  const origin: [number, number] =
    originCoords ?? [0.5 * (bounds[0] + bounds[2]), 0.5 * (bounds[1] + bounds[3])];
  return { origin, layerIds, bounds };
}

export interface TransformOptions {
  layers?: number[] | "all";
  /** Use a specific origin instead of the bounding box center. */
  origin?: [number, number];
}

/** Translate the geometries of a layer. */
export function translate(lc: LineCollection, dx: number, dy: number): LineCollection {
  lc.translate(dx, dy);
  return lc;
}

/** Scale the geometries by factors, about the bbox center (or given origin). */
export function scale(
  document: Document,
  sx: number,
  sy: number,
  options: TransformOptions = {}
): Document {
  const result = computeOrigin(document, options.layers, options.origin);
  if (!result) return document;
  const { origin, layerIds } = result;

  for (const vid of layerIds) {
    const lc = document.layer(vid);
    lc.translate(-origin[0], -origin[1]);
    lc.scale(sx, sy);
    lc.translate(origin[0], origin[1]);
  }
  return document;
}

export interface ScaletoOptions extends TransformOptions {
  /** Exactly fit target dimensions, distorting geometries if required. */
  fitDimensions?: boolean;
}

/** Scale the geometries to the given dimensions. */
export function scaleto(
  document: Document,
  width: number,
  height: number,
  options: ScaletoOptions = {}
): Document {
  const result = computeOrigin(document, options.layers, options.origin);
  if (!result) return document;
  const { origin, layerIds, bounds } = result;

  const bw = bounds[2] - bounds[0];
  const bh = bounds[3] - bounds[1];
  if (bw === 0.0 || bh === 0.0) return document;

  let factors: [number, number] = [width / bw, height / bh];
  if (!options.fitDimensions) {
    const f = Math.min(factors[0], factors[1]);
    factors = [f, f];
  }

  for (const vid of layerIds) {
    const lc = document.layer(vid);
    lc.translate(-origin[0], -origin[1]);
    lc.scale(factors[0], factors[1]);
    lc.translate(origin[0], origin[1]);
  }
  return document;
}

/** Rotate the geometries (clockwise positive) by an angle in degrees. */
export function rotate(
  document: Document,
  angleDeg: number,
  options: TransformOptions = {}
): Document {
  const result = computeOrigin(document, options.layers, options.origin);
  if (!result) return document;
  const { origin, layerIds } = result;

  for (const vid of layerIds) {
    const lc = document.layer(vid);
    lc.translate(-origin[0], -origin[1]);
    lc.rotate((angleDeg * Math.PI) / 180.0);
    lc.translate(origin[0], origin[1]);
  }
  return document;
}

/** Skew the geometries by angles (degrees) along X and Y. */
export function skew(
  document: Document,
  axDeg: number,
  ayDeg: number,
  options: TransformOptions = {}
): Document {
  const result = computeOrigin(document, options.layers, options.origin);
  if (!result) return document;
  const { origin, layerIds } = result;

  for (const vid of layerIds) {
    const lc = document.layer(vid);
    lc.translate(-origin[0], -origin[1]);
    lc.skew((axDeg * Math.PI) / 180.0, (ayDeg * Math.PI) / 180.0);
    lc.translate(origin[0], origin[1]);
  }
  return document;
}
