/**
 * Property ({prop:spec}) and expression (%expr%) substitution, port of
 * vpype_cli/substitution.py. Expressions are JavaScript (see expression.ts)
 * rather than Python — the substitution grammar and escaping rules are
 * identical to vpype's.
 */

import { formatValue } from "./format";
import type { State } from "./state";

export class PropertySubstitutionError extends Error {}
export class ExpressionSubstitutionError extends Error {}

/**
 * Split input into chunks, applying the property interpreter to `{...}`
 * chunks (braces included in the input) and the expression interpreter to
 * `%...%` chunks (markers not included). Faithful port of _split_text,
 * including `{{`, `}}` and `%%` escaping and unterminated-pattern errors.
 */
export function* splitText(
  text: string,
  propInterpreter: (token: string) => unknown,
  exprInterpreter: (token: string) => unknown
): Generator<string> {
  let inProp = false;
  let inExpr = false;
  let curToken = "";
  let i = 0;

  while (true) {
    if (i >= text.length) {
      if (inExpr) {
        throw new ExpressionSubstitutionError("unterminated expression substitution pattern");
      }
      if (inProp) {
        throw new PropertySubstitutionError("unterminated property substitution pattern");
      }
      break;
    }

    const s = text[i++];
    const peek = i < text.length ? text[i] : "";

    if (s === "{") {
      if (inProp) {
        throw new PropertySubstitutionError(
          "'{' not allowed inside property substitution patterns"
        );
      } else if (inExpr) {
        curToken += s;
      } else if (peek === "{") {
        curToken += s;
        i++;
      } else {
        yield curToken;
        curToken = s;
        inProp = true;
      }
    } else if (s === "}") {
      if (inProp) {
        let result: unknown;
        try {
          result = propInterpreter(curToken + s);
        } catch (exc) {
          throw new PropertySubstitutionError(exc instanceof Error ? exc.message : String(exc));
        }
        yield String(result);
        curToken = "";
        inProp = false;
      } else if (inExpr) {
        curToken += s;
      } else if (peek === "}") {
        curToken += s;
        i++;
      } else {
        throw new PropertySubstitutionError("closing '}' without matching '{'");
      }
    } else if (s === "%") {
      if (inProp) {
        curToken += s;
      } else if (peek === "%") {
        curToken += s;
        i++;
      } else if (inExpr) {
        let result: unknown;
        try {
          result = exprInterpreter(curToken);
        } catch (exc) {
          throw new ExpressionSubstitutionError(
            exc instanceof Error ? exc.message : String(exc)
          );
        }
        yield String(result);
        curToken = "";
        inExpr = false;
      } else {
        yield curToken;
        curToken = "";
        inExpr = true;
      }
    } else {
      curToken += s;
    }
  }

  yield curToken;
}

/** Apply substitution over a whole string. */
export function substituteText(
  text: string,
  propInterpreter: (token: string) => unknown,
  exprInterpreter: (token: string) => unknown
): string {
  return [...splitText(text, propInterpreter, exprInterpreter)].join("");
}

/**
 * Look up a property for substitution: current layer's property first (when
 * layerProp), then global (when globalProp). Port of _PropertyProxy._get_prop.
 */
export function getProperty(
  state: State,
  name: string,
  globalProp: boolean,
  layerProp: boolean
): unknown {
  const document = state.document;
  if (
    layerProp &&
    state.currentLayerId !== null &&
    document.exists(state.currentLayerId) &&
    document.layer(state.currentLayerId).propertyExists(name)
  ) {
    return document.layer(state.currentLayerId).property(name);
  }
  if (globalProp && document.propertyExists(name)) {
    return document.property(name);
  }
  return null;
}

function setProperty(
  state: State,
  name: string,
  value: unknown,
  globalProp: boolean,
  layerProp: boolean
): void {
  if (layerProp === globalProp) {
    throw new TypeError("cannot set property value (read-only)");
  }
  if (layerProp) {
    if (state.currentLayerId === null || !state.document.exists(state.currentLayerId)) {
      throw new TypeError("cannot set property value (unknown current layer)");
    }
    state.document.layer(state.currentLayerId).setProperty(name, value);
  } else {
    state.document.setProperty(name, value);
  }
}

/**
 * Property proxy used inside expressions: `prop.foo` / `prop["foo"]` reads,
 * `lprop.foo = x` / `gprop.foo = x` writes. Unknown properties throw (like
 * Python's KeyError under asteval).
 */
export function makePropertyProxy(
  state: State,
  globalProp: boolean,
  layerProp: boolean
): Record<string, unknown> {
  return new Proxy(
    {},
    {
      get(_target, key) {
        if (typeof key !== "string") return undefined;
        // make the proxy behave for common coercion/inspection paths
        if (key === "toString") return () => "[PropertyProxy]";
        if (key === "valueOf") return () => "[PropertyProxy]";
        const value = getProperty(state, key, globalProp, layerProp);
        if (value !== null && value !== undefined) return value;
        throw new Error(`property '${key}' not found`);
      },
      set(_target, key, value) {
        if (typeof key !== "string") return false;
        setProperty(state, key, value, globalProp, layerProp);
        return true;
      },
      has() {
        return true;
      },
    }
  );
}

const PROP_TOKEN_RE = /^\{([^:]*?)(?::(.*))?\}$/s;

/**
 * Interpret a `{name:spec}` token (port of str.format_map over the property
 * proxy). Unknown properties raise.
 */
export function interpretPropertyToken(state: State, token: string): string {
  const m = PROP_TOKEN_RE.exec(token);
  if (!m) throw new PropertySubstitutionError(`invalid property pattern '${token}'`);
  const name = m[1];
  const spec = m[2] ?? "";
  const value = getProperty(state, name, true, true);
  if (value === null || value === undefined) {
    throw new Error(`property '${name}' not found`);
  }
  return formatValue(value, spec);
}
