import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const entry = resolve(process.env.TEST_SERVER || "server.mjs");
const dir = await realpath(await mkdtemp(join(tmpdir(), "Beta 작업 ")));
const env = {
  ...process.env,
  ASEPRITE_CONFIG_DIR: join(dir, "config"),
  ASEPRITE_STUDIO_DIR: dir,
  ASEPRITE_PATH: join(dir, "intentionally-missing"),
};
try {
  for (const profile of ["full", "compact"]) {
    const c = new Client({ name: "platform-test", version: "0.9.0" });
    try {
      await c.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [entry],
          env: { ...env, ASEPRITE_STUDIO_PROFILE: profile },
        }),
      );
      const count = (await c.listTools()).tools.length;
      assert.equal(count, profile === "full" ? 22 : 4);
      console.log(
        process.platform,
        process.arch,
        process.version,
        profile,
        count,
      );
    } finally {
      await c.close();
    }
  }
  const cli = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [entry, ...args], {
        env,
        cwd: dir,
        encoding: "utf8",
      }),
    );
  for (const [client, folder] of [
    ["codex", ".agents"],
    ["claude", ".claude"],
    ["cursor", ".cursor"],
    ["antigravity", ".agents"],
  ]) {
    const args = ["skill", "--client", client];
    const first = client === "antigravity" ? "unchanged" : "installed";
    const expected = join(dir, folder, "skills", "aseprite-studio");
    assert.deepEqual(cli(...args, "--dry-run"), {
      status: first === "unchanged" ? first : "preview",
      target: expected,
    });
    assert.deepEqual(cli(...args), { status: first, target: expected });
    assert.equal(cli(...args).status, "unchanged");
  }
  console.log("Project skills verified for four clients");
  assert.equal(cli("extension").status, "installed");
  assert.equal(cli("extension").status, "unchanged");
  for (const compact of [false, true]) {
    const args = ["--client", "antigravity", ...(compact ? ["--compact"] : [])];
    const expected = compact ? "aseprite-studio-compact" : "aseprite-studio";
    const cfg = cli("config", ...args);
    assert.equal(cfg.mcpServers[expected].env.ASEPRITE_STUDIO_DIR, dir);
    assert.deepEqual(cfg, cli("install", ...args, "--dry-run"));
  }
  const doctor = spawnSync(process.execPath, [entry, "doctor", "--json"], {
    env,
    encoding: "utf8",
  });
  assert.equal(doctor.status, 1);
  const d = JSON.parse(doctor.stdout);
  assert.ok(d.checks.some((c) => c.name === "aseprite" && c.status === "fail"));
  assert.ok(d.checks.some((c) => c.name === "stdio" && c.status === "pass"));
  console.log("extension twice and missing-editor doctor OK");
} finally {
  await rm(dir, { recursive: true, force: true });
}
