/** Optimizer-settings -> pipeline string, plus the equivalent CLI command. */

export interface OptimizerSettings {
  quantizationMm: number;
  merge: boolean;
  mergeToleranceMm: number;
  sort: boolean;
  twoOpt: boolean;
  simplify: boolean;
  simplifyToleranceMm: number;
  reloop: boolean;
  multipass: boolean;
  passCount: number;
}

export const DEFAULT_SETTINGS: OptimizerSettings = {
  quantizationMm: 0.1,
  merge: true,
  mergeToleranceMm: 0.1,
  sort: true,
  twoOpt: false,
  simplify: false,
  simplifyToleranceMm: 0.05,
  reloop: false,
  multipass: false,
  passCount: 2,
};

function fmtMm(v: number): string {
  return `${Number(v.toFixed(3))}mm`;
}

/** Build the optimization pipeline in vpype's canonical order. */
export function buildOptimizerPipeline(s: OptimizerSettings): string {
  const parts: string[] = [];
  if (s.merge) parts.push(`linemerge --tolerance ${fmtMm(s.mergeToleranceMm)}`);
  if (s.sort) parts.push(`linesort${s.twoOpt ? " --two-opt" : ""}`);
  if (s.simplify) parts.push(`linesimplify --tolerance ${fmtMm(s.simplifyToleranceMm)}`);
  if (s.reloop) parts.push("reloop");
  if (s.multipass) parts.push(`multipass --count ${s.passCount}`);
  return parts.join(" ");
}

/** The equivalent CLI invocation (the teaching moment). */
export function cliCommandFor(pipeline: string, fileName: string): string {
  const input = fileName || "input.svg";
  const output = input.replace(/\.svg$/i, "") + "-optimized.svg";
  if (!pipeline) return `vpype-js read ${input} write ${output}`;
  const stages = pipeline
    .split(/ (?=linemerge|linesort|linesimplify|reloop|multipass)/)
    .map((stage) => `  ${stage} \\`)
    .join("\n");
  return `vpype-js read ${input} \\\n${stages}\n  write ${output}`;
}
