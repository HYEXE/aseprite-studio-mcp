// Build only the public site and the demo assets used by its player.
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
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
