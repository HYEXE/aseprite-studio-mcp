import { pinGallery } from "./gallery-link.mjs";
import assert from "node:assert/strict";
import { readFileSync as read, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { unzipSync } from "fflate";
const json = (f) => JSON.parse(read(f, "utf8"));
const p = json("package.json"),
  lock = json("package-lock.json").packages[""];
for (const k of [
  "name",
  "version",
  "bin",
  "license",
  "dependencies",
  "devDependencies",
])
  assert.deepEqual(p[k], lock[k], k);
assert.equal(p.name, "aseprite-studio-mcp");
const registry = json("server.json");
assert.equal(p.mcpName, "io.github.HYEXE/" + p.name);
assert.equal(registry.name, p.mcpName);
assert.equal(registry.version, p.version);
assert.equal(registry.repository.url, "https://github.com/HYEXE/" + p.name);
assert.deepEqual(registry.packages, [
  {
    registryType: "npm",
    identifier: p.name,
    version: p.version,
    transport: { type: "stdio" },
  },
]);
assert.match(
  read("skills/aseprite-studio/SKILL.md", "utf8"),
  /^---\r?\nname: aseprite-studio\r?\ndescription: .+/,
);
assert.deepEqual(p.bin, { [p.name]: "server.mjs" });
const slug = "HYEXE/" + p.name;
const repo = "https://github.com/" + slug;
assert.equal(p.repository.url, "git+" + repo + ".git");
assert.equal(p.homepage, repo + "#readme");
assert.equal(p.bugs.url, repo + "/issues");
assert.equal(p.publishConfig.registry, "https://registry.npmjs.org/");
for (const file of ["README.md", "README.ko.md", "docs/gallery.md"]) {
  const text = pinGallery(read(file, "utf8"), p.version);
  assert.ok(
    text.includes(
      repo +
        "/releases/download/v" +
        p.version +
        "/aseprite-studio-gallery.html",
    ),
    file + " release URL",
  );
}
for (const file of [
  ".github/workflows/beta.yml",
  "scripts/publish-beta.mjs",
  ".github/ISSUE_TEMPLATE/config.yml",
  "SECURITY.md",
])
  assert.ok(read(file, "utf8").includes(slug), file + " repository mismatch");
assert.equal(p.license, "MIT");
assert.equal(p.publishConfig.tag, "beta");
assert.equal(p.publishConfig.access, "public");
assert.ok(!p.private);
assert.match(p.version, /^\d+\.\d+\.\d+-beta\.\d+$/);

if (process.env.GITHUB_REF_TYPE === "tag")
  assert.equal(process.env.GITHUB_REF_NAME, "v" + p.version);
const ext = unzipSync(read("dist/studio-live.aseprite-extension"));
assert.equal(JSON.parse(Buffer.from(ext["package.json"])).version, p.version);
assert.ok(
  Buffer.from(ext["bridge.lua"]).includes('studioVersion="' + p.version + '"'),
);
assert.ok(Buffer.from(ext.LICENSE).equals(read("LICENSE")));
assert.match(read("LICENSE", "utf8"), /MIT License/);
for (const f of [
  "README.md",
  "README.ko.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "docs/operations.md",
  "docs/live.md",
  "docs/maps.md",
  "docs/animation.md",
  "docs/install.md",
  "docs/antigravity.md",
  "docs/gallery.md",
  "docs/release.md",
  "docs/beta-notes.md",
]) {
  const text = read(f, "utf8");
  for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^(https?:|#)/.test(href)) continue;
    assert.ok(
      existsSync(resolve(dirname(f), decodeURIComponent(href.split("#")[0]))),
      f + " broken link " + href,
    );
  }
}
execFileSync(process.execPath, ["scripts/gallery.mjs", "--check"], {
  stdio: "inherit",
});
console.log(
  "Verified versions, metadata, extension, gallery and links",
  p.version,
);
