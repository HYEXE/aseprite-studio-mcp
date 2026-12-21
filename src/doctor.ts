import { detect, configFile, inspectRegistration } from "./antigravity.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  link,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import pkg from "../package.json" with { type: "json" };
import { bundle, installed, registration } from "./setup.js";
import { entry, executable, usable, findProgram } from "./discovery.js";
export async function doctor(
  dir: string,
  live: boolean,
  compact: boolean,
  target?: { name: string; project: boolean },
  recover = false,
) {
  const checks: {
    name: string;
    status: "pass" | "fail" | "info";
    detail: string;
  }[] = [];
  const check = (name: string, ok: boolean, detail: string, optional = false) =>
    checks.push({
      name,
      status: ok ? "pass" : optional ? "info" : "fail",
      detail,
    });
  const [major, minor] = process.versions.node.split(".").map(Number);
  check(
    "node",
    major > 22 || (major === 22 && minor >= 16),
    process.version + " " + process.platform + " " + process.arch,
  );
  check(
    "aseprite",
    usable(executable),
    usable(executable)
      ? executable
      : "Set ASEPRITE_PATH to the installed executable",
  );
  for (const client of ["codex", "claude", "cursor-agent"]) {
    const bin = findProgram(client);
    check(client, !!bin, bin || "Optional CLI not on PATH", true);
  }
  const { app, agy } = detect();
  check("antigravity", !!app, app || "Desktop app not detected", true);
  check("agy", !!agy, agy || "CLI not detected", true);
  if (target) {
    check(
      "antigravity-client",
      !!(app || agy),
      app || agy || "Install Antigravity or agy",
    );
    try {
      const file = await inspectRegistration(
        configFile(target.project),
        target.name,
        registration(dir, compact),
      );
      check("antigravity-config", true, target.name + " · " + file);
    } catch (error) {
      check("antigravity-config", false, (error as Error).message);
    }
  }
  let matched = false;
  let disk = "missing";
  try {
    const manifest = JSON.parse(
      await readFile(join(installed, "package.json"), "utf8"),
    );
    disk = typeof manifest.version === "string" ? manifest.version : "invalid";
    matched =
      disk === pkg.version &&
      (
        await Promise.all(
          ["package.json", "bridge.lua"].map(async (file) =>
            (await readFile(join(bundle, file))).equals(
              await readFile(join(installed, file)),
            ),
          ),
        )
      ).every(Boolean);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") disk = "unreadable";
  }
  check(
    "extension",
    matched,
    "server " +
      pkg.version +
      ", installed " +
      disk +
      (matched
        ? ""
        : (disk === pkg.version ? " (files differ)" : "") +
          ". Run aseprite-studio-mcp extension and restart Aseprite."),
    !live,
  );
  let tmp: string | undefined;
  const c = new Client({
    name: "aseprite-studio-doctor",
    version: pkg.version,
  });
  let stage = "workspace";
  try {
    await mkdir(dir, { recursive: true });
    tmp = await mkdtemp(join(dir, ".studio-doctor-"));
    const f = join(tmp, "probe");
    await writeFile(f, "ok");
    await link(f, f + "-link");
    check(stage, true, dir);
    stage = "stdio";
    await c.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [entry],
        stderr: "pipe",
        env: {
          ...process.env,
          ASEPRITE_STUDIO_DIR: tmp,
          ASEPRITE_STUDIO_PROFILE: compact ? "compact" : "full",
        },
      }),
      { timeout: 10000 },
    );
    const list = (await c.listTools()).tools;
    check(
      stage,
      list.length === (compact ? 4 : 22) &&
        c.getServerVersion()?.version === pkg.version,
      list.length + " tools",
    );
    async function call(name: string, args: Record<string, unknown> = {}) {
      stage = name;
      const result = CallToolResultSchema.parse(
        await c.callTool({ name, arguments: args }, undefined, {
          timeout: 50000,
        }),
      );
      if (result.isError)
        throw Error(
          result.content[0]?.type === "text"
            ? String(result.content[0].text).slice(-400)
            : "Tool error",
        );
      return result;
    }
    if (usable(executable)) {
      if (!compact) {
        const s = (await call("status")).structuredContent;
        check(
          "status",
          !!s?.pixelAccess,
          "Aseprite " + s?.version + " / API " + s?.apiVersion,
        );
      }
      const output = "진단-01",
        colors = { x: "#17A3C9" },
        frames = [
          [".x.", "xxx", ".x."],
          ["xxx", "x.x", "xxx"],
        ];
      const created = compact
        ? await call("pixel_art", { output, frames, colors, ms: [100, 1001] })
        : await call("create", {
            output,
            width: 3,
            height: 3,
            append: 1,
            timing: [{ frame: 2, ms: 1001 }],
            colors,
            patches: frames.map((rows, i) => ({
              frame: i + 1,
              layer: 1,
              x: 0,
              y: 0,
              rows,
            })),
          });
      const receipt =
        created.structuredContent ??
        JSON.parse(
          created.content[0]?.type === "text" ? created.content[0].text : "{}",
        );
      const doc = (await call("inspect", { source: output })).structuredContent;
      const pixels = (
        await call("read_pixels", {
          source: output,
          frame: 2,
          x: 0,
          y: 0,
          width: 3,
          height: 3,
        })
      ).structuredContent;
      const png = await call("render", {
        source: output,
        sheet: true,
        scale: 2,
      });
      const rgba = frames[1].map((row) =>
        [...row].map((k) => (k === "x" ? "#17A3C9FF" : "#00000000")),
      );
      check(
        "roundtrip",
        receipt.verified === true &&
          JSON.stringify(doc?.ms) === "[100,1001]" &&
          JSON.stringify(pixels?.rows) === JSON.stringify(rgba) &&
          png.content.some(
            (b) => b.type === "image" && b.mimeType === "image/png",
          ),
        "Unicode path, 2 frames, 1001 ms, RGBA, PNG",
      );
    }
    if (live) {
      stage = "live";
      if (compact) throw Error("Live requires full mode");
      const s = (await call("live_status", { recover })).structuredContent;
      const connection = s?.connection as { recovered?: boolean } | undefined;
      const ok = s?.ui === true && s.studioVersion === pkg.version;
      check(
        "live",
        ok,
        "server " +
          pkg.version +
          ", installed " +
          disk +
          ", running " +
          String(s?.studioVersion ?? "unknown") +
          (ok
            ? connection?.recovered
              ? ". Recovered stale lock. Inspect the current document."
              : ". Connected."
            : matched
              ? ". Restart Aseprite to load the installed extension."
              : ". Update the extension and restart Aseprite."),
      );
    }
  } catch (e) {
    check(stage, false, (e as Error).message);
  } finally {
    await c.close();
    if (tmp) await rm(tmp, { recursive: true, force: true });
  }
  return {
    version: pkg.version,
    profile: compact ? "compact" : "full",
    ok: checks.every((v) => v.status !== "fail"),
    checks,
  };
}
