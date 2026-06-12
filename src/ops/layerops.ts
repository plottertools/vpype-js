/** Port of vpype_cli/layerops.py: lcopy, lmove, ldelete, lswap, lreverse. */

import type { Document } from "../model/document";
import { LineCollection } from "../model/line-collection";
import { random } from "../rng";
import { resolveLayers } from "./docops";

/** Resolve a single layer spec to an ID ('new' creates a free ID). */
export function resolveSingleLayer(spec: number | "new", document: Document): number {
  return spec === "new" ? document.freeId() : spec;
}

export interface LayerOpOptions {
  /** Per-path probability (random effects); undefined means all paths. */
  prob?: number;
  /** Do not copy/move metadata. */
  noProp?: boolean;
}

/** Copy the content of one or more layers to another layer. */
export function lcopy(
  document: Document,
  sources: number[] | "all",
  dest: number | "new",
  options: LayerOpOptions = {}
): Document {
  const srcLids = resolveLayers(document, sources);
  const destLid = resolveSingleLayer(dest, document);

  const destIdx = srcLids.indexOf(destLid);
  if (destIdx >= 0) srcLids.splice(destIdx, 1);

  const lc = new LineCollection();
  for (const lid of srcLids) {
    if (options.prob !== undefined) {
      for (const line of document.layer(lid)) {
        if (random() < options.prob) lc.append(line);
      }
    } else {
      lc.extend(document.layer(lid));
    }
  }

  if (lc.count > 0) document.add(lc, destLid);

  if (srcLids.length === 1 && options.prob === undefined && !options.noProp) {
    const destLayer = document.layers.get(destLid);
    if (destLayer) {
      for (const [k, v] of document.layer(srcLids[0]).metadata) destLayer.metadata.set(k, v);
    }
  }
  return document;
}

/** Move the content of one or more layers to another layer. */
export function lmove(
  document: Document,
  sources: number[] | "all",
  dest: number | "new",
  options: LayerOpOptions = {}
): Document {
  const srcLids = resolveLayers(document, sources);
  const destLid = resolveSingleLayer(dest, document);

  const destLc = document.layers.has(destLid)
    ? document.layer(destLid).clone()
    : new LineCollection();

  const moveMetadata = srcLids.length === 1 && options.prob === undefined && !options.noProp;
  const sourceMetadata = moveMetadata ? new Map(document.layer(srcLids[0]).metadata) : new Map();

  for (const lid of srcLids) {
    if (options.prob !== undefined) {
      const remainingLines = new LineCollection();
      const movingLines = new LineCollection();
      for (const line of document.layer(lid)) {
        if (random() < options.prob) movingLines.append(line);
        else remainingLines.append(line);
      }

      if (remainingLines.count > 0) document.replace(remainingLines, lid);
      else document.pop(lid);

      if (movingLines.count > 0) destLc.extend(movingLines);
    } else {
      destLc.extend(document.pop(lid));
      if (moveMetadata) {
        for (const [k, v] of sourceMetadata) destLc.metadata.set(k, v);
      }
    }
  }

  if (destLc.count > 0) document.add(destLc, destLid, true);
  return document;
}

export interface LdeleteOptions {
  /** Keep the specified layers and delete all others. */
  keep?: boolean;
  /** Per-path deletion probability. */
  prob?: number;
}

/** Delete one or more layers. */
export function ldelete(
  document: Document,
  layers: number[] | "all",
  options: LdeleteOptions = {}
): Document {
  let lids = new Set(resolveLayers(document, layers));
  if (options.keep) {
    lids = new Set([...document.ids()].filter((id) => !lids.has(id)));
  }

  for (const lid of lids) {
    if (options.prob !== undefined) {
      const lc = document.layer(lid).clone();
      for (const line of document.layer(lid)) {
        if (!(random() < options.prob)) lc.append(line);
      }
      if (lc.count === 0) document.pop(lid);
      else document.setLayer(lid, lc);
    } else {
      document.pop(lid);
    }
  }
  return document;
}

export interface LswapOptions {
  /** Per-path swap probability. */
  prob?: number;
  /** Do not swap metadata. */
  noProp?: boolean;
}

/** Swap the content between two layers. */
export function lswap(
  document: Document,
  first: number,
  second: number,
  options: LswapOptions = {}
): Document {
  if (!document.exists(first)) throw new Error(`layer ${first} does not exist`);
  if (!document.exists(second)) throw new Error(`layer ${second} does not exist`);

  if (options.prob === undefined) {
    document.swapContent(first, second);
    if (!options.noProp) {
      const layer1 = document.layer(first);
      const layer2 = document.layer(second);
      const tmp = layer1.metadata;
      layer1.metadata = layer2.metadata;
      layer2.metadata = tmp;
    }
  } else {
    const newFirst = new LineCollection();
    const newSecond = new LineCollection();
    for (const line of document.layer(first)) {
      (random() < options.prob ? newSecond : newFirst).append(line);
    }
    for (const line of document.layer(second)) {
      (random() < options.prob ? newFirst : newSecond).append(line);
    }
    document.replace(newFirst, first);
    document.replace(newSecond, second);
  }
  return document;
}

/** Reverse the path order within one or more layers. */
export function lreverse(document: Document, layers: number[] | "all"): Document {
  for (const lid of new Set(resolveLayers(document, layers))) {
    document.layer(lid).reverse();
  }
  return document;
}
