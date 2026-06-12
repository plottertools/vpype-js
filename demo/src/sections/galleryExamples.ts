import type { ColorMode } from "vpype-js";

export interface GalleryExample {
  id: string;
  title: string;
  description: string;
  pipeline: string;
  colorMode?: ColorMode;
  seed?: number;
}

/** All pipelines are file-free and smoke-tested headlessly against dist. */
export const GALLERY_EXAMPLES: GalleryExample[] = [
  {
    id: "fan",
    title: "Fan",
    description: "repeat block + a JS expression rotating each blade about a fixed origin.",
    pipeline:
      "repeat 7 rect 0 0 5cm 6mm rotate -o 0 0 '%_i*12%' end linemerge linesort layout -m 2cm a6",
  },
  {
    id: "schotter",
    title: "Schotter (after Georg Nees)",
    description:
      "The 1968 plotter classic: a grid whose disorder grows row by row via the _y variable.",
    pipeline:
      "grid -o 1.2cm 1.2cm 8 12 rect 0 0 1.1cm 1.1cm rotate '%(Math.random()-0.5)*_y*9%' translate '%(Math.random()-0.5)*_y*1.5%' '%(Math.random()-0.5)*_y*1.5%' end layout -m 1.5cm a5",
    seed: 7,
  },
  {
    id: "spiral",
    title: "Spiral",
    description: "repeat as a parametric loop — 300 line segments merged into one stroke.",
    pipeline:
      "repeat 300 line '%Math.cos(_i*0.31)*_i/2%' '%Math.sin(_i*0.31)*_i/2%' '%Math.cos((_i+1)*0.31)*(_i+1)/2%' '%Math.sin((_i+1)*0.31)*(_i+1)/2%' end linemerge layout -m 1.5cm a6",
  },
  {
    id: "moire",
    title: "Moiré rings",
    description: "Two offset stacks of concentric circles on separate pens interfere.",
    pipeline:
      "repeat 22 circle 0 0 '%(_i+1)*2%mm' end repeat 22 circle 3mm 0 '%(_i+1)*2%mm' -l 2 end pens rgb layout a6",
  },
  {
    id: "cmyk",
    title: "CMYK grid",
    description: "grid block + pens cmyk: each cell lands on its own pen layer.",
    pipeline:
      "grid -o 4cm 4cm 2 2 random -n 30 -a 3.5cm 3.5cm -l '%_i+1%' end pens cmyk layout a6",
  },
  {
    id: "specimen",
    title: "Hershey specimen",
    description: "Five of the 32 bundled single-stroke fonts, plotted as pure polylines.",
    pipeline:
      "text -f futural -s 18 -p 0 0 'futural' text -f futuram -s 18 -p 0 1cm 'futuram' text -f scripts -s 18 -p 0 2cm 'scripts' text -f gothiceng -s 18 -p 0 3cm 'gothiceng' text -f timesib -s 18 -p 0 4cm 'timesib' layout a6",
    colorMode: "none",
  },
  {
    id: "paragraph",
    title: "Justified paragraph",
    description: "Word-wrapped and justified Hershey text — typesetting for pens.",
    pipeline:
      "text -w 9cm -j 'The quick brown fox jumps over the lazy dog, and the plotter draws every single stroke of it with one pen and a great deal of patience.' layout -m 2cm a6",
    colorMode: "none",
  },
  {
    id: "squiggles",
    title: "Squiggles",
    description: "Perlin-noise displacement gives clean rings a hand-drawn tremor.",
    pipeline:
      "repeat 12 circle 0 0 '%(_i+1)*4%mm' end squiggles -a 1mm -p 8mm layout a6",
  },
  {
    id: "optimize",
    title: "Optimization, visualized",
    description:
      "150 random lines shattered into segments, then linemerge + linesort puts them back in plotting order — check the pen-up stats in the playground.",
    pipeline:
      "random -n 150 -a 9cm 9cm splitall linemerge --tolerance 0.5mm linesort layout a6",
    colorMode: "path",
  },
  {
    id: "snap",
    title: "Snap to grid",
    description: "Random scribbles quantized onto a 3mm grid — instant circuit-board energy.",
    pipeline: "random -n 60 -a 8cm 8cm snap 3mm layout a6",
    seed: 1234,
  },
  {
    id: "sunburst",
    title: "Sunburst arcs",
    description: "Two rings of arc segments on separate pens, phase-shifted by expressions.",
    pipeline:
      "repeat 36 arc 0 0 4cm 4cm '%_i*10%' '%_i*10+50%' end repeat 36 arc 0 0 3cm 3cm '%_i*10+5%' '%_i*10+45%' -l 2 end pens rgb layout a6",
  },
  {
    id: "multipass",
    title: "Multipass frame",
    description: "frame wraps the bounding box; multipass retraces every path for inky lines.",
    pipeline: "random -n 40 -a 7cm 7cm frame -o 5mm multipass --count 3 layout a6",
    seed: 99,
  },
];
