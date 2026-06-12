import { describe, expect, it } from "vitest";

import "../../src/cli/commands/index";
import { evaluateExpression, baseSymtable } from "../../src/cli/expression";
import { formatValue } from "../../src/cli/format";
import {
  ExpressionSubstitutionError,
  PropertySubstitutionError,
  substituteText,
} from "../../src/cli/substitution";
import { execute } from "../../src/cli/runner";
import { State } from "../../src/cli/state";
import { Document } from "../../src/model/document";
import { LineCollection } from "../../src/model/line-collection";
import { linePoints } from "../../src/types";

// markers used by the Python test suite: prop -> $$$...$$$, expr -> ###...###
const prop = (token: string) => `$$$${token.slice(1, -1)}$$$`;
const expr = (token: string) => `###${token}###`;

describe("splitText (port of test_substitution.py)", () => {
  it("substitutes expressions and properties", () => {
    expect(substituteText("%hello%", prop, expr)).toBe("###hello###");
    expect(substituteText("{world}", prop, expr)).toBe("$$$world$$$");
    expect(substituteText("%hello% {world}", prop, expr)).toBe("###hello### $$$world$$$");
    expect(substituteText("hel%%lo%world%", prop, expr)).toBe("hel%lo###world###");
  });

  it("handles escaping", () => {
    expect(substituteText("%%", prop, expr)).toBe("%");
    expect(substituteText("{{hello}}", prop, expr)).toBe("{hello}");
    expect(substituteText("he%%llo", prop, expr)).toBe("he%llo");
    expect(substituteText("}}{{", prop, expr)).toBe("}{");
  });

  it("passes through plain text", () => {
    expect(substituteText("hello world", prop, expr)).toBe("hello world");
    expect(substituteText("", prop, expr)).toBe("");
  });

  it("allows braces inside expressions and % inside properties", () => {
    expect(substituteText("%{a: 1}%", prop, expr)).toBe("###{a: 1}###");
    expect(substituteText("{a%b}", prop, expr)).toBe("$$$a%b$$$");
  });

  it("errors on unterminated patterns", () => {
    expect(() => substituteText("%hello", prop, expr)).toThrow(ExpressionSubstitutionError);
    expect(() => substituteText("{hello", prop, expr)).toThrow(PropertySubstitutionError);
    expect(() => substituteText("hello}", prop, expr)).toThrow(PropertySubstitutionError);
    expect(() => substituteText("{a{b}}", prop, expr)).toThrow(PropertySubstitutionError);
  });
});

describe("expression evaluator", () => {
  it("evaluates arithmetic with units", () => {
    const sym = baseSymtable();
    expect(evaluateExpression("2 * cm", sym)).toBeCloseTo((2 * 96) / 2.54);
    expect(evaluateExpression("1 * mm + 1 * mm", sym)).toBeCloseTo((2 * 96) / 25.4);
    expect(evaluateExpression("min(3, 7)", sym)).toBe(3);
    expect(evaluateExpression("Math.hypot(3, 4)", sym)).toBe(5);
  });

  it("persists assignments to the symtable", () => {
    const sym = baseSymtable();
    evaluateExpression("m = 2 * 3", sym);
    expect(sym.m).toBe(6);
    expect(evaluateExpression("m + 1", sym)).toBe(7);
  });

  it("supports multi-statement input", () => {
    const sym = baseSymtable();
    evaluateExpression("a = 1; b = 2; c = a + b", sym);
    expect(sym.c).toBe(3);
  });

  it("does not leak assignments to globalThis", () => {
    const sym = baseSymtable();
    evaluateExpression("leakTest123 = 42", sym);
    expect(sym.leakTest123).toBe(42);
    expect((globalThis as Record<string, unknown>).leakTest123).toBeUndefined();
  });

  it("throws on unknown identifiers", () => {
    expect(() => evaluateExpression("nope + 1", baseSymtable())).toThrow(/not defined/);
  });

  it("exposes Color and conversion helpers", () => {
    const sym = baseSymtable();
    expect(evaluateExpression("Color('red').asHex()", sym)).toBe("#ff0000");
    expect(evaluateExpression("convert_length('1in')", sym)).toBe(96);
  });
});

describe("formatValue (Python format-spec subset)", () => {
  it("matches Python output for common specs", () => {
    expect(formatValue(3, "")).toBe("3");
    expect(formatValue(3, "03")).toBe("003");
    expect(formatValue(3, "03d")).toBe("003");
    expect(formatValue(1.2, ".2f")).toBe("1.20");
    expect(formatValue(1234.5678, ".1f")).toBe("1234.6");
    expect(formatValue(0.25, ".1%")).toBe("25.0%");
    expect(formatValue(255, "x")).toBe("ff");
    expect(formatValue(255, "X")).toBe("FF");
    expect(formatValue("hi", "5")).toBe("hi   ");
    expect(formatValue("hi", ">5")).toBe("   hi");
    expect(formatValue("hi", "^6")).toBe("  hi  ");
    expect(formatValue(42, "+d")).toBe("+42");
    expect(formatValue(-42, "06d")).toBe("-00042");
    expect(formatValue(1234567, ",d")).toBe("1,234,567");
  });
});

describe("State.substitute", () => {
  function makeState(): State {
    const doc = new Document();
    const lc = new LineCollection([[0, 0, 10, 10]]);
    lc.setProperty("vp_name", "mylayer");
    lc.setProperty("layer_prop", "L");
    doc.add(lc, 1, true);
    doc.setProperty("global_prop", "G");
    doc.setProperty("num_prop", 1.234);
    const state = new State(doc);
    return state;
  }

  it("substitutes properties (global, layer precedence)", () => {
    const state = makeState();
    expect(state.substitute("{global_prop}")).toBe("G");
    state.currentLayerId = 1;
    expect(state.substitute("{layer_prop}")).toBe("L");
    expect(state.substitute("{vp_name}")).toBe("mylayer");
  });

  it("applies format specs to properties", () => {
    const state = makeState();
    expect(state.substitute("{num_prop:.2f}")).toBe("1.23");
  });

  it("errors on unknown properties", () => {
    const state = makeState();
    expect(() => state.substitute("{nope}")).toThrow(PropertySubstitutionError);
  });

  it("evaluates expressions with prop proxies", () => {
    const state = makeState();
    expect(state.substitute("%prop.global_prop%")).toBe("G");
    state.currentLayerId = 1;
    expect(state.substitute("%lprop.layer_prop%")).toBe("L");
    expect(state.substitute("%gprop.global_prop%")).toBe("G");
    state.substitute("%gprop.new_prop = 'alpha'%");
    expect(state.document.property("new_prop")).toBe("alpha");
  });

  it("supports variables across substitutions", () => {
    const state = makeState();
    state.substitute("%m = 3 * 7%");
    expect(state.substitute("value: %m%")).toBe("value: 21");
  });

  it("save/restores expression variables", async () => {
    const state = makeState();
    state.substitute("%_i = 99%");
    await state.withExpressionVariables({ _i: 1 }, () => {
      expect(state.substitute("%_i%")).toBe("1");
    });
    expect(state.substitute("%_i%")).toBe("99");
  });
});

describe("end-to-end pipelines with expressions", () => {
  it("eval + expression in lengths", async () => {
    const doc = await execute(['eval', 'm = 1*cm', 'line', '0', '0', '%m%', '%2*m%']);
    const pts = linePoints(doc.layer(1).at(0));
    expect(pts[1][0]).toBeCloseTo(96 / 2.54);
    expect(pts[1][1]).toBeCloseTo((2 * 96) / 2.54);
  });

  it("expression in option values", async () => {
    const doc = await execute("eval n=3 line 0 0 10 10 multipass -n %n%");
    // 3 passes: 2 + 2*(3-1) = 6 coordinate pairs... line of 2 points -> 4 points
    expect(doc.layer(1).at(0).length / 2).toBe(4);
  });

  it("lid variable in layer processors", async () => {
    const doc = await execute(
      "line -l 1 0 0 10 10 line -l 2 0 0 10 10 translate -l all '%lid * 100%' 0"
    );
    expect(linePoints(doc.layer(1).at(0))[0][0]).toBe(100);
    expect(linePoints(doc.layer(2).at(0))[0][0]).toBe(200);
  });

  it("property substitution in command arguments", async () => {
    const doc = await execute("line 0 0 10 10 name hello name '{vp_name}-x'");
    expect(doc.layer(1).property("vp_name")).toBe("hello-x");
  });

  it("escaped markers reach the command literally", async () => {
    const doc = await execute(["line", "0", "0", "10", "10", "name", "100%%"]);
    expect(doc.layer(1).property("vp_name")).toBe("100%");
  });
});
