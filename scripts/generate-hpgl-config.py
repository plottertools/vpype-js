"""Dump vpype's bundled plotter device configs as JSON (lengths in px).

Run with:  uvx --from ./vpype-master python scripts/generate-hpgl-config.py

The output reproduces exactly what Python vpype computes from
vpype_config.toml (including any quirks in the TOML), guaranteeing parity.
"""

import dataclasses
import json
import sys

from vpype.config import config_manager


def paper_to_dict(paper):
    d = dataclasses.asdict(paper)
    return {
        "name": d["name"],
        "paper_size": list(d["paper_size"]) if d["paper_size"] else None,
        "paper_orientation": d["paper_orientation"],
        "x_range": list(d["x_range"]) if d["x_range"] else None,
        "y_range": list(d["y_range"]) if d["y_range"] else None,
        "y_axis_up": d["y_axis_up"],
        "origin_location": list(d["origin_location"]),
        "origin_location_reference": d["origin_location_reference"],
        "info": d["info"],
        "rotate_180": d["rotate_180"],
        "set_ps": d["set_ps"],
        "final_pu_params": d["final_pu_params"],
        "aka_names": list(d["aka_names"]),
    }


devices = {}
for name in config_manager.get_plotter_list():
    try:
        plotter = config_manager.get_plotter_config(name)
    except Exception as exc:  # noqa: BLE001
        # e.g. the "285mmmm" typo in designmate's a3 config crashes Python
        # vpype too; such devices are unusable upstream, so we skip them
        print(f"skipping broken device '{name}': {exc}", file=sys.stderr)
        continue
    devices[name] = {
        "name": plotter.name,
        "plotter_unit_length": plotter.plotter_unit_length,
        "pen_count": plotter.pen_count,
        "info": plotter.info,
        "papers": [paper_to_dict(p) for p in plotter.paper_configs],
    }

json.dump(devices, sys.stdout, indent=2)
