/** Debug commands: stat, dbsample, dbdump (port of vpype_cli/debug.py). */

import { Color } from "../../color";
import { linePoints } from "../../types";
import { registerCommand } from "../registry";

// dbsample accumulates document snapshots; dbdump prints and clears them
let debugData: Record<string, unknown>[] = [];

registerCommand({
  name: "dbsample",
  group: "Debug",
  kind: "globalProcessor",
  hidden: true,
  help: "Sample statistics on the current geometries (JSON, used for testing).",
  execute: (_opts, state) => {
    const document = state.document;
    const data: Record<string, unknown> = {};
    if (document.isEmpty()) {
      data.count = 0;
    } else {
      let count = 0;
      for (const layer of document.layers.values()) count += layer.count;
      data.count = count;
      data.layer_count = document.count();
      data.length = document.length();
      data.pen_up_length = document.penUpLength();
      data.bounds = document.bounds();
      const layers: Record<string, number[][][]> = {};
      for (const [layerId, layer] of document.layers) {
        layers[String(layerId)] = layer.lines.map((line) => linePoints(line));
      }
      data.layers = layers;
    }
    debugData.push(data);
  },
});

registerCommand({
  name: "dbdump",
  group: "Debug",
  kind: "globalProcessor",
  hidden: true,
  help: "Dump sampled statistics as JSON.",
  execute: () => {
    console.log(JSON.stringify(debugData));
    debugData = [];
  },
});

function reprValue(value: unknown): string {
  if (value instanceof Color) {
    return `Color(red=${value.red}, green=${value.green}, blue=${value.blue}, alpha=${value.alpha})`;
  }
  if (typeof value === "string") return `'${value}'`;
  if (Array.isArray(value)) return `(${value.join(", ")})`;
  if (value instanceof Set) return `{${[...value].map((v) => `'${v}'`).join(", ")}}`;
  return String(value);
}

registerCommand({
  name: "stat",
  group: "Debug",
  kind: "globalProcessor",
  help: "Print human-readable statistics on the current geometries.",
  execute: (_opts, state) => {
    const document = state.document;
    const print = console.log;

    print("========= Stats ========= ");
    const ps = document.pageSize;
    print(`Current page size: ${ps ? `(${ps[0]}, ${ps[1]})` : "None"}`);
    let lengthTot = 0.0;
    let penUpLengthTot = 0.0;
    const layerIds = [...document.layers.keys()].sort((a, b) => a - b);
    for (const layerId of layerIds) {
      const layer = document.layer(layerId);
      const length = layer.length();
      const [penUpLength, penUpMean, penUpMedian] = layer.penUpLength();
      lengthTot += length;
      penUpLengthTot += penUpLength;
      print(`Layer ${layerId}`);
      print(`  Length: ${length}`);
      print(`  Pen-up length: ${penUpLength}`);
      print(`  Total length: ${length + penUpLength}`);
      print(`  Mean pen-up length: ${penUpMean}`);
      print(`  Median pen-up length: ${penUpMedian}`);
      print(`  Path count: ${layer.count}`);
      print(`  Segment count: ${layer.segmentCount()}`);
      print(
        `  Mean segment length: ${
          layer.segmentCount() ? length / layer.segmentCount() : "n/a"
        }`
      );
      const b = layer.bounds();
      print(`  Bounds: ${b ? `(${b.join(", ")})` : "None"}`);
      print("  Properties:");
      for (const [key, value] of layer.metadata) {
        print(`    ${key}: ${reprValue(value)}`);
      }
    }
    print("Totals");
    print(`  Layer count: ${document.count()}`);
    print(`  Length: ${lengthTot}`);
    print(`  Pen-up length: ${penUpLengthTot}`);
    print(`  Total length: ${lengthTot + penUpLengthTot}`);
    let pathCount = 0;
    for (const layer of document.layers.values()) pathCount += layer.count;
    print(`  Path count: ${pathCount}`);
    print(`  Segment count: ${document.segmentCount()}`);
    print(
      `  Mean segment length: ${
        document.segmentCount() ? lengthTot / document.segmentCount() : "n/a"
      }`
    );
    const b = document.bounds();
    print(`  Bounds: ${b ? `(${b.join(", ")})` : "None"}`);
    print("  Global properties:");
    for (const [key, value] of document.metadata) {
      print(`    ${key}: ${reprValue(value)}`);
    }
    print("========================= ");
  },
});
