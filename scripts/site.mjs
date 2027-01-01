// Build only the public site and the demo assets used by its player.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
import { durations } from "../examples/fox.mjs";
const out = "_site";
await mkdir(join(out, "village"), { recursive: true });
for (const f of [
  "index.html",
  "studio.css",
  "studio.js",
  "social.png",
  "pip.png",
  "inter.woff2",
  "inter-license.txt",
  "github.svg",
  "octicons-license.txt",
]) {
  await copyFile(join("site", f), join(out, f));
}
for (const f of [
  "map.tmj",
  "route.json",
  "actor.png",
  "tiles-1.png",
  "tiles-2.png",
]) {
  await copyFile(join("examples/village", f), join(out, "village", f));
}
await copyFile("examples/Orchard.png", join(out, "village/Orchard.png"));
await copyFile("docs/gallery.html", join(out, "gallery.html"));
const { route, sprites } = JSON.parse(
  await readFile(join(out, "village/route.json"), "utf8"),
);
assert.equal(route.length, 124);
assert.ok(route.every((f) => f.ms > 0 && sprites.rects[f.pose - 1]));
const { changes } = JSON.parse(
  await readFile("examples/repair/compare.json", "utf8"),
);
assert.equal(changes.count, 4);
assert.equal(changes.samples.length, changes.count);
assert.equal(durations.length, 14);
assert.ok(durations.every((ms) => ms > 0));
await writeFile(
  join(out, "exhibits.json"),
  JSON.stringify({ durations, changes: changes.samples }),
);
for (const file of [
  "Idle.png",
  "Walk.png",
  "repair/before.png",
  "repair/after.png",
  "lighthouse.png",
]) {
  await copyFile(join("examples", file), join(out, file.split("/").pop()));
}
const html = await readFile(join(out, "index.html"), "utf8");
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
assert.equal(ids.length, new Set(ids).size);
for (const [, id] of html.matchAll(/href="#([^"]+)"/g))
  assert.ok(ids.includes(id), id);
for (const [, src] of html.matchAll(/src="([^"]+)"/g))
  assert.ok((await readFile(join(out, src))).length > 0, src);
const map = JSON.parse(await readFile(join(out, "village/map.tmj"), "utf8"));
assert.deepEqual(
  map.layers.map((l) => l.name),
  ["Greenway", "Orchard"],
);
assert.ok(map.layers.every((l) => l.data.length === 240));
console.log(
  "Showcase validated: 14 poses, 124 route frames, two tile layers and four pixel repairs.",
);
