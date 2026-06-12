/** Operations commands (port of vpype_cli/operations.py). */

import * as ops from "../../ops";
import type { PageSize } from "../../types";
import {
  ChoiceType,
  IntegerType,
  LayerMultiType,
  LengthType,
  PageSizeType,
  type LayerMultiSpec,
} from "../option-types";
import { registerCommand } from "../registry";

const TOLERANCE_005MM = { names: ["-t", "--tolerance"], dest: "tolerance", type: LengthType };

registerCommand({
  name: "crop",
  group: "Operations",
  kind: "layerProcessor",
  help: "Crop the geometries to a rectangular area (X, Y, WIDTH, HEIGHT).",
  args: [
    { name: "x", type: LengthType },
    { name: "y", type: LengthType },
    { name: "width", type: LengthType },
    { name: "height", type: LengthType },
  ],
  execute: (lines, opts) =>
    ops.crop(
      lines,
      opts.x as number,
      opts.y as number,
      opts.width as number,
      opts.height as number
    ),
});

registerCommand({
  name: "circlecrop",
  group: "Operations",
  kind: "layerProcessor",
  help: "Crop to a circular area (X, Y, R).",
  args: [
    { name: "x", type: LengthType },
    { name: "y", type: LengthType },
    { name: "r", type: LengthType },
  ],
  options: [
    {
      names: ["-q", "--quantization"],
      dest: "quantization",
      type: LengthType,
      default: LengthType.parse("0.1mm"),
      help: "Quantization used for the circular area.",
    },
  ],
  execute: (lines, opts) =>
    ops.circlecrop(
      lines,
      opts.x as number,
      opts.y as number,
      opts.r as number,
      opts.quantization as number
    ),
});

registerCommand({
  name: "trim",
  group: "Operations",
  kind: "globalProcessor",
  help: "Trim the geometries by some margin relative to their bounding box.",
  args: [
    { name: "marginX", type: LengthType },
    { name: "marginY", type: LengthType },
  ],
  options: [
    {
      names: ["-l", "--layer"],
      dest: "layer",
      type: LayerMultiType,
      default: "all",
      help: "Target layer(s).",
    },
  ],
  execute: (opts, state) => {
    ops.trim(
      state.document,
      opts.marginX as number,
      opts.marginY as number,
      opts.layer as LayerMultiSpec
    );
  },
});

registerCommand({
  name: "linemerge",
  group: "Operations",
  kind: "layerProcessor",
  help: "Merge lines whose endings and starts overlap or are very close.",
  options: [
    {
      ...TOLERANCE_005MM,
      default: LengthType.parse("0.05mm"),
      help: "Maximum distance between two line endings that should be merged.",
    },
    {
      names: ["-f", "--no-flip"],
      dest: "noFlip",
      isFlag: true,
      help: "Disable reversing stroke direction for merging.",
    },
  ],
  execute: (lines, opts) =>
    ops.linemerge(lines, {
      tolerance: opts.tolerance as number,
      flip: !(opts.noFlip as boolean),
    }),
});

registerCommand({
  name: "linesort",
  group: "Operations",
  kind: "layerProcessor",
  help: "Sort lines to minimize the pen-up travel distance.",
  options: [
    {
      names: ["-f", "--no-flip"],
      dest: "noFlip",
      isFlag: true,
      help: "Disable reversing stroke direction for optimization.",
    },
    {
      names: ["-t", "--two-opt"],
      dest: "twoOpt",
      isFlag: true,
      help: "Use the two-opt algorithm for additional distance minimization.",
    },
    {
      names: ["-p", "--passes"],
      dest: "passes",
      type: IntegerType,
      default: 250,
      help: "Number of passes the two-opt algorithm is permitted to take (default: 250).",
    },
  ],
  execute: (lines, opts) =>
    ops.linesort(lines, {
      flip: !(opts.noFlip as boolean),
      twoOpt: opts.twoOpt as boolean,
      passes: opts.passes as number,
    }),
});

registerCommand({
  name: "linesimplify",
  group: "Operations",
  kind: "layerProcessor",
  help: "Reduce the number of segments in the geometries.",
  options: [
    {
      ...TOLERANCE_005MM,
      default: LengthType.parse("0.05mm"),
      help: "Controls how far from the original geometry simplified points may lie.",
    },
  ],
  execute: (lines, opts) => ops.linesimplify(lines, { tolerance: opts.tolerance as number }),
});

registerCommand({
  name: "lineshuffle",
  group: "Operations",
  kind: "layerProcessor",
  help: "Randomize the order of lines within each layer.",
  execute: (lines) => ops.lineshuffle(lines),
});

registerCommand({
  name: "reloop",
  group: "Operations",
  kind: "layerProcessor",
  help: "Randomize the seam location of closed paths.",
  options: [
    {
      ...TOLERANCE_005MM,
      default: LengthType.parse("0.05mm"),
      help: "Max distance between start and end point to consider a path closed (default: 0.05mm).",
    },
  ],
  execute: (lines, opts) => ops.reloop(lines, { tolerance: opts.tolerance as number }),
});

registerCommand({
  name: "multipass",
  group: "Operations",
  kind: "layerProcessor",
  help: "Add multiple passes to each line.",
  options: [
    {
      names: ["-n", "--count"],
      dest: "count",
      type: IntegerType,
      default: 2,
      help: "How many passes for each line (default: 2).",
    },
  ],
  execute: (lines, opts) => ops.multipass(lines, { count: opts.count as number }),
});

registerCommand({
  name: "splitall",
  group: "Operations",
  kind: "layerProcessor",
  help: "Split all paths into their constituent segments.",
  execute: (lines) => ops.splitall(lines),
});

registerCommand({
  name: "filter",
  group: "Operations",
  kind: "layerProcessor",
  help: "Filter paths according to specified criterion.",
  options: [
    {
      names: ["-m", "--min-length"],
      dest: "minLength",
      type: LengthType,
      help: "Keep lines whose length is no shorter than value.",
    },
    {
      names: ["-M", "--max-length"],
      dest: "maxLength",
      type: LengthType,
      help: "Keep lines whose length is no greater than value.",
    },
    { names: ["-c", "--closed"], dest: "closed", isFlag: true, help: "Keep closed lines." },
    {
      names: ["-o", "--not-closed"],
      dest: "notClosed",
      isFlag: true,
      help: "Reject closed lines.",
    },
    {
      ...TOLERANCE_005MM,
      default: LengthType.parse("0.05mm"),
      help: "Tolerance used to determine if a line is closed (default: 0.05mm).",
    },
  ],
  execute: (lines, opts) => {
    if (
      opts.minLength === undefined &&
      opts.maxLength === undefined &&
      !opts.closed &&
      !opts.notClosed
    ) {
      console.warn("filter: no criterion was provided, all geometries are preserved");
      return lines;
    }
    return ops.filterLines(lines, {
      minLength: opts.minLength as number | undefined,
      maxLength: opts.maxLength as number | undefined,
      closed: opts.closed as boolean,
      notClosed: opts.notClosed as boolean,
      tolerance: opts.tolerance as number,
    });
  },
});

registerCommand({
  name: "snap",
  group: "Operations",
  kind: "layerProcessor",
  help: "Snap all points to a grid with a spacing of PITCH.",
  args: [{ name: "pitch", type: LengthType }],
  execute: (lines, opts) => ops.snap(lines, opts.pitch as number),
});

registerCommand({
  name: "reverse",
  group: "Operations",
  kind: "layerProcessor",
  help: "Reverse the order of lines.",
  options: [
    { names: ["-f", "--flip"], dest: "flip", isFlag: true, help: "Also flip the path direction." },
  ],
  execute: (lines, opts) => ops.reverse(lines, opts.flip as boolean),
});

registerCommand({
  name: "splitdist",
  group: "Operations",
  kind: "globalProcessor",
  help: "Split layers by drawing distance.",
  args: [{ name: "dist", type: LengthType }],
  options: [
    {
      names: ["-l", "--layer"],
      dest: "layer",
      type: LayerMultiType,
      default: "all",
      help: "Target layer(s).",
    },
  ],
  execute: (opts, state) => {
    state.document = ops.splitdist(
      state.document,
      opts.dist as number,
      opts.layer as LayerMultiSpec
    );
  },
});

registerCommand({
  name: "pagesize",
  group: "Operations",
  kind: "globalProcessor",
  help: "Change the current page size (e.g. a4, letter, 10x15cm).",
  args: [{ name: "size", type: PageSizeType }],
  options: [
    { names: ["-l", "--landscape"], dest: "landscape", isFlag: true, help: "Landscape orientation." },
  ],
  execute: (opts, state) => {
    ops.pagesize(state.document, opts.size as PageSize, opts.landscape as boolean);
  },
});

registerCommand({
  name: "layout",
  group: "Operations",
  kind: "globalProcessor",
  help: "Layout the geometries on the provided page size.",
  args: [{ name: "size", type: PageSizeType }],
  options: [
    { names: ["-l", "--landscape"], dest: "landscape", isFlag: true, help: "Landscape orientation." },
    {
      names: ["-m", "--fit-to-margins"],
      dest: "margin",
      type: LengthType,
      help: "Fit the geometries to the page size with the specified margin.",
    },
    {
      names: ["-h", "--align"],
      dest: "align",
      type: ChoiceType(["left", "center", "right"]),
      default: "center",
      help: "Horizontal alignment.",
    },
    {
      names: ["-v", "--valign"],
      dest: "valign",
      type: ChoiceType(["top", "center", "bottom"]),
      default: "center",
      help: "Vertical alignment.",
    },
    {
      names: ["-b", "--no-bbox"],
      dest: "noBbox",
      isFlag: true,
      help: "Use the existing page size instead of the geometry bounding box.",
    },
  ],
  execute: (opts, state) => {
    ops.layout(state.document, opts.size as PageSize, {
      landscape: opts.landscape as boolean,
      margin: opts.margin as number | undefined,
      align: opts.align as "left" | "center" | "right",
      valign: opts.valign as "top" | "center" | "bottom",
      noBbox: opts.noBbox as boolean,
    });
  },
});

registerCommand({
  name: "pagerotate",
  group: "Operations",
  kind: "globalProcessor",
  help: "Rotate the page by 90 degrees.",
  options: [
    {
      names: ["-cw", "--clockwise"],
      dest: "clockwise",
      isFlag: true,
      help: "Rotate clockwise instead of the default counter-clockwise.",
    },
    {
      names: ["-o", "--orientation"],
      dest: "orientation",
      type: ChoiceType(["portrait", "landscape"]),
      help: "Conditionally rotate only if the final orientation matches.",
    },
  ],
  execute: (opts, state) => {
    if (state.document.pageSize === null) {
      console.warn("pagerotate: page size is not defined, page not rotated");
      return;
    }
    ops.pagerotate(state.document, {
      clockwise: opts.clockwise as boolean,
      orientation: opts.orientation as "portrait" | "landscape" | undefined,
    });
  },
});
