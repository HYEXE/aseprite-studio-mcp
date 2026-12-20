// Offline evidence check. Input is an agy stream-json log and its output directory.
// No agent session is launched. Only the three expected tool results are summarized.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { executable } from "../../dist/discovery.js";
const [log, art] = process.argv.slice(2);
if (!log || !art)
  throw Error("Pass the agy JSONL path and isolated art directory");
const events = readFileSync(log, "utf8")
  .trim()
  .split("\n")
  .map((s) => JSON.parse(s));
const result = events.findLast((e) => e.event === "result")?.result;
assert.equal(result?.status, "SUCCESS");
assert.ok(!result.denied_actions?.length);
const done = events
  .map((e) => e.step_update)
  .filter((s) => s?.state === "DONE" && s.step_type === "tool");
const tools = done.map((s) => {
  assert.equal(s.tool_name, "call_mcp_tool");
  const { parameters: p, output } = s.tool_info;
  assert.equal(p.ServerName, "aseprite-studio");
  return { name: p.ToolName, output: JSON.parse(output) };
});
assert.deepEqual(
  tools.map((t) => t.name),
  ["status", "create", "analyze"],
);
const [status, create, analysis] = tools.map((t) => t.output);
assert.equal(create.verified, true);
assert.equal(analysis.visible, 5);
const file = resolve(art, "AgyStar.aseprite");
assert.equal(resolve(create.path), file);
const raw = execFileSync(
  executable,
  [
    "-b",
    "--script-param",
    "file=" + file,
    "--script",
    join(import.meta.dirname, "antigravity.lua"),
  ],
  { encoding: "utf8", timeout: 30000 },
);
const verified = JSON.parse(
  raw
    .split("\n")
    .find((l) => l.startsWith("CHECK "))
    .slice(6),
);
assert.equal(status.version, verified.version);
console.log(
  JSON.stringify(
    {
      transport: "stdio",
      client: "Google Antigravity CLI",
      tools: tools.map((t) => t.name),
      verified: create.verified,
      visible: analysis.visible,
      independentReadback: verified,
    },
    null,
    2,
  ),
);
