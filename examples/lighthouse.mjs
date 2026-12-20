// A complete create request. Import the plan or run the file to print JSON.
import { pathToFileURL } from "node:url";
const draw = [];
let layer = 1;
function add(type, color, args) {
  draw.push({ type, layer, frame: 1, color, ...args });
}
const rect = (x, y, width, height, c) =>
  add("rectangle", c, { x, y, width, height, filled: true });
const oval = (x, y, width, height, c) =>
  add("ellipse", c, { x, y, width, height, filled: true });
const poly = (c, ...pts) =>
  add("polygon", c, { filled: true, points: pts.map(([x, y]) => ({ x, y })) });
const ink = "#151B3B",
  sand = "#FFDE9F",
  cream = "#FFF1BC",
  red = "#E96357",
  shade = "#A74354";
[
  "#282553",
  "#423568",
  "#684273",
  "#995477",
  "#DC6C73",
  "#FF966D",
  "#FFBF7E",
].forEach((c, i) => rect(0, i * 6, 80, 6, c));
oval(12, 19, 20, 20, sand);
for (const [x, y] of [
  [6, 8],
  [31, 3],
  [38, 12],
  [12, 15],
  [73, 10],
  [42, 19],
  [23, 9],
  [64, 4],
  [4, 21],
]) {
  rect(x, y, 1, 1, cream);
}
rect(16, 6, 1, 5, cream);
rect(14, 8, 5, 1, cream);
rect(8, 30, 13, 1, "#FF966D");
rect(26, 34, 11, 1, "#FF966D");
layer = 2;
rect(0, 38, 80, 18, "#4E477A");
rect(0, 44, 80, 12, "#303461");
rect(0, 51, 80, 5, "#22274D");
for (let i = 0; i < 17; i++) {
  const x = (i * 17) % 73;
  rect(x, 39 + ((i * 7) % 16), 1 + (i % 6), 1, "#686398");
}
for (let i = 0; i < 8; i++)
  rect(
    15 + ((i * 5) % 8),
    38 + 2 * i,
    12 - i,
    1,
    i < 4 ? "#FFAC76" : "#B56883",
  );
poly("#5B4166", [0, 32], [6, 35], [10, 35], [15, 38], [0, 38]);
layer = 3;
poly(
  ink,
  [30, 55],
  [35, 50],
  [43, 49],
  [48, 41],
  [56, 42],
  [63, 39],
  [70, 44],
  [79, 45],
  [79, 55],
);
poly(
  "#604164",
  [41, 48],
  [48, 41],
  [56, 42],
  [63, 39],
  [70, 44],
  [62, 43],
  [54, 46],
  [49, 45],
);
poly("#C4635C", [41, 48], [48, 41], [57, 42], [49, 43]);
poly(ink, [48, 42], [52, 18], [61, 18], [65, 42]);
poly("#AD7277", [50, 41], [53, 19], [60, 19], [63, 41]);
poly(cream, [50, 41], [53, 19], [57, 19], [56, 41]);
for (const [y, w] of [
  [23, 9],
  [33, 11],
]) {
  const x = y === 23 ? 52 : 51;
  rect(x, y, w, 5, shade);
  rect(x, y, 5, 5, red);
}
rect(54, 36, 3, 6, ink);
rect(54, 30, 2, 2, ink);
rect(49, 17, 15, 2, ink);
rect(51, 11, 11, 6, ink);
rect(52, 12, 9, 5, sand);
rect(53, 13, 4, 3, cream);
rect(58, 12, 1, 5, shade);
poly(ink, [49, 11], [56, 6], [63, 11]);
rect(56, 4, 1, 4, ink);
rect(56, 4, 4, 2, red);
rect(46, 52, 6, 1, "#39345B");
rect(64, 47, 10, 1, "#39345B");
export const plan = {
  output: "lighthouse",
  width: 80,
  height: 56,
  base: "Dusk",
  layers: ["Sea", "Beacon"],
  draw,
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(plan, null, 2));
