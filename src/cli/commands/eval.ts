/** eval command (port of vpype_cli/eval.py). */

import { RawTextType } from "../option-types";
import { registerCommand } from "../registry";

registerCommand({
  name: "eval",
  group: "Expressions",
  kind: "globalProcessor",
  help: "Evaluate an expression (e.g. to initialize variables for later commands).",
  args: [{ name: "expr", type: RawTextType }],
  execute: (opts, state) => {
    let expr = opts.expr as string;
    // wrap in % markers unless the user already did
    if (!expr.startsWith("%") || !expr.endsWith("%")) expr = `%${expr}%`;
    state.substitute(expr);
  },
});
