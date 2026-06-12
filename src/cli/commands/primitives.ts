/** Primitives commands (port of vpype_cli/primitives.py). */

import { LineCollection } from "../../model/line-collection";
import * as primitives from "../../primitives";
import { AngleType, LengthType } from "../option-types";
import { registerCommand, type OptionSpec } from "../registry";

const QUANTIZATION_1MM: OptionSpec = {
  names: ["-q", "--quantization"],
  dest: "quantization",
  type: LengthType,
  default: LengthType.parse("1mm"),
  help: "Maximum length of segments approximating curved elements.",
};

registerCommand({
  name: "line",
  group: "Primitives",
  kind: "generator",
  help: "Generate a line from (X0, Y0) to (X1, Y1).",
  args: [
    { name: "x0", type: LengthType },
    { name: "y0", type: LengthType },
    { name: "x1", type: LengthType },
    { name: "y1", type: LengthType },
  ],
  execute: (opts) =>
    new LineCollection([
      primitives.line(
        opts.x0 as number,
        opts.y0 as number,
        opts.x1 as number,
        opts.y1 as number
      ),
    ]),
});

registerCommand({
  name: "rect",
  group: "Primitives",
  kind: "generator",
  help: "Generate a rectangle, with optional rounded angles.",
  args: [
    { name: "x", type: LengthType },
    { name: "y", type: LengthType },
    { name: "width", type: LengthType },
    { name: "height", type: LengthType },
  ],
  options: [
    {
      names: ["-r", "--radii"],
      dest: "radii",
      type: LengthType,
      nargs: 4,
      default: [0, 0, 0, 0],
      help: "Top-left, top-right, bottom-right and bottom-left corner radii.",
    },
    QUANTIZATION_1MM,
  ],
  execute: (opts) => {
    const [tl, tr, br, bl] = opts.radii as [number, number, number, number];
    return new LineCollection([
      primitives.rect(
        opts.x as number,
        opts.y as number,
        opts.width as number,
        opts.height as number,
        tl,
        tr,
        br,
        bl,
        opts.quantization as number
      ),
    ]);
  },
});

registerCommand({
  name: "arc",
  group: "Primitives",
  kind: "generator",
  help: "Generate an elliptical arc centered on (X, Y) with radii RW/RH between START and STOP angles.",
  args: [
    { name: "x", type: LengthType },
    { name: "y", type: LengthType },
    { name: "rw", type: LengthType },
    { name: "rh", type: LengthType },
    { name: "start", type: AngleType },
    { name: "stop", type: AngleType },
  ],
  options: [QUANTIZATION_1MM],
  execute: (opts) =>
    new LineCollection([
      primitives.arc(
        opts.x as number,
        opts.y as number,
        opts.rw as number,
        opts.rh as number,
        opts.start as number,
        opts.stop as number,
        opts.quantization as number
      ),
    ]),
});

registerCommand({
  name: "circle",
  group: "Primitives",
  kind: "generator",
  help: "Generate a circle centered on (X, Y) with radius R.",
  args: [
    { name: "x", type: LengthType },
    { name: "y", type: LengthType },
    { name: "r", type: LengthType },
  ],
  options: [QUANTIZATION_1MM],
  execute: (opts) =>
    new LineCollection([
      primitives.circle(
        opts.x as number,
        opts.y as number,
        opts.r as number,
        opts.quantization as number
      ),
    ]),
});

registerCommand({
  name: "ellipse",
  group: "Primitives",
  kind: "generator",
  help: "Generate an ellipse centered on (X, Y) with half-width W and half-height H.",
  args: [
    { name: "x", type: LengthType },
    { name: "y", type: LengthType },
    { name: "w", type: LengthType },
    { name: "h", type: LengthType },
  ],
  options: [QUANTIZATION_1MM],
  execute: (opts) =>
    new LineCollection([
      primitives.ellipse(
        opts.x as number,
        opts.y as number,
        opts.w as number,
        opts.h as number,
        opts.quantization as number
      ),
    ]),
});
