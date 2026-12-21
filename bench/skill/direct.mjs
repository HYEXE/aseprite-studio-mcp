import { resolve, join } from "node:path";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { trial } from "./agent.mjs";
const create = `Work directly in the running Aseprite GUI via aseprite-studio Live tools only, using the project skill. No shell, web, files, scripts or other services. Start with live_status. Only proceed if there are zero tabs. Create ONE new transparent 24x24 sprite, base layer named Mochi, no other layers. Design an original adorable, right-facing mint rabbit traveler with expressive ears, expressive dark eyes, warm highlights, a bright orange scarf trailing left, dark plum outline and contrasting chunky boots. Aim for beautiful readable pixel art with coherent palette and a clear silhouette. Use integer pixel patches. You can assemble and reuse pose rows programmatically in the MCP tool executor. No shadow or background. Animate Idle on frames 1-4 at 180ms each (breathe, blink, ears and scarf) and Walk on 5-12 at 100ms each (alternating steps with clear passing and contact poses, arms in opposition and bob). Both tags forward. Lowest opaque pixel on zero-based row 21 in EVERY frame. Keep body centered. All 12 frames should be nonempty, with no identical adjacent poses including loop boundaries. Inspect both using live_motion with ground 21 and expectedMs. Fix accidental findings and check again. Leave the new tab open. Report both findings briefly.`;
const repair = `Use the project skill and only the aseprite-studio Live tools, no shell, files, scripts, web or other services. The active Mochi tab is a dedicated test. Do not create another sprite. Inspect the Idle and Walk animations via live_motion. Idle should be 180ms per frame, Walk 100ms, both with lowest opaque pixel on zero-based row 21. Identify actual faults and fix only those in the existing animation. If a stray pixel is below the character, locate its exact coordinates with live_analyze compact and erase only that pixel. Keep the original design and healthy frames untouched. Use live_timeline with focus if needed, use an explicit minimal pixel budget, then re-analyze both tags and report before/after findings and loop lengths. Leave the tab open.`;
const [mode, prior] = process.argv.slice(2);
if (!["create", "repair"].includes(mode) || (mode === "repair" && !prior))
  throw Error("Read the live demo instructions first.");
const dir = mkdtempSync(join(tmpdir(), "studio-agent-live-"));
console.log(dir);
if (mode === "repair") {
  const prev = join(resolve(prior), "art", "target.json");
  if (!existsSync(prev)) throw Error("Missing demo target");
  mkdirSync(join(dir, "art"));
  writeFileSync(join(dir, "art", "target.json"), readFileSync(prev), {
    flag: "wx",
    mode: 0o600,
  });
}
const outcome = await trial(
  dir,
  true,
  mode === "create" ? create : repair,
  [
    "live_status",
    "live_create",
    "live_motion",
    "live_analyze",
    "live_timeline",
  ],
  join(import.meta.dirname, "live-server.mjs"),
);
console.log(JSON.stringify(outcome));
