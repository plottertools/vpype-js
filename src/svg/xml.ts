/** Thin wrapper around @rgrove/parse-xml producing a simple element tree. */

import { parseXml as rgroveParse, XmlElement as RgroveElement, XmlNode } from "@rgrove/parse-xml";

export interface XmlElement {
  /** Tag name as written (may include a namespace prefix, e.g. "svg:g"). */
  name: string;
  /** Local tag name (prefix stripped). */
  localName: string;
  attributes: Record<string, string>;
  children: XmlElement[];
  /** Concatenated text content (used for <style> blocks). */
  text: string;
}

function convert(elem: RgroveElement): XmlElement {
  const children: XmlElement[] = [];
  let text = "";
  for (const child of elem.children as XmlNode[]) {
    if (child.type === "element") {
      children.push(convert(child as RgroveElement));
    } else if (child.type === "text" || child.type === "cdata") {
      text += (child as unknown as { text: string }).text;
    }
  }
  const name = elem.name;
  const colon = name.indexOf(":");
  return {
    name,
    localName: colon >= 0 ? name.slice(colon + 1) : name,
    attributes: { ...elem.attributes },
    children,
    text,
  };
}

/** Parse an SVG string and return the root element. */
export function parseSvgXml(svgString: string): XmlElement {
  const doc = rgroveParse(svgString);
  const root = doc.children.find(
    (node): node is RgroveElement => node.type === "element"
  );
  if (!root) throw new Error("no root element found in SVG document");
  const converted = convert(root);
  if (converted.localName !== "svg") {
    throw new Error(`expected <svg> root element, found <${converted.name}>`);
  }
  return converted;
}
