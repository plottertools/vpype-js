/**
 * Replication of svgelements' "values" inheritance: each element's values dict
 * is its parent's values (minus non-inherited keys), merged with the element's
 * own attributes, style="" declarations, and xmlns prefix mappings. Namespaced
 * attributes are stored in Clark notation ({uri}local), matching svgelements.
 */

import type { XmlElement } from "./xml";

export type Values = Record<string, string>;

/** SVG length parsing using svgelements-compatible conversion constants. */
export function parseSvgLength(
  value: string | undefined,
  relativeTo?: number
): number | undefined {
  if (value === undefined) return undefined;
  const s = value.trim();
  const m = /^([+-]?[0-9.]+(?:e[+-]?[0-9]+)?)\s*([a-z%]*)$/i.exec(s);
  if (!m) return undefined;
  const num = Number(m[1]);
  if (Number.isNaN(num)) return undefined;
  const unit = m[2].toLowerCase();
  const PPI = 96.0;
  switch (unit) {
    case "":
    case "px":
      return num;
    case "in":
      return num * PPI;
    // svgelements uses rounded in/cm factors (0.393701), not exact 1/2.54
    case "cm":
      return num * PPI * 0.393701;
    case "mm":
      return num * PPI * 0.0393701;
    case "q":
      return num * PPI * 0.00984252;
    case "pt":
      return num * 1.3333;
    case "pc":
      return num * 16.0;
    case "%":
      return relativeTo === undefined ? undefined : (num / 100) * relativeTo;
    default:
      return undefined;
  }
}

/** Keys that do not propagate from parent values to children. */
const NON_INHERITED = new Set(["id", "transform", "style", "d", "points", "viewBox"]);

/** Parse a style="" attribute into declarations. */
export function parseStyleAttribute(style: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const decl of style.split(";")) {
    const colon = decl.indexOf(":");
    if (colon < 0) continue;
    const prop = decl.slice(0, colon).trim();
    const value = decl.slice(colon + 1).trim();
    if (prop) out[prop] = value;
  }
  return out;
}

/** Initial values at the SVG root level (svgelements defaults). */
export function rootValues(): Values {
  return { color: "black", fill: "black" };
}

/**
 * Compute an element's values from its parent's. Mirrors svgelements:
 * inherit everything except non-inheritable keys, then apply own attributes
 * (xmlns mapped to prefix entries, namespaced attributes to Clark notation),
 * then style="" declarations, plus the element's tag.
 */
export function computeValues(parent: Values, elem: XmlElement): Values {
  const values: Values = {};
  for (const [k, v] of Object.entries(parent)) {
    if (!NON_INHERITED.has(k)) values[k] = v;
  }

  // pass 1: xmlns declarations (so same-element namespaced attrs resolve)
  for (const [k, v] of Object.entries(elem.attributes)) {
    if (k === "xmlns") values[""] = v;
    else if (k.startsWith("xmlns:")) values[k.slice(6)] = v;
  }

  // pass 2: regular and namespaced attributes
  for (const [k, v] of Object.entries(elem.attributes)) {
    if (k === "xmlns" || k.startsWith("xmlns:")) continue;
    const colon = k.indexOf(":");
    if (colon >= 0) {
      const prefix = k.slice(0, colon);
      const local = k.slice(colon + 1);
      const uri = values[prefix];
      if (uri) values[`{${uri}}${local}`] = v;
      else values[k] = v;
    } else {
      values[k] = v;
    }
  }

  // pass 3: style attribute declarations override presentation attributes
  if (elem.attributes.style) {
    Object.assign(values, parseStyleAttribute(elem.attributes.style));
  }

  values.tag = elem.localName;
  return values;
}
