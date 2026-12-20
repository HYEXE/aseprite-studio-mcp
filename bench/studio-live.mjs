import { connect, root } from "./client.mjs";
import { tasks } from "./tasks.mjs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { createRequire } from "node:module";
const enc = createRequire(join(root, "package.json"))(
  "js-tiktoken",
).getEncoding("o200k_base");
const cost = (v) => enc.encode(JSON.stringify(v), "all").length;
const id = process.argv[2],
  dir = join(root, "gui-" + id);
const { c, list } = await connect(id, dir);
const log = { schema: cost(list.tools), tools: list.tools.length, samples: [] };
const call = async (name, args = {}) => {
  const r = await c.callTool({ name, arguments: args });
  if (r.isError) throw Error(r.content[0].text);
  return r;
};
const target = ({ session, active: { id, revision, frame, layer } }) => ({
  session,
  id,
  revision,
  frame,
  layer,
});
try {
  const status = (await call("live_status")).structuredContent;
  assert.equal(status.tabs.length, 0);
  for (let index = 0; index <= 5; index++)
    for (const [task, t] of Object.entries(tasks)) {
      const input = [],
        output = [];
      const run = async (op, args) => {
        input.push({ name: op, arguments: args });
        const r = await call(op, args);
        output.push(r);
        return r.structuredContent;
      };
      const width = t.frames[0][0].length,
        height = t.frames[0].length;
      const patches = t.frames.map((rows, i) => ({
        type: "patch",
        rows,
        frame: i + 1,
        x: 0,
        y: 0,
        layer: 1,
      }));
      const start = performance.now();
      const blank = await run("live_create", {
        session: status.session,
        width,
        height,
        base: "Bench08",
      });
      assert.equal(blank.tabs.length, 1);
      const result = await run("live_timeline", {
        ...target(blank),
        colors: t.legend,
        maxPixels: width * height * t.frames.length,
        operations:
          t.frames.length === 1
            ? patches
            : [
                { type: "append", count: 1 },
                { type: "duration", frame: 2, ms: t.ms[1] },
                ...patches,
              ],
      });
      const ms = performance.now() - start;
      const durations = result.timeline.durations;
      const { motion } = (await call("live_motion", target(result)))
        .structuredContent;
      // Read back all pixels using the unscaled RGBA of the contact sheet after PNG inflation.
      const png = Buffer.from(
        (
          await call("live_motion", {
            ...target(result),
            columns: t.frames.length,
          })
        ).content[1].data,
        "base64",
      );
      const { inflateSync } = await import("node:zlib");
      const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
      const w = png.readUInt32BE(16),
        scale = w / (width * t.frames.length);
      let mismatch = 0;
      t.frames.forEach((rows, j) =>
        rows.forEach((row, y) =>
          [...row].forEach((k, x) => {
            const off =
              (w * 4 + 1) * scale * y + 1 + 4 * scale * (j * width + x);
            if (
              raw.subarray(off, off + 3).toString("hex") !==
              (t.legend[k] || "#000000").slice(1).toLowerCase()
            )
              mismatch++;
          }),
        ),
      );
      assert.equal(motion.metrics.length, t.frames.length);
      log.samples.push({
        index,
        task,
        ms,
        calls: input.length,
        input: input.reduce((s, v) => s + cost(v), 0),
        output: output.reduce((s, v) => s + cost(v), 0),
        durations,
        mismatch,
        exact: mismatch === 0 && String(durations) === String(t.ms),
      });
      await writeFile(join(dir, "live.json"), JSON.stringify(log, null, 2));
      await writeFile(join(dir, "done-" + blank.active.id), "");
      await delay(120);
    }
  console.log("done", log.samples.length);
} finally {
  await c.close();
}
