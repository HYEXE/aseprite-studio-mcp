import assert from "node:assert/strict";
import { potion, planRepair } from "../examples/potion.mjs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
export async function paletteTests(call, dir) {
  const blank = await call("create", { output: "empty", width: 4, height: 4 });
  assert.equal(blank.derivedPaletteTruncated, false);
  const empty = await call("analyze", { source: "empty" });
  assert.deepEqual(empty.palette, ["#00000000"]);
  assert.equal(empty.transparent, 16);
  const lighthouse = await call("analyze", { source: "lighthouse" });
  assert.equal(lighthouse.outside.count, 0);
  assert.ok(lighthouse.palette.length > 3);
  const source = potion.output;
  const original = await call("create", potion);
  assert.deepEqual(
    original.palette,
    potion.palette.map((c) => c + "FF"),
  );
  const file = join(dir, source + ".aseprite");
  const initial = await readFile(file);
  const before = await call("analyze", { source, compact: true });
  assert.deepEqual(
    [
      before.unique,
      before.outside.count,
      before.partial.count,
      before.isolated.count,
      before.symmetry.leftRight,
    ],
    [11, 3, 1, 1, 4],
  );
  const zoom = await call("inspect_region", {
    source,
    layer: 1,
    region: { x: 4, y: 16, width: 12, height: 10 },
  });
  assert.deepEqual(
    zoom.outside.samples.map((p) => p.x),
    [9, 10],
  );
  assert.equal(zoom.grid.rows.length, 10);
  const plan = planRepair(before);
  const { reviewId, changedCelPixels } = await call("review", plan);
  assert.equal(changedCelPixels, 4);
  await call("edit", { ...plan, reviewId, output: "elixir" });
  const after = await call("analyze", { source: "elixir" });
  assert.deepEqual(
    [
      after.unique,
      after.outside.count,
      after.partial.count,
      after.isolated.count,
      after.symmetry.leftRight,
      after.clusters.count,
    ],
    [9, 0, 0, 0, 0, 1],
  );
  const diff = await call("compare_images", { source, other: "elixir" });
  assert.equal(diff.changes.count, 4);
  assert.deepEqual(
    diff.changes.samples.map((v) => [v.x, v.y]),
    [
      [2, 5],
      [12, 7],
      [9, 20],
      [10, 20],
    ],
  );
  assert.deepEqual(initial, await readFile(file));
  const swap = {
    source: "elixir",
    palette: ["#FF0000", "#0000FF"],
    draw: [
      {
        type: "remap",
        frame: 1,
        layer: 1,
        map: [
          { from: "#F6587B", to: "#80DCD9" },
          { from: "#80DCD9", to: "#F6587B" },
        ],
      },
    ],
  };
  const review = await call("review", swap);
  assert.equal(review.previousPalette.length, 9);
  await call("edit", { ...swap, reviewId: review.reviewId, output: "swapped" });
  const swapped = await call("analyze", {
    source: "swapped",
    allowed: potion.palette,
  });
  assert.deepEqual(swapped.palette, ["#FF0000FF", "#0000FFFF"]);
  assert.equal(swapped.outside.count, 0);
  const count = (r, color) =>
    r.histogram.find((e) => e.color === color + "FF").count;
  assert.equal(count(after, "#F6587B"), count(swapped, "#80DCD9"));
  assert.equal(count(after, "#80DCD9"), count(swapped, "#F6587B"));
  await call(
    "edit",
    { ...swap, guard: { maxPixels: 32 }, output: "badPalette" },
    /Pixel guard/,
  );
  await call(
    "edit",
    {
      ...swap,
      output: "duplicate",
      draw: [
        { ...swap.draw[0], map: [swap.draw[0].map[0], swap.draw[0].map[0]] },
      ],
    },
    /Duplicate source/,
  );
  await call(
    "analyze",
    { source, region: { x: 31, y: 31, width: 2, height: 1 } },
    /Region exceeds/,
  );
  await call(
    "compare_images",
    { source, other: "lighthouse" },
    /Different canvas/,
  );
}
