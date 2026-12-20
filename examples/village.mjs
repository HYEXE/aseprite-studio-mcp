import { colors as fox, pose } from "./fox.mjs";
export const colors = {
  ...fox,
  A: "#193c41",
  B: "#23544c",
  C: "#287356",
  D: "#409354",
  E: "#66b552",
  F: "#9bd459",
  G: "#d8ea78",
  H: "#89c757",
  I: "#a2d657",
  J: "#b8df61",
  K: "#589c50",
  L: "#457a54",
  M: "#76483c",
  N: "#a6623e",
  O: "#d99254",
  P: "#ffcc78",
  Q: "#ffe8ab",
  R: "#b3704f",
  S: "#96503e",
  T: "#b95241",
  U: "#df6442",
  V: "#fa8b4d",
  W: "#ffc16a",
  X: "#236373",
  Y: "#319394",
  Z: "#56b9a5",
  0: "#a18069",
  1: "#c6a37c",
  2: "#dfbd90",
  3: "#efcf9b",
  4: "#ffe3ab",
  5: "#207692",
  6: "#35a5b2",
  7: "#5bced1",
  8: "#a9ebd4",
  9: "#eaf8ce",
  "!": "#ea4562",
  "@": "#ff8680",
  $: "#f9bc39",
  "%": "#fefaac",
  "&": "#5a4247",
  "+": "#3e3040",
  "-": "#dca365",
  "=": "#55647b",
  "?": "#85a8ac",
  ":": "#438eb3",
  ";": "#73c3d7",
  "/": "#96e2df",
};
const W = 320,
  H = 192;
let seed = 732;
const rand = (n) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
};
function art(w = W, h = H) {
  const a = Array.from({ length: h }, () => Array(w).fill("_"));
  const dot = (x, y, c) => {
    if (x >= 0 && x < w && y >= 0 && y < h) a[y][x] = c;
  };
  const box = (x, y, u, v, c) => {
    for (let b = 0; b < v; b++)
      for (let i = 0; i < u; i++) dot(x + i, y + b, c);
  };
  const oval = (x, y, r, t, c) => {
    for (let j = -t; j <= t; j++) {
      const d = Math.round(r * Math.sqrt(1 - (j / (t + 0.45)) ** 2));
      box(x - d, y + j, 2 * d + 1, 1, c);
    }
  };
  const line = (x, y, X, Y, c) => {
    const d = Math.max(1, Math.abs(X - x), Math.abs(Y - y));
    for (let i = 0; i <= d; i++)
      dot(
        Math.round(x + ((X - x) * i) / d),
        Math.round(y + ((Y - y) * i) / d),
        c,
      );
  };
  const stamp = (x, y, rows) =>
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c !== ".") dot(x + i, y + j, c);
      }),
    );
  return {
    a,
    dot,
    box,
    oval,
    line,
    stamp,
    rows: () => a.map((r) => r.join("")),
  };
}
const terrain = [];
function tile(kind, paint) {
  const t = art(16, 16);
  paint(t);
  terrain.push({ kind, rows: t.rows() });
  return terrain.length;
}
const grass = Array.from({ length: 6 }, (_, i) =>
  tile("grass", ({ box, stamp }) => {
    box(0, 0, 16, 16, "H");
    for (let j = 0; j < 5; j++)
      box(rand(14), rand(16), 2 + rand(2), 1, j % 2 ? "I" : "E");
    if (i < 4) stamp(2 + rand(7), 3 + rand(7), [".J..J.", "EJ.EJ.", ".EKE.."]);
    if (i === 5) stamp(5, 6, ["..w..", ".w$w.", "..w.E", ".EKE."]);
  }),
);
const paved = (x, y) =>
  y === 7 ||
  y === 8 ||
  ([3, 9, 10, 16].includes(x) && y > 3 && y < 7) ||
  ([9, 10].includes(x) && y >= 9);
const masks = new Map();
function road(x, y) {
  const mask = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ].reduce((m, [dx, dy], i) => m | (paved(x + dx, y + dy) ? 1 << i : 0), 0);
  const key = mask * 3 + rand(3);
  if (!masks.has(key))
    masks.set(
      key,
      tile("stone", ({ box, dot }) => {
        box(0, 0, 16, 16, "1");
        for (let j = 0; j < 3; j++) {
          const v = [0, 5, 11][j],
            height = [5, 6, 5][j];
          for (let x = -rand(7); x < 16;) {
            const n = 6 + rand(6),
              color = rand(3) ? "3" : "2";
            box(x + 1, v, n - 2, height - 1, color);
            box(x, v + 1, n - 1, height - 3, color);
            box(x + 1, v, n - 3, 1, "4");
            dot(x + 1, v + height - 2, "2");
            x += n;
          }
        }
        for (let i = 0; i < 16; i++) {
          if (!(mask & 1)) {
            box(i, 0, 1, 2 + rand(2), "K");
            dot(i, 0, "H");
          }
          if (!(mask & 4)) {
            box(i, 14 - rand(2), 1, 3, "H");
            dot(i, 13, "I");
          }
          if (!(mask & 8)) box(0, i, 2 + rand(2), 1, "H");
          if (!(mask & 2)) box(14 - rand(2), i, 3, 1, "H");
        }
      }),
    );
  return masks.get(key);
}
const ground = Array.from({ length: 12 }, (_, y) =>
  Array.from({ length: 20 }, (_, x) =>
    paved(x, y) ? road(x, y) : grass[rand(6)],
  ),
);
const { box, dot, oval, line, stamp, a } = art();
function tuft(x, y, tone = 0) {
  const [shade, dark, mid, lite, hi] = tone
    ? ["A", "B", "C", "D", "E"]
    : ["B", "C", "D", "E", "F"];
  oval(x, y, 10, 7, shade);
  for (const [dx, dy, r] of [
    [-6, 0, 5],
    [6, -1, 6],
    [0, -5, 7],
    [1, 1, 6],
  ]) {
    oval(x + dx, y + dy, r, r, dark);
    oval(x + dx - 1, y + dy - 1, r - 1, r - 2, mid);
    oval(x + dx - 2, y + dy - 3, r - 2, r - 3, lite);
    for (let i = 0; i < 4; i++)
      box(x + dx - 4 + rand(6), y + dy - 4 + rand(4), 2, 1, hi);
  }
}
function blossom(x, y, color) {
  box(x - 1, y, 3, 1, color);
  box(x, y - 1, 1, 3, color);
  dot(x, y, "$");
}
function tree(x, y, shade = 0) {
  oval(x + 3, y, 19, 5, "K");
  oval(x + 2, y, 12, 3, "L");
  box(x - 5, y - 25, 11, 25, "+");
  box(x - 4, y - 25, 9, 24, "M");
  box(x - 3, y - 11, 3, 10, "N");
  line(x - 3, y - 6, x - 7, y, "M");
  line(x + 3, y - 6, x + 7, y, "M");
  oval(x, y - 28, 20, 17, "A");
  for (const [dx, dy] of [
    [-10, -22],
    [10, -22],
    [0, -19],
    [-12, -32],
    [10, -33],
    [0, -39],
    [-2, -28],
  ])
    tuft(x + dx, y + dy, shade);
  for (let j = 0; j < 9; j++) {
    const u = x + rand(31) - 15,
      v = y - 22 - rand(16);
    if (!shade && j % 2 === 0) {
      oval(u, v, 2, 2, "r");
      box(u - 1, v - 1, 3, 2, "!");
      dot(u - 1, v - 1, "w");
    } else box(u, v, 3, 1, shade ? "F" : "G");
  }
}
function fence(x, y, n) {
  for (let i of [3, 9]) {
    box(x, y + i, n * 9, 4, "M");
    box(x, y + i, n * 9, 2, "O");
    box(x, y + i, n * 9, 1, "P");
  }
  for (let i = 0; i <= n; i++)
    stamp(x + i * 9, y, [
      "..P..",
      ".PQP.",
      "MPPPM",
      "MPOPM",
      "MPOOM",
      "MPOOM",
      "MPOOM",
      "MPOOM",
      "MPOOM",
      "MPOOM",
      "MPOOM",
      "MPOOM",
      "MNNNM",
      "MMMMM",
    ]);
}
function windowAt(x, y) {
  box(x - 1, y - 1, 14, 16, "M");
  box(x, y, 12, 13, "P");
  box(x + 1, y + 1, 10, 11, "+");
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      box(x + 2 + i * 5, y + 2 + j * 5, 3, 4, j ? "$" : "W");
      box(x + 2 + i * 5, y + 2 + j * 5, 3, 2, "%");
    }
  box(x - 2, y + 13, 16, 2, "M");
  box(x - 2, y + 13, 16, 1, "Q");
}
function house(x, y, w, blue = false) {
  const left = x - w / 2;
  const [dark, mid, light, high] = blue
    ? ["d", "X", "Y", "Z"]
    : ["S", "T", "U", "V"];
  oval(x + 4, y + 1, w / 2 + 6, 6, "K");
  box(left, y - 42, w, 43, "+");
  box(left + 2, y - 41, w - 4, 38, "Q");
  box(left + 2, y - 37, w - 4, 9, "P");
  for (let i = 0; i < 31; i++)
    box(left + 2 + rand(w - 7), y - 30 + rand(24), 3, 1, "P");
  box(left + 1, y - 4, w - 2, 4, "&");
  for (let j = 1; j < w - 3; j += 7) box(left + j, y - 4, 6, 3, "0");
  for (let j of [left + 1, left + w - 5]) {
    box(j, y - 35, 4, 31, "M");
    box(j + 1, y - 32, 1, 28, "O");
  }
  box(x - 10, y - 25, 20, 26, "M");
  oval(x, y - 24, 10, 6, "M");
  box(x - 8, y - 24, 16, 24, "+");
  oval(x, y - 23, 8, 5, "+");
  box(x - 7, y - 23, 14, 22, "N");
  oval(x, y - 23, 7, 4, "N");
  for (let j = -6; j < 7; j += 4) box(x + j, y - 22, 1, 20, "O");
  windowAt(x - 6, y - 24);
  box(x + 4, y - 9, 2, 2, "$");
  for (let j of [-1, 1]) windowAt(x + j * (w / 2 - 14) - 6, y - 25);
  for (let j = 0; j < 3; j++) {
    box(x - 11 - j, y + j * 3, 22 + j * 2, 3, "0");
    box(x - 11 - j, y + j * 3, 22 + j * 2, 2, "3");
  }
  // Clay or glazed tile courses with a warm bevel.
  box(x + 12, y - 72, 12, 24, "+");
  box(x + 14, y - 70, 8, 21, "T");
  box(x + 11, y - 73, 14, 6, "M");
  box(x + 11, y - 73, 14, 2, "Q");
  for (let j = 0; j < 5; j++) box(x + 14 + rand(5), y - 66 + j * 3, 3, 1, "V");
  for (let i = 0; i < 32; i++) {
    const b = y - 65 + i,
      r = w / 2 - 9 + Math.floor(i / 2);
    box(x - r, b, r * 2 + 1, 1, "+");
    box(
      x - r + 2,
      b,
      r * 2 - 3,
      1,
      i % 6 === 5 ? dark : i % 6 === 0 ? high : light,
    );
    if (i % 6 !== 5)
      for (let j = x - r + 3 + (i % 12 < 6 ? 3 : 0); j < x + r - 2; j += 8) {
        dot(j, b, mid);
        if (i % 6 === 1) box(j + 1, b, 3, 1, high);
      }
  }
  box(left - 6, y - 33, w + 13, 4, "+");
  box(left - 5, y - 33, w + 11, 2, "M");
  for (let i = left - 3; i < left + w + 4; i += 8) box(i, y - 33, 6, 1, "O");
  box(left + 8, y - 67, w - 15, 4, dark);
  box(left + 9, y - 66, w - 17, 1, high);
  // Dormer and emblem.
  for (let i = 0; i < 16; i++) {
    box(x - i, y - 54 + i, 2 * i + 1, 1, "+");
    if (i > 2) box(x - i + 3, y - 54 + i, 2 * i - 5, 1, "P");
  }
  box(x - 11, y - 39, 23, 7, "M");
  box(x - 9, y - 40, 19, 7, "Q");
  oval(x, y - 39, 7, 7, "+");
  oval(x, y - 39, 5, 5, "w");
  if (blue) {
    line(x, y - 39, x, y - 43, "M");
    line(x, y - 39, x + 3, y - 37, "M");
    dot(x, y - 39, "T");
  } else {
    box(x - 4, y - 40, 9, 2, "N");
    box(x - 1, y - 43, 2, 9, "N");
  }
  for (let j of [-1, 1]) {
    const u = x + j * (w / 2 - 13);
    box(u - 9, y - 10, 18, 5, "M");
    box(u - 8, y - 9, 16, 2, "O");
    for (let k = -8; k <= 8; k += 3) {
      oval(u + k, y - 11, 2, 2, "C");
      blossom(u + k, y - 12 - rand(3), k % 2 ? "w" : "!");
    }
  }
  if (blue) {
    box(x - 17, y - 31, 35, 6, "+");
    for (let j = 0; j < 7; j++) {
      box(x - 17 + j * 5, y - 31, 5, 6, j % 2 ? "w" : "U");
      oval(x - 15 + j * 5, y - 25, 2, 2, j % 2 ? "Q" : "T");
    }
  }
}
for (let x = -6; x < 350; x += 20) tree(x, 23 + rand(16), 1);
for (let x = 0; x < 330; x += 16) tuft(x, 50 + rand(14));
for (let x of [4, 95, 122, 203, 224, 314]) tree(x, 74 + rand(6));
fence(0, 83, 4);
fence(76, 83, 7);
fence(181, 83, 6);
fence(287, 83, 4);
house(55, 92, 60);
house(159, 88, 72, true);
house(265, 92, 60);
for (let x of [8, 106, 214, 312]) tree(x, 103);
for (let x of [24, 78, 132, 185, 242, 291]) {
  tuft(x, 97);
  for (let j = 0; j < 6; j++)
    blossom(x - 9 + rand(18), 88 + rand(9), ["w", "!", "@"][j % 3]);
}
for (let x of [87, 229]) {
  box(x - 2, 83, 4, 26, "+");
  box(x - 1, 85, 1, 22, "O");
  box(x - 5, 76, 10, 12, "+");
  box(x - 3, 77, 6, 9, "$");
  box(x - 2, 78, 4, 6, "%");
  box(x - 6, 75, 12, 2, "d");
  box(x - 4, 73, 8, 2, "d");
  box(x - 1, 71, 2, 2, "d");
  box(x - 4, 106, 8, 4, "&");
}
for (let x of [37, 275]) {
  box(x, 100, 3, 10, "M");
  box(x - 4, 95, 11, 8, "+");
  box(x - 3, 95, 9, 6, "T");
  box(x - 3, 95, 8, 2, "V");
  box(x - 2, 98, 6, 1, "+");
  box(x + 5, 91, 1, 8, "+");
  box(x + 6, 91, 4, 3, "!");
}
for (let j = 0; j < 95; j++) {
  const x = rand(W),
    y = 146 + rand(12);
  if (x < 138 || x > 180) blossom(x, y, ["w", "!", "$"][j % 3]);
}
// Canal, stone bank and boardwalk.
box(0, 160, 320, 32, "5");
box(0, 167, 320, 24, "6");
for (let x = 0; x < 320; x += 9) {
  box(x, 157, 8, 7, "&");
  box(x, 157, 8, 4, "0");
  box(x, 157, 8, 2, "2");
}
for (let i = 0; i < 90; i++) {
  const x = rand(320),
    y = 165 + rand(27);
  box(x, y, 3 + rand(7), 1, i % 4 ? "7" : "8");
}
for (let x of [39, 68, 102, 233, 281]) {
  oval(x, 175 + rand(10), 6, 3, "D");
  oval(x, 174, 4, 2, "F");
  blossom(x, 173, "@");
}
for (let y = 151; y < 192; y += 6) {
  box(136, y, 48, 6, "M");
  box(137, y, 46, 5, "O");
  box(137, y, 46, 1, "P");
  box(139 + rand(25), y + 3, 9, 1, "N");
}
for (let x of [136, 179]) {
  box(x, 149, 5, 43, "M");
  box(x + 1, 150, 2, 42, "P");
  for (let y of [149, 167, 186]) {
    box(x - 1, y, 7, 10, "+");
    box(x, y + 1, 5, 8, "N");
    oval(x + 2, y, 3, 2, "P");
    box(x + 1, y, 2, 1, "M");
  }
}
for (let x of [3, 18, 112, 204, 302, 318]) tree(x, 202, x % 2);
export function tilesOf(pixels) {
  const tiles = [],
    lookup = new Map();
  const rows = Array.from({ length: 12 }, (_, y) =>
    Array.from({ length: 20 }, (_, x) => {
      const rows = pixels
        .slice(16 * y, 16 * y + 16)
        .map((row) => row.slice(16 * x, 16 * x + 16).join(""));
      const key = rows.join("");
      if (/^_+$/.test(key)) return 0;
      if (!lookup.has(key)) {
        tiles.push({ kind: "scenery", rows });
        lookup.set(key, tiles.length);
      }
      return lookup.get(key);
    }),
  );
  return { tiles, rows };
}
export const scenery = tilesOf(a);
export const land = { tiles: terrain, rows: ground };
export const allowed = terrain.flatMap((t, i) =>
  t.kind === "stone" ? [i + 1] : [],
);
export const poses = Array.from({ length: 14 }, (_, i) => {
  const parts = pose(i + 1);
  return parts[0].map((row, y) =>
    [...row]
      .map(
        (_, x) =>
          parts
            .map((p) => p[y][x])
            .reverse()
            .find((c) => c !== "_") ?? "_",
      )
      .join(""),
  );
});
export const steps = [];
for (const back of [false, true]) {
  for (let i = 0; i < 62; i++) {
    const distance = Math.min(i, 56) * 4;
    const x = back ? 272 - distance : 48 + distance;
    const id = i < 56 ? 6 + (i % 8) : i - 56;
    steps.push({
      frame: steps.length + 1,
      pose: id + 1 + (back ? 14 : 0),
      x: x - 24,
      y: 89,
    });
  }
}
poses.push(
  ...poses.map((rows) => rows.map((row) => [...row].reverse().join(""))),
);
