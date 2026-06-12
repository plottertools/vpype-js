/**
 * Minimal Python format-spec engine for {prop:spec} property substitution.
 * Supports the common subset of Python's format mini-language:
 *   [[fill]align][sign][0][width][.precision][type]
 * with types d, f, e, g, s, x, X, and %.
 */

const SPEC_RE = /^(?:(.)?([<>^=]))?([+\- ])?(#)?(0)?(\d+)?(,)?(?:\.(\d+))?([dfegsxX%])?$/;

function applyPadding(
  text: string,
  width: number,
  fill: string,
  align: string,
  signPrefix: string
): string {
  const total = signPrefix.length + text.length;
  if (total >= width) return signPrefix + text;
  const pad = width - total;
  switch (align) {
    case "<":
      return signPrefix + text + fill.repeat(pad);
    case "^": {
      const left = Math.floor(pad / 2);
      return fill.repeat(left) + signPrefix + text + fill.repeat(pad - left);
    }
    case "=":
      return signPrefix + fill.repeat(pad) + text;
    case ">":
    default:
      return fill.repeat(pad) + signPrefix + text;
  }
}

function formatG(value: number, precision: number): string {
  if (value === 0) return "0";
  const exp = Math.floor(Math.log10(Math.abs(value)));
  if (exp < -4 || exp >= precision) {
    return value
      .toExponential(Math.max(0, precision - 1))
      .replace(/\.?0+e/, "e")
      .replace(/e([+-])(\d)$/, "e$10$2");
  }
  return String(Number(value.toPrecision(precision)));
}

/** Format a value according to a Python-style format spec. */
export function formatValue(value: unknown, spec: string): string {
  if (spec === "") return String(value);

  const m = SPEC_RE.exec(spec);
  if (!m) throw new Error(`unsupported format spec '${spec}'`);
  const [, fillIn, alignIn, sign, , zero, widthStr, comma, precisionStr, type] = m;

  const width = widthStr ? parseInt(widthStr, 10) : 0;
  const precision = precisionStr !== undefined ? parseInt(precisionStr, 10) : undefined;

  let fill = fillIn ?? (zero ? "0" : " ");
  let align = alignIn ?? (zero ? "=" : "");

  if (type === "s" || (!type && typeof value !== "number")) {
    let text = String(value);
    if (precision !== undefined) text = text.slice(0, precision);
    if (!align) align = "<";
    return applyPadding(text, width, fill === "0" && !fillIn ? " " : fill, align, "");
  }

  const num = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(num)) throw new Error(`cannot format '${String(value)}' as number`);

  let text: string;
  let negative = num < 0 || Object.is(num, -0);
  const abs = Math.abs(num);

  switch (type) {
    case "d":
      if (!Number.isInteger(num)) throw new Error(`cannot format non-integer with 'd'`);
      text = String(Math.abs(num));
      break;
    case "f":
      text = abs.toFixed(precision ?? 6);
      break;
    case "e":
      text = abs.toExponential(precision ?? 6).replace(/e([+-])(\d)$/, "e$10$2");
      break;
    case "g":
      text = formatG(abs, precision ?? 6);
      break;
    case "x":
      text = Math.abs(Math.trunc(num)).toString(16);
      break;
    case "X":
      text = Math.abs(Math.trunc(num)).toString(16).toUpperCase();
      break;
    case "%":
      text = (abs * 100).toFixed(precision ?? 6) + "%";
      break;
    default:
      // no type: int-like for integers, repr-like for floats
      if (precision !== undefined) text = abs.toFixed(precision);
      else text = String(abs);
      break;
  }

  if (comma) {
    // thousands separator on integer part
    const dot = text.indexOf(".");
    const intPart = dot >= 0 ? text.slice(0, dot) : text;
    const rest = dot >= 0 ? text.slice(dot) : "";
    text = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + rest;
  }

  let signPrefix = "";
  if (negative) signPrefix = "-";
  else if (sign === "+") signPrefix = "+";
  else if (sign === " ") signPrefix = " ";

  if (!align) align = ">";
  return applyPadding(text, width, fill, align, signPrefix);
}
