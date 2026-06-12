/** SVG output: port of vpype's write_svg (vpype/io.py). Returns a string. */

import { Color } from "../color";
import {
  METADATA_DEFAULT_COLOR_SCHEME,
  METADATA_FIELD_COLOR,
  METADATA_FIELD_NAME,
  METADATA_FIELD_PEN_WIDTH,
  METADATA_SVG_NAMESPACES,
} from "../metadata";
import type { Document } from "../model/document";
import type { Line, PageSize } from "../types";
import { UNITS } from "../units";

export type ColorMode = "default" | "none" | "layer" | "path";

export interface WriteSvgOptions {
  /** Overrides document.pageSize; (0,0) means tight bounds. */
  pageSize?: PageSize;
  /** Center geometries on the page. */
  center?: boolean;
  /** Value of the dc:source metadata element. */
  sourceString?: string;
  /** printf-style layer label format ("%d" is replaced by the layer ID). */
  layerLabelFormat?: string;
  /** Add paths for the pen-up trajectories. */
  showPenUp?: boolean;
  colorMode?: ColorMode;
  /** Restore svg_-prefixed metadata properties as SVG attributes. */
  useSvgMetadata?: boolean;
  /** Set the current date in the SVG metadata (default true). */
  setDate?: boolean;
}

const WRITE_SVG_RESTORE_EXCLUDE_LIST = new Set([
  "svg_display",
  "svg_visibility",
  "svg_stroke",
  "svg_stroke-width",
  "svg_inkscape_groupmode",
  "svg_inkscape_label",
]);

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmt(value: number): string {
  // shortest round-trip representation, like Python's repr()
  return String(value);
}

/** Restore svg_-prefixed metadata as element attributes. */
function restoreMetadata(attribs: Map<string, string>, metadata: Map<string, unknown>): void {
  const nsPrefixes = new Set(Object.values(METADATA_SVG_NAMESPACES));
  for (const [prop, val] of metadata) {
    if (prop.startsWith("svg_") && !WRITE_SVG_RESTORE_EXCLUDE_LIST.has(prop)) {
      const parts = prop.slice(4).split("_");
      if (parts.length === 2 && nsPrefixes.has(parts[0])) {
        attribs.set(parts.join(":"), String(val));
      } else if (parts.length === 1) {
        attribs.set(parts[0], String(val));
      }
    }
  }
}

function attribsToString(attribs: Map<string, string>): string {
  let out = "";
  for (const [k, v] of attribs) out += ` ${k}="${escapeXml(v)}"`;
  return out;
}

function lineToElement(line: Line, indent: string, extraAttribs = ""): string {
  const n = line.length;
  if (n <= 2) return "";
  if (n === 4) {
    return (
      `${indent}<line x1="${fmt(line[0])}" y1="${fmt(line[1])}" ` +
      `x2="${fmt(line[2])}" y2="${fmt(line[3])}"${extraAttribs} />\n`
    );
  }
  const closed = line[0] === line[n - 2] && line[1] === line[n - 1];
  const limit = closed ? n - 2 : n;
  const points: string[] = [];
  for (let i = 0; i < limit; i += 2) points.push(`${fmt(line[i])},${fmt(line[i + 1])}`);
  const tag = closed ? "polygon" : "polyline";
  return `${indent}<${tag} points="${points.join(" ")}"${extraAttribs} />\n`;
}

/** Create an SVG string from a Document (port of vpype's write_svg). */
export function writeSvg(document: Document, options: WriteSvgOptions = {}): string {
  const colorMode = options.colorMode ?? "default";

  // compute bounds (fake bounds for empty geometry)
  const bounds = document.bounds() ?? [0, 0, 1, 1];

  let size: PageSize;
  let tight: boolean;
  if (options.pageSize) {
    size = options.pageSize;
    tight = options.pageSize[0] === 0 && options.pageSize[1] === 0;
  } else if (document.pageSize) {
    size = document.pageSize;
    tight = false;
  } else {
    size = [bounds[2] - bounds[0], bounds[3] - bounds[1]];
    tight = true;
  }

  // never mutate the caller's document: clone geometry before translating
  let correctedDoc = document;
  if (options.center) {
    correctedDoc = cloneWithGeometry(document);
    correctedDoc.translate(
      (size[0] - (bounds[2] - bounds[0])) / 2.0 - bounds[0],
      (size[1] - (bounds[3] - bounds[1])) / 2.0 - bounds[1]
    );
  } else if (tight) {
    correctedDoc = cloneWithGeometry(document);
    correctedDoc.translate(-bounds[0], -bounds[1]);
  }

  const cappedSize: PageSize = [Math.max(1, size[0]), Math.max(1, size[1])];
  const sizeCm = cappedSize.map((s) => `${round8(s / UNITS.cm)}cm`);

  const rootAttribs = new Map<string, string>();
  rootAttribs.set("xmlns", "http://www.w3.org/2000/svg");
  rootAttribs.set("xmlns:xlink", "http://www.w3.org/1999/xlink");
  for (const [uri, prefix] of Object.entries(METADATA_SVG_NAMESPACES)) {
    rootAttribs.set(`xmlns:${prefix}`, uri);
  }
  rootAttribs.set("width", sizeCm[0]);
  rootAttribs.set("height", sizeCm[1]);
  rootAttribs.set("viewBox", `0 0 ${fmt(cappedSize[0])} ${fmt(cappedSize[1])}`);
  rootAttribs.set("version", "1.2");
  rootAttribs.set("baseProfile", "tiny");

  if (options.useSvgMetadata) restoreMetadata(rootAttribs, document.metadata);

  let out = `<?xml version="1.0" encoding="utf-8" ?>\n`;
  out += `<svg${attribsToString(rootAttribs)}>\n`;

  // metadata block
  out += `  <metadata>\n    <rdf:RDF>\n      <cc:Work>\n`;
  out += `        <dc:format>image/svg+xml</dc:format>\n`;
  out += `        <dc:source>${escapeXml(options.sourceString ?? "")}</dc:source>\n`;
  if (options.setDate ?? true) {
    out += `        <dc:date>${new Date().toISOString()}</dc:date>\n`;
  }
  out += `      </cc:Work>\n    </rdf:RDF>\n  </metadata>\n`;

  let colorIdx = 0;

  if (options.showPenUp) {
    const attribs = new Map<string, string>();
    attribs.set("inkscape:groupmode", "layer");
    attribs.set("inkscape:label", "% pen up trajectories");
    attribs.set("fill", "none");
    attribs.set("stroke", "black");
    attribs.set("style", "display:inline; stroke-opacity: 50%; stroke-width: 0.5");
    attribs.set("id", "pen_up_trajectories");
    out += `  <g${attribsToString(attribs)}>\n`;
    for (const layer of correctedDoc.layers.values()) {
      for (const line of layer.penUpTrajectories()) {
        out += lineToElement(
          Float64Array.from([line[0], line[1], line[line.length - 2], line[line.length - 1]]),
          "    "
        );
      }
    }
    out += `  </g>\n`;
  }

  const layerIds = [...correctedDoc.layers.keys()].sort((a, b) => a - b);
  for (const layerId of layerIds) {
    const layer = correctedDoc.layers.get(layerId)!;

    let label: string;
    if (options.layerLabelFormat !== undefined) {
      label = options.layerLabelFormat.replace(/%d/g, String(layerId));
    } else if (layer.propertyExists(METADATA_FIELD_NAME)) {
      label = String(layer.property(METADATA_FIELD_NAME));
    } else {
      label = String(layerId);
    }

    const attribs = new Map<string, string>();
    attribs.set("inkscape:groupmode", "layer");
    attribs.set("inkscape:label", label);
    attribs.set("fill", "none");

    let color = new Color("black");
    if (
      colorMode === "layer" ||
      (colorMode === "default" && !layer.propertyExists(METADATA_FIELD_COLOR))
    ) {
      color = METADATA_DEFAULT_COLOR_SCHEME[colorIdx % METADATA_DEFAULT_COLOR_SCHEME.length];
      colorIdx++;
    } else if (colorMode === "default") {
      color = new Color(layer.property(METADATA_FIELD_COLOR) as Color);
      // keep subsequent undefined-color layers deterministic
      colorIdx++;
    }

    attribs.set("stroke", color.asRgbHex());
    if (color.alpha < 255) {
      attribs.set("stroke-opacity", (color.alpha / 255).toFixed(3));
    }
    attribs.set("style", "display:inline");
    attribs.set("id", `layer${layerId}`);
    if (layer.propertyExists(METADATA_FIELD_PEN_WIDTH)) {
      attribs.set("stroke-width", String(layer.property(METADATA_FIELD_PEN_WIDTH)));
    }

    if (options.useSvgMetadata) restoreMetadata(attribs, layer.metadata);

    out += `  <g${attribsToString(attribs)}>\n`;

    for (const line of layer) {
      let extra = "";
      if (colorMode === "path") {
        const pathColor =
          METADATA_DEFAULT_COLOR_SCHEME[colorIdx % METADATA_DEFAULT_COLOR_SCHEME.length];
        extra = ` stroke="${pathColor.asRgbHex()}"`;
        colorIdx++;
      }
      out += lineToElement(line, "    ", extra);
    }

    out += `  </g>\n`;
  }

  out += `</svg>\n`;
  return out;
}

function round8(value: number): number {
  return Math.round(value * 1e8) / 1e8;
}

/** Deep-copy a document's geometry (metadata maps are copied shallowly). */
function cloneWithGeometry(document: Document): Document {
  const doc = document.clone(true);
  for (const [layerId, layer] of document.layers) {
    const dest = doc.layers.get(layerId)!;
    for (const line of layer) dest.append(line.slice());
  }
  return doc;
}
