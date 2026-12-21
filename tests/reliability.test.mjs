import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  mkdtemp,
  readFile,
  rm,
  utimes,
  writeFile,
  access,
} from "node:fs/promises";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { acquire } from "../dist/live-lock.js";
import { waitForBeta, checkPackage } from "../scripts/verify-npm.mjs";

test("outdated tag, cached 404 and transient network errors expire before fresh install", async () => {
  const delays = [];
  const version = "1.0.0-beta.2";
  const errors = ["E404", "E429", "E503", "ECONNRESET"];
  let attempts = 0;
  await waitForBeta(
    () => {
      if (++attempts === 1)
        checkPackage({ version: "1.0.0-beta.1" }, version, "test");
      if (errors.length)
        throw Object.assign(Error("fixture"), { code: errors.shift() });
      checkPackage(
        {
          version,
          integrity: "test",
          resolved:
            "https://registry.npmjs.org/aseprite-studio-mcp/-/aseprite-studio-mcp-" +
            version +
            ".tgz",
        },
        version,
        "test",
      );
    },
    (ms) => delays.push(ms),
  );
  assert.deepEqual(delays, [5000, 10000, 20000, 30000, 45000]);
});
test("permanent failures stop immediately and persistent 404 is bounded", async () => {
  let retries = 0;
  const sleep = () => retries++;
  await assert.rejects(
    waitForBeta(
      () => checkPackage({ version: "v", integrity: "wrong" }, "v", "expected"),
      sleep,
    ),
    /archive differs/,
  );
  await assert.rejects(
    waitForBeta(() => {
      throw Object.assign(Error("forbidden"), { code: "E403" });
    }, sleep),
    /forbidden/,
  );
  assert.equal(retries, 0);
  await assert.rejects(
    waitForBeta(() => {
      throw Object.assign(Error("missing"), { code: "E404" });
    }, sleep),
    /missing/,
  );
  assert.equal(retries, 11);
});

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "studio-lock-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const lock = join(dir, "pending"),
    request = join(dir, "request.json");
  const child = spawnSync(process.execPath, ["-e", ""]);
  assert.equal(child.status, 0);
  const owner = { pid: child.pid, key: randomUUID(), host: hostname() };
  const old = async (data) => {
    await writeFile(lock, JSON.stringify(data));
    await utimes(lock, new Date(0), new Date(0));
  };
  return { dir, owner, lock, request, old };
}
test("reclaim only explicitly requested, expired local mail from an exited process", async (t) => {
  const { dir, owner, lock, request, old } = await fixture(t);
  await old(owner);
  await writeFile(
    request,
    JSON.stringify({ key: owner.key, untilTime: 1, op: "live_edit" }),
  );
  await assert.rejects(acquire(dir, randomUUID(), false), /recover=true/);
  const key = randomUUID();
  assert.equal(await acquire(dir, key, true), true);
  await assert.rejects(access(request), { code: "ENOENT" });
  assert.equal(JSON.parse(await readFile(lock, "utf8")).key, key);
  await assert.rejects(acquire(dir, randomUUID(), true), /busy/);
});
test("preserve active, foreign, legacy and mismatched locks and unexpired edits", async (t) => {
  const { dir, owner, lock, request, old } = await fixture(t);
  for (const data of [
    { ...owner, pid: process.pid },
    { ...owner, host: "foreign.invalid" },
    owner.key,
    null,
  ]) {
    await old(data);
    await assert.rejects(
      acquire(dir, randomUUID(), true),
      /busy|Cannot verify/,
    );
    assert.deepEqual(JSON.parse(await readFile(lock, "utf8")), data);
  }
  await old(owner);
  for (const data of [
    { key: randomUUID(), untilTime: 1 },
    { key: owner.key, untilTime: Math.floor(Date.now() / 1000) + 60 },
  ]) {
    await writeFile(request, JSON.stringify(data));
    await assert.rejects(acquire(dir, randomUUID(), true), /Cannot verify/);
    assert.deepEqual(JSON.parse(await readFile(request, "utf8")), data);
    await access(lock);
  }
});

test("Live negotiation rejects mismatched versions and stale sessions before any edit", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "studio-handshake-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const previous = process.env.ASEPRITE_CONFIG_DIR;
  process.env.ASEPRITE_CONFIG_DIR = root;
  t.after(() => {
    if (previous === undefined) delete process.env.ASEPRITE_CONFIG_DIR;
    else process.env.ASEPRITE_CONFIG_DIR = previous;
  });
  const { live } = await import("../dist/live.js");
  const { version } = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  );
  const dir = join(root, "studio-live");
  const seen = [];
  let running = "0.9.0-beta.2";
  const { setTimeout: wait } = await import("node:timers/promises");
  let stop = false;
  const server = (async () => {
    let key;
    while (!stop) {
      await wait(4);
      let req;
      try {
        req = JSON.parse(await readFile(join(dir, "request.json"), "utf8"));
      } catch (e) {
        if (e.code === "ENOENT") continue;
        throw e;
      }
      if (req.key === key) continue;
      key = req.key;
      seen.push(req.op);
      assert.equal(req.serverVersion, version);
      await writeFile(
        join(dir, "response.json"),
        JSON.stringify({
          key,
          ok: true,
          result: { session: "current", ui: true, studioVersion: running },
        }),
      );
    }
  })();
  try {
    const first = (await live("live_status", {})).structuredContent;
    assert.equal(first.connection.compatible, false);
    await assert.rejects(
      live("live_edit", { session: "current" }),
      /version mismatch/,
    );
    running = version;
    await assert.rejects(
      live("live_edit", { session: "expired" }),
      /Session changed/,
    );
    const now = (await live("live_status", { recover: true }))
      .structuredContent;
    assert.equal(now.connection.compatible, true);
    await live("live_edit", { session: now.session });
    assert.deepEqual(seen, [...Array(5).fill("live_status"), "live_edit"]);
  } finally {
    stop = true;
    await server;
  }
});
