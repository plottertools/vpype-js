/**
 * Parity tests: run each pipeline through vpype-js and compare against the
 * checked-in Python vpype baselines (regenerate with `npm run parity:baselines`).
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import "../../src/cli/commands/index";
import { execute } from "../../src/cli/runner";
import { setSeed } from "../../src/rng";
import type { Document } from "../../src/model/document";
import { linePoints } from "../../src/types";
import { PARITY_CASES } from "./cases";

const ROOT = join(__dirname, "..", "..");
const BASELINE_DIR = join(__dirname, "baselines");

interface Sample {
  count: number;
  layer_count?: number;
  length?: number;
  pen_up_length?: number;
  bounds?: [number, number, number, number];
  layers?: Record<string, number[][][]>;
}

function computeSample(doc: Document): Sample {
  if (doc.isEmpty()) return { count: 0 };
  let count = 0;
  for (const layer of doc.layers.values()) count += layer.count;
  const layers: Record<string, number[][][]> = {};
  for (const [lid, layer] of doc.layers) {
    layers[String(lid)] = layer.lines.map((line) => linePoints(line));
  }
  return {
    count,
    layer_count: doc.count(),
    length: doc.length(),
    pen_up_length: doc.penUpLength(),
    bounds: doc.bounds() ?? undefined,
    layers,
  };
}

function closeTo(a: number, b: number, absTol = 1e-6, relTol = 1e-6): boolean {
  return Math.abs(a - b) <= absTol + relTol * Math.abs(b);
}

/** Run a pipeline capturing everything written to stdout. */
async function executeCapturingStdout(pipeline: string): Promise<string> {
  let captured = "";
  const original = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((chunk: string | Uint8Array) => {
    captured += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf-8");
    return true;
  }) as typeof process.stdout.write;
  try {
    await execute(pipeline, undefined);
  } finally {
    process.stdout.write = original;
  }
  return captured;
}

describe("parity with Python vpype", () => {
  for (const testCase of PARITY_CASES) {
    const ext = testCase.mode === "stdout" ? "txt" : "json";
    const baselinePath = join(BASELINE_DIR, `${testCase.name}.${ext}`);
    const hasBaseline = existsSync(baselinePath);

    it.skipIf(!hasBaseline)(`${testCase.name} [${testCase.mode}]`, async () => {
      if (testCase.mode === "stdout") {
        setSeed(42);
        const output = await executeCapturingStdout(testCase.pipeline);
        expect(output).toBe(readFileSync(baselinePath, "utf-8"));
        return;
      }

      const baseline: Sample = JSON.parse(readFileSync(baselinePath, "utf-8"))[0];

      setSeed(42);
      const doc = await execute(testCase.pipeline, undefined);
      const sample = computeSample(doc);

      expect(sample.count).toBe(baseline.count);
      if (baseline.count === 0) return;

      expect(sample.layer_count).toBe(baseline.layer_count);
      expect(Object.keys(sample.layers!).sort()).toEqual(Object.keys(baseline.layers!).sort());

      if (testCase.mode === "exact") {
        // structural equality + tight coordinate tolerance
        for (const lid of Object.keys(baseline.layers!)) {
          const expectedLines = baseline.layers![lid];
          const actualLines = sample.layers![lid];
          expect(actualLines.length, `layer ${lid} line count`).toBe(expectedLines.length);
          for (let i = 0; i < expectedLines.length; i++) {
            expect(
              actualLines[i].length,
              `layer ${lid} line ${i} point count`
            ).toBe(expectedLines[i].length);
            for (let j = 0; j < expectedLines[i].length; j++) {
              const [ax, ay] = actualLines[i][j];
              const [bx, by] = expectedLines[i][j];
              if (!closeTo(ax, bx) || !closeTo(ay, by)) {
                expect.fail(
                  `layer ${lid} line ${i} point ${j}: (${ax}, ${ay}) != (${bx}, ${by})`
                );
              }
            }
          }
        }
        expect(closeTo(sample.length!, baseline.length!)).toBe(true);
        expect(closeTo(sample.pen_up_length!, baseline.pen_up_length!, 1e-6, 1e-6)).toBe(true);
      } else {
        // approx: same line counts; lengths/bounds within loose tolerance
        for (const lid of Object.keys(baseline.layers!)) {
          expect(sample.layers![lid].length, `layer ${lid} line count`).toBe(
            baseline.layers![lid].length
          );
        }
        expect(closeTo(sample.length!, baseline.length!, 1e-3, 1e-3)).toBe(true);
        for (let k = 0; k < 4; k++) {
          expect(
            closeTo(sample.bounds![k], baseline.bounds![k], 1e-3, 1e-6),
            `bounds[${k}]: ${sample.bounds![k]} != ${baseline.bounds![k]}`
          ).toBe(true);
        }
      }
    });
  }
});

// ensure relative fixture paths in pipelines resolve from the repo root
process.chdir(ROOT);
