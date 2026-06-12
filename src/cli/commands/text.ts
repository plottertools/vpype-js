/** text command (port of vpype_cli/text.py). */

import { loadFont, FONT_NAMES } from "../../fonts";
import { textBlock, textLine } from "../../text";
import { ChoiceType, LengthType, TextType } from "../option-types";
import { registerCommand } from "../registry";

registerCommand({
  name: "text",
  group: "Text",
  kind: "generator",
  help: "Generate text using Hershey fonts.",
  args: [{ name: "string", type: TextType }],
  options: [
    {
      names: ["-f", "--font"],
      dest: "font",
      type: ChoiceType([...FONT_NAMES]),
      default: "futural",
      help: "Font to use (default: futural).",
    },
    {
      names: ["-s", "--size"],
      dest: "size",
      type: LengthType,
      default: 18,
      help: "Text size (default: 18).",
    },
    {
      names: ["-w", "--wrap"],
      dest: "wrap",
      type: LengthType,
      help: "Wrap the text to the provided width.",
    },
    {
      names: ["-h", "--hyphenate"],
      dest: "hyphenate",
      type: TextType,
      help: "[not supported in vpype-js] Hyphenation language.",
    },
    {
      names: ["-j", "--justify"],
      dest: "justify",
      isFlag: true,
      help: "Justify the text block (wrap mode only).",
    },
    {
      names: ["-p", "--position"],
      dest: "position",
      type: LengthType,
      nargs: 2,
      default: [0, 0],
      help: "Position of the text (default: 0, 0).",
    },
    {
      names: ["-a", "--align"],
      dest: "align",
      type: ChoiceType(["left", "right", "center"]),
      default: "left",
      help: "Text alignment relative to the position (default: left).",
    },
  ],
  execute: async (opts) => {
    if (opts.hyphenate !== undefined) {
      console.warn("text: hyphenation is not supported in vpype-js; wrapping without it");
    }

    const font = await loadFont(opts.font as string);
    const align = opts.align as "left" | "right" | "center";
    const size = opts.size as number;
    const wrap = opts.wrap as number | undefined;

    const lc =
      wrap !== undefined
        ? textBlock(opts.string as string, wrap, font, {
            size,
            align,
            justify: opts.justify as boolean,
          })
        : textLine(opts.string as string, font, { size, align });

    const [px, py] = opts.position as [number, number];
    lc.translate(px, py);
    return lc;
  },
});
