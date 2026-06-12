/** Block processors: begin/end, grid, repeat, forfile, forlayer (port of vpype_cli/blocks.py). */

import {
  METADATA_FIELD_COLOR,
  METADATA_FIELD_NAME,
  METADATA_FIELD_PEN_WIDTH,
} from "../../metadata";
import type { Metadata } from "../../model/properties";
import { IntegerType, LengthType, TextType } from "../option-types";
import { registerCommand } from "../registry";
import { executeParsed } from "../runner";

registerCommand({
  name: "begin",
  group: "Block processors",
  kind: "blockControl",
  help: "Mark the start of a block (optional: block commands implicitly start one).",
});

registerCommand({
  name: "end",
  group: "Block processors",
  kind: "blockControl",
  help: "Mark the end of a block.",
});

registerCommand({
  name: "repeat",
  group: "Block processors",
  kind: "blockProcessor",
  help: "Repeat the enclosed commands N times (variables: _n, _i).",
  args: [{ name: "number", type: IntegerType }],
  executeBlock: async (opts, state, children) => {
    const number = opts.number as number;
    const origDoc = state.document;
    for (let i = 0; i < number; i++) {
      state.document = origDoc.clone(true);
      await state.withExpressionVariables({ _n: number, _i: i }, async () => {
        await executeParsed(children, state);
      });
      origDoc.extend(state.document);
    }
    state.document = origDoc;
  },
});

registerCommand({
  name: "grid",
  group: "Block processors",
  kind: "blockProcessor",
  help: "Create a NX by NY grid of geometry (variables: _nx, _ny, _n, _x, _y, _i). Note: NX NY are required (vpype's default `2 2` is not supported).",
  args: [{ name: "number", type: IntegerType, nargs: 2 }],
  options: [
    {
      names: ["-o", "--offset"],
      dest: "offset",
      type: LengthType,
      nargs: 2,
      default: [LengthType.parse("10mm"), LengthType.parse("10mm")],
      help: "Offset between columns and rows (default: 10mm 10mm).",
    },
    {
      names: ["-k", "--keep-page-size"],
      dest: "keepPageSize",
      isFlag: true,
      help: "Do not change the page size.",
    },
  ],
  executeBlock: async (opts, state, children) => {
    const [nx, ny] = opts.number as [number, number];
    const [ox, oy] = opts.offset as [number, number];
    const origDoc = state.document;

    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        state.document = origDoc.clone(true);
        const variables = {
          _nx: nx,
          _ny: ny,
          _n: nx * ny,
          _x: i,
          _y: j,
          _i: i + j * nx,
        };
        await state.withExpressionVariables(variables, async () => {
          await executeParsed(children, state);
        });
        state.document.translate(ox * i, oy * j);
        origDoc.extend(state.document);
      }
    }

    state.document = origDoc;

    if (nx > 0 && ny > 0 && !(opts.keepPageSize as boolean)) {
      state.document.pageSize = [nx * ox, ny * oy];
    }
  },
});

registerCommand({
  name: "forfile",
  group: "Block processors",
  kind: "blockProcessor",
  help: "Iterate over a file list (variables: _path, _name, _parent, _ext, _stem, _i, _n).",
  args: [{ name: "files", type: TextType }],
  executeBlock: async (opts, state, children) => {
    // Node-only: glob helpers live next to the other node expression symbols
    const { ensureNodeModules, globFiles } = await import("../node-symbols");
    const { path: pathMod } = await ensureNodeModules();

    const fileList = (await globFiles(opts.files as string)).sort((a, b) =>
      pathMod.basename(a) < pathMod.basename(b)
        ? -1
        : pathMod.basename(a) > pathMod.basename(b)
          ? 1
          : 0
    );
    const origDoc = state.document;

    for (let i = 0; i < fileList.length; i++) {
      state.document = origDoc.clone(true);
      const file = fileList[i];
      const ext = pathMod.extname(file);
      const variables = {
        _path: file,
        _name: pathMod.basename(file),
        _parent: pathMod.dirname(file),
        _ext: ext,
        _stem: pathMod.basename(file, ext),
        _i: i,
        // Python vpype has a bug here (uses the pattern string's length);
        // we report the actual file count
        _n: fileList.length,
      };
      await state.withExpressionVariables(variables, async () => {
        await executeParsed(children, state);
      });
      origDoc.extend(state.document);
    }

    state.document = origDoc;
  },
});

/** Attribute/item proxy over a layer's metadata (port of _MetadataProxy). */
function makeMetadataProxy(metadata: Metadata): Record<string, unknown> {
  return new Proxy(
    {},
    {
      get(_target, key) {
        if (typeof key !== "string") return undefined;
        if (key === "toString") return () => "[MetadataProxy]";
        if (!metadata.has(key)) throw new Error(`property '${key}' not found`);
        return metadata.get(key);
      },
      set(_target, key, value) {
        if (typeof key !== "string") return false;
        metadata.set(key, value);
        return true;
      },
      has() {
        return true;
      },
    }
  );
}

registerCommand({
  name: "forlayer",
  group: "Block processors",
  kind: "blockProcessor",
  help: "Iterate over each layer (variables: _lid, _name, _color, _pen_width, _prop, _i, _n).",
  executeBlock: async (_opts, state, children) => {
    const origDoc = state.document;
    const newDoc = origDoc.clone();

    const lids = [...origDoc.layers.keys()];
    for (let i = 0; i < lids.length; i++) {
      const lid = lids[i];
      state.document = origDoc.clone();
      state.document.add(origDoc.pop(lid), lid, true);

      const layer = state.document.layer(lid);
      const variables = {
        _lid: lid,
        _i: i,
        _n: lids.length,
        _name: layer.property(METADATA_FIELD_NAME) ?? "",
        _color: layer.property(METADATA_FIELD_COLOR),
        _pen_width: layer.property(METADATA_FIELD_PEN_WIDTH),
        _prop: makeMetadataProxy(layer.metadata),
      };
      await state.withExpressionVariables(variables, async () => {
        await executeParsed(children, state);
      });
      newDoc.extend(state.document);
    }

    state.document = newDoc;
  },
});
