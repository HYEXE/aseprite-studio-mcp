import { connect, root, exe } from "./client.mjs";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
const { c } = await connect("studio", join(root, "check-session"));
try {
  const s = (await c.callTool({ name: "live_status", arguments: {} }))
    .structuredContent;
  const { id, frame, revision, layer } = s.active;
  assert.equal(
    s.tabs.find((t) => t.id === id).title,
    "Pip-Orchard-Village.aseprite",
  );
  const child = spawn(exe, [], { stdio: "ignore" });
  try {
    await delay(3000);
    assert.equal(child.exitCode, null);
    for (let i = 0; i < 20; i++) {
      const r = await c.callTool({
        name: "live_map",
        arguments: {
          id,
          frame,
          revision,
          layer,
          session: s.session,
          terrain: 1,
          sample: 1,
        },
      });
      assert.ok(!r.isError, r.content[0]?.text.slice(0, 180));
      assert.equal(r.structuredContent.session, s.session);
      assert.equal(r.structuredContent.world.maps.length, 2);
    }
    assert.equal(child.exitCode, null);
    console.log("20/20 targeted live_map calls with second editor running");
  } finally {
    child.kill("SIGTERM");
  }
} finally {
  await c.close();
}
