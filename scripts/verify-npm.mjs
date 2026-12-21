// Read-only release verification. Run without publish permissions or npm credentials.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const name = "aseprite-studio-mcp";
const registry = "https://registry.npmjs.org/";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const retries = [5, 10, 20, 30, 45, 60, 60, 60, 60, 60, 60];
export async function waitForBeta(attempt, sleep = delay) {
  for (let i = 0; ; i++) {
    try {
      return await attempt();
    } catch (error) {
      if (
        i >= retries.length ||
        ![
          "PENDING",
          "E404",
          "ETARGET",
          "E429",
          "E500",
          "E502",
          "E503",
          "E504",
          "ETIMEDOUT",
          "ECONNRESET",
          "EAI_AGAIN",
          "ECONNREFUSED",
        ].includes(error.code)
      )
        throw error;
      console.log(
        "Registry " + error.code + "; checking again in " + retries[i] + "s",
      );
      await sleep(retries[i] * 1000);
    }
  }
}
export function checkPackage(record, version, integrity) {
  if (record?.version !== version)
    throw Object.assign(
      Error("Expected @beta " + version + ", received " + record?.version),
      { code: "PENDING" },
    );
  assert.equal(
    record.integrity,
    integrity,
    "Installed archive differs from release",
  );
  assert.equal(
    record.resolved,
    registry + name + "/-/" + name + "-" + version + ".tgz",
  );
}
function verify(version) {
  assert.match(version, /^\d+\.\d+\.\d+-beta\.\d+$/);
  const expected =
    "sha512-" +
    createHash("sha512")
      .update(readFileSync("release/" + name + "-" + version + ".tgz"))
      .digest("base64");
  return waitForBeta(() => {
    const dir = mkdtempSync(join(tmpdir(), "studio-registry-"));
    const env = {
      ...process.env,
      npm_config_cache: join(dir, "cache"),
      npm_config_registry: registry,
      npm_config_userconfig: join(dir, "empty.npmrc"),
    };
    try {
      writeFileSync(
        join(dir, "package.json"),
        '{"name":"studio-check","private":true}',
      );
      try {
        execFileSync(
          "npm",
          [
            "install",
            name + "@beta",
            "--save-exact",
            "--ignore-scripts",
            "--no-fund",
            "--no-audit",
            "--fetch-retries=0",
            "--fetch-timeout=20000",
            "--prefer-online",
          ],
          { cwd: dir, env, timeout: 90000, stdio: "pipe" },
        );
      } catch (e) {
        const code = /npm (?:error|ERR!) code (\w+)/i.exec(
          String(e.stderr),
        )?.[1];
        if (code) e.code = code;
        throw e;
      }
      const record = read(join(dir, "package-lock.json")).packages[
        "node_modules/" + name
      ];
      checkPackage(record, version, expected);
      const entry = join(dir, "node_modules", name, "server.mjs");
      const bin = join(dir, "node_modules", ".bin", name);
      assert.equal(
        execFileSync(bin, ["--version"], {
          cwd: dir,
          encoding: "utf8",
          timeout: 15000,
        }).trim(),
        version,
      );
      execFileSync(process.execPath, ["tests/portable.mjs"], {
        env: { ...env, TEST_SERVER: entry },
        stdio: "inherit",
        timeout: 90000,
      });
      console.log(
        "Verified npm @beta installation, archive integrity and stdio:",
        version,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  await verify(read("package.json").version);
