import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { executable } from "../dist/discovery.js";

// Convert the second frame's first cel to a reference to frame zero.
// Aseprite file spec, chunk 0x2005, type 1. Test fixture only.
function linkedFixture(bytes) {
  const second = 128 + bytes.readUInt32LE(128);
  let at = second + 16;
  while (at < bytes.length && bytes.readUInt16LE(at + 4) !== 0x2005) {
    const size = bytes.readUInt32LE(at);
    assert(size >= 6);
    at += size;
  }
  assert(at < bytes.length);
  const size = bytes.readUInt32LE(at);
  const link = Buffer.alloc(24);
  bytes.copy(link, 0, at, at + 22);
  link.writeUInt32LE(24, 0);
  link.writeUInt16LE(1, 13);
  const data = Buffer.concat([
    bytes.subarray(0, at),
    link,
    bytes.subarray(at + size),
  ]);
  data.writeUInt32LE(data.length, 0);
  data.writeUInt32LE(bytes.readUInt32LE(second) - size + 24, second);
  return data;
}

export async function checkFixtures(dir, call, orig) {
  await writeFile(join(dir, "shared.aseprite"), linkedFixture(orig));
  const shared = await call("inspect", { source: "shared", details: true });
  assert.equal(shared.tree[0].cels.filter((c) => c.shared).length, 2);
  const patch = { layer: 1, frame: 1, x: 4, y: 5, rows: ["r"] };
  const colors = { r: "#FF0000" };
  await call(
    "edit",
    { source: "shared", output: "invalid", patches: [patch], colors },
    /Linked cel/,
  );
  execFileSync(executable, [
    "-b",
    "--script-param",
    "path=" + join(dir, "nested.aseprite"),
    "--script",
    join(import.meta.dirname, "fixture.lua"),
  ]);
  const source = "nested";
  const { tree } = await call("inspect", { source, details: true });
  const layer = tree.find((l) => l.name === "ink");
  assert.equal(layer.path.length, 2);
  assert.equal(layer.visible, false);
  await call(
    "review",
    {
      source,
      colors,
      patches: [{ ...patch, layer: tree.find((l) => !l.editable).path }],
    },
    /Locked layer/,
  );
  const plan = { source, colors, patches: [{ ...patch, layer: layer.path }] };
  const result = await call("review", plan);
  await call(
    "edit",
    { ...plan, output: "invisible", guard: { maxPixels: 0 } },
    /budget exceeded/,
  );
  assert.equal(result.review.changedPixels, 0);
  assert.equal(result.celChanges[0].changedPixels, 1);
  assert.equal(result.celChanges[0].visible, false);
  assert.deepEqual(result.celChanges[0].path, layer.path);
  await call("edit", {
    ...plan,
    reviewId: result.reviewId,
    output: "retained",
  });
  const saved = await call("inspect", { source: "retained", details: true });
  const cel = saved.tree.find((l) => l.name === "ink").cels[0];
  assert.deepEqual(
    [cel.opacity, cel.zIndex, cel.x, cel.y, cel.width, cel.height],
    [173, 1, 3, 4, 3, 3],
  );
  const again = await call("review", { ...plan, source: "retained" });
  assert.equal(again.celChanges[0].changedPixels, 0);
}
