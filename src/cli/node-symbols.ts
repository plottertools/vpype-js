/**
 * Node-only expression symbols (path helpers, glob, stdin) and shared Node
 * module access. Node builtins are imported through non-literal specifiers
 * so browser bundlers don't try to resolve them; in a browser these helpers
 * throw at call time while everything else keeps working.
 */

import type { Symtable } from "./expression";
import { CliError } from "./option-types";

async function importNode<T>(name: string): Promise<T> {
  if (typeof process === "undefined" || !process.versions?.node) {
    throw new CliError(`this feature requires Node.js (not available in browsers)`);
  }
  const specifier = "node:" + name;
  return import(/* @vite-ignore */ /* webpackIgnore: true */ specifier) as Promise<T>;
}

type FsMod = typeof import("node:fs");
type OsMod = typeof import("node:os");
type PathMod = typeof import("node:path");

let mods: { fs: FsMod; os: OsMod; path: PathMod } | null = null;

/** Load (and cache) the node builtins used by the CLI helpers. */
export async function ensureNodeModules(): Promise<NonNullable<typeof mods>> {
  if (!mods) {
    mods = {
      fs: await importNode<FsMod>("fs"),
      os: await importNode<OsMod>("os"),
      path: await importNode<PathMod>("path"),
    };
  }
  return mods;
}

/** Load node:child_process (for the show command). */
export async function nodeChildProcess(): Promise<typeof import("node:child_process")> {
  return importNode("child_process");
}

/** Load node:url (for plugin/script module resolution). */
export async function nodeUrl(): Promise<typeof import("node:url")> {
  return importNode("url");
}

/** Expand ~ and $VAR / ${VAR} in a path-like string (requires loaded modules). */
function expandPath(input: string, os: OsMod, path: PathMod): string {
  let out = input;
  if (out === "~" || out.startsWith("~/")) {
    out = path.join(os.homedir(), out.slice(1));
  }
  out = out.replace(/\$\{(\w+)\}|\$(\w+)/g, (match, braced, plain) => {
    const name = braced ?? plain;
    return process.env[name] ?? match;
  });
  return out;
}

/** Glob with ~/$VAR expansion (port of vpype's _glob). */
export async function globFiles(pattern: string): Promise<string[]> {
  const { fs, os, path } = await ensureNodeModules();
  const expanded = expandPath(pattern, os, path);

  const fsAny = fs as FsMod & { globSync?: (pattern: string) => string[] };
  if (typeof fsAny.globSync === "function") {
    return fsAny.globSync(expanded).sort();
  }

  // Node < 22 fallback: single-directory * / ? matching
  const dir = path.dirname(expanded);
  const base = path.basename(expanded);
  const re = new RegExp(
    "^" +
      base.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") +
      "$"
  );
  try {
    return fs
      .readdirSync(dir)
      .filter((name) => re.test(name))
      .map((name) => path.join(dir, name))
      .sort();
  } catch {
    return [];
  }
}

/** Node-only expression symbols matching vpype's whitelisted os.path helpers. */
export async function nodeSymbols(): Promise<Symtable> {
  const { fs, os, path } = await ensureNodeModules();
  return {
    abspath: (p: string) => path.resolve(p),
    basename: (p: string) => path.basename(p),
    dirname: (p: string) => path.dirname(p),
    exists: (p: string) => fs.existsSync(p),
    expanduser: (p: string) => expandPath(p, os, path),
    isfile: (p: string) => {
      try {
        return fs.statSync(p).isFile();
      } catch {
        return false;
      }
    },
    isdir: (p: string) => {
      try {
        return fs.statSync(p).isDirectory();
      } catch {
        return false;
      }
    },
    splitext: (p: string) => {
      const ext = path.extname(p);
      return [p.slice(0, p.length - ext.length), ext];
    },
    glob: (pattern: string) => {
      // expressions are synchronous; use the cached fs module directly
      const fsAny = fs as FsMod & { globSync?: (pattern: string) => string[] };
      const expanded = expandPath(pattern, os, path);
      if (typeof fsAny.globSync === "function") return fsAny.globSync(expanded).sort();
      return [];
    },
    stdin: () => fs.readFileSync(0, "utf-8"),
  };
}
