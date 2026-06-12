/** Transforms commands (port of vpype_cli/transforms.py). */

import * as ops from "../../ops";
import {
  AngleType,
  LayerMultiType,
  LengthType,
  type LayerMultiSpec,
} from "../option-types";
import { registerCommand, type OptionSpec } from "../registry";

const LAYER_OPTION: OptionSpec = {
  names: ["-l", "--layer"],
  dest: "layer",
  type: LayerMultiType,
  default: "all",
  help: "Target layer(s).",
};

const ORIGIN_OPTION: OptionSpec = {
  names: ["-o", "--origin"],
  dest: "origin",
  type: LengthType,
  nargs: 2,
  help: "Use a specific origin.",
};

registerCommand({
  name: "translate",
  group: "Transforms",
  kind: "layerProcessor",
  help: "Translate the geometries by an X and Y offset.",
  args: [{ name: "offset", type: LengthType, nargs: 2 }],
  execute: (lines, opts) => {
    const [dx, dy] = opts.offset as [number, number];
    return ops.translate(lines, dx, dy);
  },
});

registerCommand({
  name: "scale",
  group: "Transforms",
  kind: "globalProcessor",
  help: "Scale the geometries by a factor.",
  args: [{ name: "scale", type: LengthType, nargs: 2 }],
  options: [LAYER_OPTION, ORIGIN_OPTION],
  execute: (opts, state) => {
    const [sx, sy] = opts.scale as [number, number];
    ops.scale(state.document, sx, sy, {
      layers: opts.layer as LayerMultiSpec,
      origin: opts.origin as [number, number] | undefined,
    });
  },
});

registerCommand({
  name: "scaleto",
  group: "Transforms",
  kind: "globalProcessor",
  help: "Scale the geometries to given dimensions.",
  args: [{ name: "dim", type: LengthType, nargs: 2 }],
  options: [
    LAYER_OPTION,
    {
      names: ["-f", "--fit-dimensions"],
      dest: "fitDimensions",
      isFlag: true,
      help: "Exactly fit target dimensions, distorting geometries if required.",
    },
    ORIGIN_OPTION,
  ],
  execute: (opts, state) => {
    const [width, height] = opts.dim as [number, number];
    ops.scaleto(state.document, width, height, {
      layers: opts.layer as LayerMultiSpec,
      fitDimensions: opts.fitDimensions as boolean,
      origin: opts.origin as [number, number] | undefined,
    });
  },
});

registerCommand({
  name: "rotate",
  group: "Transforms",
  kind: "globalProcessor",
  help: "Rotate the geometries (clockwise positive), angle in degrees.",
  args: [{ name: "angle", type: AngleType }],
  options: [LAYER_OPTION, ORIGIN_OPTION],
  execute: (opts, state) => {
    ops.rotate(state.document, opts.angle as number, {
      layers: opts.layer as LayerMultiSpec,
      origin: opts.origin as [number, number] | undefined,
    });
  },
});

registerCommand({
  name: "skew",
  group: "Transforms",
  kind: "globalProcessor",
  help: "Skew the geometries by angles along X and Y dimensions.",
  args: [{ name: "angles", type: AngleType, nargs: 2 }],
  options: [LAYER_OPTION, ORIGIN_OPTION],
  execute: (opts, state) => {
    const [ax, ay] = opts.angles as [number, number];
    ops.skew(state.document, ax, ay, {
      layers: opts.layer as LayerMultiSpec,
      origin: opts.origin as [number, number] | undefined,
    });
  },
});
