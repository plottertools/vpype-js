import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // relative base: deployable under any subpath (e.g. GitHub Pages)
  base: "./",
  optimizeDeps: {
    // vpype-js is a symlinked file: dependency; excluding it from prebundling
    // keeps the lazy Hershey font chunks as real dynamic imports and avoids
    // stale prebundles when ../dist is rebuilt
    exclude: ["vpype-js"],
  },
  server: {
    fs: {
      // the symlink target (../dist) lives outside demo/
      allow: [".", ".."],
    },
  },
});
