import { mkdtempSync, rmSync, readFileSync as read } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const pkg = JSON.parse(read("package.json", "utf8"));
const dir = mkdtempSync(join(tmpdir(), "aseprite-studio beta-"));
try {
  const file = resolve("release", pkg.name + "-" + pkg.version + ".tgz");
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      "install",
      "--no-fund",
      "--no-audit",
      "--ignore-scripts",
      file,
    ],
    { cwd: dir, stdio: "inherit" },
  );
  const entry = join(dir, "node_modules", pkg.name, "server.mjs");
  const bin = join(
    dir,
    "node_modules",
    ".bin",
    pkg.name + (process.platform === "win32" ? ".cmd" : ""),
  );
  const help = execFileSync(
    process.platform === "win32" ? process.execPath : bin,
    process.platform === "win32" ? [entry, "--help"] : ["--help"],
    { encoding: "utf8" },
  );
  assert.ok(help.startsWith("Aseprite Studio MCP · " + pkg.name));
  assert.equal(
    execFileSync(process.execPath, [entry, "--version"], {
      encoding: "utf8",
    }).trim(),
    pkg.version,
  );
  execFileSync(process.execPath, ["tests/portable.mjs"], {
    env: { ...process.env, TEST_SERVER: entry },
    stdio: "inherit",
  });
  if (process.env.ASEPRITE_STUDIO_EDITOR_TEST === "1")
    execFileSync(process.execPath, ["tests/test.mjs"], {
      env: { ...process.env, TEST_SERVER: entry },
      stdio: "inherit",
    });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
