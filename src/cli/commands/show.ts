/**
 * show command: render the document to a temporary SVG and open it with the
 * system default viewer (vpype-js's take on vpype's GUI viewer). Node-only.
 */

import { writeSvg, type ColorMode } from "../../svg/writer";
import { registerCommand } from "../registry";

registerCommand({
  name: "show",
  group: "Output",
  kind: "globalProcessor",
  help: "Render the geometry to a temporary SVG and open it in the default viewer.",
  options: [
    {
      names: ["-p", "--show-pen-up"],
      dest: "showPenUp",
      isFlag: true,
      help: "Show pen-up trajectories.",
    },
    {
      names: ["-c", "--colorful"],
      dest: "colorful",
      isFlag: true,
      help: "Display each path in a different color.",
    },
    // accepted for vpype pipeline compatibility; no effect here
    { names: ["--classic"], dest: "classic", isFlag: true, help: "(ignored)" },
    { names: ["-d", "--show-points"], dest: "showPoints", isFlag: true, help: "(ignored)" },
    { names: ["-o", "--outline"], dest: "outline", isFlag: true, help: "(ignored)" },
    { names: ["-a", "--show-axes"], dest: "showAxes", isFlag: true, help: "(ignored)" },
    { names: ["-g", "--show-grid"], dest: "showGrid", isFlag: true, help: "(ignored)" },
    { names: ["-h", "--hide-legend"], dest: "hideLegend", isFlag: true, help: "(ignored)" },
    { names: ["-u", "--unit"], dest: "unit", type: undefined, help: "(ignored)" },
  ],
  execute: async (opts, state) => {
    const { ensureNodeModules, nodeChildProcess } = await import("../node-symbols");
    const { fs, os, path } = await ensureNodeModules();
    const { spawn } = await nodeChildProcess();

    const svg = writeSvg(state.document, {
      showPenUp: opts.showPenUp as boolean,
      colorMode: (opts.colorful ? "path" : "default") as ColorMode,
      setDate: false,
    });

    const file = path.join(
      os.tmpdir(),
      `vpype-js-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.svg`
    );
    fs.writeFileSync(file, svg);

    const platform = process.platform;
    let cmd: string;
    let args: string[];
    if (platform === "darwin") {
      cmd = "open";
      args = [file];
    } else if (platform === "win32") {
      cmd = "cmd";
      args = ["/c", "start", "", file];
    } else {
      cmd = "xdg-open";
      args = [file];
    }
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.unref();
    console.error(`show: opened ${file}`);
  },
});
