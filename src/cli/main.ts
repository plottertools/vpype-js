/** vpype-js CLI entry point. */

import { setSeed } from "../rng";
import "./commands/index";
import { commandHelp, mainHelp } from "./help";
import { nodeSymbols } from "./node-symbols";
import { CliError } from "./option-types";
import { parsePipeline } from "./parser";
import { executeParsed } from "./runner";
import { State } from "./state";

const VERSION = "0.1.0";

async function main(): Promise<number> {
  const argv = process.argv.slice(2);

  // global options
  const pluginSpecs: string[] = [];
  let i = 0;
  for (; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--plugin") {
      i++;
      if (!argv[i]) {
        console.error("error: --plugin expects a module name or path");
        return 2;
      }
      pluginSpecs.push(argv[i]);
      continue;
    }
    if (token === "-h" || token === "--help") {
      console.log(mainHelp());
      return 0;
    }
    if (token === "--version") {
      console.log(`vpype-js ${VERSION}`);
      return 0;
    }
    if (token === "-s" || token === "--seed") {
      i++;
      const seed = Number(argv[i]);
      if (!Number.isInteger(seed)) {
        console.error(`error: --seed expects an integer, got '${argv[i]}'`);
        return 2;
      }
      setSeed(seed);
      continue;
    }
    if (token === "-c" || token === "--config") {
      i++;
      const configPath = argv[i];
      if (!configPath) {
        console.error("error: --config expects a file path");
        return 2;
      }
      const [{ readFileSync }, { parse }, { loadConfig }] = await Promise.all([
        import("node:fs"),
        import("smol-toml"),
        import("../config"),
      ]);
      try {
        loadConfig(parse(readFileSync(configPath, "utf-8")) as Parameters<typeof loadConfig>[0]);
      } catch (err) {
        console.error(`error: cannot load config file '${configPath}': ${String(err)}`);
        return 2;
      }
      continue;
    }
    if (token === "-v" || token === "-vv" || token === "-vvv") {
      continue; // verbosity accepted for vpype compatibility
    }
    break;
  }

  // load plugins before parsing so their commands are registered
  if (pluginSpecs.length > 0 || process.env.VPYPE_JS_PLUGINS) {
    const { loadPlugins } = await import("./plugins");
    await loadPlugins(pluginSpecs);
  }

  const pipelineTokens = argv.slice(i);
  if (pipelineTokens.length === 0) {
    console.log(mainHelp());
    return 0;
  }

  try {
    const commands = parsePipeline(pipelineTokens);

    const helpCommand = commands.find((cmd) => cmd.helpRequested);
    if (helpCommand) {
      console.log(commandHelp(helpCommand.spec));
      return 0;
    }

    const state = new State();
    state.commandLine = pipelineTokens.join(" ");
    state.registerExpressionSymbols(await nodeSymbols());
    await executeParsed(commands, state);
    return 0;
  } catch (err) {
    if (err instanceof CliError) {
      console.error(`error: ${err.message}`);
      return 2;
    }
    throw err;
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    console.error(err);
    process.exitCode = 1;
  }
);
