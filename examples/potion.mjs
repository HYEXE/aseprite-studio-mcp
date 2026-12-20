// Intentional defects for the repair exercise. Mirror a half-sprite across its neck.
const half = [
  "................",
  "................",
  "............kkkk",
  "...........kssss",
  "...........ksooo",
  "...........ksooo",
  ".........kkkkkkk",
  "........kwwwwwww",
  "........kwbbbbbb",
  ".........kkkbbbb",
  "...........kbwww",
  "...........kbwbb",
  "..........kkbwbb",
  "........kkbbwwbb",
  ".......kbwwwbbbb",
  "......kbwwbbbbbb",
  ".....kbwwbbppppp",
  ".....kbwppplllll",
  "....kbwpllrrrrrr",
  "....kbwplrrrwwrr",
  "....kbwprrrwwwwr",
  "....kbbprrrwwwww",
  "....kbbprrrrwwww",
  ".....kbprrrrrwww",
  ".....kbprrrrrrww",
  "......kbprddrrrw",
  ".......kbpprdddd",
  "........kkbbpppp",
  "..........kkkbbb",
  ".............kkk",
  "................",
  "................",
];
const colors = {
  k: "#28203F",
  s: "#FFCC75",
  o: "#B9613C",
  w: "#FFF6D9",
  b: "#80DCD9",
  p: "#A12D64",
  l: "#FFAF99",
  r: "#F6587B",
  d: "#D23566",
};
const rows = half.map((row) => row + [...row].reverse().join(""));
export const potion = {
  output: "potion",
  width: 32,
  height: 32,
  base: "Elixir",
  palette: Object.values(colors),
  colors: { ...colors, x: "#00FF00", a: "#FFF6D980" },
  patches: [
    { layer: 1, frame: 1, x: 0, y: 0, rows },
    { layer: 1, frame: 1, x: 2, y: 5, rows: ["k"] },
    { layer: 1, frame: 1, x: 9, y: 20, rows: ["xx"] },
    { layer: 1, frame: 1, x: 12, y: 7, rows: ["a"] },
  ],
};

// This example is intentionally symmetric. Never assume that for arbitrary art.
export function planRepair(report) {
  const { outside, isolated, grid, width } = report;
  if (
    !grid ||
    outside.count !== outside.samples.length ||
    isolated.count !== isolated.samples.length
  )
    throw Error("Need complete samples and a compact full-sprite grid");
  const mirror = ({ x, y }) => grid.legend[grid.rows[y][width - 1 - x]];
  const pairs = new Map();
  for (const pixel of outside.samples) {
    const to = mirror(pixel);
    if (
      !report.palette.includes(to) ||
      (pairs.has(pixel.color) && pairs.get(pixel.color) !== to)
    )
      throw Error("Ambiguous mirror color");
    pairs.set(pixel.color, to);
  }
  const patches = isolated.samples.map((pixel) => {
    if (mirror(pixel)) throw Error("Potential intentional detail");
    return { layer: 1, frame: 1, x: pixel.x, y: pixel.y, rows: ["_"] };
  });
  return {
    source: potion.output,
    guard: { frames: [1], maxPixels: outside.count + patches.length },
    patches,
    draw: [
      {
        type: "remap",
        frame: 1,
        layer: 1,
        map: Array.from(pairs, ([from, to]) => ({ from, to })),
      },
    ],
  };
}
