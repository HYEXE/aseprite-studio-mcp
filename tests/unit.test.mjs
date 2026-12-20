import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../dist/schema.js";
import { candidates } from "../dist/discovery.js";
test("explicit executable takes precedence over discovery", () => {
  for (const os of ["darwin", "win32", "linux"])
    assert.deepEqual(candidates(os, "home", { ASEPRITE_PATH: "custom" }), [
      "custom",
    ]);
  assert.ok(
    candidates("win32", "home", { ProgramFiles: "Apps" }).some((s) =>
      s.endsWith("Aseprite.exe"),
    ),
  );
  assert.ok(
    candidates("darwin", "home", {}).some((s) => s.includes("Aseprite.app")),
  );
  assert.ok(
    candidates("linux", "home", {}).some((s) => s.includes("steamapps")),
  );
});
test("reject invalid document names and unsupported commands", () => {
  const schema = catalog.get("edit").schema;
  for (const data of [
    { source: "../x" },
    { draw: [{ type: "other" }] },
    { layerOps: [{ type: "delete", layer: 0 }] },
    { rawLua: "x" },
  ]) {
    assert.equal(
      schema.safeParse({ source: "sample", output: "next", ...data }).success,
      false,
    );
  }
});
test("strokes default to one pixel", () => {
  const input = catalog.get("review").schema.parse({
    source: "별",
    draw: [
      {
        type: "brush",
        layer: [1, 2],
        frame: 1,
        color: "#AABBCC",
        points: [{ x: 0, y: 0 }],
      },
    ],
  });
  assert.equal(input.draw[0].size, 1);
});

import { analyze } from "../dist/analysis.js";
const raster = { width: 2, height: 2, x: 7, y: 3, palette: ["#FF0000FF"] };
test("diagonal connectivity, color limits, coordinate offset, partial alpha", () => {
  const pixels = Buffer.from("ff0000ff0000000000000000ff000080", "hex");
  const r = analyze(pixels, raster, { connectivity: 4, compact: true });
  assert.equal(r.isolated.count, 2);
  assert.equal(r.outside.count, 1);
  assert.equal(r.partial.samples[0].x, 8);
  assert.equal(r.partial.samples[0].y, 4);
  assert.equal(analyze(pixels, raster).clusters.count, 1);
  assert.deepEqual(r.edges, { leftRight: 2, topBottom: 2 });
  assert.equal(r.grid.rows[0][1], "_");
});
test("alpha-zero pixels are omitted and sample limit does not truncate count", () => {
  const r = analyze(Buffer.alloc(16), raster, { compact: true });
  assert.deepEqual(r.histogram, []);
  assert.equal(r.clusters.count, 0);
  assert.deepEqual(r.unused, raster.palette);
  const a = analyze(Buffer.alloc(16, 255), raster, { limit: 1 });
  assert.equal(a.outside.count, 4);
  assert.equal(a.outside.samples.length, 1);
  assert.equal(a.symmetry.leftRight, 0);
});
test("malformed and oversized inputs are rejected", () => {
  assert.throws(() => analyze(Buffer.alloc(1), raster), /length/);
  assert.throws(
    () =>
      analyze(
        Buffer.alloc(4097 * 4),
        { ...raster, width: 4097, height: 1 },
        { compact: true },
      ),
    /Compact/,
  );
});

import { preview } from "../dist/preview.js";
import { inflateSync } from "node:zlib";
test("Live preview repeats RGBA exactly across rows", () => {
  const png = preview(Buffer.from("01234567abcdef00", "hex"), 2, 1);
  assert.equal(png.readUInt32BE(16), 32);
  assert.equal(png.readUInt32BE(20), 16);
  const data = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  const row = "00" + "01234567".repeat(16) + "abcdef00".repeat(16);
  assert.equal(data.toString("hex"), row.repeat(16));
  assert.throws(() => preview(Buffer.alloc(2), 1, 1));
});

import { motion } from "../dist/motion.js";
test("clip analysis respects ping-pong, loop closure and explicit targets", () => {
  const clip = {
    width: 2,
    height: 2,
    clip: { direction: "pingpong" },
    frames: [
      { number: 5, ms: 100, rgba: "ffffffff000000000000000000000000" },
      { number: 6, ms: 250, rgba: "0000000000000000ffffffff00000000" },
      { number: 7, ms: 100, rgba: "00000000000000000000000000000000" },
    ],
  };
  const output = [];
  const report = motion(
    clip,
    { ground: 1, expectedMs: 100, columns: 2, onion: 6, gifScale: 2 },
    output,
  );
  assert.deepEqual(report.playback, [5, 6, 7, 6]);
  assert.equal(report.loopMs, 700);
  assert.deepEqual(report.findings, {
    empty: [7],
    ground: [5],
    timing: [6],
    holds: [],
  });
  assert.equal(report.transitions.at(-1).to, 5);
  assert.equal(report.transitions[0].changed, 2);
  assert.equal(report.transitions[0].dy, 1);
  assert.equal(output.length, 3);
  assert.equal(
    Buffer.from(output[2].data, "base64").subarray(0, 6).toString(),
    "GIF89a",
  );
  assert.throws(() => motion(clip, { onion: 3 }, []), /outside clip/);
});
test("reverse playback and GIF loss checks", () => {
  const clip = {
    width: 1,
    height: 1,
    clip: { direction: "reverse" },
    frames: [
      { number: 1, ms: 80, rgba: "ffff0080" },
      { number: 2, ms: 120, rgba: "ffff0080" },
    ],
  };
  assert.deepEqual(motion(clip, {}, []).playback, [2, 1]);
  assert.throws(() => motion(clip, { gifScale: 2 }, []), /binary alpha/);
});

import { navigation, tiled } from "../dist/maps.js";
test("TMJ converts local IDs to GIDs without shifting empty cells", () => {
  const world = {
    width: 2,
    height: 1,
    size: 16,
    maps: [
      {
        name: "Path",
        index: 1,
        count: 2,
        kinds: ["grass", "stone"],
        data: [2, 1],
        visible: true,
      },
      {
        name: "Trees",
        index: 2,
        count: 1,
        kinds: ["oak"],
        data: [0, 1],
        visible: true,
      },
    ],
  };
  const map = tiled(navigation(world, 1, [2]));
  assert.deepEqual(world.navigation.walkable, [true, false]);
  assert.deepEqual(map.layers[1].data, [0, 3]);
  assert.equal(map.tilesets[0].tiles[1].properties[1].value, true);
  assert.throws(() => navigation(world, 1, [3]), /Unknown allowed/);
  world.maps[1].data[0] = 2;
  assert.throws(() => tiled(world), /Invalid tile grid/);
});
test("map requests reject negative IDs, zero-sized tiles and unsafe export names", () => {
  const live = catalog.get("live_tiles").schema;
  const args = { id: 1, session: "test", revision: 1, layer: [1], frame: 1 };
  const paint = { action: "paint", index: 1, first: 1, last: 1, rows: [[-1]] };
  assert.equal(live.safeParse({ ...args, request: paint }).success, false);
  assert.equal(
    live.safeParse({
      ...args,
      request: {
        ...paint,
        rows: [[1]],
        action: "create",
        name: "x",
        size: 0,
        tiles: [{ rows: ["x"] }],
      },
    }).success,
    false,
  );
  assert.equal(
    catalog
      .get("game_map")
      .schema.safeParse({ source: "Pip", terrain: 1, exportAs: "../Pip" })
      .success,
    false,
  );
});

import { expand, pixelInput } from "../dist/compact.js";
test("Compact plans validate dimensions, legend and timing before dispatch", () => {
  const t = pixelInput.parse({
    output: "icon",
    colors: { r: "#FF1234" },
    frames: [
      [".r", "r."],
      ["rr", ".."],
    ],
    ms: [100, 1001],
  });
  const a = expand(t);
  assert.deepEqual(a.timing, [
    { frame: 1, ms: 100 },
    { frame: 2, ms: 1001 },
  ]);
  assert.equal(a.patches[1].frame, 2);
  assert.throws(() => expand({ ...t, ms: [1] }), /duration/);
  assert.throws(
    () => expand({ ...t, frames: [["rr", "r"]], ms: undefined }),
    /rectangular/,
  );
  assert.throws(() => expand({ ...t, colors: {} }), /Missing color/);
  assert.equal(
    pixelInput.safeParse({ ...t, output: "../file" }).success,
    false,
  );
});
