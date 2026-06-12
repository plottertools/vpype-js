/** HPGL output (port of vpype's write_hpgl, vpype/io.py:849-1015). */

import {
  getPlotterConfig,
  paperConfig as lookupPaperConfig,
  type PaperConfig,
  type PlotterConfig,
} from "./config";
import type { Document } from "./model/document";
import type { PageSize } from "./types";

export interface WriteHpglOptions {
  /** Paper size name (must exist in the device's config). */
  pageSize: string;
  /** Geometry is in landscape orientation. */
  landscape?: boolean;
  /** Center geometries on the paper. */
  center?: boolean;
  /** Plotter device name (default device used when omitted). */
  device?: string | null;
  /** If provided, a VS command is emitted with this value. */
  velocity?: number | null;
  /** Use only absolute coordinates (default: relative). */
  absolute?: boolean;
}

/** Python-compatible rounding (round half to even). */
function roundHalfEven(v: number): number {
  if (Math.abs(v % 1) === 0.5) return 2 * Math.round(v / 2);
  return Math.round(v);
}

function pointToStr(x: number, y: number): string {
  return `${roundHalfEven(x)},${roundHalfEven(y)}`;
}

function getHpglConfig(
  device: string | null | undefined,
  pageSize: string
): { plotter: PlotterConfig; paper: PaperConfig } {
  const plotter = getPlotterConfig(device ?? null);
  if (!plotter) {
    throw new Error(`no configuration available for plotter '${device ?? "(default)"}'`);
  }
  const paper = lookupPaperConfig(plotter, pageSize);
  if (!paper) {
    throw new Error(
      `no configuration available for paper size '${pageSize}' with plotter '${plotter.name}'`
    );
  }
  return { plotter, paper };
}

/** Deep-copy a document's geometry so the HPGL transforms don't mutate the caller's data. */
function deepCopy(document: Document): Document {
  const doc = document.clone(true);
  for (const [layerId, layer] of document.layers) {
    const dest = doc.layers.get(layerId)!;
    for (const line of layer) dest.append(line.slice());
  }
  return doc;
}

/**
 * Generate HPGL for a document. Returns the HPGL string plus the plotter and
 * paper info strings (which vpype prints to stderr unless --quiet).
 */
export function writeHpgl(
  document: Document,
  options: WriteHpglOptions
): { hpgl: string; info: string[] } {
  // empty HPGL is acceptable: there are no geometries to plot
  if (document.isEmpty()) return { hpgl: "", info: [] };

  const { plotter, paper } = getHpglConfig(options.device, options.pageSize);
  const info: string[] = [];
  if (plotter.info) info.push(plotter.info);
  if (paper.info) info.push(paper.info);

  // flex paper: use the document's page size
  let paperSize: PageSize;
  if (paper.paperSize) {
    paperSize = [...paper.paperSize];
  } else {
    if (!document.pageSize) {
      throw new Error("paper size must be set using `read`, `pagesize`, or `layout` command");
    }
    paperSize = [...document.pageSize];
  }

  // ensure paper orientation is correct
  if (
    paper.paperOrientation !== null &&
    ((paper.paperOrientation === "portrait" && paperSize[0] > paperSize[1]) ||
      (paper.paperOrientation === "landscape" && paperSize[0] < paperSize[1]))
  ) {
    paperSize = [paperSize[1], paperSize[0]];
  }

  // origin location
  let [originX, originY] = paper.originLocation;
  if (paper.originLocationReference === "botleft") {
    originY = paperSize[1] - originY;
  } else if (paper.originLocationReference !== "topleft") {
    throw new Error(
      `incorrect value for origin_location_reference: ${paper.originLocationReference}`
    );
  }

  const coordsLandscape = paperSize[0] > paperSize[1];

  // document preprocessing on a deep copy
  const doc = deepCopy(document);

  if ((options.landscape ?? false) !== coordsLandscape) {
    doc.rotate(-Math.PI / 2);
    doc.translate(0, paperSize[1]);
  }

  if (paper.rotate180) {
    doc.scale(-1, -1);
    doc.translate(paperSize[0], paperSize[1]);
  }

  if (options.center) {
    const bounds = doc.bounds();
    if (bounds !== null) {
      doc.translate(
        (paperSize[0] - (bounds[2] - bounds[0])) / 2.0 - bounds[0],
        (paperSize[1] - (bounds[3] - bounds[1])) / 2.0 - bounds[1]
      );
    }
  }

  doc.translate(-originX, -originY);
  const unitPerPixel = 1 / plotter.plotterUnitLength;
  doc.scale(unitPerPixel, paper.yAxisUp ? -unitPerPixel : unitPerPixel);
  if (paper.xRange !== null && paper.yRange !== null) {
    doc.crop(paper.xRange[0], paper.yRange[0], paper.xRange[1], paper.yRange[1]);
  }

  // output HPGL
  const absolute = options.absolute ?? false;
  let out = "IN;DF;";
  if (options.velocity !== null && options.velocity !== undefined) {
    out += `VS${Math.trunc(options.velocity)};`;
  }
  if (paper.setPs !== null) {
    out += `PS${Math.trunc(paper.setPs)};`;
  }

  let firstLayer = true;
  let lastPoint: [number, number] | null = null;
  const layerIds = [...doc.layers.keys()].sort((a, b) => a - b);
  for (const layerId of layerIds) {
    const penId = 1 + ((layerId - 1) % plotter.penCount);

    // as per vpype#310, a single PU; is emitted between layers
    if (!firstLayer) out += "PU;";
    else firstLayer = false;
    out += `SP${penId};`;

    for (const line of doc.layers.get(layerId)!) {
      const n = line.length / 2;
      if (n < 2) continue;

      if (absolute) {
        const points: string[] = [];
        for (let i = 1; i < n; i++) points.push(pointToStr(line[2 * i], line[2 * i + 1]));
        out += `PU${pointToStr(line[0], line[1])};PD${points.join(",")};`;
      } else {
        // snap points to the HPGL grid to avoid aliasing in the diffs
        const snapped = new Float64Array(line.length);
        for (let i = 0; i < line.length; i++) snapped[i] = roundHalfEven(line[i]);

        if (lastPoint === null) {
          out += `PU${pointToStr(snapped[0], snapped[1])};PR;`;
        } else {
          out += `PU${pointToStr(snapped[0] - lastPoint[0], snapped[1] - lastPoint[1])};`;
        }

        const diffs: string[] = [];
        for (let i = 1; i < n; i++) {
          diffs.push(
            pointToStr(
              snapped[2 * i] - snapped[2 * i - 2],
              snapped[2 * i + 1] - snapped[2 * i - 1]
            )
          );
        }
        out += `PD${diffs.join(",")};`;
        lastPoint = [snapped[2 * n - 2], snapped[2 * n - 1]];
      }
    }
  }

  if (!absolute) out += "PA;";
  out += `PU${paper.finalPuParams ?? ""};`;
  out += "SP0;IN;\n";

  return { hpgl: out, info };
}
