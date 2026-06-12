/** Port of tests/test_hpgl.py: string-exact HPGL output tests. */

import { beforeAll, describe, expect, it } from "vitest";

import "../../src/cli/commands/index";
import { loadConfig } from "../../src/config";
import { writeHpgl } from "../../src/hpgl";
import { execute } from "../../src/cli/runner";

beforeAll(() => {
  loadConfig({
    device: {
      simple: {
        plotter_unit_length: 1,
        pen_count: 2,
        paper: [
          {
            name: "simple",
            aka_names: ["aka_simple"],
            paper_size: [10, 15],
            x_range: [0, 10],
            y_range: [0, 15],
            y_axis_up: false,
            origin_location: [0, 0],
          },
          {
            name: "simple_landscape",
            paper_size: [15, 10],
            x_range: [0, 15],
            y_range: [0, 10],
            y_axis_up: false,
            origin_location: [0, 0],
          },
          {
            name: "simple_y_up",
            paper_size: [10, 15],
            x_range: [0, 10],
            y_range: [0, 15],
            y_axis_up: true,
            origin_location: [0, 15],
          },
          {
            name: "simple_ps10",
            paper_size: [10, 15],
            x_range: [0, 10],
            y_range: [0, 15],
            y_axis_up: false,
            origin_location: [0, 0],
            set_ps: 10,
          },
          {
            name: "simple_rotate_180",
            paper_size: [10, 15],
            x_range: [0, 10],
            y_range: [0, 15],
            y_axis_up: false,
            origin_location: [0, 0],
            rotate_180: true,
          },
          {
            name: "simple_final_pu",
            paper_size: [10, 15],
            x_range: [0, 10],
            y_range: [0, 15],
            y_axis_up: false,
            origin_location: [0, 0],
            final_pu_params: "0,0",
          },
          {
            name: "simple_big",
            paper_size: [20, 30],
            x_range: [0, 20],
            y_range: [0, 30],
            y_axis_up: false,
            origin_location: [0, 0],
          },
          {
            name: "simple_botleft",
            paper_size: [10, 15],
            x_range: [0, 8],
            y_range: [0, 13],
            y_axis_up: true,
            origin_location: [1, 1],
            origin_location_reference: "botleft",
          },
          {
            name: "simple_flex_portrait",
            paper_orientation: "portrait",
            y_axis_up: true,
            origin_location: [1, 1],
            origin_location_reference: "botleft",
          },
          {
            name: "simple_flex_landscape",
            paper_orientation: "landscape",
            y_axis_up: true,
            origin_location: [1, 1],
            origin_location_reference: "botleft",
          },
          {
            name: "simple_flex_portrait_implicit",
            y_axis_up: true,
            origin_location: [1, 1],
            origin_location_reference: "botleft",
          },
        ],
      },
      double: {
        plotter_unit_length: 0.5,
        pen_count: 1,
        paper: [
          {
            name: "simple",
            paper_size: [10, 15],
            x_range: [0, 20],
            y_range: [0, 30],
            y_axis_up: false,
            origin_location: [0, 0],
          },
        ],
      },
      info_device: {
        plotter_unit_length: 0.5,
        pen_count: 1,
        info: "This is plotter information.",
        paper: [
          {
            name: "simple",
            info: "This is paper information.",
            paper_size: [10, 15],
            x_range: [0, 20],
            y_range: [0, 30],
            y_axis_up: false,
            origin_location: [0, 0],
          },
        ],
      },
      defective: {
        plotter_unit_length: 0.5,
        pen_count: 1,
        paper: [
          {
            name: "wrong_ref",
            y_axis_up: false,
            origin_location: [0, 0],
            origin_location_reference: "middle",
          },
        ],
      },
    },
  });
});

interface HpglCase {
  commands: string;
  device: string;
  pageSize: string;
  absolute: boolean;
  expected: string;
}

// HPGL_TEST_CASES from test_hpgl.py, verbatim
const CASES: HpglCase[] = [
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple", absolute: true,
    expected: "IN;DF;SP1;PU2,3;PD6,4;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple", absolute: false,
    expected: "IN;DF;SP1;PU2,3;PR;PD4,1;PA;PU;SP0;IN;" },
  { commands: "line 2 3 50 3", device: "simple", pageSize: "simple", absolute: true,
    expected: "IN;DF;SP1;PU2,3;PD10,3;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "aka_simple", absolute: true,
    expected: "IN;DF;SP1;PU2,3;PD6,4;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple_ps10", absolute: true,
    expected: "IN;DF;PS10;SP1;PU2,3;PD6,4;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple_ps10", absolute: false,
    expected: "IN;DF;PS10;SP1;PU2,3;PR;PD4,1;PA;PU;SP0;IN;" },
  { commands: "line 2 3 6 4 line -l 2 4 5 2 3", device: "simple", pageSize: "simple",
    absolute: true,
    expected: "IN;DF;SP1;PU2,3;PD6,4;PU;SP2;PU4,5;PD2,3;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple_landscape", absolute: true,
    expected: "IN;DF;SP1;PU3,8;PD4,4;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple_y_up", absolute: true,
    expected: "IN;DF;SP1;PU2,12;PD6,11;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple_rotate_180", absolute: true,
    expected: "IN;DF;SP1;PU8,12;PD4,11;PU;SP0;IN;" },
  { commands: "line 2 3 6 4", device: "simple", pageSize: "simple_final_pu", absolute: true,
    expected: "IN;DF;SP1;PU2,3;PD6,4;PU0,0;SP0;IN;" },
  { commands: "line 3 5 4 6", device: "double", pageSize: "simple", absolute: true,
    expected: "IN;DF;SP1;PU6,10;PD8,12;PU;SP0;IN;" },
  { commands: "line 1 1 2 4", device: "simple", pageSize: "simple_botleft", absolute: true,
    expected: "IN;DF;SP1;PU0,13;PD1,10;PU;SP0;IN;" },
  { commands: "line 1 1 2 4 pagesize 10x15", device: "simple",
    pageSize: "simple_flex_portrait", absolute: true,
    expected: "IN;DF;SP1;PU0,13;PD1,10;PU;SP0;IN;" },
  { commands: "line 1 1 2 4 pagesize 10x15", device: "simple",
    pageSize: "simple_flex_portrait_implicit", absolute: true,
    expected: "IN;DF;SP1;PU0,13;PD1,10;PU;SP0;IN;" },
  { commands: "line 1 1 2 4 pagesize 10x15", device: "simple",
    pageSize: "simple_flex_landscape", absolute: true,
    expected: "IN;DF;SP1;PU0,0;PD3,1;PU;SP0;IN;" },
  { commands: "line 0 0 2 3 line -l2 5 5 2 3", device: "simple", pageSize: "simple",
    absolute: true,
    expected: "IN;DF;SP1;PU0,0;PD2,3;PU;SP2;PU5,5;PD2,3;PU;SP0;IN;" },
  { commands: "line 0 0 2 3 line -l2 5 5 2 3", device: "simple", pageSize: "simple",
    absolute: false,
    expected: "IN;DF;SP1;PU0,0;PR;PD2,3;PU;SP2;PU3,2;PD-3,-2;PA;PU;SP0;IN;" },
];

describe("writeHpgl (port of test_hpgl_simple)", () => {
  it.each(CASES.map((c, i) => [i, c] as const))(
    "case %i: %o",
    async (_i, testCase) => {
      // `-l2` appears in the Python cases; our parser expects a space
      const commands = testCase.commands.replace("-l2", "-l 2");
      const doc = await execute(commands);
      const { hpgl } = writeHpgl(doc, {
        pageSize: testCase.pageSize,
        device: testCase.device,
        absolute: testCase.absolute,
      });
      expect(hpgl).toBe(testCase.expected + "\n");
    }
  );

  it("returns info strings", async () => {
    const doc = await execute("line 0 0 2 3");
    const { info } = writeHpgl(doc, {
      pageSize: "simple",
      device: "info_device",
      absolute: true,
    });
    expect(info).toEqual(["This is plotter information.", "This is paper information."]);
  });

  it("errors on unknown device or paper", async () => {
    const doc = await execute("line 0 0 2 3");
    expect(() => writeHpgl(doc, { pageSize: "simple", device: "nope" })).toThrow(
      /no configuration available for plotter/
    );
    expect(() => writeHpgl(doc, { pageSize: "nope", device: "simple" })).toThrow(
      /no configuration available for paper size/
    );
  });

  it("errors on defective origin_location_reference", async () => {
    const doc = await execute("line 0 0 2 3 pagesize 10x15");
    expect(() => writeHpgl(doc, { pageSize: "wrong_ref", device: "defective" })).toThrow(
      /origin_location_reference/
    );
  });

  it("errors on flex paper without page size", async () => {
    const doc = await execute("line 0 0 2 3");
    expect(() =>
      writeHpgl(doc, { pageSize: "simple_flex_portrait", device: "simple" })
    ).toThrow(/paper size must be set/);
  });

  it("returns empty output for empty documents", async () => {
    const doc = await execute("pagesize a4");
    const { hpgl } = writeHpgl(doc, { pageSize: "simple", device: "simple" });
    expect(hpgl).toBe("");
  });

  it("emits VS with --velocity", async () => {
    const doc = await execute("line 2 3 6 4");
    const { hpgl } = writeHpgl(doc, {
      pageSize: "simple",
      device: "simple",
      absolute: true,
      velocity: 42,
    });
    expect(hpgl).toBe("IN;DF;VS42;SP1;PU2,3;PD6,4;PU;SP0;IN;\n");
  });

  it("matches a bundled device (hp7475a a4)", async () => {
    const doc = await execute("line 1cm 1cm 10cm 10cm pagesize a4");
    const { hpgl } = writeHpgl(doc, { pageSize: "a4", device: "hp7475a", absolute: true });
    expect(hpgl).toMatch(/^IN;DF;PS4;SP1;PU/);
    expect(hpgl).toMatch(/SP0;IN;\n$/);
  });

  it("does not mutate the input document", async () => {
    const doc = await execute("line 2 3 6 4");
    const before = [...doc.layer(1).at(0)];
    writeHpgl(doc, { pageSize: "simple", device: "simple", absolute: true });
    expect([...doc.layer(1).at(0)]).toEqual(before);
  });
});
