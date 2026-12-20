import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
const root = join(import.meta.dirname, "..");
const load = (n) => readFile(join(root, n));
const data = {
  version: JSON.parse(await load("package.json")).version,
  map: JSON.parse(await load("examples/village/map.tmj")),
  ...JSON.parse(await load("examples/village/route.json")),
};
data.art = {};
for (const name of [
  "village/actor.png",
  "village/tiles-1.png",
  "village/tiles-2.png",
  "Pip-Orchard-Village.aseprite",
  "Pip-Courier.aseprite",
  "Idle.gif",
  "Walk.gif",
  "repair/before.png",
  "repair/after.png",
  "repair/elixir.aseprite",
  "lighthouse.png",
  "lighthouse.aseprite",
]) {
  const mime = name.endsWith("png")
    ? "image/png"
    : name.endsWith("gif")
      ? "image/gif"
      : "application/octet-stream";
  data.art[name] =
    "data:" +
    mime +
    ";base64," +
    (await load("examples/" + name)).toString("base64");
}
const html = (await load("scripts/gallery.template.html"))
  .toString()
  .replace(
    "<!doctype html>",
    "<!doctype html>\n<!--\n" + (await load("LICENSE")).toString() + "-->",
  )
  .replace('"ASEPRITE_STUDIO_DATA"', () =>
    JSON.stringify(data).replaceAll("<", "\\u003c"),
  );
if (!html.includes("data:image/png;base64,") || !html.includes("MIT License"))
  throw Error("Missing gallery payload");
const file = join(root, "docs/gallery.html");
if (process.argv.includes("--check")) {
  if (
    (await readFile(file, "utf8")).replaceAll("\r\n", "\n") !==
    html.replaceAll("\r\n", "\n")
  )
    throw Error("Refresh gallery with npm run gallery");
} else await writeFile(file, html);
