import { paletteTests } from "./palette.mjs";
import { plan as example } from "../examples/lighthouse.mjs";
import { drawing } from "./drawing.mjs";
import { checkFixtures } from "./fixtures.mjs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const dir = await mkdtemp(join(tmpdir(), "studio-"));
const c = new Client({ name: "check", version: "1" });
await c.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [
      process.env.TEST_SERVER || join(import.meta.dirname, "..", "server.mjs"),
    ],
    env: { ...process.env, ASEPRITE_STUDIO_DIR: dir },
  }),
);
async function call(name, args, fail = false) {
  const r = await c.callTool({ name, arguments: args });
  console.log(name, r.isError ? "rejected" : "ok");
  if (r.isError && !fail) assert.fail(r.content[0].text);
  if (!fail && ["edit", "create"].includes(name))
    assert.equal(r.structuredContent.verified, true);
  assert.equal(!!r.isError, !!fail);
  if (fail instanceof RegExp) assert.match(r.content[0].text, fail);
  if (!fail)
    assert.deepEqual(r.structuredContent, JSON.parse(r.content[0].text));
  if (
    !fail &&
    ["review", "render", "compare_images", "inspect_region"].includes(name)
  )
    assert.equal(r.content[1].type, "image");
  if (!fail) return JSON.parse(r.content[0].text);
}
try {
  assert.equal((await c.listTools()).tools.length, 22);
  await drawing(call);
  await call("create", example);
  await paletteTests(call, dir);
  await call("render", {
    source: example.output,
    scale: 9,
    exportAs: "lighthouse",
  });
  const rows = [
    "....kkkk....",
    "...kggggk...",
    "..kgwwgggk..",
    "..kggggggk..",
    "...kkkkkk...",
    "..kcccccck..",
    ".kcwcccccck.",
    "kcccccccccck",
    "kkkkkkkkkkkk",
    "...kyyyyk...",
    "....kkkk....",
  ];
  const colors = {
    k: "#242341",
    g: "#44cfb3",
    w: "#fff6d6",
    c: "#ed6265",
    y: "#ffbb49",
  };
  const a = {
    output: "orbit",
    width: 16,
    height: 16,
    base: "Stars",
    layers: ["Ship"],
    append: 1,
    colors,
    tags: [{ name: "Hover", first: 1, last: 2 }],
    timing: [
      { frame: 1, ms: 180 },
      { frame: 2, ms: 180 },
    ],
    patches: [1, 2].flatMap((frame) => [
      { layer: 2, frame, x: 2, y: frame, rows },
      {
        layer: 1,
        frame,
        x: 0,
        y: 1,
        rows: [
          ".y............y.",
          ".............yyy",
          "..............y.",
          "................",
          "................",
          "................",
          "................",
          "................",
          "................",
          "................",
          "................",
          "................",
          "..y..........y..",
        ],
      },
    ]),
  };
  await call("create", a);
  const source = "orbit";
  const orig = await readFile(join(dir, "orbit.aseprite"));
  await call("create", a, true);
  const multi = await call("review", {
    source,
    append: 1,
    colors,
    timing: [{ frame: 2, ms: 220 }],
    patches: [1, 3].map((frame) => ({
      layer: 2,
      frame,
      x: 0,
      y: 0,
      rows: ["gg"],
    })),
  });
  assert.deepEqual(
    multi.frameChanges.map((d) => [d.frame, d.changedPixels, d.added]),
    [
      [1, 2, false],
      [2, 0, false],
      [3, 2, true],
    ],
  );
  assert.equal(multi.frameChanges[1].afterMs, 220);
  await checkFixtures(dir, call, orig);
  const b = await call("inspect", { source });
  assert.deepEqual(b.ms, [180, 180]);
  assert.equal(b.layers[1].name, "Ship");
  assert.equal(b.tags[0].name, "Hover");
  const plan = {
    source,
    frame: 2,
    colors,
    patches: [{ layer: 2, frame: 2, x: 7, y: 13, rows: ["yy", "ww"] }],
  };
  const guard = {
    frames: [2],
    region: { x: 7, y: 13, width: 2, height: 2 },
    maxPixels: 4,
  };
  const guarded = await call("review", { ...plan, guard });
  assert.equal(guarded.changedCelPixels, 4);
  await call(
    "edit",
    { ...plan, guard: { frames: [1] }, output: "blocked" },
    /outside allowed frames/,
  );
  await call(
    "edit",
    { ...plan, guard: { maxPixels: 3 }, output: "blocked" },
    /budget exceeded/,
  );
  await call(
    "edit",
    {
      ...plan,
      guard: { region: { ...guard.region, width: 1 } },
      output: "blocked",
    },
    /outside allowed region/,
  );
  await call(
    "edit",
    { ...plan, guard, append: 1, output: "blocked" },
    /forbids structural/,
  );
  await assert.rejects(readFile(join(dir, "blocked.aseprite")), {
    code: "ENOENT",
  });
  await call("edit", {
    ...plan,
    guard,
    reviewId: guarded.reviewId,
    output: "bounded",
  });
  const { review, reviewId } = await call("review", plan);
  assert.deepEqual(review, {
    frame: 2,
    changedPixels: 4,
    bounds: { x: 7, y: 13, width: 2, height: 2 },
  });
  await call("edit", { ...plan, frame: 1, reviewId, output: "orbit2" }, true);
  await call("edit", { ...plan, reviewId, output: "orbit2" });
  const { writeFile } = await import("node:fs/promises");
  await writeFile(
    join(dir, "orbit.aseprite"),
    await readFile(join(dir, "orbit2.aseprite")),
  );
  try {
    await call("edit", { ...plan, reviewId, output: "stale" }, true);
  } finally {
    await writeFile(join(dir, "orbit.aseprite"), orig);
  }
  await call("render", {
    source: "orbit2",
    sheet: true,
    columns: 2,
    scale: 16,
    exportAs: "preview",
  });
  await call("render", { source: "orbit2", frame: 2, exportAs: "frame" });
  await call(
    "edit",
    {
      source,
      output: "bad",
      patches: [{ layer: 1, frame: 1, x: 16, y: 0, rows: ["_"] }],
    },
    true,
  );
  await call("inspect", { source: "../test" }, true);
  assert.deepEqual(orig, await readFile(join(dir, "orbit.aseprite")));
} finally {
  await c.close();
  await rm(dir, { recursive: true, force: true });
}
