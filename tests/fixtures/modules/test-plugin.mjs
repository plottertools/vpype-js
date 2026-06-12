export default function (api) {
  api.registerCommand({
    name: "starbox",
    group: "Plugins",
    kind: "generator",
    help: "Test plugin: generate a box.",
    args: [{ name: "size", type: api.optionTypes.LengthType }],
    execute: (opts) => {
      const s = opts.size;
      return new api.LineCollection([[0, 0, s, 0, s, s, 0, s, 0, 0]]);
    },
  });
}
