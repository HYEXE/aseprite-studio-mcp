import { connect, root } from "./client.mjs";
import { tasks, calls } from "./tasks.mjs";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { createRequire } from "node:module";
const enc = createRequire(join(root, "package.json"))(
  "js-tiktoken",
).getEncoding("o200k_base");
const cost = (v) => enc.encode(JSON.stringify(v), "all").length;
const id = "giangdvdotdev",
  dir = join(root, "gui");
const { c, list } = await connect(id, dir);
const call = async (req) => {
  const r = await c.callTool(req);
  if (r.isError) throw Error(r.content[0].text);
  return r;
};
const read = async (name, args = {}) =>
  JSON.parse((await call({ name, arguments: args })).content[0].text);
const log = { schema: cost(list.tools), tools: list.tools.length, samples: [] };
try {
  let connected = false;
  for (let i = 0; i < 180; i++) {
    const r = await c.callTool({ name: "list_sprites", arguments: {} });
    if (!r.isError) {
      connected = true;
      break;
    }
    await delay(1000);
  }
  if (!connected) throw Error("not connected");
  if (Object.keys(await read("list_sprites")).length)
    throw Error("Requires an empty dedicated benchmark editor");
  console.log("Connected");
  for (let index = 0; index <= 5; index++)
    for (const [task, t] of Object.entries(tasks)) {
      const plan = calls(id, t, "gui", dir).slice(0, -1);
      const out = [];
      let start = performance.now();
      for (const req of plan) out.push(await call(req));
      const ms = performance.now() - start;
      const durations = (await read("list_frames")).map((f) => f.durationMs);
      let mismatch = 0;
      for (const [j, rows] of t.frames.entries()) {
        if (t.frames.length > 1)
          await call({ name: "set_active_frame", arguments: { frame: j + 1 } });
        const image = await read("get_region", {
          x: 0,
          y: 0,
          width: rows[0].length,
          height: rows.length,
        });
        const decoded = image.rows.split("|").map((line) =>
          line.split(";").flatMap((pair) => {
            let [n, v] = pair.split(",");
            return Array(+n).fill(v.toUpperCase());
          }),
        );
        rows.forEach((line, y) =>
          [...line].forEach((k, x) => {
            if (decoded[y][x] !== (t.legend[k] || "#000000").slice(1))
              mismatch++;
          }),
        );
      }
      log.samples.push({
        index,
        task,
        ms,
        calls: plan.length,
        input: plan.reduce((s, v) => s + cost(v), 0),
        output: out.reduce((s, v) => s + cost(v), 0),
        durations,
        mismatch,
        exact: mismatch === 0 && String(durations) === String(t.ms),
      });
      if (Object.keys(await read("list_sprites")).length !== 1)
        throw Error("Unexpected tab in test editor");
      await call({ name: "close_sprite", arguments: { force: true } });
      await writeFile(join(dir, "live.json"), JSON.stringify(log, null, 2));
    }
  console.log("done", log.samples.length);
} finally {
  await c.close();
}
