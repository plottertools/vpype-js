/**
 * Pipeline parser: vpype's chained-command grammar. The full pipeline is
 * parsed into (command, options) pairs before anything executes, so typos
 * fail fast (like click's chain mode).
 */

import { CliError, DeferredValue, TextType, type OptionType } from "./option-types";
import type { ArgSpec, CommandSpec, OptionSpec, Opts } from "./registry";
import { getCommand } from "./registry";

/**
 * Parse a single value: tokens containing substitution markers become
 * DeferredValues evaluated at execution time; plain tokens are parsed
 * eagerly so errors surface at parse time.
 */
function parseValue(type: OptionType, raw: string): unknown {
  if (!type.noDeferred && /[%{}]/.test(raw)) return new DeferredValue(raw, type);
  return type.parse(raw);
}

export interface ParsedCommand {
  spec: CommandSpec;
  opts: Opts;
  /** True when `COMMAND --help` was requested. */
  helpRequested?: boolean;
}

/** Token that looks like a negative numeric value (e.g. -5, -.5cm, -3mm). */
function isNegativeNumber(token: string): boolean {
  return /^-(\d|\.)/.test(token);
}

function findOption(spec: CommandSpec, token: string): OptionSpec | undefined {
  return (spec.options ?? []).find((opt) => opt.names.includes(token));
}

/** Inject the automatic -l/--layer option based on command kind. */
export function effectiveOptions(spec: CommandSpec): OptionSpec[] {
  return spec.options ?? [];
}

/** Parse a full pipeline (argv after global options) into commands. */
export function parsePipeline(tokens: string[]): ParsedCommand[] {
  const commands: ParsedCommand[] = [];
  let i = 0;

  while (i < tokens.length) {
    const name = tokens[i++];
    const spec = getCommand(name);
    if (!spec) throw new CliError(`no such command '${name}'`);

    const opts: Opts = {};
    const args: ArgSpec[] = spec.args ?? [];
    let argIdx = 0;
    let argValueIdx = 0; // position within a multi-value argument
    let noMoreOptions = false;
    let helpRequested = false;

    const positionalsExhausted = () => argIdx >= args.length;

    for (; i < tokens.length; i++) {
      const token = tokens[i];

      if (!noMoreOptions && token === "--") {
        noMoreOptions = true;
        continue;
      }

      const isOptionLike =
        !noMoreOptions && token.startsWith("-") && token.length > 1 && !isNegativeNumber(token);

      if (isOptionLike) {
        const opt = findOption(spec, token);
        if (!opt) {
          // -h/--help only acts as help when not claimed by the command
          if (token === "--help" || token === "-h") {
            helpRequested = true;
            i++;
            break;
          }
          throw new CliError(`no such option ${token} for command '${name}'`);
        }
        if (opt.isFlag) {
          opts[opt.dest] = true;
          continue;
        }
        const nargs = opt.nargs ?? 1;
        const values: unknown[] = [];
        for (let k = 0; k < nargs; k++) {
          i++;
          if (i >= tokens.length) {
            throw new CliError(`option ${token} of '${name}' expects ${nargs} value(s)`);
          }
          values.push(parseValue(opt.type ?? TextType, tokens[i]));
        }
        const value = nargs === 1 ? values[0] : values;
        if (opt.multiple) {
          const arr = (opts[opt.dest] as unknown[] | undefined) ?? [];
          arr.push(value);
          opts[opt.dest] = arr;
        } else {
          opts[opt.dest] = value;
        }
        continue;
      }

      // positional argument?
      if (!positionalsExhausted()) {
        const arg = args[argIdx];
        const nargs = arg.nargs ?? 1;
        const parsed = parseValue(arg.type, token);
        if (nargs === 1) {
          opts[arg.name] = parsed;
          argIdx++;
        } else {
          const arr = (opts[arg.name] as unknown[] | undefined) ?? [];
          arr.push(parsed);
          opts[arg.name] = arr;
          argValueIdx++;
          if (argValueIdx === nargs) {
            argIdx++;
            argValueIdx = 0;
          }
        }
        continue;
      }

      // not an option, no positional left: this is the next command
      break;
    }

    if (!helpRequested && argIdx < args.length) {
      throw new CliError(`command '${name}' expects argument '${args[argIdx].name}'`);
    }

    // apply option defaults
    for (const opt of spec.options ?? []) {
      if (!(opt.dest in opts)) {
        if (opt.isFlag) opts[opt.dest] = false;
        else if (opt.default !== undefined) opts[opt.dest] = opt.default;
      }
    }

    commands.push({ spec, opts, helpRequested });
    if (helpRequested) break;
  }

  return commands;
}

/** Split a pipeline string into tokens, honoring quotes (shlex-like). */
export function tokenize(pipeline: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: string | null = null;
  let hasToken = false;

  for (let i = 0; i < pipeline.length; i++) {
    const ch = pipeline[i];
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
    } else if (/\s/.test(ch)) {
      if (hasToken || current.length > 0) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
    } else {
      current += ch;
    }
  }
  if (quote) throw new CliError("unterminated quote in pipeline");
  if (hasToken || current.length > 0) tokens.push(current);
  return tokens;
}
