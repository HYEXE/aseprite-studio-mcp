import { connect } from "./session.mjs";
import {
  land,
  scenery,
  poses,
  steps,
  allowed,
  colors,
} from "../examples/village.mjs";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
const { call, tx, initial, target, close } = await connect();
const report = process.env.VILLAGE_REPORT;
const save = async (name, content) => {
  if (report) await writeFile(join(report, name), content, { flag: "wx" });
};
try {
  const fresh = await call("live_create", {
    session: initial.session,
    width: 320,
    height: 192,
    base: "Pip",
    palette: Object.values(colors),
  });
  console.log("fresh", fresh.active);
  const ops = [
    { type: "append", count: steps.length - 1 },
    { type: "tag", first: 1, last: steps.length, name: "Post route" },
    ...steps.map(({ frame, pose }) => ({
      type: "duration",
      frame,
      ms: (pose - 1) % 14 < 6 ? 100 : 80,
    })),
  ];
  await tx(ops, { focus: 29 });
  const tile = (request, reject) =>
    call("live_tiles", { ...target(), colors, request }, reject);
  const span = { first: 1, last: steps.length };
  for (const [name, index, src] of [
    ["Greenway", 1, land],
    ["Orchard", 2, scenery],
  ]) {
    const r = await tile({
      action: "create",
      name,
      index,
      size: 16,
      ...span,
      ...src,
    });
    console.log(name, r.change);
    assert.equal(r.change.count, src.tiles.length);
  }
  const result = await call("live_actor", {
    ...target(),
    index: 3,
    colors,
    steps,
    poses,
    replace: true,
  });
  assert.equal(result.change.steps, steps.length);
  const opts = { terrain: 1, actor: 3, anchor: { x: 24, y: 42 }, allowed };
  const inspect = async () =>
    (await call("live_map", { ...target(), ...opts })).world;
  const broken = land.rows.map((row) => [...row]);
  broken[8][10] = 1;
  await tile({ action: "paint", index: 1, ...span, rows: broken });
  const wrong = await inspect();
  assert.ok(wrong.violations.length > 0);
  console.log("interrupted paving", wrong.violations);
  broken[8][10] = 4096;
  await tile(
    { action: "paint", index: 1, ...span, rows: broken },
    /Invalid tile ID/,
  );
  await call("live_status");
  await tile({ action: "paint", index: 1, ...span, rows: land.rows });
  const world = await inspect();
  assert.equal(world.violations.length, 0);
  assert.equal(world.route.length, steps.length);
  for (const [i, step] of steps.entries()) {
    assert.equal(world.route[i].x, step.x + 24);
    assert.equal(world.route[i].y, step.y + 42);
  }
  assert.deepEqual(world.maps[0].data, land.rows.flat());
  assert.deepEqual(world.maps[1].data, scenery.rows.flat());
  const current = await call("live_analyze", target());
  await save("Live.png", current.images[0]);
  await save(
    "check.json",
    JSON.stringify({ world, detected: wrong.violations, allowed }, null, 2),
  );
  console.log(
    "Verified",
    world.route.length,
    "frames. Colors:",
    current.analysis.unique,
  );
} finally {
  await close();
}
