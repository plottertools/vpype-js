/** Metadata commands (port of vpype_cli/metadata.py). */

import { Color } from "../../color";
import { getPenConfig } from "../../config";
import {
  METADATA_FIELD_COLOR,
  METADATA_FIELD_NAME,
  METADATA_FIELD_PEN_WIDTH,
} from "../../metadata";
import type { Document } from "../../model/document";
import { convertLength } from "../../units";
import {
  ChoiceType,
  FloatRangeType,
  LayerMultiType,
  LengthType,
  multipleToLayerIds,
  TextType,
  type LayerMultiSpec,
} from "../option-types";
import { registerCommand, type OptionSpec } from "../registry";

const GLOBAL_OPTION: OptionSpec = {
  names: ["-g", "--global"],
  dest: "globalFlag",
  isFlag: true,
  help: "Global mode.",
};

const LAYER_OPTION: OptionSpec = {
  names: ["-l", "--layer"],
  dest: "layer",
  type: LayerMultiType,
  help: "Target layer(s).",
};

const STR_TO_TYPE: Record<string, (value: string) => unknown> = {
  str: (value) => value,
  int: (value) => Math.trunc(convertLength(value)),
  float: (value) => convertLength(value),
  color: (value) => new Color(value),
};

function checkScope(
  globalFlag: boolean,
  layer: LayerMultiSpec | undefined
): [boolean, LayerMultiSpec | undefined] {
  if (globalFlag && layer !== undefined) {
    console.warn(
      "incompatible `--global` and `--layer` options were provided, assuming `--global`"
    );
    return [true, undefined];
  }
  if (!globalFlag && layer === undefined) {
    console.warn("neither `--global` nor `--layer` options were provided, assuming `--layer all`");
    return [false, "all"];
  }
  return [globalFlag, layer];
}

function valueToStr(value: unknown): string {
  if (value === null || value === undefined) return "n/a";
  if (value instanceof Color) return `(color) ${value.asHex()}`;
  const typeName = typeof value === "number" ? (Number.isInteger(value) ? "int" : "float") : typeof value;
  return `(${typeName}) ${String(value)}`;
}

registerCommand({
  name: "propset",
  group: "Metadata",
  kind: "globalProcessor",
  help: "Set the value of a global or layer property.",
  args: [
    { name: "prop", type: TextType },
    { name: "value", type: TextType },
  ],
  options: [
    GLOBAL_OPTION,
    LAYER_OPTION,
    {
      names: ["-t", "--type"],
      dest: "propType",
      type: ChoiceType(Object.keys(STR_TO_TYPE)),
      default: "str",
      help: "Property type.",
    },
  ],
  execute: (opts, state) => {
    const [globalFlag, layer] = checkScope(
      opts.globalFlag as boolean,
      opts.layer as LayerMultiSpec | undefined
    );
    const value = STR_TO_TYPE[opts.propType as string](opts.value as string);
    if (globalFlag) {
      state.document.setProperty(opts.prop as string, value);
    } else {
      for (const lid of multipleToLayerIds(layer, state.document)) {
        state.document.layer(lid).setProperty(opts.prop as string, value);
      }
    }
  },
});

registerCommand({
  name: "proplist",
  group: "Metadata",
  kind: "globalProcessor",
  help: "Print a list of the existing global or layer properties and their values.",
  options: [GLOBAL_OPTION, LAYER_OPTION],
  execute: (opts, state) => {
    const [globalFlag, layer] = checkScope(
      opts.globalFlag as boolean,
      opts.layer as LayerMultiSpec | undefined
    );
    const document = state.document;
    if (globalFlag) {
      console.log(`listing ${document.metadata.size} global properties`);
      for (const prop of [...document.metadata.keys()].sort()) {
        console.log(`  ${prop}: ${valueToStr(document.property(prop))}`);
      }
    } else {
      for (const lid of multipleToLayerIds(layer, document)) {
        const lc = document.layer(lid);
        console.log(`listing ${lc.metadata.size} properties for layer ${lid}`);
        for (const prop of [...lc.metadata.keys()].sort()) {
          console.log(`  ${prop}: ${valueToStr(lc.property(prop))}`);
        }
      }
    }
  },
});

registerCommand({
  name: "propget",
  group: "Metadata",
  kind: "globalProcessor",
  help: "Print the value of a global or layer property.",
  args: [{ name: "prop", type: TextType }],
  options: [GLOBAL_OPTION, LAYER_OPTION],
  execute: (opts, state) => {
    const [globalFlag, layer] = checkScope(
      opts.globalFlag as boolean,
      opts.layer as LayerMultiSpec | undefined
    );
    const prop = opts.prop as string;
    if (globalFlag) {
      console.log(`global property ${prop}: ${valueToStr(state.document.property(prop))}`);
    } else {
      for (const lid of multipleToLayerIds(layer, state.document)) {
        console.log(
          `layer ${lid} property ${prop}: ${valueToStr(state.document.layer(lid).property(prop))}`
        );
      }
    }
  },
});

registerCommand({
  name: "propdel",
  group: "Metadata",
  kind: "globalProcessor",
  help: "Remove a global or layer property.",
  args: [{ name: "prop", type: TextType }],
  options: [GLOBAL_OPTION, LAYER_OPTION],
  execute: (opts, state) => {
    const [globalFlag, layer] = checkScope(
      opts.globalFlag as boolean,
      opts.layer as LayerMultiSpec | undefined
    );
    if (globalFlag) {
      state.document.setProperty(opts.prop as string, null);
    } else {
      for (const lid of multipleToLayerIds(layer, state.document)) {
        state.document.layer(lid).setProperty(opts.prop as string, null);
      }
    }
  },
});

registerCommand({
  name: "propclear",
  group: "Metadata",
  kind: "globalProcessor",
  help: "Remove all global or layer properties.",
  options: [GLOBAL_OPTION, LAYER_OPTION],
  execute: (opts, state) => {
    const [globalFlag, layer] = checkScope(
      opts.globalFlag as boolean,
      opts.layer as LayerMultiSpec | undefined
    );
    if (globalFlag) {
      state.document.clearMetadata();
    } else {
      for (const lid of multipleToLayerIds(layer, state.document)) {
        state.document.layer(lid).clearMetadata();
      }
    }
  },
});

registerCommand({
  name: "penwidth",
  group: "Metadata",
  kind: "layerProcessor",
  help: "Set the pen width for one or more layers.",
  args: [{ name: "penWidth", type: LengthType }],
  execute: (lines, opts) => {
    lines.setProperty(METADATA_FIELD_PEN_WIDTH, opts.penWidth as number);
    return lines;
  },
});

registerCommand({
  name: "color",
  group: "Metadata",
  kind: "layerProcessor",
  help: "Set the color for one or more layers.",
  args: [{ name: "color", type: TextType }],
  execute: (lines, opts) => {
    lines.setProperty(METADATA_FIELD_COLOR, new Color(opts.color as string));
    return lines;
  },
});

registerCommand({
  name: "alpha",
  group: "Metadata",
  kind: "layerProcessor",
  help: "Set the opacity of one or more layers.",
  args: [{ name: "alpha", type: FloatRangeType(0.0, 1.0, true) }],
  execute: (lines, opts) => {
    let color = lines.property(METADATA_FIELD_COLOR) as Color | null;
    if (color === null) color = new Color("black");
    lines.setProperty(
      METADATA_FIELD_COLOR,
      new Color(color.red, color.green, color.blue, Math.trunc((opts.alpha as number) * 255))
    );
    return lines;
  },
});

registerCommand({
  name: "name",
  group: "Metadata",
  kind: "layerProcessor",
  help: "Set the name for one or more layers.",
  args: [{ name: "name", type: TextType }],
  execute: (lines, opts) => {
    lines.setProperty(METADATA_FIELD_NAME, opts.name as string);
    return lines;
  },
});

/** Bundled pen configurations (vpype ships cmyk and rgb in its TOML config). */
const PEN_CONFIGS: Record<
  string,
  { layerId: number; name?: string; color?: string; penWidth?: string }[]
> = {
  cmyk: [
    { layerId: 1, name: "cyan", color: "cyan" },
    { layerId: 2, name: "magenta", color: "magenta" },
    { layerId: 3, name: "yellow", color: "yellow" },
    { layerId: 4, name: "black", color: "black" },
  ],
  rgb: [
    { layerId: 1, name: "red", color: "red" },
    { layerId: 2, name: "green", color: "green" },
    { layerId: 3, name: "blue", color: "blue" },
  ],
};

function applyPenConfig(document: Document, configName: string): void {
  // user-supplied configs (via --config) take precedence over the built-ins
  const userConfig = getPenConfig(configName);
  const config: { layerId: number; name?: string; color?: string; penWidth?: string }[] | null =
    userConfig
      ? userConfig.layers.map((l) => ({
          layerId: l.layer_id,
          name: l.name,
          color: l.color,
          penWidth: l.pen_width,
        }))
      : (PEN_CONFIGS[configName] ?? null);
  if (!config) {
    console.error(
      `pens: pen configuration '${configName}' not found, no pen configuration applied`
    );
    return;
  }
  for (const layerData of config) {
    document.add([], layerData.layerId);
    const layer = document.layer(layerData.layerId);
    if (layerData.name !== undefined) layer.setProperty(METADATA_FIELD_NAME, layerData.name);
    if (layerData.color !== undefined) {
      layer.setProperty(METADATA_FIELD_COLOR, new Color(layerData.color));
    }
    if (layerData.penWidth !== undefined) {
      layer.setProperty(METADATA_FIELD_PEN_WIDTH, convertLength(layerData.penWidth));
    }
  }
}

registerCommand({
  name: "pens",
  group: "Metadata",
  kind: "globalProcessor",
  help: `Apply a pen configuration (available: ${Object.keys(PEN_CONFIGS).join(", ")}).`,
  args: [{ name: "penConfig", type: TextType }],
  execute: (opts, state) => {
    applyPenConfig(state.document, opts.penConfig as string);
  },
});
