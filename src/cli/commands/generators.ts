/** Generators commands: random, frame (port of generators.py and frames.py). */

import { LineCollection } from "../../model/line-collection";
import { random as rngRandom } from "../../rng";
import { IntegerType, LengthType } from "../option-types";
import { registerCommand } from "../registry";

registerCommand({
  name: "random",
  group: "Generators",
  kind: "generator",
  help: "Generate random lines.",
  options: [
    {
      names: ["-n", "--count"],
      dest: "n",
      type: IntegerType,
      default: 10,
      help: "Number of lines to generate.",
    },
    {
      names: ["-a", "--area"],
      dest: "area",
      type: LengthType,
      nargs: 2,
      default: [LengthType.parse("10mm"), LengthType.parse("10mm")],
      help: "Dimension of the area in which lines are distributed.",
    },
  ],
  execute: (opts) => {
    const n = opts.n as number;
    const [areaW, areaH] = opts.area as [number, number];
    const lc = new LineCollection();
    for (let i = 0; i < n; i++) {
      lc.append(
        Float64Array.from([
          rngRandom() * areaW,
          rngRandom() * areaH,
          rngRandom() * areaW,
          rngRandom() * areaH,
        ])
      );
    }
    return lc;
  },
});

registerCommand({
  name: "frame",
  group: "Generators",
  kind: "generator",
  help: "Add a single-line frame around the geometry.",
  options: [
    {
      names: ["-o", "--offset"],
      dest: "offset",
      type: LengthType,
      default: 0.0,
      help: "Offset from the geometries' bounding box.",
    },
  ],
  execute: (opts, state) => {
    if (state.document.isEmpty()) return new LineCollection();
    const bounds = state.document.bounds() ?? [0, 0, 0, 0];
    const off = opts.offset as number;
    return new LineCollection([
      [
        bounds[0] - off,
        bounds[1] - off,
        bounds[0] - off,
        bounds[3] + off,
        bounds[2] + off,
        bounds[3] + off,
        bounds[2] + off,
        bounds[1] - off,
        bounds[0] - off,
        bounds[1] - off,
      ],
    ]);
  },
});
