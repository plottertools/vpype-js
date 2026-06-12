/**
 * Plotter/paper configuration system (port of vpype/config.py). Bundled
 * device data lives in src/data/hpgl-devices.ts; user configs (TOML-shaped
 * plain objects) can be merged in with loadConfig().
 */

import { BUNDLED_HPGL_DEVICES } from "./data/hpgl-devices";
import type { PageSize } from "./types";
import { convertLength } from "./units";

export interface PaperConfig {
  name: string;
  /** Paper size in px, or null for flexible paper (uses document page size). */
  paperSize: PageSize | null;
  paperOrientation: "portrait" | "landscape" | null;
  /** Plotter coordinate limits. */
  xRange: [number, number] | null;
  yRange: [number, number] | null;
  yAxisUp: boolean;
  /** Origin offset from the page corner, in px. */
  originLocation: [number, number];
  originLocationReference: "topleft" | "botleft";
  info: string;
  rotate180: boolean;
  setPs: number | null;
  finalPuParams: string | null;
  akaNames: string[];
}

export interface PlotterConfig {
  name: string;
  /** Physical size of a plotter unit, in px. */
  plotterUnitLength: number;
  penCount: number;
  info: string;
  paperConfigs: PaperConfig[];
}

/** JSON shape of generated/bundled device data (snake_case, like the TOML). */
export interface DeviceConfigData {
  name: string;
  plotter_unit_length: number | string;
  pen_count: number;
  info?: string;
  papers: {
    name: string;
    paper_size?: [number | string, number | string] | null;
    paper_orientation?: string | null;
    x_range?: [number, number] | null;
    y_range?: [number, number] | null;
    y_axis_up: boolean;
    origin_location: [number | string, number | string];
    origin_location_reference?: string | null;
    info?: string;
    rotate_180?: boolean;
    set_ps?: number | null;
    final_pu_params?: string | null;
    aka_names?: string[];
  }[];
}

function toLength(value: number | string): number {
  return typeof value === "number" ? value : convertLength(value);
}

function paperFromData(data: DeviceConfigData["papers"][number]): PaperConfig {
  return {
    name: data.name,
    paperSize: data.paper_size
      ? [toLength(data.paper_size[0]), toLength(data.paper_size[1])]
      : null,
    paperOrientation: (data.paper_orientation as PaperConfig["paperOrientation"]) ?? null,
    xRange: data.x_range ?? null,
    yRange: data.y_range ?? null,
    yAxisUp: data.y_axis_up,
    originLocation: [toLength(data.origin_location[0]), toLength(data.origin_location[1])],
    originLocationReference:
      (data.origin_location_reference as PaperConfig["originLocationReference"]) ?? "topleft",
    info: data.info ?? "",
    rotate180: data.rotate_180 ?? false,
    setPs: data.set_ps ?? null,
    finalPuParams: data.final_pu_params ?? null,
    akaNames: data.aka_names ?? [],
  };
}

function plotterFromData(name: string, data: DeviceConfigData): PlotterConfig {
  return {
    name,
    plotterUnitLength: toLength(data.plotter_unit_length),
    penCount: data.pen_count,
    info: data.info ?? "",
    paperConfigs: data.papers.map(paperFromData),
  };
}

/** TOML-shaped config document (subset vpype-js understands). */
export interface ConfigDocument {
  device?: Record<
    string,
    {
      name?: string;
      plotter_unit_length: number | string;
      pen_count: number;
      info?: string;
      paper: DeviceConfigData["papers"];
    }
  >;
  pen_config?: Record<
    string,
    { layers: { layer_id: number; name?: string; color?: string; pen_width?: string }[] }
  >;
  command?: Record<string, Record<string, unknown>>;
}

interface ConfigStore {
  devices: Record<string, PlotterConfig>;
  penConfigs: NonNullable<ConfigDocument["pen_config"]>;
  command: Record<string, Record<string, unknown>>;
}

const store: ConfigStore = {
  devices: Object.fromEntries(
    Object.entries(BUNDLED_HPGL_DEVICES).map(([name, data]) => [
      name,
      plotterFromData(name, data),
    ])
  ),
  penConfigs: {},
  command: {},
};

/**
 * Merge a TOML-shaped config object into the store (port of ConfigManager's
 * merge: scalars overwrite, device paper lists extend existing devices).
 */
export function loadConfig(config: ConfigDocument): void {
  if (config.device) {
    for (const [name, deviceData] of Object.entries(config.device)) {
      const incoming = plotterFromData(name, {
        name,
        plotter_unit_length: deviceData.plotter_unit_length,
        pen_count: deviceData.pen_count,
        info: deviceData.info,
        papers: deviceData.paper,
      });
      const existing = store.devices[name];
      if (existing) {
        // list-of-tables extend
        incoming.paperConfigs = [...existing.paperConfigs, ...incoming.paperConfigs];
      }
      store.devices[name] = incoming;
    }
  }
  if (config.pen_config) Object.assign(store.penConfigs, config.pen_config);
  if (config.command) {
    for (const [name, value] of Object.entries(config.command)) {
      store.command[name] = { ...store.command[name], ...value };
    }
  }
}

export function getPlotterList(): string[] {
  return Object.keys(store.devices);
}

/** Look up a plotter config; null device uses the configured default. */
export function getPlotterConfig(device: string | null | undefined): PlotterConfig | null {
  let name = device ?? null;
  if (name === null) {
    const writeConfig = store.command.write;
    const fallback = writeConfig?.default_hpgl_device;
    if (typeof fallback === "string") name = fallback;
  }
  if (name === null) return null;
  return store.devices[name] ?? null;
}

export function getPenConfig(name: string): ConfigStore["penConfigs"][string] | null {
  return store.penConfigs[name] ?? null;
}

/** Find a paper config by name (including aka_names). */
export function paperConfig(plotter: PlotterConfig, paper: string): PaperConfig | null {
  return (
    plotter.paperConfigs.find((pc) => pc.name === paper || pc.akaNames.includes(paper)) ?? null
  );
}

/** Port of math.isclose with default tolerances. */
function isClose(a: number, b: number, relTol = 1e-9, absTol = 0.0): boolean {
  return Math.abs(a - b) <= Math.max(relTol * Math.max(Math.abs(a), Math.abs(b)), absTol);
}

/** Find a paper config matching a page size (either orientation). */
export function paperConfigFromSize(
  plotter: PlotterConfig,
  pageSize: PageSize | null | undefined
): PaperConfig | null {
  if (!pageSize) return null;
  for (const pc of plotter.paperConfigs) {
    if (!pc.paperSize) continue;
    const [w, h] = pc.paperSize;
    if (
      (isClose(pageSize[0], w) && isClose(pageSize[1], h)) ||
      (isClose(pageSize[0], h) && isClose(pageSize[1], w))
    ) {
      return pc;
    }
  }
  return null;
}
