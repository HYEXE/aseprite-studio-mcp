// Pip, a courier. Each pose is drawn afresh on four transparent 48 px layers.
export const colors = {
  k: "#281D35",
  n: "#47314A",
  b: "#86403B",
  r: "#C4512E",
  o: "#EF782E",
  y: "#FFAD44",
  w: "#FFF1C5",
  c: "#EDBA88",
  p: "#FF9581",
  d: "#153B49",
  t: "#11736F",
  m: "#33C8AA",
  a: "#96F8CB",
  s: "#756877",
  g: "#E79A43",
};
export const layers = ["Shadow", "Tail", "Boots", "Pip"];
export const durations = [
  380, 140, 160, 100, 90, 270, 100, 100, 100, 100, 100, 100, 100, 100,
];
export const tags = [
  { name: "Idle", first: 1, last: 6 },
  { name: "Walk", first: 7, last: 14 },
];
const width = 48;
function canvas() {
  const grid = Array.from({ length: width }, () => Array(width).fill("_"));
  const dot = (x, y, c) => {
    grid[y][x] = c;
  };
  const rect = (x, y, w, h, c) => {
    for (let i = 0; i < h; i++)
      for (let j = 0; j < w; j++) dot(x + j, y + i, c);
  };
  const oval = (x, y, w, h, c) => {
    for (let i = 0; i < h; i++)
      for (let j = 0; j < w; j++)
        if (
          (((j + 0.5) * 2) / w - 1) ** 2 + (((i + 0.5) * 2) / h - 1) ** 2 <=
          1
        )
          dot(x + j, y + i, c);
  };
  const line = (x, y, u, v, size, c) => {
    const steps = Math.max(1, Math.abs(x - u), Math.abs(y - v));
    for (let i = 0; i <= steps; i++)
      oval(
        Math.round(x + ((u - x) * i) / steps) - Math.floor(size / 2),
        Math.round(y + ((v - y) * i) / steps) - Math.floor(size / 2),
        size,
        size,
        c,
      );
  };
  const stamp = (x, y, rows) =>
    rows.forEach((row, i) =>
      [...row].forEach((c, j) => {
        if (c !== ".") dot(x + j, y + i, c);
      }),
    );
  return {
    dot,
    rect,
    oval,
    line,
    stamp,
    rows: () => grid.map((r) => r.join("")),
  };
}
export function pose(frame) {
  const idle = frame <= 6,
    i = idle ? frame - 1 : frame - 7;
  const bob = idle ? [0, -1, -1, 0, 1, 0][i] : [0, 1, 0, -1][i % 4];
  const blink = idle && i === 4;
  const sway = idle ? [0, -1, -2, -1, 0, 1][i] : [0, 1, 2, 1, 0, -1, -2, -1][i];
  const shadow = canvas(),
    tail = canvas(),
    feet = canvas(),
    body = canvas();
  shadow.oval(12, 41, 28, 4, "s");
  shadow.oval(18, 41, 18, 2, "n");
  // The tail base follows the torso, its white tip trails the step.
  for (let j = 0; j < 2; j++) {
    const inside = j === 1;
    for (let x = 19; x >= 4; x--) {
      const q = (19 - x) / 15;
      const y = Math.round(34 + 2 * Math.sin(q * 4) - 8 * q * q + sway * q);
      const size = Math.round(6 + 6 * Math.sin(q * 3.4) - 4 * q) - 2 * j;
      tail.oval(
        x - (size >> 1),
        y - (size >> 1),
        size,
        size,
        inside ? (x < 9 ? "w" : x < 16 ? "o" : "r") : "k",
      );
    }
  }
  tail.line(
    10,
    32 + Math.round(sway * 0.6),
    14,
    32 + Math.round(sway * 0.4),
    2,
    "y",
  );
  // Foot paths use alternating contact, passing and lifted phases.
  function boot(far) {
    const phase = (i + (far ? 4 : 0)) % 8;
    const x = idle ? (far ? 30 : 23) : 27 + [7, 4, 0, -4, -7, -5, -1, 4][phase];
    const up = idle ? 0 : [0, 0, 0, 0, 0, 3, 5, 3][phase];
    const y = 39 - up;
    const hip = far ? 29 : 24;
    const knee = Math.round((hip + x) / 2) + (up ? 3 : 0);
    for (const [size, tint] of [
      [7, "k"],
      [5, far ? "b" : "r"],
    ]) {
      feet.line(hip, 32 + bob, knee, 35 - Math.floor(up / 2), size, tint);
      feet.line(knee, 35 - Math.floor(up / 2), x, y, size, tint);
    }
    feet.stamp(x - 3, y - 2, [
      ".kkkkk...",
      "kbbbnkk..",
      "knnnnnnk.",
      "knnnnnnnk",
      ".kkkkkkk.",
    ]);
    if (!far) feet.rect(x - 1, y, 3, 1, "b");
  }
  boot(true);
  boot(false);
  const { rect, stamp, oval, line, dot } = body;
  const swing = idle ? 0 : [-5, -3, 0, 4, 5, 3, 0, -4][i];
  line(30, 27 + bob, 33 - swing, 31 + bob, 6, "k");
  line(30, 27 + bob, 33 - swing, 31 + bob, 4, "b");
  oval(19, 22 + bob, 15, 14, "k");
  oval(20, 23 + bob, 13, 12, "o");
  oval(26, 24 + bob, 6, 10, "w");
  rect(21, 32 + bob, 11, 2, "b");
  rect(28, 32 + bob, 3, 2, "y");
  // Messenger bag and shoulder strap.
  line(30, 25 + bob, 22, 32 + bob, 2, "b");
  stamp(15, 26 + bob, [
    ".kkkkkkkk.",
    "kggggggggk",
    "kyggggggbk",
    "kbbbbbbbbk",
    "kbggyyggbk",
    "kbgbyybgbk",
    "kbggggggbk",
    ".kkkkkkkk.",
  ]);
  line(25, 27 + bob, 24 + swing, 31 + bob, 6, "k");
  line(25, 27 + bob, 24 + swing, 31 + bob, 4, "r");
  oval(22 + swing, 30 + bob, 5, 4, "n");
  // Wind-blown scarf.
  line(24, 25 + bob, 12, 23 + sway, 5, "k");
  line(24, 25 + bob, 12, 23 + sway, 3, "t");
  line(20, 24 + bob, 12, 22 + sway, 1, "m");
  stamp(18, 22 + bob, [
    "..kkkkkkkkkkkkk.",
    ".kmmmmmmmmmmmmtk",
    "kmmtttttttttttdk",
    ".ktttttdddddddk.",
    "..kkkkkkkkkkkk..",
  ]);
  const head = 7 + bob;
  stamp(15, head, [
    "...kk..............kk....",
    "...kokk..........kkok....",
    "...kyookk......kkooyk....",
    "...kypookkkkkkkroppyk....",
    "...kopproyyyyyoorppok....",
    "...koprooooooyyoorpok....",
    "...kbroooooooooooorok....",
    "...kroooooooooooooookk...",
    "..kroooooooooooooooooyk..",
    "..kroooooooooooooooooook.",
    ".krrroooooooooooooowwwwkk",
    "kroowwwwoooooooowwwwwwkkk",
    ".krrcwwwwwwoooowwwwwwwkk.",
    "..krcwwwwwwwwwwwwwwwwwk..",
    "...kkccwwwwwwwwwwwwwkk...",
    ".....kkkccccccccckkk.....",
    "........kkkkkkkkk........",
  ]);
  rect(26, head + 6, 3, 1, "y");
  if (blink) {
    rect(25, head + 10, 4, 1, "k");
    rect(33, head + 10, 2, 1, "k");
  } else {
    rect(26, head + 8, 3, 4, "k");
    rect(33, head + 8, 2, 3, "k");
    dot(27, head + 8, "w");
    dot(34, head + 8, "w");
  }
  rect(23, head + 12, 3, 1, "p");
  rect(33, head + 13, 2, 1, "b");
  dot(35, head + 12, "b");
  return [shadow, tail, feet, body].map((c) => c.rows());
}
export function patch(layer, frame, rows) {
  return { type: "patch", layer, frame, x: 0, y: 0, rows };
}
