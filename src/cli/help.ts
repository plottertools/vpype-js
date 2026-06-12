/** Help output for the CLI. */

import { allCommands, type CommandSpec } from "./registry";

const GROUP_ORDER = [
  "Input",
  "Output",
  "Operations",
  "Transforms",
  "Layers",
  "Metadata",
  "Primitives",
  "Generators",
  "Filters",
  "Block processors",
  "Expressions",
  "Text",
  "Debug",
];

export function mainHelp(): string {
  let out = `Usage: vpype-js [GLOBAL OPTIONS] COMMAND [ARGS]... [COMMAND [ARGS]...]...

The plotter SVG toolkit: optimize, transform, and prepare SVGs for pen
plotters. Commands are chained into a pipeline, e.g.:

  vpype-js read input.svg linemerge -t 0.1mm linesort --two-opt write out.svg

Global options:
  -s, --seed INTEGER  Seed for the random number generator.
  -h, --help          Show this message and exit (or COMMAND --help).
  --version           Show the version and exit.

Commands:
`;

  const groups = new Map<string, CommandSpec[]>();
  for (const spec of allCommands()) {
    if (spec.hidden) continue;
    if (!groups.has(spec.group)) groups.set(spec.group, []);
    groups.get(spec.group)!.push(spec);
  }

  const orderedGroups = [
    ...GROUP_ORDER.filter((g) => groups.has(g)),
    ...[...groups.keys()].filter((g) => !GROUP_ORDER.includes(g)),
  ];
  for (const group of orderedGroups) {
    out += `\n  ${group}:\n`;
    for (const spec of groups.get(group)!.sort((a, b) => a.name.localeCompare(b.name))) {
      out += `    ${spec.name.padEnd(14)} ${spec.help.split("\n")[0]}\n`;
    }
  }
  return out;
}

export function commandHelp(spec: CommandSpec): string {
  const argsUsage = (spec.args ?? [])
    .map((arg) => {
      const one = arg.name.toUpperCase();
      return arg.nargs && arg.nargs > 1 ? Array(arg.nargs).fill(one).join(" ") : one;
    })
    .join(" ");

  let out = `Usage: vpype-js ... ${spec.name} [OPTIONS] ${argsUsage}\n\n  ${spec.help}\n`;
  const options = spec.options ?? [];
  if (options.length > 0) {
    out += `\nOptions:\n`;
    for (const opt of options) {
      const names = opt.names.join(", ");
      const valueHint = opt.isFlag
        ? ""
        : ` ${(opt.type?.name ?? "VALUE")}${(opt.nargs ?? 1) > 1 ? ` (x${opt.nargs})` : ""}`;
      out += `  ${(names + valueHint).padEnd(36)} ${opt.help ?? ""}\n`;
    }
  }
  return out;
}
