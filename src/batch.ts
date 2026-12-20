import { navigation, publishMap } from "./maps.js";
import { motion } from "./motion.js";
import { analyze, type Options } from "./analysis.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { executable, artwork as root } from "./discovery.js";
import { createHash } from "node:crypto";
import pkg from "../package.json" with { type: "json" };
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  copyFile,
  writeFile,
  mkdir,
  mkdtemp,
  readFile,
  lstat,
  link,
  rm,
} from "node:fs/promises";
import { join } from "node:path";
type Input = Omit<Options, "allowed"> & {
  allowed?: string[] | number[];
  terrain?: number;
  other?: string;
  gifScale?: number;
  actor?: number;
  palette?: string[];
  source?: string;
  output?: string;
  exportAs?: string;
  reviewId?: string;
  guard?: unknown;
  append?: number;
  layers?: unknown[];
  tags?: unknown[];
  layerOps?: unknown[];
  timing?: unknown[];
  width?: number;
  height?: number;
};
export async function run(op: string, a: Input): Promise<CallToolResult> {
  if (op === "game_map" && a.gifScale && !(a.actor && a.exportAs))
    throw Error("Map GIF requires actor and exportAs");
  if (op === "read_pixels" && (a.width ?? 0) * (a.height ?? 0) > 4096)
    throw Error("Read at most 4096 pixels");
  if (
    op === "create" &&
    (a.width ?? 0) * (a.height ?? 0) * (1 + (a.append ?? 0)) > 16777216
  )
    throw Error("Sprite too large");
  await mkdir(root, { recursive: true });
  const tmp = await mkdtemp(join(root, ".job-"));
  try {
    if (
      a.guard &&
      (a.palette ||
        a.layerOps?.length ||
        a.append ||
        a.layers?.length ||
        a.tags?.length ||
        a.timing?.length)
    )
      throw Error("Pixel guard forbids structural or timing edits");
    const p = {
      ...a,
      inspect: op === "inspect",
      op,
      review: op === "review",
      png: undefined as string | undefined,
    };
    let reviewId;
    if (a.source) {
      p.source = join(root, a.source + ".aseprite");
      if (!(await lstat(p.source)).isFile())
        throw Error("Expected regular sprite file");
      const snapshot = join(tmp, "input.aseprite");
      await copyFile(p.source, snapshot);
      p.source = snapshot;
      if (op === "review" || a.reviewId) {
        const { output, reviewId: expected, ...plan } = a;
        const stable = (_: string, v: unknown): unknown =>
          v && typeof v === "object" && !Array.isArray(v)
            ? Object.fromEntries(
                Object.keys(v)
                  .sort()
                  .map((k) => [k, (v as Record<string, unknown>)[k]]),
              )
            : v;
        reviewId = createHash("sha256")
          .update(pkg.version + "\0")
          .update(await readFile(snapshot))
          .update(JSON.stringify(plan, stable))
          .digest("hex");
        if (expected && expected !== reviewId)
          throw Error("Source or plan changed. Review again.");
      }
    }
    const analysis = ["analyze", "inspect_region", "compare_images"].includes(
      op,
    );
    const render = op === "render";
    if (op === "compare_images") {
      const other = join(root, a.other + ".aseprite");
      if (!(await lstat(other)).isFile())
        throw Error("Expected regular comparison file");
      p.other = join(tmp, "other.aseprite");
      await copyFile(other, p.other);
    }

    if (
      render ||
      p.review ||
      op === "inspect_region" ||
      op === "compare_images"
    )
      p.png = join(tmp, "view.png");
    if (a.output) p.output = join(tmp, "sprite.aseprite");
    const request = JSON.stringify(p);
    if (Buffer.byteLength(request) > 96000)
      throw Error("Split into smaller edits (<96 KB)");
    const file = join(tmp, "request.json");
    await writeFile(file, request, { mode: 0o600 });
    const { stdout } = await promisify(execFile)(
      executable,
      [
        "-b",
        "--script-param",
        "input=" + file,
        "--script-param",
        "modules=" + join(import.meta.dirname, "../lua"),
        "--script",
        join(import.meta.dirname, "../lua/studio.lua"),
      ],
      { timeout: 45000, maxBuffer: 8 * 1024 * 1024 },
    );
    const line = stdout.split("\n").find((v) => v.startsWith("RESULT "));
    if (!line) throw Error(stdout.slice(-500) || "No result from Aseprite");
    let info = JSON.parse(line.slice(7));
    if (op === "game_map")
      navigation(info.world, a.terrain!, a.allowed as number[]);
    if (analysis) {
      const left = await readFile(join(tmp, "before.rgba"));
      const right = p.other
        ? await readFile(join(tmp, "after.rgba"))
        : undefined;
      const compact =
        op === "inspect_region"
          ? info.width * info.height <= 4096 && info.colorCount <= 62
          : a.compact;
      delete info.colorCount;
      info = analyze(
        right ?? left,
        info,
        { ...a, allowed: a.allowed as string[] | undefined, compact },
        right ? left : undefined,
      );
    }
    if (a.output && info.verified !== true)
      throw Error("Missing save verification");
    // Aseprite encodes empty Lua tables as objects.
    for (const k of [
      "layers",
      "tags",
      "tree",
      "celChanges",
      "frameChanges",
      "addedLayers",
      "addedTags",
    ])
      if (k in info && !Array.isArray(info[k])) info[k] = [];
    for (const item of info.tree || [])
      if (item.cels && !Array.isArray(item.cels)) item.cels = [];
    const content: CallToolResult["content"] = [];
    if (op === "motion")
      info.motion = motion(
        info.motion,
        a as Parameters<typeof motion>[1],
        content,
      );
    if (reviewId) info.reviewId = reviewId;
    if (p.png) {
      const png = await readFile(p.png);
      if (png.length > 4000000) throw Error("Preview exceeds 4 MB");
      content.push({
        type: "image",
        mimeType: "image/png",
        data: png.toString("base64"),
      });
    }
    if (op === "game_map" && a.exportAs) {
      info.path = await publishMap(
        info.world,
        tmp,
        join(root, a.exportAs),
        a.gifScale,
      );
    } else if (a.output || a.exportAs) {
      info.path = join(
        root,
        render ? a.exportAs + ".png" : a.output + ".aseprite",
      );
      // Publish only completed files, atomically refusing existing names.
      await link(render ? p.png! : p.output!, info.path);
    }
    content.unshift({ type: "text", text: JSON.stringify(info) });
    return { content, structuredContent: info };
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
