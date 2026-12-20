// Run only from the protected beta workflow. Never replace an existing version.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const { name, version } = pkg;
const e = process.env;
assert.equal(e.GITHUB_ACTIONS, "true");
assert.equal(e.GITHUB_REPOSITORY, "HYEXE/aseprite-studio-mcp");
assert.equal(e.GITHUB_EVENT_NAME, "workflow_dispatch");
assert.equal(e.GITHUB_REF, "refs/tags/v" + version);
assert.equal(name, "aseprite-studio-mcp");
assert.match(version, /^\d+\.\d+\.\d+-beta\.\d+$/);
const file = "./release/" + name + "-" + version + ".tgz";
const expected =
  "sha512-" + createHash("sha512").update(readFileSync(file)).digest("base64");
const res = await fetch("https://registry.npmjs.org/" + name + "/" + version);
if (res.ok) {
  assert.equal(
    (await res.json()).dist.integrity,
    expected,
    "Version exists with different bytes",
  );
  console.log(
    "Identical npm archive already published. Continuing with GitHub.",
  );
} else {
  assert.equal(res.status, 404, "Registry lookup failed");
  const [major, minor] = execFileSync("npm", ["--version"], {
    encoding: "utf8",
  })
    .trim()
    .split(".")
    .map(Number);
  assert.ok(
    major > 11 || (major === 11 && minor >= 5),
    "npm CLI with trusted publishing required",
  );
  execFileSync(
    "npm",
    [
      "publish",
      file,
      "--access",
      "public",
      "--tag",
      "beta",
      "--ignore-scripts",
      "--provenance",
    ],
    { stdio: "inherit" },
  );
}
