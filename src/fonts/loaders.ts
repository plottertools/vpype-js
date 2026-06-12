// GENERATED FILE - do not edit. Regenerate with:
//   uvx --from ./vpype-master python scripts/convert-fonts.py
import type { FontData } from "./types";

/** Available Hershey font names. */
export const FONT_NAMES = ["astrology", "cursive", "cyrilc_1", "cyrillic", "futural", "futuram", "gothgbt", "gothgrt", "gothiceng", "gothicger", "gothicita", "gothitt", "greek", "greekc", "greeks", "japanese", "markers", "mathlow", "mathupp", "meteorology", "music", "rowmand", "rowmans", "rowmant", "scriptc", "scripts", "symbolic", "timesg", "timesi", "timesib", "timesr", "timesrb"] as const;

export const FONT_LOADERS: Record<string, () => Promise<{ default: FontData }>> = {
  astrology: () => import("./data/astrology"),
  cursive: () => import("./data/cursive"),
  cyrilc_1: () => import("./data/cyrilc_1"),
  cyrillic: () => import("./data/cyrillic"),
  futural: () => import("./data/futural"),
  futuram: () => import("./data/futuram"),
  gothgbt: () => import("./data/gothgbt"),
  gothgrt: () => import("./data/gothgrt"),
  gothiceng: () => import("./data/gothiceng"),
  gothicger: () => import("./data/gothicger"),
  gothicita: () => import("./data/gothicita"),
  gothitt: () => import("./data/gothitt"),
  greek: () => import("./data/greek"),
  greekc: () => import("./data/greekc"),
  greeks: () => import("./data/greeks"),
  japanese: () => import("./data/japanese"),
  markers: () => import("./data/markers"),
  mathlow: () => import("./data/mathlow"),
  mathupp: () => import("./data/mathupp"),
  meteorology: () => import("./data/meteorology"),
  music: () => import("./data/music"),
  rowmand: () => import("./data/rowmand"),
  rowmans: () => import("./data/rowmans"),
  rowmant: () => import("./data/rowmant"),
  scriptc: () => import("./data/scriptc"),
  scripts: () => import("./data/scripts"),
  symbolic: () => import("./data/symbolic"),
  timesg: () => import("./data/timesg"),
  timesi: () => import("./data/timesi"),
  timesib: () => import("./data/timesib"),
  timesr: () => import("./data/timesr"),
  timesrb: () => import("./data/timesrb"),
};
