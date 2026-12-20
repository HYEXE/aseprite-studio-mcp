import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const dir = join(import.meta.dirname, "..");
const out = join(dir, "dist", "extension");
await mkdir(out, { recursive: true });
await copyFile(join(dir, "extension/package.json"), join(out, "package.json"));
let source = "";
for (const name of [
  "drawing",
  "palette",
  "layers",
  "timing",
  "timeline",
  "world",
]) {
  source +=
    "local " +
    name +
    "=(function()\n" +
    (await readFile(join(dir, "lua", name + ".lua"), "utf8")) +
    "\nend)()\n";
}
source += await readFile(join(dir, "extension/bridge.lua"), "utf8");
await writeFile(join(out, "bridge.lua"), source);

import { zipSync } from "fflate";
const manifest = await readFile(join(out, "package.json"));
const pkg = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
if (JSON.parse(manifest).version !== pkg.version)
  throw Error("Extension version mismatch");
await writeFile(
  join(dir, "dist", "studio-live.aseprite-extension"),
  zipSync(
    {
      "package.json": manifest,
      "bridge.lua": Buffer.from(source),
      LICENSE: await readFile(join(dir, "LICENSE")),
    },
    { mtime: new Date(2020, 0, 1) },
  ),
);
