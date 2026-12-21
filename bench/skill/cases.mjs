import { join } from "node:path";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { executable } from "../../dist/discovery.js";
import { pathToFileURL } from "node:url";

const common =
  "Use only the aseprite-studio MCP for artwork. Do not use shell commands, scripts, web, other services or Live. Preserve the original. Check the saved result and report the change briefly in English.";
export const tasks = {
  badge:
    common +
    " Make a transparent 9x9 single-frame sprite named Badge. Center a solid diamond of Manhattan radius 3 at zero-based (4,4). Use #304064 on its outline, #57C7BF inside and #FFF1C1 at the center. Save it, then make a copy named Fixed where only the center is pure white.",
  blink:
    common +
    " Inspect the existing two-frame sprite Blink. Frame 2 contains one bright green #00FF00 pixel that should be gold #FFBE47. There is also an intentional green pixel in frame 1. Locate and repair ONLY the frame 2 defect in a new copy named Fixed. Keep timing and every other pixel identical.",
};
const colors = { k: "#304064", b: "#57C7BF", y: "#FFBE47", g: "#00FF00" };
const rows = [
  "..kkkkk..",
  ".kyyyyyk.",
  "kyyyyyyyk",
  "kykyyykyk",
  "kyyyyyyyk",
  ".kykkkyk.",
  "..kkkkk..",
];
const damaged = [
  rows.map((v, i) => (i === 1 ? ".kgyyyyk." : v)),
  rows.map((v, i) => (i === 3 ? "kyyygyyyk" : v)),
];
export async function prepare(key, dir) {
  if (key !== "blink") return;
  const art = join(dir, "art");
  mkdirSync(art);
  // Build with the real editor, out of band. Keep the input hashable before running a model.
  const child = spawnSync(
    process.execPath,
    [join(import.meta.dirname, "cases.mjs")],
    {
      env: {
        ...process.env,
        ASEPRITE_STUDIO_DIR: art,
        STUDIO_BUILD_FIXTURE: "1",
      },
      encoding: "utf8",
      timeout: 50000,
    },
  );
  if (child.status !== 0)
    throw Error("Fixture creation failed: " + child.stderr?.slice(-300));
  return readFileSync(join(art, "Blink.aseprite"));
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  process.env.STUDIO_BUILD_FIXTURE === "1"
) {
  const { run } = await import("../../dist/batch.js");
  await run("create", {
    width: 9,
    height: 7,
    append: 1,
    base: "Face",
    output: "Blink",
    timing: [
      { frame: 1, ms: 120 },
      { frame: 2, ms: 180 },
    ],
    colors,
    patches: damaged.map((rows, i) => ({
      frame: i + 1,
      layer: 1,
      x: 0,
      y: 0,
      rows,
    })),
  });
}
export function expected(key, fixed) {
  const bytes = [];
  if (key === "badge") {
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 9; x++) {
        const d = Math.abs(x - 4) + Math.abs(y - 4);
        bytes.push(
          d > 3
            ? null
            : d === 3
              ? colors.k
              : d
                ? colors.b
                : fixed
                  ? "#FFFFFF"
                  : "#FFF1C1",
        );
      }
  } else {
    for (const [i, frame] of damaged.entries())
      for (const k of frame.join(""))
        bytes.push(
          k === "." ? null : colors[fixed && i === 1 && k === "g" ? "y" : k],
        );
  }
  return Buffer.from(
    bytes.map((c) => (c ? c.slice(1) + "ff" : "00000000")).join(""),
    "hex",
  );
}
export function score(key, dir, original) {
  const art = join(dir, "art");
  const jobs = [key === "blink" ? "Blink" : "Badge", "Fixed"].map(
    (stem, i) => ({ key: String(i), path: join(art, stem + ".aseprite") }),
  );
  const manifest = join(dir, "score.json");
  writeFileSync(manifest, JSON.stringify(jobs));
  const stdout = execFileSync(
    executable,
    [
      "-b",
      "--script-param",
      "manifest=" + manifest,
      "--script",
      join(import.meta.dirname, "../score.lua"),
    ],
    { encoding: "utf8", timeout: 45000 },
  );
  const docs = stdout
    .split("\n")
    .filter((l) => l.startsWith("SCORE "))
    .map((l) => JSON.parse(l.slice(6)));
  const checks = jobs.map((j, i) => {
    const meta = docs.find((d) => d.key === j.key);
    const target = expected(key, i === 1);
    const shape =
      !!meta &&
      meta.w === 9 &&
      meta.h === (key === "blink" ? 7 : 9) &&
      meta.ms.length === (key === "blink" ? 2 : 1);
    const timing =
      shape && (key === "badge" || JSON.stringify(meta.ms) === "[120,180]");
    const raw = shape ? readFileSync(j.path + ".rgba") : Buffer.alloc(0);
    let pixels = 0;
    for (let k = 0; k < target.length; k += 4)
      if (raw.subarray(k, k + 4).equals(target.subarray(k, k + 4))) pixels++;
    return { shape, timing, pixels, possible: target.length / 4 };
  });
  const preserved =
    !original ||
    (checks[0].shape && readFileSync(jobs[0].path).equals(original));
  return {
    pass: preserved && checks.every((c) => c.timing && c.pixels === c.possible),
    preserved,
    checks,
  };
}
