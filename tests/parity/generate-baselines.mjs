/**
 * Regenerate Python vpype baselines for the parity tests.
 *
 * Usage: node tests/parity/generate-baselines.mjs [case-name ...]
 *
 * Requires uvx (https://docs.astral.sh/uv/); runs the reference Python vpype
 * from ./vpype-master and stores `<pipeline> dbsample dbdump` JSON outputs in
 * tests/parity/baselines/. Baselines are checked in so CI does not need
 * Python.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const baselineDir = join(root, "tests", "parity", "baselines");
mkdirSync(baselineDir, { recursive: true });

// regeneration runs the reference Python implementation from ./vpype-master
if (!existsSync(join(root, "vpype-master", "pyproject.toml"))) {
  process.stderr.write(
    "error: ./vpype-master not found.\n" +
      "Baseline regeneration needs the Python vpype source; fetch it with:\n" +
      "  npm run parity:setup\n" +
      "(plain `npm test` does not need it — baselines are checked in)\n"
  );
  process.exit(1);
}

// cases.ts is TypeScript; extract the cases with a light transform
const { PARITY_CASES } = await import("./cases.ts").catch(async () => {
  // fallback: run via tsx-less regex extraction
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(join(root, "tests", "parity", "cases.ts"), "utf-8");
  const ml = "tests/fixtures/test_svg/misc/multilayer.svg";
  const bez = "tests/fixtures/test_svg/misc/few_beziers.svg";
  const circ = "tests/fixtures/test_svg/misc/few_circles.svg";
  const shapes = "tests/fixtures/test_svg/misc/all_shapes.svg";
  const cases = [];
  const re = /name: "([^"]+)",\s*pipeline:\s*[`"]([^`"]+)[`"],\s*mode: "(\w+)"/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const pipeline = m[2]
      .replaceAll("${ML}", ml)
      .replaceAll("${BEZ}", bez)
      .replaceAll("${CIRC}", circ)
      .replaceAll("${SHAPES}", shapes);
    cases.push({ name: m[1], pipeline, mode: m[3] });
  }
  return { PARITY_CASES: cases };
});

const filter = process.argv.slice(2);

/** Split a pipeline string into tokens, honoring single/double quotes. */
function splitTokens(pipeline) {
  const tokens = [];
  let current = "";
  let quote = null;
  let hasToken = false;
  for (const ch of pipeline) {
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === "'" || ch === '"') {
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
  if (hasToken || current.length > 0) tokens.push(current);
  return tokens;
}

for (const testCase of PARITY_CASES) {
  if (filter.length > 0 && !filter.includes(testCase.name)) continue;
  const isStdout = testCase.mode === "stdout";
  const args = [
    "--from",
    "./vpype-master",
    "vpype",
    "-s",
    "42",
    ...splitTokens(testCase.pipeline),
    ...(isStdout ? [] : ["dbsample", "dbdump"]),
  ];
  process.stderr.write(`generating ${testCase.name}...\n`);
  try {
    const out = execFileSync("uvx", args, { cwd: root, encoding: "utf-8" });
    if (isStdout) {
      writeFileSync(join(baselineDir, `${testCase.name}.txt`), out);
    } else {
      // last stdout line is the dbdump JSON
      const jsonLine = out.trim().split("\n").pop();
      JSON.parse(jsonLine); // validate
      writeFileSync(join(baselineDir, `${testCase.name}.json`), jsonLine + "\n");
    }
  } catch (err) {
    process.stderr.write(`FAILED ${testCase.name}: ${err.message}\n`);
    process.exitCode = 1;
  }
}
