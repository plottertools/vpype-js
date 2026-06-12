/**
 * JavaScript expression evaluation for %expr% substitution. vpype uses Python
 * via asteval; vpype-js evaluates JavaScript expressions with `new Function`
 * over a `with`-scoped symbol table, so pipelines write `%_i * 2%`,
 * `%Math.sin(_i / _n)%`, `%prop.vp_name%`, etc.
 *
 * Note: `new Function` requires an eval-permitting CSP in browsers. The
 * evaluator is only constructed when a value actually contains substitution
 * markers, so expression-free pipelines never hit this requirement.
 */

import { Color } from "../color";
import { convertAngle, convertLength, convertPageSize, UNITS } from "../units";

export type Symtable = Record<string, unknown>;

/** Build the initial symbol table (port of SubstitutionHelper's symtable). */
export function baseSymtable(): Symtable {
  return {
    ...UNITS,
    // unit/length helpers (camelCase + Python-compatible snake_case)
    convertLength,
    convertAngle,
    convertPageSize,
    convert_length: convertLength,
    convert_angle: convertAngle,
    convert_page_size: convertPageSize,
    // factory wrapper: expressions call Color(...) without `new`, like Python
    Color: (...args: ConstructorParameters<typeof Color>) => new Color(...args),
    Math,
    // flattened math helpers (asteval exposes bare math symbols)
    abs: Math.abs,
    ceil: Math.ceil,
    floor: Math.floor,
    round: Math.round,
    min: Math.min,
    max: Math.max,
    sqrt: Math.sqrt,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    atan2: Math.atan2,
    pow: Math.pow,
    pi: Math.PI,
    e: Math.E,
    // JS-side conveniences
    Number,
    String,
    Boolean,
    parseInt,
    parseFloat,
    isNaN: Number.isNaN,
    JSON,
  };
}

/**
 * Wrap a symtable in the scope proxy used by `with (scope) { ... }`.
 *
 * - `has` must always return true so every identifier (reads AND assignments
 *   like `m = 1*cm`) resolves through the proxy instead of leaking to
 *   globalThis.
 * - `get` must return undefined for Symbol.unscopables, and throws for
 *   unknown names so typos surface (matching asteval behavior).
 * - `set` writes to the symtable, which is how `eval` assignments persist.
 */
function makeScope(symtable: Symtable): object {
  return new Proxy(symtable, {
    has() {
      return true;
    },
    get(target, key) {
      if (typeof key === "symbol") return undefined;
      if (key in target) return target[key];
      throw new ReferenceError(`'${key}' is not defined`);
    },
    set(target, key, value) {
      if (typeof key === "symbol") return false;
      target[key] = value;
      return true;
    },
  });
}

type CompiledExpr = (scope: object) => unknown;

const compileCache = new Map<string, CompiledExpr>();

function compile(expr: string): CompiledExpr {
  const cached = compileCache.get(expr);
  if (cached) return cached;

  let fn: CompiledExpr;
  try {
    // expression mode: returns the expression's value (sloppy mode so `with` is legal)
    fn = new Function("scope", `with (scope) { return (${expr}\n) }`) as CompiledExpr;
  } catch (err) {
    if (err instanceof SyntaxError) {
      // statement mode: supports multi-statement input like "m = 1*cm; k = 2"
      fn = new Function("scope", `with (scope) { ${expr}\n }`) as CompiledExpr;
    } else {
      throw err;
    }
  }
  compileCache.set(expr, fn);
  return fn;
}

/** Evaluate a JS expression against a symbol table. */
export function evaluateExpression(expr: string, symtable: Symtable): unknown {
  const fn = compile(expr);
  return fn(makeScope(symtable));
}
