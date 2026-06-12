/**
 * Pipeline execution (port of vpype_cli's decorators + execute_processors),
 * including block grouping (begin/end, implicit begin before block commands)
 * and deferred option evaluation.
 */

import { Document } from "../model/document";
import {
  CliError,
  DeferredValue,
  multipleToLayerIds,
  singleToLayerId,
  type LayerMultiSpec,
  type LayerSingleSpec,
} from "./option-types";
import type { ParsedCommand } from "./parser";
import { parsePipeline, tokenize } from "./parser";
import type { BlockProcessorCommand, Opts } from "./registry";
import { State } from "./state";

function resolveValue(value: unknown, state: State): unknown {
  if (value instanceof DeferredValue) return value.evaluate(state);
  if (Array.isArray(value)) return value.map((v) => resolveValue(v, state));
  return value;
}

/**
 * Materialize a command's options against the current state: DeferredValues
 * are substituted and parsed. Returns a fresh object so re-running the same
 * ParsedCommand inside a block loop re-evaluates expressions.
 */
export function resolveOpts(opts: Opts, state: State): Opts {
  const out: Opts = {};
  for (const [key, value] of Object.entries(opts)) {
    out[key] = resolveValue(value, state);
  }
  return out;
}

export type PipelineNode =
  | { kind: "command"; cmd: ParsedCommand }
  | { kind: "block"; block: ParsedCommand; children: ParsedCommand[] };

/**
 * Group a flat command list into top-level nodes (port of execute_processors'
 * begin/end state machine, vpype_cli/cli.py:261-342). `begin` is optional
 * before block commands; nested blocks stay flat in `children` and are
 * re-grouped when the block recurses.
 */
export function buildPipeline(commands: ParsedCommand[]): PipelineNode[] {
  const outer: PipelineNode[] = [];
  let children: ParsedCommand[] = [];
  let blockCmd: ParsedCommand | null = null;
  let nestedCount = 0;
  let expectBlock = false;

  for (const cmd of commands) {
    const kind = cmd.spec.kind;
    if (kind === "blockProcessor") {
      if (expectBlock) expectBlock = false;
      else nestedCount++; // implicit begin
      if (nestedCount === 1) {
        blockCmd = cmd;
        children = [];
      } else {
        children.push(cmd);
      }
    } else if (expectBlock) {
      throw new CliError("A block command must always follow 'begin'");
    } else if (kind === "blockControl" && cmd.spec.name === "begin") {
      nestedCount++;
      expectBlock = true;
    } else if (kind === "blockControl" && cmd.spec.name === "end") {
      if (nestedCount < 1) throw new CliError("'end' doesn't have a matching 'begin'");
      nestedCount--;
      if (nestedCount === 0) {
        outer.push({ kind: "block", block: blockCmd!, children });
        blockCmd = null;
        children = [];
      } else {
        children.push(cmd);
      }
    } else {
      if (nestedCount === 0) outer.push({ kind: "command", cmd });
      else children.push(cmd);
    }
  }
  if (expectBlock) throw new CliError("A block command must always follow 'begin'");
  if (nestedCount > 0) throw new CliError("a block is missing its 'end' command");
  return outer;
}

async function executeCommand(parsed: ParsedCommand, state: State): Promise<void> {
  const { spec, opts } = parsed;
  switch (spec.kind) {
    case "generator": {
      // the layer option is evaluated first, then the remaining options are
      // resolved with `lid` available as an expression variable
      const layerSpec = resolveValue(opts.layer, state) as LayerSingleSpec | undefined;
      const targetLayer = singleToLayerId(layerSpec, state.document, state);
      state.currentLayerId = targetLayer;
      let resolved: Opts = opts;
      await state.withExpressionVariables({ lid: targetLayer }, () => {
        resolved = resolveOpts(opts, state);
      });
      const lines = await spec.execute(resolved, state);
      state.document.add(lines, targetLayer);
      state.currentLayerId = null;
      state.targetLayerId = targetLayer;
      break;
    }
    case "layerProcessor": {
      const layerSpec = resolveValue(opts.layer, state) as LayerMultiSpec | undefined;
      const layerIds = multipleToLayerIds(layerSpec, state.document);
      for (const lid of layerIds) {
        state.currentLayerId = lid;
        let resolved: Opts = opts;
        await state.withExpressionVariables({ lid }, () => {
          resolved = resolveOpts(opts, state);
        });
        const result = await spec.execute(state.document.layer(lid), resolved, state);
        state.document.setLayer(lid, result);
        state.currentLayerId = null;
      }
      break;
    }
    case "globalProcessor": {
      await spec.execute(resolveOpts(opts, state), state);
      break;
    }
    case "blockProcessor":
    case "blockControl":
      // handled by buildPipeline/executeNodes; reaching here is a bug
      throw new CliError(`command '${spec.name}' cannot be executed directly`);
  }
}

/** Execute grouped pipeline nodes. Block processors recurse via executeParsed. */
export async function executeNodes(nodes: PipelineNode[], state: State): Promise<void> {
  for (const node of nodes) {
    if (node.kind === "command") {
      await executeCommand(node.cmd, state);
    } else {
      const spec = node.block.spec as BlockProcessorCommand;
      const opts = resolveOpts(node.block.opts, state);
      await spec.executeBlock(opts, state, node.children);
    }
  }
}

/** Execute a flat list of parsed commands (used at top level and by blocks). */
export async function executeParsed(commands: ParsedCommand[], state: State): Promise<void> {
  await executeNodes(buildPipeline(commands), state);
}

/**
 * Execute a pipeline string or argv array, returning the resulting Document.
 * Library equivalent of vpype_cli.execute(). Pipelines that do not touch the
 * filesystem (e.g. operating on a provided document) work in browsers too.
 */
export async function execute(
  pipeline: string | string[],
  document?: Document
): Promise<Document> {
  // commands self-register on import
  await import("./commands/index");

  const tokens = typeof pipeline === "string" ? tokenize(pipeline) : pipeline;
  const commands = parsePipeline(tokens);
  const state = new State(document);
  await executeParsed(commands, state);
  return state.document;
}
