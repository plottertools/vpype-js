/** Port of vpype's Document (vpype/model.py). */

import {
  METADATA_FIELD_PAGE_SIZE,
  METADATA_FIELD_SOURCE,
  METADATA_FIELD_SOURCE_LIST,
} from "../metadata";
import type { Bounds, PageSize } from "../types";
import { LineCollection, type LineCollectionLike } from "./line-collection";
import type { Metadata } from "./properties";
import { PropertyContainer } from "./properties";

/**
 * Core data model: a collection of layers identified by non-zero positive
 * integers, each represented by a LineCollection, plus global metadata
 * including the page size.
 */
export class Document extends PropertyContainer {
  private readonly _layers = new Map<number, LineCollection>();

  constructor(options?: {
    lineCollection?: LineCollection;
    metadata?: Metadata | Record<string, unknown>;
    pageSize?: PageSize;
  }) {
    super(options?.metadata);
    if (options?.pageSize) this.pageSize = options.pageSize;
    if (options?.lineCollection) this.add(options.lineCollection, 1);
  }

  /** Create an empty copy with the same metadata; optionally keep (empty) layers. */
  clone(keepLayers = false): Document {
    const doc = new Document({ metadata: this._metadata });
    if (keepLayers) {
      for (const [layerId, layer] of this._layers) {
        doc._layers.set(layerId, layer.clone());
      }
    }
    return doc;
  }

  get layers(): Map<number, LineCollection> {
    return this._layers;
  }

  get pageSize(): PageSize | null {
    return this.property(METADATA_FIELD_PAGE_SIZE) as PageSize | null;
  }

  set pageSize(pageSize: PageSize | null) {
    this.setProperty(METADATA_FIELD_PAGE_SIZE, pageSize);
  }

  /**
   * Adjust the page size: unchanged if `pageSize` is null; set if currently
   * null; otherwise grow to the max of both in each direction.
   */
  extendPageSize(pageSize: PageSize | null | undefined): void {
    if (pageSize) {
      const current = this.pageSize;
      this.pageSize = current
        ? [Math.max(current[0], pageSize[0]), Math.max(current[1], pageSize[1])]
        : pageSize;
    }
  }

  get sources(): Set<string> {
    return (this._metadata.get(METADATA_FIELD_SOURCE_LIST) as Set<string>) ?? new Set();
  }

  set sources(sources: Set<string>) {
    this.setProperty(METADATA_FIELD_SOURCE_LIST, sources);
  }

  /** Set vp_source to the path and add it to vp_sources. */
  addToSources(path: string): void {
    this.setProperty(METADATA_FIELD_SOURCE, path);
    const sources = new Set(this.sources);
    sources.add(path);
    this.sources = sources;
  }

  clearLayerMetadata(): void {
    for (const layer of this._layers.values()) layer.clearMetadata();
  }

  ids(): number[] {
    return [...this._layers.keys()];
  }

  /** Yield layers for existing IDs in the given list (missing IDs are skipped). */
  *layersFromIds(layerIds: Iterable<number>): Generator<LineCollection> {
    for (const lid of layerIds) {
      const layer = this._layers.get(lid);
      if (layer) yield layer;
    }
  }

  exists(layerId: number | null | undefined): boolean {
    return layerId !== null && layerId !== undefined && this._layers.has(layerId);
  }

  layer(layerId: number): LineCollection {
    const layer = this._layers.get(layerId);
    if (!layer) throw new Error(`layer ${layerId} does not exist`);
    return layer;
  }

  /** Set a layer's content (creates the layer if needed). */
  setLayer(layerId: number, value: LineCollectionLike): void {
    if (layerId < 1) {
      throw new Error(`expected non-null, positive layer id, got ${layerId} instead`);
    }
    this._layers.set(
      layerId,
      value instanceof LineCollection ? value : new LineCollection(value)
    );
  }

  /** Lowest unused layer ID. */
  freeId(): number {
    let vid = 1;
    while (this._layers.has(vid)) vid++;
    return vid;
  }

  /**
   * Add lines to a layer (new layer with lowest free ID if layerId is null).
   * Metadata of the destination layer is unchanged unless `withMetadata`.
   */
  add(lines: LineCollectionLike, layerId?: number | null, withMetadata = false): void {
    let lid = layerId ?? null;
    if (lid === null) lid = this.freeId();

    let layer = this._layers.get(lid);
    if (!layer) {
      layer = new LineCollection();
      this._layers.set(lid, layer);
    }
    layer.extend(lines);

    if (withMetadata && lines instanceof LineCollection) {
      for (const [k, v] of lines.metadata) layer.metadata.set(k, v);
    }
  }

  /** Replace the content of an existing layer (its metadata is retained unless withMetadata). */
  replace(lines: LineCollectionLike, layerId: number, withMetadata = false): void {
    const existing = this._layers.get(layerId);
    if (!existing) throw new Error(`layer ${layerId} doesn't exist`);

    this._layers.set(layerId, existing.clone(lines));

    if (withMetadata && lines instanceof LineCollection) {
      this._layers.get(layerId)!.metadata = new Map(lines.metadata);
    }
  }

  /** Swap the content of two layers; each layer retains its original metadata. */
  swapContent(lid1: number, lid2: number): void {
    const layer1 = this._layers.get(lid1);
    const layer2 = this._layers.get(lid2);
    if (!layer1) throw new Error(`layer ${lid1} does not exist`);
    if (!layer2) throw new Error(`layer ${lid2} does not exist`);

    const meta1 = layer1.metadata;
    layer1.metadata = layer2.metadata;
    layer2.metadata = meta1;
    this._layers.set(lid1, layer2);
    this._layers.set(lid2, layer1);
  }

  /**
   * Extend with the content of another document: layer structure is
   * maintained, page size is extended, metadata is merged (source wins).
   */
  extend(doc: Document): void {
    this.extendPageSize(doc.pageSize);
    this.sources = new Set([...this.sources, ...doc.sources]);
    for (const [k, v] of doc.metadata) {
      if (k !== METADATA_FIELD_PAGE_SIZE && k !== METADATA_FIELD_SOURCE_LIST) {
        this._metadata.set(k, v);
      }
    }

    for (const [layerId, layer] of doc.layers) {
      this.add(layer, layerId);
      const dest = this._layers.get(layerId)!;
      for (const [k, v] of layer.metadata) dest.metadata.set(k, v);
    }
  }

  isEmpty(): boolean {
    for (const layer of this._layers.values()) {
      if (!layer.isEmpty()) return false;
    }
    return true;
  }

  pop(layerId: number): LineCollection {
    const layer = this._layers.get(layerId);
    if (!layer) throw new Error(`layer ${layerId} does not exist`);
    this._layers.delete(layerId);
    return layer;
  }

  count(): number {
    return this._layers.size;
  }

  translate(dx: number, dy: number): void {
    for (const layer of this._layers.values()) layer.translate(dx, dy);
  }

  scale(sx: number, sy?: number): void {
    for (const layer of this._layers.values()) layer.scale(sx, sy);
  }

  rotate(angle: number): void {
    for (const layer of this._layers.values()) layer.rotate(angle);
  }

  /** Bounds of the geometry (page size is not considered). */
  bounds(layerIds?: Iterable<number>): Bounds | null {
    const ids = layerIds ?? this.ids();
    let result: Bounds | null = null;
    for (const lid of ids) {
      const layer = this._layers.get(lid);
      if (!layer || layer.count === 0) continue;
      const b = layer.bounds();
      if (!b) continue;
      if (result === null) result = [...b] as Bounds;
      else {
        result[0] = Math.min(result[0], b[0]);
        result[1] = Math.min(result[1], b[1]);
        result[2] = Math.max(result[2], b[2]);
        result[3] = Math.max(result[3], b[3]);
      }
    }
    return result;
  }

  crop(x1: number, y1: number, x2: number, y2: number): void {
    for (const layer of this._layers.values()) layer.crop(x1, y1, x2, y2);
  }

  /** Set page size to the content's size and align content bounds to (0, 0). */
  fitPageSizeToContent(): void {
    const bounds = this.bounds();
    if (!bounds) return;
    this.translate(-bounds[0], -bounds[1]);
    this.pageSize = [bounds[2] - bounds[0], bounds[3] - bounds[1]];
  }

  length(): number {
    let sum = 0;
    for (const layer of this._layers.values()) sum += layer.length();
    return sum;
  }

  /** Total pen-up distance (not accounting for between-layer distances). */
  penUpLength(): number {
    let sum = 0;
    for (const layer of this._layers.values()) sum += layer.penUpLength()[0];
    return sum;
  }

  segmentCount(): number {
    let sum = 0;
    for (const layer of this._layers.values()) sum += layer.segmentCount();
    return sum;
  }
}
