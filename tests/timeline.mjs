import { connect } from "./session.mjs";
import assert from "node:assert/strict";
const { call, target, tx, initial, close } = await connect();
try {
  const create = await call("live_create", {
    session: initial.session,
    width: 8,
    height: 8,
    base: "Timeline test",
  });
  console.log("test tab", create.active.id);
  const patch = { type: "patch", frame: 1, layer: 1, x: 1, y: 1, rows: ["aa"] };
  const first = await tx(
    [
      patch,
      { type: "duration", frame: 1, ms: 120 },
      { type: "duplicate", frame: 1 },
    ],
    { colors: { a: "#FF4800" } },
  );
  assert.equal(first.timeline.count, 2);
  console.log("duplicate", first.timeline);
  const clip = async () => (await call("live_motion", target())).motion;
  assert.equal((await clip()).transitions[0].changed, 0);
  for (const type of ["link", "unlink"]) {
    const r = await tx([{ type, layer: 1, first: 1, last: 2 }]);
    console.log(type, r.timeline);
  }
  const tag = { type: "tag", name: "Run", first: 1, last: 3 };
  await tx([
    { type: "append", count: 1 },
    { type: "duration", frame: 3, ms: 220 },
    tag,
  ]);
  const moved = await tx([{ type: "move", frame: 3, to: 1 }]);
  assert.equal(moved.timeline.durations[0], 220);
  assert.equal((await clip()).metrics[0].area, 0);
  assert.equal(moved.timeline.tags[0].last, 3);
  await tx([{ ...tag, first: 2, direction: "pingpong" }]);
  await tx([
    { type: "untag", name: "Run" },
    { type: "delete", frame: 1 },
  ]);
  assert.equal((await clip()).metrics.length, 2);
  await tx(
    [
      { type: "append", count: 1 },
      { type: "duration", frame: 9, ms: 100 },
    ],
    {},
    /Unknown frame/,
  );
  await call("live_status");
  assert.equal((await clip()).metrics.length, 2);
  console.log("move, duration, tag changes, delete and rollback passed");
} finally {
  await close();
}
