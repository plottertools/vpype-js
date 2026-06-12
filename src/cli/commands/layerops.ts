/** Layer commands (port of vpype_cli/layerops.py). */

import * as ops from "../../ops";
import {
  FloatRangeType,
  LayerMultiType,
  LayerSingleType,
  type LayerMultiSpec,
  type LayerSingleSpec,
} from "../option-types";
import { registerCommand, type OptionSpec } from "../registry";

const PROB_OPTION: OptionSpec = {
  names: ["-p", "--prob"],
  dest: "prob",
  type: FloatRangeType(0.0, 1.0),
  help: "Path probability (default: 1.0).",
};

const NO_PROP_OPTION: OptionSpec = {
  names: ["-m", "--no-prop"],
  dest: "noProp",
  isFlag: true,
  help: "Do not copy metadata.",
};

registerCommand({
  name: "lcopy",
  group: "Layers",
  kind: "globalProcessor",
  help: "Copy the content of one or more layer(s) to another layer.",
  args: [
    { name: "sources", type: LayerMultiType },
    { name: "dest", type: LayerSingleType(true) },
  ],
  options: [PROB_OPTION, NO_PROP_OPTION],
  execute: (opts, state) => {
    ops.lcopy(state.document, opts.sources as LayerMultiSpec, opts.dest as LayerSingleSpec, {
      prob: opts.prob as number | undefined,
      noProp: opts.noProp as boolean,
    });
  },
});

registerCommand({
  name: "lmove",
  group: "Layers",
  kind: "globalProcessor",
  help: "Move the content of one or more layer(s) to another layer.",
  args: [
    { name: "sources", type: LayerMultiType },
    { name: "dest", type: LayerSingleType(true) },
  ],
  options: [PROB_OPTION, NO_PROP_OPTION],
  execute: (opts, state) => {
    ops.lmove(state.document, opts.sources as LayerMultiSpec, opts.dest as LayerSingleSpec, {
      prob: opts.prob as number | undefined,
      noProp: opts.noProp as boolean,
    });
  },
});

registerCommand({
  name: "ldelete",
  group: "Layers",
  kind: "globalProcessor",
  help: "Delete one or more layers.",
  args: [{ name: "layers", type: LayerMultiType }],
  options: [
    {
      names: ["-k", "--keep"],
      dest: "keep",
      isFlag: true,
      help: "Specified layers must be kept instead of deleted.",
    },
    PROB_OPTION,
  ],
  execute: (opts, state) => {
    ops.ldelete(state.document, opts.layers as LayerMultiSpec, {
      keep: opts.keep as boolean,
      prob: opts.prob as number | undefined,
    });
  },
});

registerCommand({
  name: "lswap",
  group: "Layers",
  kind: "globalProcessor",
  help: "Swap the content between two layers.",
  args: [
    { name: "first", type: LayerSingleType(false) },
    { name: "second", type: LayerSingleType(false) },
  ],
  options: [PROB_OPTION, NO_PROP_OPTION],
  execute: (opts, state) => {
    ops.lswap(state.document, opts.first as number, opts.second as number, {
      prob: opts.prob as number | undefined,
      noProp: opts.noProp as boolean,
    });
  },
});

registerCommand({
  name: "lreverse",
  group: "Layers",
  kind: "globalProcessor",
  help: "Reverse the path order within one or more layers.",
  args: [{ name: "layers", type: LayerMultiType }],
  execute: (opts, state) => {
    ops.lreverse(state.document, opts.layers as LayerMultiSpec);
  },
});
