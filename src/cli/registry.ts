/** Command registry: specs for every pipeline command. */

import type { LineCollection } from "../model/line-collection";
import type { OptionType } from "./option-types";
import { LayerMultiType, LayerSingleType } from "./option-types";
import type { State } from "./state";

export interface ArgSpec {
  name: string;
  type: OptionType;
  /** Number of consecutive values (default 1). */
  nargs?: number;
}

export interface OptionSpec {
  /** All accepted names, e.g. ["-t", "--tolerance"]. */
  names: string[];
  /** Destination key in the opts object (camelCase). */
  dest: string;
  type?: OptionType;
  isFlag?: boolean;
  nargs?: number;
  default?: unknown;
  /** Option may be given multiple times (collected into an array). */
  multiple?: boolean;
  help?: string;
}

export type Opts = Record<string, unknown>;

interface CommandBase {
  name: string;
  group: string;
  help: string;
  hidden?: boolean;
  args?: ArgSpec[];
  options?: OptionSpec[];
}

export interface GeneratorCommand extends CommandBase {
  kind: "generator";
  execute(opts: Opts, state: State): LineCollection | Promise<LineCollection>;
}

export interface LayerProcessorCommand extends CommandBase {
  kind: "layerProcessor";
  execute(
    lines: LineCollection,
    opts: Opts,
    state: State
  ): LineCollection | Promise<LineCollection>;
}

export interface GlobalProcessorCommand extends CommandBase {
  kind: "globalProcessor";
  execute(opts: Opts, state: State): void | Promise<void>;
}

/** Block processors receive their nested commands and recurse via the runner. */
export interface BlockProcessorCommand extends CommandBase {
  kind: "blockProcessor";
  executeBlock(opts: Opts, state: State, children: import("./parser").ParsedCommand[]): Promise<void>;
}

/** begin/end markers; never executed directly. */
export interface BlockControlCommand extends CommandBase {
  kind: "blockControl";
}

export type CommandSpec =
  | GeneratorCommand
  | LayerProcessorCommand
  | GlobalProcessorCommand
  | BlockProcessorCommand
  | BlockControlCommand;

const registry = new Map<string, CommandSpec>();

export function registerCommand(spec: CommandSpec): void {
  if (registry.has(spec.name)) throw new Error(`command '${spec.name}' already registered`);

  // auto-inject the -l/--layer option, mirroring vpype's decorators
  const hasLayer = (spec.options ?? []).some((opt) => opt.dest === "layer");
  if (!hasLayer && spec.kind === "layerProcessor") {
    spec.options = [
      ...(spec.options ?? []),
      {
        names: ["-l", "--layer"],
        dest: "layer",
        type: LayerMultiType,
        default: "all",
        help: "Target layer(s).",
      },
    ];
  } else if (!hasLayer && spec.kind === "generator") {
    spec.options = [
      ...(spec.options ?? []),
      {
        names: ["-l", "--layer"],
        dest: "layer",
        type: LayerSingleType(true),
        help: "Target layer or 'new'.",
      },
    ];
  }

  registry.set(spec.name, spec);
}

export function getCommand(name: string): CommandSpec | undefined {
  return registry.get(name);
}

export function allCommands(): CommandSpec[] {
  return [...registry.values()];
}
