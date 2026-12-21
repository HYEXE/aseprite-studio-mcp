import { run } from "../../dist/batch.js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
const read = (f) => readFileSync(join(process.env.ASEPRITE_STUDIO_DIR, f));
const reference = JSON.parse(read("result.json"));
for (const tag of ["Idle", "Walk"]) {
  const r = await run("motion", {
    source: "Mochi",
    tag,
    columns: 4,
    ground: 21,
    expectedMs: tag === "Idle" ? 180 : 100,
    gifScale: 12,
  });
  assert.deepEqual(r.structuredContent.motion, reference[tag]);
  const images = r.content
    .filter((c) => c.type === "image")
    .map((c) => Buffer.from(c.data, "base64"));
  assert.ok(images[0].equals(read(tag + ".png")));
  assert.ok(images[1].equals(read(tag + ".gif")));
}
console.log(
  "Reopened Aseprite file matches both Live sheets, GIFs and motion reports.",
);
