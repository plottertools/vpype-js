import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: { index: "src/index.ts", fonts: "src/fonts/index.ts" },
    format: ["esm", "cjs"],
    dts: true,
    sourcemap: true,
    clean: true,
    platform: "neutral",
    target: "es2022",
    // each lazily-imported font becomes its own chunk (ESM)
    splitting: true,
  },
  {
    entry: { cli: "src/cli/main.ts" },
    format: ["esm"],
    sourcemap: true,
    platform: "node",
    target: "node18",
    banner: { js: "#!/usr/bin/env node" },
  },
]);
