/**
 * SVG reading: ports of vpype's read_svg, read_multilayer_svg and
 * read_svg_by_attributes (vpype/io.py), with the svgelements machinery
 * replicated in TypeScript. Input is an SVG string (no file IO here, so the
 * reader works in browsers; the CLI layer reads files).
 */

import { Color } from "../color";
import {
  METADATA_FIELD_COLOR,
  METADATA_FIELD_NAME,
  METADATA_FIELD_PEN_WIDTH,
  METADATA_SVG_ATTRIBUTES_WHITELIST,
  METADATA_SVG_NAMESPACES,
} from "../metadata";
import { Document } from "../model/document";
import { LineCollection } from "../model/line-collection";
import { flattenPath } from "./flatten";
import type { PathSegment } from "./path";
import { SHAPE_TAGS, shapeToSegments } from "./shapes";
import type { Values } from "./style";
import { computeValues, parseSvgLength, rootValues } from "./style";
import type { Matrix } from "./transform";
import { multiply, parseTransform, scaleFactorX, viewboxTransform, IDENTITY } from "./transform";
import type { XmlElement } from "./xml";
import { parseSvgXml } from "./xml";

export interface ParsedShape {
  kind: "shape";
  segments: PathSegment[];
  values: Values;
  /** CTM x-scale factor, used for stroke-width scaling (like svgelements). */
  strokeWidthScale: number;
}

export interface ParsedGroup {
  kind: "group";
  values: Values;
  children: (ParsedShape | ParsedGroup)[];
}

export interface ParsedSvg {
  width: number;
  height: number;
  root: ParsedGroup;
  /** The <svg> element's own values (for document-level metadata). */
  svgValues: Values;
}

export interface ReadOptions {
  /** Crop geometries to the SVG bounds (default true). */
  crop?: boolean;
  /** Run line simplification on curved elements (tolerance = quantization). */
  simplify?: boolean;
  /** Default width when the SVG width is missing or in percent. */
  defaultWidth?: number;
  /** Default height when the SVG height is missing or in percent. */
  defaultHeight?: number;
}

const SKIPPED_TAGS = new Set([
  "defs",
  "title",
  "desc",
  "metadata",
  "clipPath",
  "mask",
  "marker",
  "pattern",
  "symbol",
  "filter",
  "linearGradient",
  "radialGradient",
  "script",
]);

function resolveDimension(
  attrValue: string | undefined,
  defaultValue: number | undefined,
  viewBoxDim: number | undefined
): number {
  if (attrValue !== undefined && !attrValue.trim().endsWith("%")) {
    const parsed = parseSvgLength(attrValue);
    if (parsed !== undefined) return parsed;
  }
  if (attrValue !== undefined && attrValue.trim().endsWith("%")) {
    const pct = Number(attrValue.trim().slice(0, -1)) / 100;
    if (!Number.isNaN(pct)) {
      // svgelements: explicit parse-time default wins, then viewBox
      const base = defaultValue ?? viewBoxDim;
      if (base !== undefined) return pct * base;
    }
  }
  return defaultValue ?? viewBoxDim ?? 1000;
}

function parseViewBox(value: string | undefined): [number, number, number, number] | null {
  if (!value) return null;
  const nums = value
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (nums.length !== 4 || nums.some((n) => Number.isNaN(n))) return null;
  return [nums[0], nums[1], nums[2], nums[3]];
}

/** Index all elements by id for <use> resolution. */
function buildIdIndex(elem: XmlElement, index: Map<string, XmlElement>): void {
  const id = elem.attributes.id;
  if (id && !index.has(id)) index.set(id, elem);
  for (const child of elem.children) buildIdIndex(child, index);
}

/** Parse an SVG string into the intermediate shape/group tree. */
export function parseSvg(svgString: string, options: ReadOptions = {}): ParsedSvg {
  const root = parseSvgXml(svgString);

  const viewBox = parseViewBox(root.attributes.viewBox);
  const width = resolveDimension(root.attributes.width, options.defaultWidth, viewBox?.[2]);
  const height = resolveDimension(root.attributes.height, options.defaultHeight, viewBox?.[3]);

  let rootMatrix: Matrix = [...IDENTITY] as Matrix;
  if (viewBox) {
    rootMatrix = viewboxTransform(
      viewBox,
      width,
      height,
      root.attributes.preserveAspectRatio ?? "xMidYMid meet"
    );
  }

  const svgValues = computeValues(rootValues(), root);
  const idIndex = new Map<string, XmlElement>();
  buildIdIndex(root, idIndex);

  const rootGroup: ParsedGroup = { kind: "group", values: svgValues, children: [] };
  const activeUses = new Set<string>();

  const processElement = (
    elem: XmlElement,
    parentValues: Values,
    parentMatrix: Matrix,
    into: ParsedGroup
  ): void => {
    const tag = elem.localName;
    if (SKIPPED_TAGS.has(tag)) return;

    if (tag === "style") {
      if (elem.text.trim().length > 0) {
        console.warn("vpype-js: CSS <style> blocks are not supported and will be ignored");
      }
      return;
    }

    const values = computeValues(parentValues, elem);
    if (values.display === "none") return;

    const matrix = multiply(parentMatrix, parseTransform(elem.attributes.transform));

    if (tag === "g" || tag === "a") {
      const group: ParsedGroup = { kind: "group", values, children: [] };
      into.children.push(group);
      for (const child of elem.children) processElement(child, values, matrix, group);
      return;
    }

    if (tag === "svg") {
      // nested viewport: apply x/y offset and viewBox transform
      const x = parseSvgLength(elem.attributes.x) ?? 0;
      const y = parseSvgLength(elem.attributes.y) ?? 0;
      const nestedVb = parseViewBox(elem.attributes.viewBox);
      let m = multiply(matrix, [1, 0, 0, 1, x, y]);
      if (nestedVb) {
        const nw = parseSvgLength(elem.attributes.width) ?? nestedVb[2];
        const nh = parseSvgLength(elem.attributes.height) ?? nestedVb[3];
        m = multiply(m, viewboxTransform(nestedVb, nw, nh));
      }
      const group: ParsedGroup = { kind: "group", values, children: [] };
      into.children.push(group);
      for (const child of elem.children) processElement(child, values, m, group);
      return;
    }

    if (tag === "use") {
      const href = elem.attributes.href ?? elem.attributes["xlink:href"];
      if (!href || !href.startsWith("#")) return;
      const refId = href.slice(1);
      if (activeUses.has(refId)) return; // cycle guard
      const target = idIndex.get(refId);
      if (!target) return;
      const x = parseSvgLength(elem.attributes.x) ?? 0;
      const y = parseSvgLength(elem.attributes.y) ?? 0;
      activeUses.add(refId);
      processElement(target, values, multiply(matrix, [1, 0, 0, 1, x, y]), into);
      activeUses.delete(refId);
      return;
    }

    if (SHAPE_TAGS.has(tag)) {
      const segments = shapeToSegments(elem, matrix);
      if (segments !== null) {
        into.children.push({
          kind: "shape",
          segments,
          values,
          strokeWidthScale: scaleFactorX(matrix),
        });
      }
      return;
    }
  };

  for (const child of root.children) {
    processElement(child, svgValues, rootMatrix, rootGroup);
  }

  return { width, height, root: rootGroup, svgValues };
}

const NAMESPACED_PROPERTY_RE = /^\{([-a-zA-Z0-9@:%._+~#=/]+)\}([a-zA-Z_][a-zA-Z0-9\-_.]*)$/;

/** Port of _extract_metadata_from_element. */
export function extractMetadata(
  values: Values,
  layerSystemProps: boolean,
  strokeWidthScale = 1
): Map<string, unknown> {
  const metadata = new Map<string, unknown>();

  if (layerSystemProps) {
    let color: Color;
    try {
      const stroke = values.stroke;
      color = stroke && stroke !== "none" ? new Color(stroke) : new Color();
    } catch {
      color = new Color();
    }
    metadata.set(METADATA_FIELD_COLOR, color);
    const strokeWidth = parseSvgLength(values["stroke-width"]) ?? 1.0;
    metadata.set(METADATA_FIELD_PEN_WIDTH, strokeWidth * strokeWidthScale);
  }

  for (const [k, v] of Object.entries(values)) {
    if (METADATA_SVG_ATTRIBUTES_WHITELIST.has(k)) {
      metadata.set("svg_" + k, v);
    }
  }

  for (const [k, v] of Object.entries(values)) {
    const mo = NAMESPACED_PROPERTY_RE.exec(k);
    if (mo) {
      const ns = mo[1];
      if (ns in METADATA_SVG_NAMESPACES) {
        metadata.set(`svg_${METADATA_SVG_NAMESPACES[ns]}_${mo[2]}`, v);
      } else {
        metadata.set("svg_" + k, v);
      }
    }
  }

  return metadata;
}

function metadataValueEquals(a: unknown, b: unknown): boolean {
  if (a instanceof Color && b instanceof Color) return a.equals(b);
  return a === b;
}

/** Port of _intersect_dict: keep entries equal in both maps. */
function intersectMetadata(
  a: Map<string, unknown>,
  b: Map<string, unknown>
): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [k, v] of a) {
    if (b.has(k) && metadataValueEquals(b.get(k), v)) out.set(k, v);
  }
  return out;
}

/** Port of _merge_metadata. */
function mergeMetadata(
  base: Map<string, unknown> | null,
  additional: Map<string, unknown>
): Map<string, unknown> {
  return base === null ? additional : intersectMetadata(base, additional);
}

/** Collect shapes from a group, optionally recursing into subgroups. */
function collectShapes(group: ParsedGroup, recursive: boolean): ParsedShape[] {
  const shapes: ParsedShape[] = [];
  for (const child of group.children) {
    if (child.kind === "shape") shapes.push(child);
    else if (recursive) shapes.push(...collectShapes(child, true));
  }
  return shapes;
}

function isVisible(shape: ParsedShape): boolean {
  const visibility = shape.values.visibility ?? "";
  return visibility !== "hidden" && visibility !== "collapse";
}

/** Port of _extract_paths + _flattened_paths_to_line_collection. */
function shapesToLineCollection(
  shapes: ParsedShape[],
  quantization: number,
  simplify: boolean
): LineCollection {
  let metadata: Map<string, unknown> | null = null;
  const lc = new LineCollection();
  for (const shape of shapes) {
    if (!isVisible(shape)) continue;
    for (const line of flattenPath(shape.segments, quantization, simplify)) {
      lc.append(line);
    }
    metadata = mergeMetadata(
      metadata,
      extractMetadata(shape.values, true, shape.strokeWidthScale)
    );
  }
  if (metadata) lc.metadata = metadata;
  return lc;
}

/**
 * Read an SVG string into a single LineCollection plus the SVG dimensions.
 * Port of vpype's read_svg.
 */
export function readSvg(
  svgString: string,
  quantization: number,
  options: ReadOptions = {}
): { lines: LineCollection; width: number; height: number } {
  const parsed = parseSvg(svgString, options);
  const shapes = collectShapes(parsed.root, true);
  const lc = shapesToLineCollection(shapes, quantization, options.simplify ?? false);

  if (options.crop ?? true) {
    lc.crop(0, 0, parsed.width, parsed.height);
  }

  return { lines: lc, width: parsed.width, height: parsed.height };
}

const LID_RE = /\d+/;

function extractDigitGroup(label: string): string | null {
  const match = LID_RE.exec(label);
  return match ? match[0] : null;
}

/** Subtract document-level metadata entries from a layer (key+value equality). */
function subtractMetadata(
  layer: Map<string, unknown>,
  global: Map<string, unknown>
): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [k, v] of layer) {
    if (!(global.has(k) && metadataValueEquals(global.get(k), v))) out.set(k, v);
  }
  return out;
}

/**
 * Read a multilayer SVG string into a Document (top-level groups become
 * layers). Port of vpype's read_multilayer_svg.
 */
export function readMultilayerSvg(
  svgString: string,
  quantization: number,
  options: ReadOptions = {}
): Document {
  const parsed = parseSvg(svgString, options);
  const document = new Document({
    metadata: Object.fromEntries(extractMetadata(parsed.svgValues, false)),
  });

  // non-group top level elements are loaded in layer 1
  const topLevelShapes = collectShapes(parsed.root, false);
  const topLc = shapesToLineCollection(topLevelShapes, quantization, options.simplify ?? false);
  if (!topLc.isEmpty()) {
    document.add(topLc, 1);
    document.layer(1).metadata = topLc.metadata;
  }

  const groups = parsed.root.children.filter((c): c is ParsedGroup => c.kind === "group");
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const layerName =
      g.values["{http://www.inkscape.org/namespaces/inkscape}label"] ?? null;

    // compute a decent layer ID
    let lidStr = extractDigitGroup(layerName ?? "");
    if (!lidStr) lidStr = extractDigitGroup(g.values.id ?? "");
    let lid: number;
    if (lidStr) {
      lid = parseInt(lidStr, 10);
      if (lid === 0) lid = 1;
    } else {
      lid = i + 1;
    }

    const shapes = collectShapes(g, true);
    const lc = shapesToLineCollection(shapes, quantization, options.simplify ?? false);

    if (!lc.isEmpty()) {
      // layer 1 may already be initialized with top-level paths
      const metadata = document.exists(lid)
        ? intersectMetadata(document.layer(lid).metadata, lc.metadata)
        : lc.metadata;

      document.add(lc, lid);
      document.layer(lid).metadata = metadata;
      document.layer(lid).setProperty(METADATA_FIELD_NAME, layerName);
    }
  }

  document.pageSize = [parsed.width, parsed.height];

  if (options.crop ?? true) {
    document.crop(0, 0, parsed.width, parsed.height);
  }

  // svg-level metadata propagates everywhere; subtract it from the layers
  for (const layer of document.layers.values()) {
    layer.metadata = subtractMetadata(layer.metadata, document.metadata);
  }

  return document;
}

/**
 * Read an SVG string, grouping geometries into layers by unique combinations
 * of the provided attribute values. Port of vpype's read_svg_by_attributes.
 */
export function readSvgByAttributes(
  svgString: string,
  attributes: string[],
  quantization: number,
  options: ReadOptions = {}
): Document {
  const parsed = parseSvg(svgString, options);
  const document = new Document({
    metadata: Object.fromEntries(extractMetadata(parsed.svgValues, false)),
  });

  // group shapes by unique attribute combinations, in encounter order
  const groups = new Map<string, ParsedShape[]>();
  for (const shape of collectShapes(parsed.root, true)) {
    if (!isVisible(shape)) continue;
    const key = JSON.stringify(attributes.map((attr) => shape.values[attr] ?? null));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(shape);
  }

  for (const shapes of groups.values()) {
    const lc = shapesToLineCollection(shapes, quantization, options.simplify ?? false);
    if (!lc.isEmpty()) {
      const lid = document.freeId();
      document.add(lc, lid);
      document.layer(lid).metadata = lc.metadata;
    }
  }

  document.pageSize = [parsed.width, parsed.height];

  if (options.crop ?? true) {
    document.crop(0, 0, parsed.width, parsed.height);
  }

  for (const layer of document.layers.values()) {
    layer.metadata = subtractMetadata(layer.metadata, document.metadata);
  }

  return document;
}
