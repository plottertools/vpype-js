"""Convert vpype's pickled Hershey fonts to TypeScript modules.

Run with:  uvx --from ./vpype-master python scripts/convert-fonts.py

Writes src/fonts/data/<name>.ts for each font plus the generated loader map in
src/fonts/loaders.ts. Glyph structure: [lt, rt, [[x0, y0, x1, y1, ...], ...]]
with lines flattened to interleaved coordinate arrays (vpype-js Line format).
"""

import json
import pathlib
import pickle

FONT_DIR = pathlib.Path("vpype-master/vpype/fonts")
OUT_DIR = pathlib.Path("src/fonts/data")
OUT_DIR.mkdir(parents=True, exist_ok=True)

names = sorted(p.stem for p in FONT_DIR.glob("*.pickle"))

for name in names:
    with open(FONT_DIR / f"{name}.pickle", "rb") as fp:
        font_data = pickle.load(fp)

    glyphs = []
    for lt, rt, lines in font_data:
        flat_lines = []
        for line in lines:
            flat = []
            for x, y in line:
                flat.extend([x, y])
            flat_lines.append(flat)
        glyphs.append([lt, rt, flat_lines])

    ts = (
        "// GENERATED FILE - do not edit. Regenerate with:\n"
        "//   uvx --from ./vpype-master python scripts/convert-fonts.py\n"
        'import type { FontData } from "../types";\n\n'
        f"const data: FontData = {json.dumps(glyphs, separators=(',', ':'))};\n\n"
        "export default data;\n"
    )
    (OUT_DIR / f"{name}.ts").write_text(ts)
    print(f"wrote {name}.ts ({len(glyphs)} glyphs)")

# generated loader map
loaders = "\n".join(
    f'  {name}: () => import("./data/{name}"),' for name in names
)
loader_ts = (
    "// GENERATED FILE - do not edit. Regenerate with:\n"
    "//   uvx --from ./vpype-master python scripts/convert-fonts.py\n"
    'import type { FontData } from "./types";\n\n'
    "/** Available Hershey font names. */\n"
    f"export const FONT_NAMES = {json.dumps(names)} as const;\n\n"
    "export const FONT_LOADERS: Record<string, () => Promise<{ default: FontData }>> = {\n"
    f"{loaders}\n"
    "};\n"
)
pathlib.Path("src/fonts/loaders.ts").write_text(loader_ts)
print(f"wrote loaders.ts ({len(names)} fonts)")
