/** Port of vpype/metadata.py: metadata field names and SVG attribute handling. */

import { Color } from "./color";

// layer metadata field names
export const METADATA_FIELD_NAME = "vp_name";
export const METADATA_FIELD_COLOR = "vp_color";
export const METADATA_FIELD_PEN_WIDTH = "vp_pen_width";
export const METADATA_FIELD_SOURCE = "vp_source";
export const METADATA_FIELD_SOURCE_LIST = "vp_sources";

// global metadata field names
export const METADATA_FIELD_SVG_NAMESPACES = "vp_svg_ns";
export const METADATA_FIELD_PAGE_SIZE = "vp_page_size";

export type MetadataValue = unknown;

/** Coerce a value assigned to a system metadata field to its expected type. */
export function coerceSystemField(field: string, value: unknown): unknown {
  switch (field) {
    case METADATA_FIELD_NAME:
      return String(value);
    case METADATA_FIELD_COLOR:
      return value instanceof Color ? value : new Color(value as string);
    case METADATA_FIELD_PEN_WIDTH:
      return typeof value === "number" ? value : Number(value);
    case METADATA_FIELD_PAGE_SIZE: {
      const arr = value as [number, number];
      return [arr[0], arr[1]] as [number, number];
    }
    case METADATA_FIELD_SOURCE:
      return String(value);
    case METADATA_FIELD_SOURCE_LIST:
      return value instanceof Set ? value : new Set(value as Iterable<string>);
    default:
      return value;
  }
}

export function isSystemField(field: string): boolean {
  return (
    field === METADATA_FIELD_NAME ||
    field === METADATA_FIELD_COLOR ||
    field === METADATA_FIELD_PEN_WIDTH ||
    field === METADATA_FIELD_PAGE_SIZE ||
    field === METADATA_FIELD_SOURCE ||
    field === METADATA_FIELD_SOURCE_LIST
  );
}

export const METADATA_SVG_NAMESPACES: Record<string, string> = {
  "http://www.inkscape.org/namespaces/inkscape": "inkscape",
  "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd": "sodipodi",
  "http://purl.org/dc/elements/1.1/": "dc",
  "http://creativecommons.org/ns": "cc",
  "http://www.w3.org/1999/02/22-rdf-syntax-ns": "rdf",
};

export const METADATA_SVG_ATTRIBUTES_WHITELIST = new Set([
  // font properties
  "font",
  "font-family",
  "font-size",
  "font-size-adjust",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-weight",
  // text properties
  "direction",
  "letter-spacing",
  "text-decoration",
  "unicode-bidi",
  "word-spacing",
  "writing-mode",
  "alignment-baseline",
  "baseline-shift",
  "dominant-baseline",
  "glyph-orientation-horizontal",
  "glyph-orientation-vertical",
  "kerning",
  "text-anchor",
  // masking properties
  "overflow",
  "mask",
  "opacity",
  // filter effect
  "enable-background",
  "filter",
  // interactivity properties
  "cursor",
  "pointer-events",
  // visibility properties
  "display",
  "visibility",
  // painting properties
  "color-interpolation",
  "color-interpolation-filters",
  "color-rendering",
  "fill",
  "fill-rule",
  "fill-opacity",
  "image-rendering",
  "marker",
  "marker-start",
  "marker-mid",
  "marker-end",
  "shape-rendering",
  "stroke",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke-width",
  "text-rendering",
]);

export const METADATA_DEFAULT_COLOR_SCHEME: Color[] = [
  new Color("#00f"),
  new Color("#080"),
  new Color("#f00"),
  new Color("#0cc"),
  new Color("#0f0"),
  new Color("#c0c"),
  new Color("#cc0"),
  new Color("black"),
];
