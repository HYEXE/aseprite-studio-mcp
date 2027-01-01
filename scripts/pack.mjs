import { pinGallery } from "./gallery-link.mjs";
import {
  readFileSync as read,
  writeFileSync as write,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  cpSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const pkg = JSON.parse(read("package.json", "utf8"));
const tmp = mkdtempSync(join(tmpdir(), "aseprite-studio-pack-"));
const out = join(process.cwd(), "release");
mkdirSync(out, { recursive: true });
const run = (args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: tmp,
    encoding: "utf8",
  });
try {
  for (const f of [...pkg.files, "README.md", "LICENSE"]) {
    const dst = join(tmp, f);
    mkdirSync(join(dst, ".."), { recursive: true });
    cpSync(f, dst, { recursive: true });
  }
  const repo = pkg.repository.url.slice(4, -4);
  const readme = read("README.md", "utf8").replace(
    /(!?)\[([^\]]+)\]\(([^)]+)\)/g,
    (original, img, label, path) => {
      if (/^(https?:|#)/.test(path)) return original;
      const url = img
        ? repo.replace("github.com", "raw.githubusercontent.com") +
          "/v" +
          pkg.version
        : repo + "/blob/v" + pkg.version;
      return img + "[" + label + "](" + url + "/" + path + ")";
    },
  );
  write(join(tmp, "README.md"), pinGallery(readme, pkg.version));
  for (const file of ["README.ko.md", "docs/gallery.md"]) {
    const path = join(tmp, file);
    write(path, pinGallery(read(path, "utf8"), pkg.version));
  }
  delete pkg.scripts;
  delete pkg.devDependencies;
  write(join(tmp, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  const [packed] = JSON.parse(run(["pack", "--json", "--ignore-scripts"]));
  const files = packed.files.map((f) => f.path);
  for (const f of [
    "server.mjs",
    "dist/server.js",
    "dist/cli.js",
    "dist/skill.js",
    "server.json",
    "skills/aseprite-studio/SKILL.md",
    "skills/aseprite-studio/agents/openai.yaml",
    "dist/extension/bridge.lua",
    "lua/studio.lua",
    "LICENSE",
    "NOTICE.md",
  ])
    if (!files.includes(f)) throw Error("Missing " + f);
  for (const f of files) {
    if (
      /(^|\/)(\.|node_modules|tests\/|sprites\/)|\.(log|map|tmp|tgz)$/i.test(f)
    )
      throw Error("Unexpected file " + f);
    if (
      /\.(js|mjs|ts|json|lua|md|html)$/.test(f) &&
      /\/Users\/[^/]+\/|\/private\/var\/folders\//.test(
        read(join(tmp, f), "utf8"),
      )
    )
      throw Error("Local path in " + f);
  }
  const entries = [
    [join(tmp, packed.filename), packed.filename],
    [
      "dist/studio-live.aseprite-extension",
      "aseprite-studio-live-" + pkg.version + ".aseprite-extension",
    ],
    ["docs/gallery.html", "aseprite-studio-gallery.html"],
    ["LICENSE", "LICENSE"],
    ["NOTICE.md", "NOTICE.md"],
  ];
  const names = entries.map((pair) => pair[1]);
  for (const f of readdirSync(out))
    if (![...names, "SHA256SUMS.txt"].includes(f))
      throw Error("Use a clean release directory. Unexpected " + f);
  for (const [src, name] of entries) copyFileSync(src, join(out, name));
  write(
    join(out, "SHA256SUMS.txt"),
    names
      .map(
        (name) =>
          createHash("sha256")
            .update(read(join(out, name)))
            .digest("hex") +
          "  " +
          name +
          "\n",
      )
      .join(""),
  );
  console.log("Release files", names, "npm entries", files.length);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
