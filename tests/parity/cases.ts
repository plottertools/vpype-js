/**
 * Parity test cases: pipelines run through both Python vpype and vpype-js,
 * with dbsample/dbdump JSON outputs compared.
 *
 * mode:
 *  - "exact": identical structure (layers, line counts, point counts) and
 *    coordinates within 1e-6 (geometry without curves).
 *  - "approx": same layers and line counts; total length, pen-up length and
 *    bounds within relative tolerance (curved geometry, where quantization
 *    step counts may differ by ±1 due to differing curve-length estimates).
 *  - "stdout": the pipeline's raw stdout is compared byte-for-byte (no
 *    dbsample/dbdump appended); used for HPGL output.
 */

export interface ParityCase {
  name: string;
  pipeline: string;
  mode: "exact" | "approx" | "stdout";
}

const ML = "tests/fixtures/test_svg/misc/multilayer.svg";
const BEZ = "tests/fixtures/test_svg/misc/few_beziers.svg";
const CIRC = "tests/fixtures/test_svg/misc/few_circles.svg";
const SHAPES = "tests/fixtures/test_svg/misc/all_shapes.svg";

export const PARITY_CASES: ParityCase[] = [
  // pure geometry generation (no SVG reading)
  { name: "gen-line", pipeline: "line 0 0 10cm 5cm", mode: "exact" },
  { name: "gen-rect", pipeline: "rect 1cm 1cm 10cm 5cm", mode: "exact" },
  { name: "gen-rect-rounded", pipeline: "rect -r 5mm 5mm 5mm 5mm 1cm 1cm 10cm 5cm", mode: "exact" },
  { name: "gen-circle", pipeline: "circle 3cm 3cm 2cm", mode: "exact" },
  { name: "gen-arc", pipeline: "arc 3cm 3cm 2cm 1cm 45 270", mode: "exact" },
  { name: "gen-frame", pipeline: "line 1cm 1cm 5cm 8cm frame -o 5mm", mode: "exact" },
  {
    name: "gen-multilayer",
    pipeline: "line -l 1 0 0 1cm 1cm circle -l 2 0 0 1cm rect -l 3 0 0 2cm 2cm",
    mode: "exact",
  },

  // SVG reading
  { name: "read-multilayer", pipeline: `read ${ML}`, mode: "exact" },
  { name: "read-single", pipeline: `read -m ${ML}`, mode: "exact" },
  { name: "read-attr", pipeline: `read -a stroke ${ML}`, mode: "exact" },
  { name: "read-no-crop", pipeline: `read -c ${ML}`, mode: "exact" },
  { name: "read-beziers", pipeline: `read ${BEZ}`, mode: "approx" },
  { name: "read-circles", pipeline: `read ${CIRC}`, mode: "approx" },
  { name: "read-shapes", pipeline: `read ${SHAPES}`, mode: "approx" },

  // operations on non-curved input
  { name: "op-linemerge", pipeline: `read ${ML} linemerge -t 1mm`, mode: "exact" },
  { name: "op-linemerge-noflip", pipeline: `read ${ML} linemerge -t 1mm -f`, mode: "exact" },
  { name: "op-linesort", pipeline: `read ${ML} linesort`, mode: "exact" },
  { name: "op-linesort-noflip", pipeline: `read ${ML} linesort -f`, mode: "exact" },
  {
    name: "op-linesort-two-opt",
    pipeline: `read ${ML} linesort --two-opt --passes 20`,
    mode: "exact",
  },
  { name: "op-linesimplify", pipeline: `read ${ML} linesimplify -t 1mm`, mode: "exact" },
  { name: "op-multipass", pipeline: `read ${ML} multipass -n 3`, mode: "exact" },
  { name: "op-splitall", pipeline: `read ${ML} splitall`, mode: "exact" },
  { name: "op-splitall-merge", pipeline: `read ${ML} splitall linemerge`, mode: "exact" },
  { name: "op-filter", pipeline: `read ${ML} filter --min-length 10cm`, mode: "exact" },
  { name: "op-filter-closed", pipeline: `read ${ML} filter --closed -t 1mm`, mode: "exact" },
  { name: "op-crop", pipeline: `read ${ML} crop 1cm 1cm 10cm 10cm`, mode: "exact" },
  { name: "op-trim", pipeline: `read ${ML} trim 5mm 1cm`, mode: "exact" },
  { name: "op-snap", pipeline: `read ${ML} snap 2mm`, mode: "exact" },
  // note: `reverse -f` is not testable via dbsample (np.flip's non-contiguous
  // view crashes Python vpype's as_vector); -f is covered by unit tests
  { name: "op-reverse", pipeline: `read ${ML} reverse`, mode: "exact" },
  { name: "op-splitdist", pipeline: `read ${ML} splitdist 10cm`, mode: "exact" },
  { name: "op-circlecrop", pipeline: `read ${ML} circlecrop 8cm 8cm 5cm`, mode: "approx" },

  // transforms
  { name: "tf-translate", pipeline: `read ${ML} translate 1cm -5mm`, mode: "exact" },
  { name: "tf-scale", pipeline: `read ${ML} scale 1.5 0.5`, mode: "exact" },
  { name: "tf-scale-origin", pipeline: `read ${ML} scale -o 0 0 2 2`, mode: "exact" },
  { name: "tf-scaleto", pipeline: `read ${ML} scaleto 10cm 10cm`, mode: "exact" },
  { name: "tf-rotate", pipeline: `read ${ML} rotate 30`, mode: "exact" },
  { name: "tf-skew", pipeline: `read ${ML} skew 10 20`, mode: "exact" },
  { name: "tf-layer", pipeline: `read ${ML} translate -l 2 5cm 0`, mode: "exact" },

  // document operations
  { name: "doc-pagesize", pipeline: `read ${ML} pagesize -l a4`, mode: "exact" },
  { name: "doc-layout", pipeline: `read ${ML} layout -m 1cm a4`, mode: "exact" },
  { name: "doc-layout-tight", pipeline: `read ${ML} layout -m 5mm tight`, mode: "exact" },
  {
    name: "doc-layout-align",
    pipeline: `read ${ML} layout -m 1cm -h left -v top a4`,
    mode: "exact",
  },
  { name: "doc-pagerotate", pipeline: `read ${ML} pagerotate`, mode: "exact" },

  // layer operations
  { name: "layer-lcopy", pipeline: `read ${ML} lcopy 2 new`, mode: "exact" },
  { name: "layer-lmove", pipeline: `read ${ML} lmove 2,3 1`, mode: "exact" },
  { name: "layer-ldelete", pipeline: `read ${ML} ldelete 2`, mode: "exact" },
  { name: "layer-ldelete-keep", pipeline: `read ${ML} ldelete -k 2`, mode: "exact" },
  { name: "layer-lswap", pipeline: `read ${ML} lswap 2 3`, mode: "exact" },
  { name: "layer-lreverse", pipeline: `read ${ML} lreverse 2`, mode: "exact" },

  // blocks (expressions restricted to forms where JS and Python agree and the
  // result feeds a numeric option type; no spaces so argv splitting works)
  { name: "block-repeat", pipeline: "repeat 3 line 0 0 1cm 1cm end", mode: "exact" },
  {
    name: "block-repeat-expr",
    pipeline: "repeat 3 line -l %_i+1% 0 %_i*1*cm% 1cm 1cm end",
    mode: "exact",
  },
  {
    name: "block-grid",
    pipeline: "begin grid -o 3cm 3cm 2 3 circle -l new 0 0 1cm end",
    mode: "exact",
  },
  {
    name: "block-grid-expr",
    pipeline: "grid -o 2cm 2cm 2 2 line 0 0 1cm 1cm rotate %_i*10% end",
    mode: "exact",
  },
  {
    name: "block-grid-keep-page",
    pipeline: "pagesize a4 grid -k -o 1cm 1cm 2 2 line 0 0 1cm 1cm end",
    mode: "exact",
  },
  {
    name: "block-forlayer",
    pipeline: `read ${ML} forlayer translate 1cm 0 end`,
    mode: "exact",
  },
  {
    name: "block-forlayer-expr",
    pipeline: `read ${ML} forlayer translate %_lid*1*cm% 0 end`,
    mode: "exact",
  },
  {
    name: "block-nested",
    pipeline: "grid -o 5cm 5cm 2 1 repeat 2 line 0 %_i*1*cm% 1cm 1cm end end",
    mode: "exact",
  },
  { name: "block-eval", pipeline: "eval m=2*1*cm line 0 0 %m% %m/2%", mode: "exact" },

  // Hershey text (glyph coordinates should match exactly)
  { name: "text-simple", pipeline: "text 'Hello World'", mode: "exact" },
  {
    name: "text-font-size-align",
    pipeline: "text -f timesib -s 24 -a center 'Plotter Text'",
    mode: "exact",
  },
  { name: "text-gothic", pipeline: "text -f gothiceng -s 36 Calligraphy", mode: "exact" },
  {
    name: "text-block-wrap",
    pipeline: "text -w 5cm 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do'",
    mode: "exact",
  },
  {
    name: "text-block-justify",
    pipeline:
      "text -w 5cm -j -a left 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do'",
    mode: "exact",
  },
  {
    name: "text-position",
    pipeline: "text -p 2cm 3cm -s 12 -f rowmans Positioned",
    mode: "exact",
  },

  // HPGL output (byte-exact stdout comparison)
  {
    name: "hpgl-hp7475a-rel",
    pipeline: "rect 3cm 3cm 10cm 8cm circle 8cm 7cm 2cm pagesize a4 write -d hp7475a -f hpgl -q -",
    mode: "stdout",
  },
  {
    name: "hpgl-dxy-abs",
    pipeline: "rect 3cm 3cm 10cm 8cm pagesize a4 write -d dxy -f hpgl -q -a -",
    mode: "stdout",
  },
  {
    name: "hpgl-artisan-center",
    pipeline: "circle 5cm 5cm 3cm pagesize a3 write -d artisan -f hpgl -q -c -vs 20 -",
    mode: "stdout",
  },

  // longer chains
  {
    name: "chain-optimize",
    pipeline: `read ${ML} linemerge -t 0.5mm linesort linesimplify -t 0.1mm multipass`,
    mode: "exact",
  },
  {
    name: "chain-beziers-optimize",
    pipeline: `read ${BEZ} linemerge linesort linesimplify`,
    mode: "approx",
  },
];
