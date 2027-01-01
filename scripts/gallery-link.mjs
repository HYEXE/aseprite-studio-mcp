// The source branch can precede a GitHub release. Only the staged package
// should depend on the matching release asset being available.
import assert from "node:assert/strict";
export function pinGallery(markdown, version) {
  const repo = "HYEXE/aseprite-studio-mcp";
  const source =
    "https://raw.githubusercontent.com/" + repo + "/main/docs/gallery.html";
  assert.ok(
    markdown.includes("](" + source + ")"),
    "Missing source gallery link",
  );
  const asset =
    "https://github.com/" +
    repo +
    "/releases/download/v" +
    version +
    "/aseprite-studio-gallery.html";
  return markdown.replaceAll(source, asset);
}
