import { connect } from "./session.mjs";
import {
  pose,
  colors,
  patch,
  layers,
  durations,
  tags,
} from "../examples/fox.mjs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
const { call, tx, target, initial, close } = await connect();
const dir = process.env.ANIMATION_REPORT;
async function save(file, data) {
  if (dir) await writeFile(join(dir, file), data, { flag: "wx" });
}
const read = async (tag, options = {}) =>
  await call("live_motion", { ...target(), tag, ...options });
async function clip(tag, key, scale = 6) {
  const r = await read(tag, {
    columns: tag === "Idle" ? 3 : 4,
    gifScale: scale,
    ...(tag === "Walk" ? { expectedMs: 100 } : {}),
    onion: tag === "Idle" ? 2 : 10,
  });
  assert.equal(r.images.length, 3);
  await save(key + ".png", r.images[0]);
  await save(key + "-onion.png", r.images[1]);
  await save(key + ".gif", r.images[2]);
  return r.motion;
}
try {
  const fresh = await call("live_create", {
    session: initial.session,
    width: 48,
    height: 48,
    base: layers[0],
    palette: Object.values(colors),
  });
  console.log("Live tab", fresh.active);
  const ops = [
    { type: "append", count: 13 },
    ...tags.map((t) => ({ type: "tag", ...t })),
  ];
  for (let frame = 1; frame <= 14; frame++)
    ops.push({
      type: "duration",
      frame,
      ms: frame === 12 ? 240 : durations[frame - 1],
    });
  const setup = await tx(ops, {
    layerOps: layers.slice(1).map((name) => ({ type: "new", name })),
    focus: 1,
  });
  assert.equal(setup.timeline.count, 14);
  for (const { first, last } of tags) {
    for (let start = first; start <= last; start += 4) {
      const rows = [];
      for (let f = start; f <= Math.min(last, start + 3); f++) {
        const images = pose(f);
        // Negative control: one airborne contact in a grounded walk.
        if (f === 10)
          images[2] = [...images[2].slice(2), "_".repeat(48), "_".repeat(48)];
        images.forEach((img, i) => rows.push(patch(i + 1, f, img)));
      }
      const result = await tx(rows, { colors, focus: start });
      console.log("paint", start, result.changedPixels);
    }
  }
  const idle = await clip("Idle", "Idle");
  const before = await clip("Walk", "Walk-before");
  const foot = async () =>
    (await read("Walk", { track: 3, ground: 42 })).motion;
  const feet = await foot();
  const bad = feet.metrics.filter((m) =>
    feet.findings.ground.includes(m.frame),
  );
  const timing = before.metrics.filter((m) =>
    before.findings.timing.includes(m.frame),
  );
  console.log("findings", bad, timing);
  assert.deepEqual(
    bad.map((m) => m.frame),
    [10],
  );
  assert.deepEqual(
    timing.map((m) => m.frame),
    [12],
  );
  const fixes = [
    ...bad.map((m) => patch(3, m.frame, pose(m.frame)[2])),
    ...timing.map((m) => ({ type: "duration", frame: m.frame, ms: 100 })),
  ];
  const fixed = await tx(fixes, { colors, focus: 7, maxPixels: 256 });
  const after = await clip("Walk", "Walk");
  const corrected = await foot();
  assert.ok(corrected.metrics.every((m) => m.groundOffset === 0));
  assert.equal(after.loopMs, 800);
  assert.deepEqual((await read("Idle")).motion, idle);
  assert.equal(after.transitions.at(-1).to, 7);
  const report = {
    timeline: fixed.timeline,
    idle,
    before,
    feet,
    after,
    corrected,
    changed: fixed.changedPixels,
  };
  await save("motion.json", JSON.stringify(report, null, 2));
  console.log(
    "passed",
    after.loopMs,
    fixed.changedPixels,
    after.transitions.map((t) => t.changed),
  );
} finally {
  await close();
}
