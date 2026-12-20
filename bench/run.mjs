import { connect, root, exe } from "./client.mjs";
import { tasks, calls } from "./tasks.mjs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
const { getEncoding } = createRequire(join(root, "package.json"))(
  "js-tiktoken",
);
const enc = getEncoding("o200k_base");
const cost = (v) => enc.encode(JSON.stringify(v), "all").length;
const [label, count, ...ids] = process.argv.slice(2);
const dir = join(root, "runs", label);
await mkdir(join(root, "runs"), { recursive: true });
await mkdir(dir);
const data = { label, repetitions: Number(count), servers: {}, samples: [] };
const clients = {};
const fileOf = (r) => join(dir, r.id, r.key + ".aseprite");
async function trial(id, task, index) {
  const key = task + index;
  const args = calls(id, tasks[task], key, join(dir, id));
  const responses = [];
  let fail;
  const start = performance.now();
  for (const req of args) {
    try {
      const r = await clients[id].callTool(req, undefined, { timeout: 30000 });
      responses.push(r);
      if (
        r.isError ||
        r.content.some(
          (c) => c.type === "text" && /^\s*\{\s*"error"\s*:/.test(c.text),
        )
      ) {
        fail = r.content[0]?.text || "error";
        break;
      }
    } catch (e) {
      fail = e.message;
      break;
    }
  }
  const elapsed = performance.now() - start;
  const row = {
    id,
    task,
    key,
    index,
    ms: +elapsed.toFixed(2),
    calls: responses.length,
    input: args.slice(0, responses.length).reduce((s, r) => s + cost(r), 0),
    output: responses.reduce((s, r) => s + cost(r), 0),
    error: !!fail,
  };
  if (fail || index === 0)
    console.log(
      id,
      key,
      row.ms,
      fail?.slice(-250) || JSON.stringify(responses.at(-1)).slice(0, 125),
    );
  data.samples.push(row);
}
try {
  for (const id of ids) {
    const { c, list, startup } = await connect(
      id,
      join(dir, id),
      id === "lean" ? { ASEPRITE_STUDIO_PROFILE: "compact" } : {},
    );
    clients[id] = c;
    data.servers[id] = {
      tools: list.tools.length,
      schema: cost(list.tools),
      startup: +startup.toFixed(1),
    };
  }
  for (let i = 0; i <= Number(count); i++)
    for (const [j, t] of Object.keys(tasks).entries()) {
      const offset = (i + j) % ids.length;
      for (const id of [...ids.slice(offset), ...ids.slice(0, offset)])
        await trial(id, t, i);
    }
  for (const id of ids) {
    const path = join(dir, id, "missing.aseprite");
    const [name, args] = {
      base: ["inspect", { source: "missing" }],
      lean: ["inspect", { source: "missing" }],
      studio: ["inspect", { source: "missing" }],
      C0wRat: ["get_sprite_info", { file: "missing.aseprite" }],
      shin2344234: [
        "get_sprite_info",
        { sprite: "missing.aseprite", backend: "batch" },
      ],
      mattt: [
        "execute_lua",
        {
          script:
            'assert(app.open(app.fs.joinPath(app.params.aseprite_mcp_workspace,"missing.aseprite")))',
        },
      ],
      letsagents: ["get_sprite_info", { filename: path }],
      jcscocca: ["get_canvas_info", { path }],
      youmucz: ["get_sprite_info", { sprite_path: path }],
    }[id === "matttRaw" ? "mattt" : id];
    try {
      const reply = await clients[id].callTool(
        { name, arguments: args },
        undefined,
        { timeout: 15000 },
      );
      data.servers[id].missing = {
        isError: !!reply.isError,
        text: reply.content[0]?.text
          ?.replaceAll(root, "<bench>")
          .replaceAll(process.env.HOME, "<home>")
          .slice(0, 150),
      };
    } catch (e) {
      data.servers[id].missing = { exception: e.message.slice(0, 100) };
    }
    await trial(id, "icon", -1);
  }
} finally {
  await writeFile(join(dir, "raw.json"), JSON.stringify(data));
  for (const c of Object.values(clients)) await c.close();
}
const jobs = [];
for (const r of data.samples)
  if (await stat(fileOf(r)).catch(() => null))
    jobs.push({ key: r.id + "-" + r.key, path: fileOf(r) });
const manifest = join(dir, "jobs.json");
await writeFile(manifest, JSON.stringify(jobs));
const lines = execFileSync(
  exe,
  [
    "-b",
    "--script-param",
    "manifest=" + manifest,
    "--script",
    join(import.meta.dirname, "score.lua"),
  ],
  { encoding: "utf8", timeout: 90000 },
);
const checks = lines
  .split("\n")
  .filter((l) => l.startsWith("SCORE "))
  .map((l) => JSON.parse(l.slice(6)));
for (const r of data.samples) {
  const t = tasks[r.task],
    a = checks.find((v) => v.key === r.id + "-" + r.key);
  r.exact = false;
  if (!a) {
    if (!r.error) throw Error("Missing output for " + r.id + " " + r.key);
    continue;
  }
  r.durations = a.ms;
  const bytes = await readFile(fileOf(r) + ".rgba");
  const expected = t.frames.map((rows) => rows.join("")).join("");
  r.size =
    a.w === t.frames[0][0].length &&
    a.h === t.frames[0].length &&
    a.ms.length === t.frames.length;
  r.mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    const color = t.legend[expected[i]];
    if (
      bytes.subarray(4 * i, 4 * i + 4).toString("hex") !==
      (color ? color.slice(1).toLowerCase() + "ff" : "00000000")
    )
      r.mismatch++;
  }
  r.exact =
    !r.error && r.size && r.mismatch === 0 && String(a.ms) === String(t.ms);
}
await writeFile(join(dir, "results.json"), JSON.stringify(data, null, 2));
console.log(data.servers);
for (const r of data.samples.filter((r) => r.index === 0))
  console.log(
    r.id,
    r.task,
    r.input,
    r.output,
    r.mismatch,
    r.durations,
    r.exact,
  );
