import { connect, root, exe } from "./client.mjs";
import { join } from "node:path";
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const enc = createRequire(join(root, "package.json"))(
  "js-tiktoken",
).getEncoding("o200k_base");
const cost = (v) => enc.encode(JSON.stringify(v), "all").length;
const [label, ...ids] = process.argv.slice(2);
const dir = join(root, "runs", label);
await mkdir(dir);
const grade = (init) =>
  execFileSync(
    exe,
    [
      "-b",
      "--script-param",
      "root=" + dir,
      ...(init ? ["--script-param", "init=1"] : []),
      "--script",
      join(import.meta.dirname, "cel.lua"),
    ],
    { encoding: "utf8" },
  );
grade(true);
const clients = {},
  samples = [];
try {
  for (const id of ids) clients[id] = (await connect(id, dir)).c;
  for (let i = 0; i <= 5; i++)
    for (const id of ids.slice(i).concat(ids.slice(0, i))) {
      const output = "result-" + samples.length,
        file = output + ".aseprite",
        path = join(dir, file);
      await copyFile(
        join(dir, "fixture.aseprite"),
        id === "studio" || id === "base" ? join(dir, "seed.aseprite") : path,
      );
      const pixels = [{ x: 8, y: 9, color: "#FFCC44" }],
        layer = "Gem";
      const [name, args] = {
        mattt: [
          "execute_lua",
          {
            script:
              'local s=app.open(app.fs.joinPath(app.params.aseprite_mcp_workspace,"' +
              file +
              '")) local c=s.layers[1]:cel(1) local i=c.image:clone() i:drawPixel(8-c.position.x,9-c.position.y,app.pixelColor.rgba(255,204,68,255)) c.image=i s:saveAs(s.filename)',
          },
        ],
        C0wRat: ["draw_pixels", { file, layer, pixels }],
        shin2344234: [
          "draw_pixels",
          { sprite: file, layer, pixels, backend: "batch" },
        ],
        letsagents: [
          "draw_pixels",
          { filename: path, layer_name: layer, pixels },
        ],
        jcscocca: ["draw_pixels", { path, pixels, layer }],
        youmucz: [
          "draw_pixels",
          { sprite_path: path, layer_name: layer, frame_number: 1, pixels },
        ],
      }[id] ?? [
        "edit",
        {
          source: "seed",
          output,
          colors: { y: "#FFCC44" },
          patches: [{ layer: 1, frame: 1, x: 8, y: 9, rows: ["y"] }],
        },
      ];
      const req = { name, arguments: args },
        start = performance.now();
      const r = await clients[id].callTool(req);
      const ms = performance.now() - start;
      samples.push({
        id,
        index: i,
        file,
        ms,
        input: cost(req),
        output: cost(r),
        error: !!r.isError,
      });
      if (!i) console.log(id, r.content[0]?.text.slice(-95));
    }
} finally {
  for (const c of Object.values(clients)) await c.close();
}
const grades = grade(false)
  .split("\n")
  .filter((s) => s.startsWith("CHECK "))
  .map((s) => JSON.parse(s.slice(6)));
if (grades.length !== samples.length)
  throw Error("Incomplete cel grading, inspect CHECK lines");
for (const r of samples) {
  Object.assign(
    r,
    grades.find((g) => g.file === r.file),
  );
  r.exact = !r.error && r.mismatch === 0 && !!r.metadata;
}
console.log(samples.slice(0, ids.length));
await writeFile(join(dir, "results.json"), JSON.stringify(samples, null, 2));
