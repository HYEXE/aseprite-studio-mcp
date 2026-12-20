import { checkBetaEvent, checkNewerBeta } from "./beta-policy.mjs";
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
const event = JSON.parse(readFileSync(e.GITHUB_EVENT_PATH, "utf8"));
checkBetaEvent(e, event, name, version);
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
  // Never move beta backwards when an older, unpublished tag arrives late.
  const tags = await fetch(
    "https://registry.npmjs.org/-/package/" + name + "/dist-tags",
  );
  assert.ok(tags.ok, "Cannot verify current beta");
  const { beta } = await tags.json();
  checkNewerBeta(version, beta);
  const [major, minor] = execFileSync("npm", ["--version"], {
    encoding: "utf8",
  })
    .trim()
    .split(".")
    .map(Number);
  assert.ok(
    major > 11 || (major === 11 && minor >= 6),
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
