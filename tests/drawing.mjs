import assert from "node:assert/strict";
export async function drawing(call) {
  const status = await call("status", {});
  assert.equal(status.backend, "batch");
  assert.ok(status.apiVersion > 0 && status.pixelAccess);
  const source = "primitives";
  const red = "#FF0000",
    blue = "#0000FF",
    white = "#FFFFFF",
    green = "#00FF00";
  const base = { layer: 1, frame: 1 };
  const draw = [
    { type: "rectangle", x: 0, y: 0, width: 6, height: 6, color: red },
    { type: "fill", x: 1, y: 1, color: blue },
    { type: "replace", from: red, color: white },
    {
      type: "ellipse",
      x: 6,
      y: 0,
      width: 5,
      height: 5,
      color: red,
      filled: true,
    },
    {
      type: "polygon",
      points: [
        { x: 0, y: 11 },
        { x: 2, y: 7 },
        { x: 4, y: 11 },
      ],
      color: green,
      filled: true,
    },
    { type: "line", from: { x: 6, y: 6 }, to: { x: 11, y: 11 }, color: red },
    {
      type: "brush",
      points: [
        { x: 13, y: 2 },
        { x: 13, y: 6 },
      ],
      size: 2,
      color: white,
    },
    { type: "pattern", x: 12, y: 10, width: 4, height: 2, rows: ["ab", "ba"] },
  ].map((op) => ({ ...base, ...op }));
  const created = await call("create", {
    width: 16,
    height: 12,
    output: source,
    draw,
    colors: { a: green, b: blue },
  });
  assert.equal(created.verified, true);
  const read = { source, x: 0, y: 0, width: 16, height: 12 };
  const { rows } = await call("read_pixels", read);
  assert.deepEqual(
    rows[1].slice(0, 6),
    [white, blue, blue, blue, blue, white].map((c) => c + "FF"),
  );
  for (const [x, y, c] of [
    [8, 2, red],
    [2, 10, green],
    [6, 6, red],
    [9, 9, red],
    [12, 5, white],
    [13, 1, white],
    [12, 10, green],
    [13, 10, blue],
    [15, 11, green],
  ]) {
    assert.equal(rows[y][x], c + "FF");
  }
  assert.equal(rows[0][6], "#00000000");
  const layerOps = [
    { type: "group", name: "Group" },
    { type: "new", name: "Scratch", parent: 2 },
    { type: "duplicate", layer: 1, name: "Copy", parent: 2 },
    { type: "delete", layer: [2, 1] },
    { type: "move", layer: 1, parent: 2, index: 1 },
  ];
  const plan = {
    source,
    layerOps,
    draw: [
      {
        type: "rectangle",
        layer: [1, 2],
        frame: 1,
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        color: "#A0B0C080",
      },
    ],
  };
  const preview = await call("review", plan);
  assert.deepEqual(
    preview.tree.map((l) => l.name),
    ["Group", "Base", "Copy"],
  );
  const edited = await call("edit", {
    ...plan,
    reviewId: preview.reviewId,
    output: "nestedCopy",
  });
  assert.equal(edited.verified, true);
  const raw = { ...read, source: "nestedCopy", width: 1, height: 1 };
  assert.equal(
    (await call("read_pixels", { ...raw, layer: [1, 2] })).rows[0][0],
    "#A0B0C080",
  );
  assert.equal(
    (await call("read_pixels", { ...raw, layer: [1, 1] })).rows[0][0],
    "#FFFFFFFF",
  );
  await call(
    "edit",
    {
      source: "nestedCopy",
      layerOps: [{ type: "move", layer: 1, parent: 1 }],
      output: "badmove",
    },
    /own subtree/,
  );
  await call("read_pixels", { ...read, width: 4096 }, /4096/);
  await call(
    "edit",
    { source, output: "badstroke", draw: [draw[0], { ...draw[7], width: 5 }] },
    /outside canvas/,
  );
  await call(
    "edit",
    { source, output: "badguard", draw: [draw[0]], guard: { maxPixels: 1 } },
    /budget exceeded/,
  );
}
