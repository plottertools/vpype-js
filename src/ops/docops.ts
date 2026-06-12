/** Document-level operations: trim, splitdist, pagesize, layout, pagerotate. */

import { lineLength } from "../geometry";
import type { Document } from "../model/document";
import type { PageSize } from "../types";
import { PAGE_SIZES } from "../units";

/** Resolve a layer selection to existing layer IDs (port of multiple_to_layer_ids). */
export function resolveLayers(document: Document, layers?: number[] | "all" | null): number[] {
  const ids = [...document.ids()].sort((a, b) => a - b);
  if (layers === undefined || layers === null || layers === "all") return ids;
  return ids.filter((id) => layers.includes(id));
}

/** Trim geometries by margins relative to their current bounding box. */
export function trim(
  document: Document,
  marginX: number,
  marginY: number,
  layers?: number[] | "all"
): Document {
  const layerIds = resolveLayers(document, layers);
  const bounds = document.bounds(layerIds);
  if (!bounds) return document;

  let minX = bounds[0] + marginX;
  let maxX = bounds[2] - marginX;
  let minY = bounds[1] + marginY;
  let maxY = bounds[3] - marginY;
  if (minX > maxX) minX = maxX = 0.5 * (minX + maxX);
  if (minY > maxY) minY = maxY = 0.5 * (minY + maxY);

  for (const vid of layerIds) {
    document.layer(vid).crop(minX, minY, maxX, maxY);
  }
  return document;
}

/**
 * Split layers by cumulative drawing distance: keep the first lines whose
 * total length is below `dist` in the layer, spread the rest over new layers.
 */
export function splitdist(document: Document, dist: number, layers?: number[] | "all"): Document {
  const newDoc = document.clone(true);
  const layerIds = resolveLayers(document, layers);

  for (const [layerId, lines] of document.layers) {
    if (!layerIds.includes(layerId)) {
      newDoc.add(lines, layerId);
      continue;
    }

    let cumulativeLength = 0;
    let splitLines = lines.clone();
    const numLines = lines.count;

    for (let i = 0; i < numLines; i++) {
      const line = lines.at(i);
      splitLines.append(line);
      cumulativeLength += lineLength(line);

      if (cumulativeLength >= dist || i === numLines - 1) {
        if (newDoc.layer(layerId).isEmpty()) {
          newDoc.add(splitLines, layerId, true);
        } else {
          newDoc.add(splitLines, newDoc.freeId(), true);
        }
        splitLines = lines.clone();
        cumulativeLength = 0;
      }
    }
  }
  return newDoc;
}

/** Normalize page size to respect the requested orientation. */
export function normalizePageSize(pageSize: PageSize, landscape: boolean): PageSize {
  if ((landscape && pageSize[0] < pageSize[1]) || (!landscape && pageSize[0] > pageSize[1])) {
    return [pageSize[1], pageSize[0]];
  }
  return pageSize;
}

/** Set the current page size (geometries are unchanged). */
export function pagesize(document: Document, size: PageSize, landscape = false): Document {
  document.pageSize = normalizePageSize(size, landscape);
  return document;
}

export interface LayoutOptions {
  landscape?: boolean;
  /** Fit the geometries to the page with this margin (px). */
  margin?: number;
  align?: "left" | "center" | "right";
  valign?: "top" | "center" | "bottom";
  /** Use the existing page size instead of the geometry bounding box. */
  noBbox?: boolean;
}

/** Layout the geometries on the provided page size (faithful port of vpype's layout). */
export function layout(document: Document, size: PageSize, options: LayoutOptions = {}): Document {
  const align = options.align ?? "center";
  const valign = options.valign ?? "center";
  let margin = options.margin;

  let pageSize = normalizePageSize(size, options.landscape ?? false);

  let bounds: [number, number, number, number] | null;
  if (options.noBbox) {
    const current = document.pageSize;
    if (current === null) throw new Error("no page size defined and noBbox used");
    bounds = [0.0, 0.0, current[0], current[1]];
  } else {
    bounds = document.bounds();
  }

  const tight = pageSize[0] === PAGE_SIZES.tight[0] && pageSize[1] === PAGE_SIZES.tight[1];

  if (bounds === null) {
    // empty geometry special case
    if (!tight) document.pageSize = pageSize;
    return document;
  }

  let [minX, minY, maxX, maxY] = bounds;
  let width = maxX - minX;
  let height = maxY - minY;

  if (tight) {
    const extra = 2 * (margin ?? 0.0);
    pageSize = [width + extra, height + extra];
  }

  document.pageSize = pageSize;

  if (margin !== undefined) {
    document.translate(-minX, -minY);
    const scale = Math.min(
      (pageSize[0] - 2 * margin) / width,
      (pageSize[1] - 2 * margin) / height
    );
    document.scale(scale);
    minX = minY = 0.0;
    width *= scale;
    height *= scale;
  } else {
    margin = 0.0;
  }

  let hOffset: number;
  if (align === "left") hOffset = margin - minX;
  else if (align === "right") hOffset = pageSize[0] - margin - width - minX;
  else hOffset = margin + (pageSize[0] - width - 2 * margin) / 2 - minX;

  let vOffset: number;
  if (valign === "top") vOffset = margin - minY;
  else if (valign === "bottom") vOffset = pageSize[1] - margin - height - minY;
  else vOffset = margin + (pageSize[1] - height - 2 * margin) / 2 - minY;

  document.translate(hOffset, vOffset);
  return document;
}

export interface PageRotateOptions {
  /** Rotate clockwise instead of the default counter-clockwise. */
  clockwise?: boolean;
  /** Only rotate if the final orientation matches. */
  orientation?: "portrait" | "landscape";
}

/** Rotate the page by 90 degrees (no-op if the page size is not defined). */
export function pagerotate(document: Document, options: PageRotateOptions = {}): Document {
  const pageSize = document.pageSize;
  if (pageSize === null) return document;
  const [w, h] = pageSize;

  const orientation = options.orientation;
  if ((orientation === "portrait" && h > w) || (orientation === "landscape" && w > h)) {
    return document; // already in target orientation
  }

  if (options.clockwise) {
    document.rotate(Math.PI / 2);
    document.translate(h, 0);
  } else {
    document.rotate(-Math.PI / 2);
    document.translate(0, w);
  }

  document.pageSize = [h, w];
  return document;
}
