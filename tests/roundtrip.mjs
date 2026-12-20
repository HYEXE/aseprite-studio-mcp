import { connect } from "./session.mjs";
import assert from "node:assert/strict";
const { call, target, initial, close } = await connect();
try {
  const source = "Pip-Courier";
  assert.equal(initial.timeline.count, 14);
  for (const tag of ["Idle", "Walk"]) {
    const opts = {
      tag,
      ...(tag === "Walk" ? { expectedMs: 100 } : {}),
      gifScale: 6,
      onion: tag === "Idle" ? 2 : 10,
      columns: tag === "Idle" ? 3 : 4,
    };
    const live = await call("live_motion", { ...target(), ...opts });
    const saved = await call("motion", { source, ...opts });
    assert.deepEqual(saved.motion, live.motion);
    assert.deepEqual(saved.images, live.images);
    console.log(tag, saved.motion.loopMs, "metrics, sheet, onion, gif OK");
  }
} finally {
  await close();
}
