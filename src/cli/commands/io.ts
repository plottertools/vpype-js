/** read and write commands (ports of vpype_cli/read.py and write.py). */

import { getPlotterConfig, paperConfigFromSize } from "../../config";
import { writeHpgl } from "../../hpgl";
import { readMultilayerSvg, readSvg, readSvgByAttributes } from "../../svg/reader";
import { writeSvg, type ColorMode } from "../../svg/writer";
import { convertPageSize } from "../../units";
import {
  ChoiceType,
  CliError,
  IntegerType,
  LayerSingleType,
  LengthType,
  PageSizeType,
  PathType,
  singleToLayerId,
  TextType,
  type LayerSingleSpec,
} from "../option-types";
import { registerCommand } from "../registry";

/**
 * Lazily import node:fs through a non-literal specifier so browser bundlers
 * (esbuild/vite/webpack) leave the import as-is instead of trying to resolve
 * it; in a browser, read/write with file paths fails at runtime with a clear
 * error while file-free pipelines keep working.
 */
async function nodeFs(): Promise<typeof import("node:fs")> {
  if (typeof process === "undefined" || !process.versions?.node) {
    throw new CliError("read/write with file paths requires Node.js (not available in browsers)");
  }
  const specifier = "node:fs";
  return import(/* @vite-ignore */ /* webpackIgnore: true */ specifier);
}

async function readInput(file: string): Promise<string> {
  const fs = await nodeFs();
  if (file === "-") {
    return fs.readFileSync(0, "utf-8"); // stdin
  }
  return fs.readFileSync(file, "utf-8");
}

registerCommand({
  name: "read",
  group: "Input",
  kind: "globalProcessor",
  help: "Extract geometries from an SVG file (FILE may be a path or - for stdin).",
  args: [{ name: "file", type: PathType }],
  options: [
    {
      names: ["-m", "--single-layer"],
      dest: "singleLayer",
      isFlag: true,
      help: "Single layer mode.",
    },
    {
      names: ["-l", "--layer"],
      dest: "layer",
      type: LayerSingleType(true),
      help: "Target layer or 'new' (single layer mode only).",
    },
    {
      names: ["-a", "--attr"],
      dest: "attr",
      type: TextType,
      multiple: true,
      help: "Attribute by which geometries should be grouped.",
    },
    {
      names: ["-q", "--quantization"],
      dest: "quantization",
      type: LengthType,
      default: LengthType.parse("0.1mm"),
      help: "Maximum length of segments approximating curved elements (default: 0.1mm).",
    },
    {
      names: ["--no-fail"],
      dest: "noFail",
      isFlag: true,
      help: "Do not fail if the target file doesn't exist.",
    },
    {
      names: ["-s", "--simplify"],
      dest: "simplify",
      isFlag: true,
      help: "Apply simplification algorithm to curved elements.",
    },
    {
      names: ["-p", "--parallel"],
      dest: "parallel",
      isFlag: true,
      help: "Accepted for vpype compatibility (no effect).",
    },
    {
      names: ["-c", "--no-crop"],
      dest: "noCrop",
      isFlag: true,
      help: "Do not crop the geometries to the SVG boundaries.",
    },
    {
      names: ["-ds", "--display-size"],
      dest: "displaySize",
      type: PageSizeType,
      help: "Display size for SVGs with percent or missing width/height.",
    },
    {
      names: ["-dl", "--display-landscape"],
      dest: "displayLandscape",
      isFlag: true,
      help: "Use landscape orientation for display size.",
    },
  ],
  execute: async (opts, state) => {
    const file = opts.file as string;
    let defaultWidth: number | undefined;
    let defaultHeight: number | undefined;
    const displaySize = opts.displaySize as [number, number] | undefined;
    if (displaySize) {
      [defaultWidth, defaultHeight] = displaySize;
      if ((opts.displayLandscape as boolean) && defaultWidth < defaultHeight) {
        [defaultWidth, defaultHeight] = [defaultHeight, defaultWidth];
      }
    }

    let svgString: string;
    try {
      svgString = await readInput(file);
    } catch {
      if (opts.noFail as boolean) return;
      throw new CliError(`file '${file}' does not exist`);
    }

    let singleLayer = opts.singleLayer as boolean;
    const layer = opts.layer as LayerSingleSpec | undefined;
    if (layer !== undefined && !singleLayer) singleLayer = true;

    const attr = (opts.attr as string[] | undefined) ?? [];
    const readOptions = {
      crop: !(opts.noCrop as boolean),
      simplify: opts.simplify as boolean,
      defaultWidth,
      defaultHeight,
    };

    if (singleLayer) {
      if (attr.length > 0) console.warn("read: `--attr` is ignored in single-layer mode");
      const { lines, width, height } = readSvg(
        svgString,
        opts.quantization as number,
        readOptions
      );
      if (file !== "-") lines.setProperty("vp_source", file);
      state.document.add(lines, singleToLayerId(layer, state.document, state), true);
      state.document.extendPageSize([width, height]);
      if (file !== "-") {
        const sources = new Set(state.document.sources);
        sources.add(file);
        state.document.sources = sources;
      }
    } else {
      const doc =
        attr.length === 0
          ? readMultilayerSvg(svgString, opts.quantization as number, readOptions)
          : readSvgByAttributes(
              svgString,
              attr,
              opts.quantization as number,
              readOptions
            );
      if (file !== "-") doc.addToSources(file);
      state.document.extend(doc);
    }
  },
});

registerCommand({
  name: "write",
  group: "Output",
  kind: "globalProcessor",
  help: "Save geometries to an SVG file (OUTPUT may be a path or - for stdout).",
  args: [{ name: "output", type: PathType }],
  options: [
    {
      names: ["-f", "--format"],
      dest: "format",
      type: ChoiceType(["svg", "hpgl"]),
      help: "Output format (inferred from the file extension by default).",
    },
    {
      names: ["-p", "--page-size"],
      dest: "pageSize",
      type: TextType,
      help: "Page size (e.g. a4, letter, 10x15cm); for HPGL, the paper name.",
    },
    {
      names: ["-l", "--landscape"],
      dest: "landscape",
      isFlag: true,
      help: "Use landscape orientation instead of portrait.",
    },
    {
      names: ["-d", "--device"],
      dest: "device",
      type: TextType,
      help: "[HPGL only] Plotter device name.",
    },
    {
      names: ["-a", "--absolute"],
      dest: "absolute",
      isFlag: true,
      help: "[HPGL only] Use absolute coordinates instead of relative.",
    },
    {
      names: ["-vs", "--velocity"],
      dest: "velocity",
      type: IntegerType,
      help: "[HPGL only] Emit a VS command with the provided value.",
    },
    {
      names: ["-q", "--quiet"],
      dest: "quiet",
      isFlag: true,
      help: "[HPGL only] Do not print the plotter/paper info strings.",
    },
    {
      names: ["-c", "--center"],
      dest: "center",
      isFlag: true,
      help: "Center the geometries on the page.",
    },
    {
      names: ["--layer-label"],
      dest: "layerLabel",
      type: TextType,
      help: "Layer label format (%d is replaced by the layer ID).",
    },
    {
      names: ["-pu", "--pen-up"],
      dest: "penUp",
      isFlag: true,
      help: "Generate pen-up trajectories.",
    },
    {
      names: ["--color-mode"],
      dest: "colorMode",
      type: ChoiceType(["default", "none", "layer", "path"]),
      default: "default",
      help: "Color mode for layer export (default: default).",
    },
    {
      names: ["-r", "--restore-attribs"],
      dest: "restoreAttribs",
      isFlag: true,
      help: "Restore SVG attributes extracted by the read command.",
    },
    {
      names: ["-D", "--dont-set-date"],
      dest: "dontSetDate",
      isFlag: true,
      help: "Do not add the current date and time to the SVG metadata.",
    },
  ],
  execute: async (opts, state) => {
    const output = opts.output as string;
    const document = state.document;

    if (document.isEmpty()) {
      console.warn("no geometry to save, no file created");
      return;
    }

    // infer format from the file extension unless --format is given
    let fileFormat = opts.format as string | undefined;
    if (fileFormat === undefined) {
      const dot = output.lastIndexOf(".");
      fileFormat = dot >= 0 ? output.slice(dot + 1).toLowerCase() : "";
    }

    let content: string;
    if (fileFormat === "svg") {
      let pageSizePx: [number, number] | undefined;
      const pageSizeStr = opts.pageSize as string | undefined;
      if (pageSizeStr) {
        pageSizePx = convertPageSize(pageSizeStr);
        // Python's write flips unconditionally with --landscape
        if (opts.landscape as boolean) pageSizePx = [pageSizePx[1], pageSizePx[0]];
      }

      content = writeSvg(document, {
        pageSize: pageSizePx,
        center: opts.center as boolean,
        sourceString: state.commandLine ? `vpype-js ${state.commandLine}` : "",
        layerLabelFormat: opts.layerLabel as string | undefined,
        showPenUp: opts.penUp as boolean,
        colorMode: opts.colorMode as ColorMode,
        useSvgMetadata: opts.restoreAttribs as boolean,
        setDate: !(opts.dontSetDate as boolean),
      });
    } else if (fileFormat === "hpgl") {
      let pageSize = opts.pageSize as string | undefined;
      let landscape = opts.landscape as boolean;
      if (!pageSize) {
        // infer the paper from the current page size
        const plotter = getPlotterConfig((opts.device as string | undefined) ?? null);
        const paper = plotter ? paperConfigFromSize(plotter, document.pageSize) : null;
        if (paper && document.pageSize) {
          pageSize = paper.name;
          landscape = document.pageSize[0] > document.pageSize[1];
        } else {
          console.error(
            "write: the plotter page size could not be inferred from the current page " +
              "size (use the `--page-size SIZE` option)"
          );
          return;
        }
      }

      const { hpgl, info } = writeHpgl(document, {
        pageSize,
        landscape,
        center: opts.center as boolean,
        device: (opts.device as string | undefined) ?? null,
        velocity: (opts.velocity as number | undefined) ?? null,
        absolute: opts.absolute as boolean,
      });
      if (!(opts.quiet as boolean)) {
        for (const line of info) console.error(line);
      }
      content = hpgl;
    } else {
      console.warn(
        `write: format could not be inferred or format unknown '${fileFormat}', ` +
          "no file created (use the `--format` option)"
      );
      return;
    }

    if (output === "-") {
      process.stdout.write(content);
    } else {
      const fs = await nodeFs();
      fs.writeFileSync(output, content);
    }
  },
});
