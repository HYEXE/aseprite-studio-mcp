import test from "node:test";
import assert from "node:assert/strict";
import { candidates, configRoot } from "../dist/discovery.js";
import {
  registration,
  snippet,
  jsonInstall,
  extension,
} from "../dist/setup.js";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const temp = async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "Studio 한글 "));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
};
test("platform-native separators, Steam overrides, AppData and XDG", () => {
  assert.equal(
    candidates("win32", "C:\\Users\\A", {
      ASEPRITE_STEAM_LIBRARY: "D:\\Games",
    })[0],
    "D:\\Games\\steamapps\\common\\Aseprite\\Aseprite.exe",
  );
  assert.equal(
    configRoot("win32", "C:\\Users\\A", { APPDATA: "D:\\Data" }),
    "D:\\Data\\Aseprite",
  );
  assert.equal(
    configRoot("linux", "/home/fox", { XDG_CONFIG_HOME: "/data" }),
    "/data/aseprite",
  );
  assert.equal(
    configRoot("darwin", "/Users/A", {}),
    "/Users/A/Library/Application Support/Aseprite",
  );
  assert.equal(
    candidates("darwin", "/Users/A", {
      ASEPRITE_PATH: "/Games/Aseprite.app",
    })[0],
    "/Games/Aseprite.app/Contents/MacOS/aseprite",
  );
  assert.ok(
    candidates("linux", "/home/fox", {}).some((s) =>
      s.includes("/.var/app/com.valvesoftware.Steam/"),
    ),
  );
});
test("portable TOML and JSON escape paths without shell interpolation", () => {
  const config = {
    command: "C:\\Program Files\\node.exe",
    args: ["C:\\한 글\\server.mjs"],
    env: { ASEPRITE_STUDIO_DIR: "D:\\Artwork" },
  };
  const toml = snippet("codex", "studio", config);
  assert.ok(toml.includes(JSON.stringify(config.command)));
  assert.deepEqual(
    JSON.parse(snippet("cursor", "studio", config)).mcpServers.studio,
    config,
  );
});
test("merge unrelated JSON, refuse conflicting name and broken documents", async (t) => {
  const dir = await temp(t),
    file = join(dir, "mcp.json"),
    reg = registration(dir);
  await writeFile(
    file,
    JSON.stringify({ keep: true, mcpServers: { other: { command: "other" } } }),
  );
  assert.equal(await jsonInstall(file, "studio", reg), "installed");
  assert.equal(await jsonInstall(file, "studio", reg), "unchanged");
  const prior = await readFile(file, "utf8");
  assert.ok(JSON.parse(prior).keep);
  assert.equal(JSON.parse(prior).mcpServers.other.command, "other");
  await assert.rejects(
    jsonInstall(file, "studio", registration(dir, true)),
    /conflict/,
  );
  assert.equal(await readFile(file, "utf8"), prior);
  await writeFile(file, "{ /* comment */ }");
  await assert.rejects(jsonInstall(file, "studio", reg), /Invalid JSON/);
  assert.equal(await readFile(file, "utf8"), "{ /* comment */ }");
});
test("extension install is repeatable and retains the old version", async (t) => {
  const dir = await temp(t),
    target = join(dir, "extensions", "aseprite-studio-live");
  assert.equal((await extension(target)).status, "installed");
  assert.equal((await extension(target)).status, "unchanged");
  await writeFile(join(target, "bridge.lua"), "old");
  const { backup } = await extension(target);
  assert.equal(await readFile(join(backup, "bridge.lua"), "utf8"), "old");
  await writeFile(join(target, "package.json"), '{"name":"other"}');
  await assert.rejects(extension(target), /Unrelated/);
});

import {
  configFile,
  configTarget,
  inspectRegistration,
  locations,
} from "../dist/antigravity.js";
import { symlink, lstat } from "node:fs/promises";
test("Antigravity defaults and platform discovery", () => {
  assert.equal(
    configFile(true, "home", "proj"),
    join("proj", ".agents", "mcp_config.json"),
  );
  assert.equal(
    configFile(false, "home", "proj"),
    join("home", ".gemini", "config", "mcp_config.json"),
  );
  assert.equal(
    locations("win32", "C:\\Users\\A", { LOCALAPPDATA: "D:\\User" }).exe,
    "D:\\User\\agy\\bin\\agy.exe",
  );
  assert.equal(
    locations("linux", "/home/fox", {}).exe,
    "/home/fox/.local/bin/agy",
  );
  assert.ok(
    locations("darwin", "/Users/fox", {}).apps.includes(
      "/Applications/Antigravity.app",
    ),
  );
});
test("Antigravity preserves entries, normalizes enabled and flags disabled configs", async (t) => {
  const root = await temp(t),
    file = join(root, "mcp_config.json"),
    name = "studio",
    reg = registration(root);
  await assert.rejects(inspectRegistration(file, name, reg), /Missing/);
  const original = {
    mcpServers: {
      keep: { command: "another" },
      [name]: { ...reg, disabled: false },
    },
  };
  await writeFile(file, JSON.stringify(original));
  assert.equal(await jsonInstall(file, name, reg, true), "unchanged");
  await inspectRegistration(file, name, reg);
  await assert.rejects(
    inspectRegistration(file, name, registration(root, true)),
    /mismatch/,
  );
  original.mcpServers.studio.disabled = true;
  await writeFile(file, JSON.stringify(original));
  await assert.rejects(inspectRegistration(file, name, reg), /Disabled/);
  await assert.rejects(jsonInstall(file, name, reg, true), /conflict/);
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), original);
  await writeFile(file, "{ invalid");
  await assert.rejects(inspectRegistration(file, name, reg), /Invalid/);
});
test(
  "Antigravity keeps file links intact and refuses dangling targets",
  { skip: process.platform === "win32" },
  async (t) => {
    const dir = await temp(t),
      file = join(dir, "mcp_config.json"),
      saved = join(dir, "target.json");
    await symlink(saved, file);
    await assert.rejects(configTarget(file), /Broken/);
    await writeFile(saved, "{}");
    const reg = registration(dir, true);
    await jsonInstall(await configTarget(file), "studio", reg, true);
    assert.ok((await lstat(file)).isSymbolicLink());
    await inspectRegistration(file, "studio", reg);
  },
);

test(
  "project link cannot redirect registration outside .agents",
  { skip: process.platform === "win32" },
  async (t) => {
    const root = await temp(t);
    const { mkdir } = await import("node:fs/promises");
    await mkdir(join(root, ".agents"));
    const outside = join(root, "other.json");
    await writeFile(outside, "{}");
    const file = configFile(true, root, root);
    await symlink(outside, file);
    await assert.rejects(configTarget(file), /outside/);
    assert.equal(await readFile(outside, "utf8"), "{}");
  },
);

test("project skill preview is read-only and installation preserves local edits", async (t) => {
  const { installSkill } = await import("../dist/skill.js");
  const { readdir, symlink, mkdir } = await import("node:fs/promises");
  const root = await temp(t);
  const { target } = await installSkill("codex", true, root);
  assert.deepEqual(await readdir(root), []);
  await installSkill("codex", false, root);
  assert.equal(
    (await installSkill("antigravity", false, root)).status,
    "unchanged",
  );
  const file = join(target, "SKILL.md");
  await writeFile(file, "local notes");
  await assert.rejects(installSkill("codex", false, root), /preserved/);
  assert.equal(await readFile(file, "utf8"), "local notes");
  const other = join(root, "other");
  await mkdir(other);
  await symlink(
    other,
    join(root, ".cursor"),
    process.platform === "win32" ? "junction" : "dir",
  );
  await assert.rejects(installSkill("cursor", false, root), /real directory/);
  assert.deepEqual(await readdir(other), []);
});
