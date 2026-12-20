import { connect, root } from "./client.mjs";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { calls, tasks } from "./tasks.mjs";
import assert from "node:assert/strict";
const dir = await mkdtemp(join(root, "checks-"));
const { c, list } = await connect("lean", dir, {
  ASEPRITE_STUDIO_PROFILE: "compact",
});
try {
  assert.deepEqual(list.tools.map((t) => t.name).sort(), [
    "inspect",
    "pixel_art",
    "read_pixels",
    "render",
  ]);
  const [req] = calls("lean", tasks.pulse, "blink", dir);
  const ok = await c.callTool(req);
  assert.equal(JSON.parse(ok.content[0].text).verified, true);
  const src = await readFile(join(dir, "blink.aseprite"));
  assert.ok((await c.callTool(req)).isError);
  assert.deepEqual(await readFile(join(dir, "blink.aseprite")), src);
  const response = await c.callTool({
    name: "inspect",
    arguments: { source: "blink" },
  });
  assert.deepEqual(response.structuredContent.ms, [100, 1001]);
  const same = calls("lean", tasks.icon, "parallel", dir)[0];
  const pair = await Promise.all([c.callTool(same), c.callTool(same)]);
  assert.equal(pair.filter((r) => !!r.isError).length, 1);
  assert.equal(
    (await readdir(dir)).filter((n) => n.startsWith(".job")).length,
    0,
  );
  console.log(
    "Compact: timing, existing file, concurrent duplicate, cleanup OK",
  );
} finally {
  await c.close();
}
