import pkg from "../package.json" with { type: "json" };
import { acquire } from "./live-lock.js";
import { navigation } from "./maps.js";
import { motion } from "./motion.js";
import { preview } from "./preview.js";
import { config } from "./discovery.js";
import { join } from "node:path";
import {
  mkdir,
  writeFile,
  readFile,
  rename,
  unlink,
  lstat,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { analyze, type Options } from "./analysis.js";

const dir = join(config, "studio-live");
const request = join(dir, "request.json"),
  response = join(dir, "response.json");
const lock = join(dir, "pending");
async function remove(file: string) {
  await unlink(file).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== "ENOENT") throw e;
  });
}
export async function live(
  op: string,
  args: Omit<Options, "allowed"> & { allowed?: string[] | number[] } & Record<
      string,
      unknown
    >,
): Promise<CallToolResult> {
  if (op !== "live_status") {
    const state = (await exchange("live_status", {})).structuredContent!;
    if (state.studioVersion !== pkg.version)
      throw Error(mismatch(state.studioVersion));
    if (state.session !== args.session)
      throw Error(
        "Session changed. Call live_status and inspect the new target before editing.",
      );
  }
  return exchange(op, args);
}
function mismatch(running: unknown) {
  return (
    "Live version mismatch: server " +
    pkg.version +
    ", running " +
    String(running ?? "unknown") +
    ". Install the matching extension, restart Aseprite and call live_status."
  );
}
async function exchange(
  op: string,
  args: Parameters<typeof live>[1],
): Promise<CallToolResult> {
  const key = randomUUID();
  const input = JSON.stringify({
    ...args,
    key,
    serverVersion: pkg.version,
    op,
    untilTime: Math.floor(Date.now() / 1000) + 12,
  });
  if (Buffer.byteLength(input) > 96000)
    throw Error("Split live requests below 96KB");
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const folder = await lstat(dir);
  if (
    !folder.isDirectory() ||
    (process.platform !== "win32" &&
      ((folder.mode & 0o077) !== 0 || folder.uid !== process.getuid?.()))
  )
    throw Error("Use a private studio-live directory (0700)");
  const recovered = await acquire(
    dir,
    key,
    op === "live_status" && args.recover === true,
  );
  const tmp = join(dir, key + ".tmp");
  try {
    await remove(response);
    await writeFile(tmp, input, { flag: "wx", mode: 0o600 });
    await rename(tmp, request);
    const deadline = performance.now() + 15000;
    for (let attempt = 0; performance.now() < deadline; attempt++) {
      await delay(attempt < 20 ? 8 : 50);
      let reply;
      try {
        reply = JSON.parse(await readFile(response, "utf8"));
      } catch (e) {
        if (
          e instanceof SyntaxError ||
          (e as NodeJS.ErrnoException).code === "ENOENT"
        )
          continue;
        throw e;
      }
      if (reply.key !== key) continue;
      if (!reply.ok) throw Error(String(reply.result));
      const info = reply.result;
      if (op === "live_status") {
        info.connection = {
          serverVersion: pkg.version,
          compatible: info.studioVersion === pkg.version,
          recovered,
          ...(info.studioVersion === pkg.version
            ? {}
            : { action: mismatch(info.studioVersion) }),
        };
      }
      const content: CallToolResult["content"] = [];
      if (op === "live_map")
        navigation(
          info.world,
          args.terrain as number,
          args.allowed as number[],
        );
      if (op === "live_motion")
        info.motion = motion(
          info.motion,
          args as Parameters<typeof motion>[1],
          content,
        );
      if (info.timeline && !Array.isArray(info.timeline.tags))
        info.timeline.tags = [];
      if (!Array.isArray(info.tabs)) info.tabs = [];
      if (op === "live_analyze") {
        const { width, height } = info.active;
        const pixels = Buffer.from(info.rgba, "hex");
        content.push({
          type: "image",
          mimeType: "image/png",
          data: preview(pixels, width, height).toString("base64"),
        });
        info.analysis = analyze(
          pixels,
          { width, height, x: 0, y: 0, palette: info.palette },
          args as Options,
        );
        delete info.rgba;
        delete info.palette;
      }
      content.unshift({ type: "text", text: JSON.stringify(info) });
      return { content, structuredContent: info };
    }
    throw Error(
      "No Live reply. Open Aseprite, enable Studio Live, check file prompts and ASEPRITE_CONFIG_DIR. Reconnect with live_status. Inspect the document before retrying edits.",
    );
  } finally {
    try {
      await remove(request);
      await remove(response);
      await remove(tmp);
    } finally {
      await remove(lock);
    }
  }
}
