/** Filters commands: squiggles (port of vpype_cli/filters.py). */

import { squiggles } from "../../ops";
import { LengthType } from "../option-types";
import { registerCommand } from "../registry";

registerCommand({
  name: "squiggles",
  group: "Filters",
  kind: "layerProcessor",
  help: "Apply a squiggle filter to the geometries.",
  options: [
    {
      names: ["-a", "--amplitude"],
      dest: "amplitude",
      type: LengthType,
      default: LengthType.parse("0.5mm"),
      help: "Amplitude of the noise-based displacement (default: 0.5mm).",
    },
    {
      names: ["-p", "--period"],
      dest: "period",
      type: LengthType,
      default: LengthType.parse("3mm"),
      help: "Period of the noise-based displacement (default: 3mm).",
    },
    {
      names: ["-q", "--quantization"],
      dest: "quantization",
      type: LengthType,
      default: LengthType.parse("0.05mm"),
      help: "Quantization used for the resampling (default: 0.05mm).",
    },
  ],
  execute: (lines, opts) =>
    squiggles(lines, {
      amplitude: opts.amplitude as number,
      period: opts.period as number,
      quantization: opts.quantization as number,
    }),
});
