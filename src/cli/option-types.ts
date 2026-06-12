/** Option value types (port of vpype_cli/types.py, minus deferred evaluation). */

import type { Document } from "../model/document";
import { convertAngle, convertLength, convertPageSize } from "../units";
import type { State } from "./state";

export class CliError extends Error {}

export type LayerMultiSpec = number[] | "all";
export type LayerSingleSpec = number | "new";

export interface OptionType<T = unknown> {
  name: string;
  parse(raw: string): T;
  /** When true, the value is never deferred for %expr%/{prop} substitution. */
  noDeferred?: boolean;
}

/**
 * A value whose raw text contains substitution patterns; evaluated against
 * the State just before its command executes (port of _DeferredEvaluator).
 */
export class DeferredValue<T = unknown> {
  constructor(
    readonly raw: string,
    readonly type: OptionType<T>
  ) {}

  evaluate(state: { substitute(text: string): string }): T {
    return this.type.parse(state.substitute(this.raw));
  }
}

/** Like TextType but never substituted (used by the eval command). */
export const RawTextType: OptionType<string> = {
  name: "EXPR",
  parse: (raw) => raw,
  noDeferred: true,
};

export const LengthType: OptionType<number> = {
  name: "LENGTH",
  parse(raw) {
    try {
      return convertLength(raw);
    } catch {
      throw new CliError(`'${raw}' is not a valid length`);
    }
  },
};

export const AngleType: OptionType<number> = {
  name: "ANGLE",
  parse(raw) {
    try {
      return convertAngle(raw);
    } catch {
      throw new CliError(`'${raw}' is not a valid angle`);
    }
  },
};

export const PageSizeType: OptionType<[number, number]> = {
  name: "PAGESIZE",
  parse(raw) {
    try {
      return convertPageSize(raw);
    } catch {
      throw new CliError(`'${raw}' is not a valid page size`);
    }
  },
};

export const IntegerType: OptionType<number> = {
  name: "INTEGER",
  parse(raw) {
    const value = Number(raw);
    if (!Number.isInteger(value)) throw new CliError(`'${raw}' is not a valid integer`);
    return value;
  },
};

export const FloatType: OptionType<number> = {
  name: "FLOAT",
  parse(raw) {
    const value = Number(raw);
    if (Number.isNaN(value)) throw new CliError(`'${raw}' is not a valid number`);
    return value;
  },
};

export function FloatRangeType(min: number, max: number, clamp = false): OptionType<number> {
  return {
    name: "FLOAT RANGE",
    parse(raw) {
      let value = Number(raw);
      if (Number.isNaN(value)) throw new CliError(`'${raw}' is not a valid number`);
      if (clamp) value = Math.min(max, Math.max(min, value));
      else if (value < min || value > max) {
        throw new CliError(`'${raw}' is not in the range [${min}, ${max}]`);
      }
      return value;
    },
  };
}

export function ChoiceType(choices: string[]): OptionType<string> {
  return {
    name: `[${choices.join("|")}]`,
    parse(raw) {
      if (!choices.includes(raw)) {
        throw new CliError(`'${raw}' is not one of ${choices.join(", ")}`);
      }
      return raw;
    },
  };
}

export const TextType: OptionType<string> = {
  name: "TEXT",
  parse: (raw) => raw,
};

export const PathType: OptionType<string> = {
  name: "PATH",
  parse: (raw) => raw,
};

/** Multiple-layer spec: 'all' or comma-separated layer IDs. */
export const LayerMultiType: OptionType<LayerMultiSpec> = {
  name: "LAYERS",
  parse(raw) {
    if (raw === "all") return "all";
    const ids = raw.split(",").map((part) => {
      const id = Number(part);
      if (!Number.isInteger(id) || id < 1) {
        throw new CliError(`'${raw}' is not a valid layer list (e.g. 1,2,3 or 'all')`);
      }
      return id;
    });
    return ids;
  },
};

/** Single-layer spec, optionally accepting 'new'. */
export function LayerSingleType(acceptNew: boolean): OptionType<LayerSingleSpec> {
  return {
    name: acceptNew ? "LAYER|new" : "LAYER",
    parse(raw) {
      if (acceptNew && raw === "new") return "new";
      const id = Number(raw);
      if (!Number.isInteger(id)) throw new CliError(`'${raw}' is not a valid layer ID`);
      return id;
    },
  };
}

/** Port of multiple_to_layer_ids: resolve a multi-layer spec to existing IDs. */
export function multipleToLayerIds(
  layers: LayerMultiSpec | null | undefined,
  document: Document
): number[] {
  if (layers === null || layers === undefined || layers === "all") {
    return [...document.ids()].sort((a, b) => a - b);
  }
  return [...layers].sort((a, b) => a - b).filter((lid) => document.exists(lid));
}

/** Port of single_to_layer_id: resolve a single-layer spec to a concrete ID. */
export function singleToLayerId(
  layer: LayerSingleSpec | null | undefined,
  document: Document,
  state: State,
  mustExist = false
): number {
  let lid: number;
  if (layer === "new" || (layer == null && state.targetLayerId === null)) {
    lid = document.freeId();
  } else if (layer == null) {
    lid = state.targetLayerId!;
  } else if (layer < 1) {
    throw new CliError(`layer ${layer} is invalid`);
  } else {
    lid = layer;
  }
  if (mustExist && !document.exists(lid)) {
    throw new CliError(`layer ${layer} does not exist`);
  }
  return lid;
}
