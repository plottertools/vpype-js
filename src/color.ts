/**
 * Port of vpype's Color class (vpype/metadata.py), including the CSS color
 * parsing it inherits from svgelements.
 */

// CSS named colors (SVG 1.1 / CSS Color 3 keywords)
const NAMED_COLORS: Record<string, number> = {
  aliceblue: 0xf0f8ff, antiquewhite: 0xfaebd7, aqua: 0x00ffff, aquamarine: 0x7fffd4,
  azure: 0xf0ffff, beige: 0xf5f5dc, bisque: 0xffe4c4, black: 0x000000,
  blanchedalmond: 0xffebcd, blue: 0x0000ff, blueviolet: 0x8a2be2, brown: 0xa52a2a,
  burlywood: 0xdeb887, cadetblue: 0x5f9ea0, chartreuse: 0x7fff00, chocolate: 0xd2691e,
  coral: 0xff7f50, cornflowerblue: 0x6495ed, cornsilk: 0xfff8dc, crimson: 0xdc143c,
  cyan: 0x00ffff, darkblue: 0x00008b, darkcyan: 0x008b8b, darkgoldenrod: 0xb8860b,
  darkgray: 0xa9a9a9, darkgreen: 0x006400, darkgrey: 0xa9a9a9, darkkhaki: 0xbdb76b,
  darkmagenta: 0x8b008b, darkolivegreen: 0x556b2f, darkorange: 0xff8c00,
  darkorchid: 0x9932cc, darkred: 0x8b0000, darksalmon: 0xe9967a, darkseagreen: 0x8fbc8f,
  darkslateblue: 0x483d8b, darkslategray: 0x2f4f4f, darkslategrey: 0x2f4f4f,
  darkturquoise: 0x00ced1, darkviolet: 0x9400d3, deeppink: 0xff1493,
  deepskyblue: 0x00bfff, dimgray: 0x696969, dimgrey: 0x696969, dodgerblue: 0x1e90ff,
  firebrick: 0xb22222, floralwhite: 0xfffaf0, forestgreen: 0x228b22, fuchsia: 0xff00ff,
  gainsboro: 0xdcdcdc, ghostwhite: 0xf8f8ff, gold: 0xffd700, goldenrod: 0xdaa520,
  gray: 0x808080, grey: 0x808080, green: 0x008000, greenyellow: 0xadff2f,
  honeydew: 0xf0fff0, hotpink: 0xff69b4, indianred: 0xcd5c5c, indigo: 0x4b0082,
  ivory: 0xfffff0, khaki: 0xf0e68c, lavender: 0xe6e6fa, lavenderblush: 0xfff0f5,
  lawngreen: 0x7cfc00, lemonchiffon: 0xfffacd, lightblue: 0xadd8e6, lightcoral: 0xf08080,
  lightcyan: 0xe0ffff, lightgoldenrodyellow: 0xfafad2, lightgray: 0xd3d3d3,
  lightgreen: 0x90ee90, lightgrey: 0xd3d3d3, lightpink: 0xffb6c1, lightsalmon: 0xffa07a,
  lightseagreen: 0x20b2aa, lightskyblue: 0x87cefa, lightslategray: 0x778899,
  lightslategrey: 0x778899, lightsteelblue: 0xb0c4de, lightyellow: 0xffffe0,
  lime: 0x00ff00, limegreen: 0x32cd32, linen: 0xfaf0e6, magenta: 0xff00ff,
  maroon: 0x800000, mediumaquamarine: 0x66cdaa, mediumblue: 0x0000cd,
  mediumorchid: 0xba55d3, mediumpurple: 0x9370db, mediumseagreen: 0x3cb371,
  mediumslateblue: 0x7b68ee, mediumspringgreen: 0x00fa9a, mediumturquoise: 0x48d1cc,
  mediumvioletred: 0xc71585, midnightblue: 0x191970, mintcream: 0xf5fffa,
  mistyrose: 0xffe4e1, moccasin: 0xffe4b5, navajowhite: 0xffdead, navy: 0x000080,
  oldlace: 0xfdf5e6, olive: 0x808000, olivedrab: 0x6b8e23, orange: 0xffa500,
  orangered: 0xff4500, orchid: 0xda70d6, palegoldenrod: 0xeee8aa, palegreen: 0x98fb98,
  paleturquoise: 0xafeeee, palevioletred: 0xdb7093, papayawhip: 0xffefd5,
  peachpuff: 0xffdab9, peru: 0xcd853f, pink: 0xffc0cb, plum: 0xdda0dd,
  powderblue: 0xb0e0e6, purple: 0x800080, rebeccapurple: 0x663399, red: 0xff0000,
  rosybrown: 0xbc8f8f, royalblue: 0x4169e1, saddlebrown: 0x8b4513, salmon: 0xfa8072,
  sandybrown: 0xf4a460, seagreen: 0x2e8b57, seashell: 0xfff5ee, sienna: 0xa0522d,
  silver: 0xc0c0c0, skyblue: 0x87ceeb, slateblue: 0x6a5acd, slategray: 0x708090,
  slategrey: 0x708090, snow: 0xfffafa, springgreen: 0x00ff7f, steelblue: 0x4682b4,
  tan: 0xd2b48c, teal: 0x008080, thistle: 0xd8bfd8, tomato: 0xff6347,
  turquoise: 0x40e0d0, violet: 0xee82ee, wheat: 0xf5deb3, white: 0xffffff,
  whitesmoke: 0xf5f5f5, yellow: 0xffff00, yellowgreen: 0x9acd32,
};

function clamp255(v: number): number {
  return Math.min(255, Math.max(0, Math.round(v)));
}

function parseRgbComponent(s: string): number {
  s = s.trim();
  if (s.endsWith("%")) return clamp255((Number(s.slice(0, -1)) / 100) * 255);
  return clamp255(Number(s));
}

function parseAlphaComponent(s: string): number {
  s = s.trim();
  if (s.endsWith("%")) return clamp255((Number(s.slice(0, -1)) / 100) * 255);
  return clamp255(Number(s) * 255);
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = (((h % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [clamp255(hue(h + 1 / 3) * 255), clamp255(hue(h) * 255), clamp255(hue(h - 1 / 3) * 255)];
}

function parseCssColor(value: string): [number, number, number, number] {
  const s = value.trim().toLowerCase();

  if (s in NAMED_COLORS) {
    const v = NAMED_COLORS[s];
    return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff, 255];
  }
  if (s === "transparent") return [0, 0, 0, 0];

  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (/^[0-9a-f]+$/.test(hex)) {
      if (hex.length === 3 || hex.length === 4) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) : 255;
        return [r, g, b, a];
      }
      if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) : 255;
        return [r, g, b, a];
      }
    }
    throw new Error(`cannot parse color '${value}'`);
  }

  let m = /^rgba?\(([^)]*)\)$/.exec(s);
  if (m) {
    const parts = m[1].split(/[\s,/]+/).filter((p) => p.length > 0);
    if (parts.length < 3) throw new Error(`cannot parse color '${value}'`);
    return [
      parseRgbComponent(parts[0]),
      parseRgbComponent(parts[1]),
      parseRgbComponent(parts[2]),
      parts.length > 3 ? parseAlphaComponent(parts[3]) : 255,
    ];
  }

  m = /^hsla?\(([^)]*)\)$/.exec(s);
  if (m) {
    const parts = m[1].split(/[\s,/]+/).filter((p) => p.length > 0);
    if (parts.length < 3) throw new Error(`cannot parse color '${value}'`);
    const h = Number(parts[0]);
    const sat = Number(parts[1].replace("%", "")) / 100;
    const light = Number(parts[2].replace("%", "")) / 100;
    const [r, g, b] = hslToRgb(h, sat, light);
    return [r, g, b, parts.length > 3 ? parseAlphaComponent(parts[3]) : 255];
  }

  throw new Error(`cannot parse color '${value}'`);
}

function hex2(v: number): string {
  return v.toString(16).padStart(2, "0");
}

/** Simple, immutable color class with flexible construction. */
export class Color {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;

  constructor(red?: number | string | Color, green?: number, blue?: number, alpha?: number) {
    if (red instanceof Color) {
      this.red = red.red;
      this.green = red.green;
      this.blue = red.blue;
      this.alpha = red.alpha;
      return;
    }
    if (typeof red === "string") {
      [this.red, this.green, this.blue, this.alpha] = parseCssColor(red);
      return;
    }
    this.red = Math.trunc(red ?? 0);
    this.green = Math.trunc(green ?? 0);
    this.blue = Math.trunc(blue ?? 0);
    this.alpha = Math.trunc(alpha ?? 255);
  }

  /** Float (0-1) representation: [r, g, b, a]. */
  asFloats(): [number, number, number, number] {
    return [this.red / 255, this.green / 255, this.blue / 255, this.alpha / 255];
  }

  /** Hexadecimal representation; includes alpha only when not opaque. */
  asHex(): string {
    const rgb = `#${hex2(this.red)}${hex2(this.green)}${hex2(this.blue)}`;
    return this.alpha !== 255 ? rgb + hex2(this.alpha) : rgb;
  }

  /** Hexadecimal representation, always ignoring alpha. */
  asRgbHex(): string {
    return `#${hex2(this.red)}${hex2(this.green)}${hex2(this.blue)}`;
  }

  toString(): string {
    return this.asHex();
  }

  equals(other: Color): boolean {
    return (
      this.red === other.red &&
      this.green === other.green &&
      this.blue === other.blue &&
      this.alpha === other.alpha
    );
  }
}
