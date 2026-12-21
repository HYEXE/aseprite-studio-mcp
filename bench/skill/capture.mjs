// Only inspect or perturb the single disposable document made by direct.mjs.
import assert from "node:assert/strict";
import { join } from "node:path";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { live } from "../../dist/live.js";
import { execFileSync, spawnSync } from "node:child_process";
import { executable } from "../../dist/discovery.js";

const [mode, root] = process.argv.slice(2);
if (!["original", "inject", "fixed"].includes(mode) || !root)
  throw Error("Expected original | inject | fixed and creation directory");
const read = (f) => readFileSync(join(root, f));
const target = JSON.parse(read("art/target.json"));
const name = mode === "inject" ? "before" : mode;
const out = join(root, name);
mkdirSync(out);
const write = (f, data) => writeFileSync(join(out, f), data, { flag: "wx" });
let state;
async function call(tool, args = {}) {
  const result = await live(tool, args);
  state = result.structuredContent;
  assert.equal(state.session, target.session);
  assert.equal(state.tabs.length, 1);
  assert.equal(state.active.id, target.id);
  assert.equal(state.active.name, "Mochi");
  assert.deepEqual(
    [state.active.width, state.active.height, state.timeline.count],
    [24, 24, 12],
  );
  return result.content
    .filter((x) => x.type === "image")
    .map((x) => Buffer.from(x.data, "base64"));
}
const key = () => ({
  session: state.session,
  ...Object.fromEntries(
    ["id", "revision", "layer", "frame"].map((k) => [k, state.active[k]]),
  ),
});
await call("live_status");
assert.equal(state.connection.compatible, true);
if (mode === "inject") {
  const original = JSON.parse(read("original/result.json"));
  assert.equal(original.revision, state.active.revision);
  assert.deepEqual(original.timeline, state.timeline);
  for (const tag of ["Idle", "Walk"])
    for (const finding of Object.values(original[tag].findings))
      assert.deepEqual(finding, []);
  // Two controlled faults. The subsequent agent gets only the desired cadence and ground.
  await call("live_timeline", {
    ...key(),
    maxPixels: 1,
    colors: { x: "#F218AC" },
    operations: [
      { type: "patch", frame: 7, layer: 1, x: 2, y: 23, rows: ["x"] },
      { type: "duration", frame: 11, ms: 240 },
    ],
    focus: 7,
  });
  assert.equal(state.changedPixels, 1);
}
const record = { revision: state.active.revision, timeline: state.timeline };
for (const tag of ["Idle", "Walk"]) {
  const args = {
    ...key(),
    tag,
    ground: 21,
    expectedMs: tag === "Idle" ? 180 : 100,
    columns: 4,
    gifScale: 12,
  };
  const [sheet, gif] = await call("live_motion", args);
  assert.equal(state.active.revision, record.revision);
  const m = state.motion;
  assert.deepEqual(
    [m.clip.first, m.clip.last, m.clip.direction],
    tag === "Idle" ? [1, 4, "forward"] : [5, 12, "forward"],
  );
  write(tag + ".png", sheet);
  write(tag + ".gif", gif);
  record[tag] = m;
  console.log(tag, m.loopMs, m.findings);
}
write("result.json", JSON.stringify(record, null, 2));
if (mode === "inject") {
  assert.deepEqual(record.Walk.findings.ground, [7]);
  assert.deepEqual(record.Walk.findings.timing, [11]);
  assert.deepEqual(record.Idle, JSON.parse(read("original/result.json")).Idle);
}
if (mode === "fixed") {
  const original = JSON.parse(read("original/result.json"));
  const before = JSON.parse(read("before/result.json"));
  assert.deepEqual(before.Walk.findings.ground, [7]);
  assert.deepEqual(before.Walk.findings.timing, [11]);
  for (const tag of ["Idle", "Walk"]) {
    assert.deepEqual(record[tag], original[tag]);
    for (const ext of [".png", ".gif"])
      assert.ok(
        read("original/" + tag + ext).equals(read("fixed/" + tag + ext)),
      );
  }
}
// Export the composited single-layer demo from the measured contact sheets.
// No save, file access or focus changes in the GUI.
execFileSync(
  executable,
  [
    "-b",
    "--script-param",
    "dir=" + out,
    "--script-param",
    "timing=" + join(import.meta.dirname, "../../lua/timing.lua"),
    "--script",
    join(import.meta.dirname, "export.lua"),
  ],
  { stdio: "inherit", timeout: 30000 },
);
const verify = spawnSync(
  process.execPath,
  [join(import.meta.dirname, "verify-export.mjs")],
  {
    env: { ...process.env, ASEPRITE_STUDIO_DIR: out },
    stdio: "inherit",
    timeout: 60000,
  },
);
assert.equal(verify.status, 0);
