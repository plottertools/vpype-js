/** Pipeline execution state (port of vpype_cli/state.py). */

import { Document } from "../model/document";
import { baseSymtable, evaluateExpression, type Symtable } from "./expression";
import {
  interpretPropertyToken,
  makePropertyProxy,
  substituteText,
} from "./substitution";

export class State {
  document: Document;
  /** Last target layer ID used by a generator (subsequent generators stack on it). */
  targetLayerId: number | null = null;
  /** Layer ID currently processed by a layer processor. */
  currentLayerId: number | null = null;
  /** Original command line (used by write for the dc:source metadata). */
  commandLine = "";

  private _symtable: Symtable | null = null;

  constructor(document?: Document) {
    this.document = document ?? new Document();
  }

  /** Expression symbol table (created lazily — see CSP note in expression.ts). */
  get symtable(): Symtable {
    if (this._symtable === null) {
      this._symtable = {
        ...baseSymtable(),
        prop: makePropertyProxy(this, true, true),
        lprop: makePropertyProxy(this, false, true),
        gprop: makePropertyProxy(this, true, false),
      };
    }
    return this._symtable;
  }

  /** Register additional expression symbols (e.g. Node-only path helpers). */
  registerExpressionSymbols(symbols: Symtable): void {
    Object.assign(this.symtable, symbols);
  }

  /** Evaluate a JS expression in this state's scope. */
  evaluateExpression(expr: string): unknown {
    return evaluateExpression(expr, this.symtable);
  }

  /** Apply property ({...}) and expression (%...%) substitution. */
  substitute(text: string): string {
    return substituteText(
      text,
      (token) => interpretPropertyToken(this, token),
      (expr) => this.evaluateExpression(expr)
    );
  }

  /**
   * Run `body` with additional expression variables, saving and restoring any
   * pre-existing values (port of State.expression_variables).
   */
  async withExpressionVariables(
    variables: Symtable,
    body: () => void | Promise<void>
  ): Promise<void> {
    const symtable = this.symtable;
    const saved: Symtable = {};
    const existed: Record<string, boolean> = {};
    for (const key of Object.keys(variables)) {
      existed[key] = key in symtable;
      if (existed[key]) saved[key] = symtable[key];
      symtable[key] = variables[key];
    }
    try {
      await body();
    } finally {
      for (const key of Object.keys(variables)) {
        if (existed[key]) symtable[key] = saved[key];
        else delete symtable[key];
      }
    }
  }
}
