/** Bundled HPGL plotter device configurations.
 *
 * GENERATED FILE - do not edit. Regenerate with:
 *   uvx --from ./vpype-master python scripts/generate-hpgl-config.py
 * then convert via the snippet in that script's header.
 *
 * Values reproduce exactly what Python vpype computes from its bundled
 * vpype_config.toml (lengths pre-converted to CSS pixels). The designmate
 * device is omitted: its config is broken upstream (the "285mmmm" typo
 * crashes Python vpype as well).
 */

import type { DeviceConfigData } from "../config";

export const BUNDLED_HPGL_DEVICES: Record<string, DeviceConfigData> = {
  "hp7475a": {
    "name": "hp7475a",
    "plotter_unit_length": 0.09403464566929134,
    "pen_count": 6,
    "info": "",
    "papers": [
      {
        "name": "a4",
        "paper_size": [
          1122.5196850393702,
          793.7007874015749
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          11040
        ],
        "y_range": [
          0,
          7721
        ],
        "y_axis_up": true,
        "origin_location": [
          37.795275590551185,
          778.5826771653544
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Metric mode.",
        "rotate_180": false,
        "set_ps": 4,
        "final_pu_params": "11040,7721",
        "aka_names": [
          "A4"
        ]
      },
      {
        "name": "a3",
        "paper_size": [
          1587.4015748031497,
          1122.5196850393702
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          16158
        ],
        "y_range": [
          0,
          11040
        ],
        "y_axis_up": true,
        "origin_location": [
          56.69291338582678,
          1084.724409448819
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Metric mode.",
        "rotate_180": false,
        "set_ps": 0,
        "final_pu_params": "0,11040",
        "aka_names": [
          "A3"
        ]
      },
      {
        "name": "a",
        "paper_size": [
          1056,
          816
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          10365
        ],
        "y_range": [
          0,
          7962
        ],
        "y_axis_up": true,
        "origin_location": [
          37.795275590551185,
          797.48031496063
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Imperial mode.",
        "rotate_180": false,
        "set_ps": 4,
        "final_pu_params": "10365,7962",
        "aka_names": [
          "ansi_a",
          "letter"
        ]
      },
      {
        "name": "b",
        "paper_size": [
          1632,
          1056
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          16640
        ],
        "y_range": [
          0,
          10365
        ],
        "y_axis_up": true,
        "origin_location": [
          56.69291338582678,
          1084.724409448819
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Imperial mode.",
        "rotate_180": false,
        "set_ps": 0,
        "final_pu_params": "0,10365",
        "aka_names": [
          "ansi_b",
          "tabloid"
        ]
      }
    ]
  },
  "hp7440a": {
    "name": "HP 7440a",
    "plotter_unit_length": 0.09403464566929134,
    "pen_count": 8,
    "info": "",
    "papers": [
      {
        "name": "a4",
        "paper_size": [
          1122.5196850393702,
          793.7007874015749
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          11040
        ],
        "y_range": [
          0,
          7721
        ],
        "y_axis_up": true,
        "origin_location": [
          56.69291338582678,
          755.9055118110236
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter dip switches must be set to Metric paper sizes mode.",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,7721",
        "aka_names": [
          "A4"
        ]
      }
    ]
  },
  "artisan": {
    "name": "Calcomp Artisan",
    "plotter_unit_length": 0.09403464566929134,
    "pen_count": 8,
    "info": "",
    "papers": [
      {
        "name": "a4",
        "paper_size": [
          1122.5196850393702,
          793.7007874015749
        ],
        "paper_orientation": null,
        "x_range": [
          -5146,
          5146
        ],
        "y_range": [
          -3746,
          3746
        ],
        "y_axis_up": true,
        "origin_location": [
          544.2519685039371,
          396.85039370078744
        ],
        "origin_location_reference": "topleft",
        "info": "Paper should be loaded in portrait",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "-5146,3746",
        "aka_names": [
          "A4"
        ]
      },
      {
        "name": "a3",
        "paper_size": [
          1587.4015748031497,
          1122.5196850393702
        ],
        "paper_orientation": null,
        "x_range": [
          -7686,
          7686
        ],
        "y_range": [
          -5397,
          5397
        ],
        "y_axis_up": true,
        "origin_location": [
          778.5826771653544,
          559.3700787401575
        ],
        "origin_location_reference": "topleft",
        "info": "Paper should be loaded in portrait",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "-7686,5397",
        "aka_names": [
          "A3"
        ]
      },
      {
        "name": "a2",
        "paper_size": [
          2245.0393700787404,
          1587.4015748031497
        ],
        "paper_orientation": null,
        "x_range": [
          -11115,
          11115
        ],
        "y_range": [
          -7937,
          7937
        ],
        "y_axis_up": true,
        "origin_location": [
          1107.4015748031497,
          793.7007874015749
        ],
        "origin_location_reference": "topleft",
        "info": "Paper should be loaded in portrait",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "-11115,7937",
        "aka_names": [
          "A2"
        ]
      },
      {
        "name": "a1",
        "paper_size": [
          3178.5826771653547,
          2245.0393700787404
        ],
        "paper_orientation": null,
        "x_range": [
          -16068,
          16068
        ],
        "y_range": [
          -11303,
          11303
        ],
        "y_axis_up": true,
        "origin_location": [
          1572.2834645669293,
          1122.5196850393702
        ],
        "origin_location_reference": "topleft",
        "info": "Paper should be loaded in portrait",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "-16068,11303",
        "aka_names": [
          "A1"
        ]
      }
    ]
  },
  "dmp_161": {
    "name": "Houston Instrument DMP-161",
    "plotter_unit_length": 0.09403464566929134,
    "pen_count": 8,
    "info": "Plotter set to auto rotation, this will plot a drawing in portrait layout regardless of the physical layout of the paper when loaded into the plotter.",
    "papers": [
      {
        "name": "a4",
        "paper_size": [
          1122.5196850393702,
          793.7007874015749
        ],
        "paper_orientation": null,
        "x_range": [
          -5379,
          5379
        ],
        "y_range": [
          -3648,
          3648
        ],
        "y_axis_up": true,
        "origin_location": [
          561.2598425196851,
          396.85039370078744
        ],
        "origin_location_reference": "topleft",
        "info": "The paper is loaded in landscape. All scaling turned off.",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "0,0",
        "aka_names": [
          "A4"
        ]
      },
      {
        "name": "a3",
        "paper_size": [
          1587.4015748031497,
          1122.5196850393702
        ],
        "paper_orientation": null,
        "x_range": [
          -7861,
          7861
        ],
        "y_range": [
          -5373,
          5373
        ],
        "y_axis_up": true,
        "origin_location": [
          793.7007874015749,
          561.2598425196851
        ],
        "origin_location_reference": "topleft",
        "info": "The paper is loaded in portrait. All scaling turned off.",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,0",
        "aka_names": [
          "A3"
        ]
      },
      {
        "name": "a2",
        "paper_size": [
          2245.0393700787404,
          1587.4015748031497
        ],
        "paper_orientation": null,
        "x_range": [
          -11301,
          11301
        ],
        "y_range": [
          -7824,
          7824
        ],
        "y_axis_up": true,
        "origin_location": [
          1122.5196850393702,
          793.7007874015749
        ],
        "origin_location_reference": "topleft",
        "info": "The paper is loaded in landscape. All scaling turned off.",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "0,0",
        "aka_names": [
          "A2"
        ]
      },
      {
        "name": "a1",
        "paper_size": [
          3178.5826771653547,
          2245.0393700787404
        ],
        "paper_orientation": null,
        "x_range": [
          -16182,
          16182
        ],
        "y_range": [
          -11313,
          11313
        ],
        "y_axis_up": true,
        "origin_location": [
          1587.4015748031497,
          1122.5196850393702
        ],
        "origin_location_reference": "topleft",
        "info": "The paper is loaded in portrait. All scaling turned off.",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,0",
        "aka_names": [
          "A1"
        ]
      }
    ]
  },
  "hp7550": {
    "name": "HP 7550a",
    "plotter_unit_length": 0.09403464566929134,
    "pen_count": 8,
    "info": "",
    "papers": [
      {
        "name": "a4",
        "paper_size": [
          1122.5196850393702,
          793.7007874015749
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          10870
        ],
        "y_range": [
          0,
          7600
        ],
        "y_axis_up": true,
        "origin_location": [
          45.35433070866142,
          778.5826771653544
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Metric mode.",
        "rotate_180": false,
        "set_ps": 4,
        "final_pu_params": "10870,7600",
        "aka_names": []
      },
      {
        "name": "a3",
        "paper_size": [
          1587.4015748031497,
          1122.5196850393702
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          15970
        ],
        "y_range": [
          0,
          10870
        ],
        "y_axis_up": true,
        "origin_location": [
          75.59055118110237,
          1077.1653543307089
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Metric mode.",
        "rotate_180": false,
        "set_ps": 0,
        "final_pu_params": "0,10870",
        "aka_names": []
      },
      {
        "name": "a",
        "paper_size": [
          1056,
          816
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          10170
        ],
        "y_range": [
          0,
          7840
        ],
        "y_axis_up": true,
        "origin_location": [
          45.35433070866142,
          797.48031496063
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Imperial mode.",
        "rotate_180": false,
        "set_ps": 4,
        "final_pu_params": "10170,7840",
        "aka_names": [
          "ansi_a",
          "letter",
          "A"
        ]
      },
      {
        "name": "b",
        "paper_size": [
          1632,
          1056
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          16540
        ],
        "y_range": [
          0,
          10170
        ],
        "y_axis_up": true,
        "origin_location": [
          75.59055118110237,
          1077.1653543307089
        ],
        "origin_location_reference": "topleft",
        "info": "The plotter must be configured in Imperial mode.",
        "rotate_180": false,
        "set_ps": 0,
        "final_pu_params": "0,10170",
        "aka_names": [
          "ansi_b",
          "tabloid",
          "B"
        ]
      }
    ]
  },
  "dxy": {
    "name": "Roland DXY 1xxx",
    "plotter_unit_length": 0.09448818897637797,
    "pen_count": 8,
    "info": "\nThis profile is for use with Expanded Plot Area as set via the dip switches.\nPage edge should be aligned with X=0 and Y=0.",
    "papers": [
      {
        "name": "a4",
        "paper_size": [
          1122.5196850393702,
          793.7007874015749
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          11880
        ],
        "y_range": [
          0,
          8400
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          793.7007874015749
        ],
        "origin_location_reference": "topleft",
        "info": "A4 Paper should be loaded landscape orientation on the plot bed",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,6040",
        "aka_names": [
          "A4"
        ]
      },
      {
        "name": "a4p",
        "paper_size": [
          793.7007874015749,
          1122.5196850393702
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          8400
        ],
        "y_range": [
          0,
          11880
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          1122.5196850393702
        ],
        "origin_location_reference": "topleft",
        "info": "A4 Paper should be loaded portrait orientation on the plot bed",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,6040",
        "aka_names": [
          "A4P",
          "A4p"
        ]
      },
      {
        "name": "a3",
        "paper_size": [
          1587.4015748031497,
          1122.5196850393702
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          16800
        ],
        "y_range": [
          0,
          11880
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          1122.5196850393702
        ],
        "origin_location_reference": "topleft",
        "info": "A3 Paper should be loaded landscape orientation on the plot bed.",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,6040",
        "aka_names": [
          "A3"
        ]
      },
      {
        "name": "a",
        "paper_size": [
          1056,
          816
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          10365
        ],
        "y_range": [
          0,
          7962
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          812.5984251968505
        ],
        "origin_location_reference": "topleft",
        "info": "ANSI A Paper should be loaded landscape orientation on the plot bed",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,6040",
        "aka_names": [
          "ansi_a",
          "letter",
          "A"
        ]
      },
      {
        "name": "ap",
        "paper_size": [
          816,
          1056
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          7962
        ],
        "y_range": [
          0,
          10365
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          1054.488188976378
        ],
        "origin_location_reference": "topleft",
        "info": "A4 Paper should be loaded portrait orientation on the plot bed",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,6040",
        "aka_names": [
          "AP",
          "ansi_a_portrait",
          "Ap",
          "letter_p"
        ]
      },
      {
        "name": "b",
        "paper_size": [
          1632,
          1056
        ],
        "paper_orientation": null,
        "x_range": [
          0,
          16640
        ],
        "y_range": [
          0,
          10365
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          1054.488188976378
        ],
        "origin_location_reference": "topleft",
        "info": "ANSI B Paper should be loaded landscape orientation on the plot bed",
        "rotate_180": false,
        "set_ps": null,
        "final_pu_params": "0,6040",
        "aka_names": [
          "ansi_b",
          "tabloid"
        ]
      }
    ]
  },
  "sketchmate": {
    "name": "Roland Sketchmate",
    "plotter_unit_length": 0.09448818897637797,
    "pen_count": 8,
    "info": "\nThis profile is for use with Expanded Plot Area as set via the dip switches.\nPage edge should be aligned with X=0 and Y=0.",
    "papers": [
      {
        "name": "a4",
        "paper_size": [
          1122.5196850393702,
          793.7007874015749
        ],
        "paper_orientation": null,
        "x_range": [
          400,
          11480
        ],
        "y_range": [
          400,
          8000
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          793.7007874015749
        ],
        "origin_location_reference": "topleft",
        "info": "A4 Paper will have a 10mm edge margin for holding strips",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "3000,8630",
        "aka_names": [
          "A4"
        ]
      },
      {
        "name": "a",
        "paper_size": [
          1056,
          816
        ],
        "paper_orientation": null,
        "x_range": [
          400,
          10760
        ],
        "y_range": [
          400,
          8240
        ],
        "y_axis_up": true,
        "origin_location": [
          0,
          816.3779527559057
        ],
        "origin_location_reference": "topleft",
        "info": "ANSI A Paper will have a 10mm edge margin for holding strips",
        "rotate_180": true,
        "set_ps": null,
        "final_pu_params": "3000,8630",
        "aka_names": [
          "ansi_a",
          "letter",
          "A"
        ]
      }
    ]
  }
};
