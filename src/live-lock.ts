import { hostname } from "node:os";
import { join } from "node:path";
import { lstat, readFile, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const busy =
  "Studio Live busy. Wait for the current request, then call live_status.";
const unknown =
  "Cannot verify Live lock owner. Stop all clients and inspect studio-live/pending manually.";
async function readPrivate(path: string) {
  const s = await lstat(path);
  if (!s.isFile() || s.size > 96000 || s.nlink !== 1) throw Error(unknown);
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    throw Error(unknown);
  }
}
async function recoverPending(dir: string) {
  const lock = join(dir, "pending");
  const s = await lstat(lock);
  if (Date.now() - s.mtimeMs < 30000) throw Error(busy);
  const owner = await readPrivate(lock);
  if (
    !owner ||
    owner.host !== hostname() ||
    !Number.isSafeInteger(owner.pid) ||
    owner.pid <= 0 ||
    typeof owner.key !== "string" ||
    !/^[a-f0-9-]{36}$/.test(owner.key)
  )
    throw Error(unknown);
  try {
    process.kill(owner.pid, 0);
    throw Error(busy);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ESRCH") throw e;
  }
  // Serialize competing recoveries. Never steal an active or unidentifiable lock.
  const guard = join(dir, "recover-" + owner.key);
  try {
    await writeFile(guard, randomUUID(), { flag: "wx", mode: 0o600 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") throw Error(busy);
    throw e;
  }
  try {
    const current = await readPrivate(lock);
    if (
      current?.key !== owner.key ||
      current.pid !== owner.pid ||
      current.host !== owner.host
    )
      throw Error(busy);
    const request = join(dir, "request.json");
    try {
      const req = await readPrivate(request);
      if (
        req?.key !== owner.key ||
        !Number.isSafeInteger(req.untilTime) ||
        req.untilTime >= Math.floor(Date.now() / 1000)
      )
        throw Error(unknown);
      await unlink(request);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    await unlink(lock);
  } finally {
    await unlink(guard);
  }
}
export async function acquire(dir: string, key: string, recover: boolean) {
  const lock = join(dir, "pending");
  const take = () =>
    writeFile(
      lock,
      JSON.stringify({ key, pid: process.pid, host: hostname() }),
      { flag: "wx", mode: 0o600 },
    );
  try {
    await take();
    return false;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  if (!recover) {
    if (Date.now() - (await lstat(lock)).mtimeMs < 30000) throw Error(busy);
    throw Error(
      "Old Live lock. Use live_status with recover=true or doctor --live --recover.",
    );
  }
  await recoverPending(dir);
  try {
    await take();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") throw Error(busy);
    throw e;
  }
  return true;
}
