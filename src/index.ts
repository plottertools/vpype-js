/** vpype-js public API. */

// data model
export { Document } from "./model/document";
export { LineCollection, type LineCollectionLike } from "./model/line-collection";
export { PropertyContainer, type Metadata } from "./model/properties";

// core types and helpers
export {
  type Line,
  type LineLike,
  type Bounds,
  type PageSize,
  asLine,
  pointCount,
  flipLineInPlace,
  flippedLine,
  linePoints,
} from "./types";

// color and metadata
export { Color } from "./color";
export * from "./metadata";

// units
export {
  UNITS,
  UNIT_SYSTEMS,
  ANGLE_UNITS,
  PAGE_SIZES,
  convertLength,
  convertAngle,
  convertPageSize,
  formatLength,
  union,
} from "./units";

// geometry
export {
  lineLength,
  isClosed,
  interpolate,
  crop as cropLine,
  cropHalfPlane,
  cropHalfPlaneSigned,
  reloop as reloopLine,
} from "./geometry";

// primitives
export * as primitives from "./primitives";

// algorithms
export { KDTree2 } from "./kdtree";
export { LineIndex } from "./line-index";
export { simplifyLine } from "./simplify";
export { PerlinNoise } from "./noise";

// rng
export { setSeed, random, randInt, uniform, shuffle } from "./rng";

// operations
export * from "./ops";

// SVG I/O (string-based; browser-safe)
export {
  readSvg,
  readMultilayerSvg,
  readSvgByAttributes,
  parseSvg,
  type ReadOptions,
} from "./svg/reader";
export { writeSvg, type WriteSvgOptions, type ColorMode } from "./svg/writer";

// Hershey text rendering (fonts load lazily; see also the "vpype-js/fonts" export)
export { textLine, textBlock, type TextLineOptions, type TextBlockOptions } from "./text";
export { loadFont, buildFont, FONT_NAMES } from "./fonts";
export type { Font, FontData, Glyph } from "./fonts/types";

// HPGL output and plotter configuration
export { writeHpgl, type WriteHpglOptions } from "./hpgl";
export {
  loadConfig,
  getPlotterConfig,
  getPlotterList,
  paperConfig,
  paperConfigFromSize,
  type PaperConfig,
  type PlotterConfig,
  type ConfigDocument,
} from "./config";

// pipeline execution (vpype CLI syntax; file-free pipelines are browser-safe)
export { execute } from "./cli/runner";
export { State } from "./cli/state";
