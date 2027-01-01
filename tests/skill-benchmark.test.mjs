import assert from "node:assert/strict";
import test from "node:test";
import { measure } from "../bench/skill/agent.mjs";
import { expected } from "../bench/skill/cases.mjs";

test("count MCP calls once and exclude cached tokens exactly once", () => {
  const call = (tool, fields) => ({
    type: "item.completed",
    item: {
      type: "mcp_tool_call",
      server: "aseprite-studio",
      tool,
      status: "completed",
      result: { structured_content: {} },
      ...fields,
    },
  });
  const review = call("review", {
    result: { structured_content: { reviewId: "one" } },
  });
  const edit = call("edit", {
    arguments: { reviewId: "one", guard: { maxPixels: 1 } },
    result: { structured_content: { verified: true } },
  });
  const usage = {
    type: "turn.completed",
    usage: {
      input_tokens: 100,
      cached_input_tokens: 40,
      output_tokens: 7,
      reasoning_output_tokens: 3,
    },
  };
  const m = measure([
    { ...review, type: "item.started" },
    review,
    edit,
    call("render", { status: "failed" }),
    { type: "item.completed", item: { type: "tool_call", tool: "exec" } },
    usage,
  ]);
  assert.deepEqual(
    [m.input, m.output, m.total, m.uncached, m.mcp, m.errors],
    [100, 7, 107, 67, 3, 1],
  );
  assert.ok(m.reviewed && m.guarded && m.verified);
  assert.equal(measure([edit, review, usage]).reviewed, false);
  const one = { result: { structured_content: { changes: { count: 1 } } } };
  assert.equal(measure([call("review", one), usage]).compared, false);
  assert.equal(
    measure([call("compare_images", { ...one, status: "failed" }), usage])
      .compared,
    false,
  );
  assert.equal(measure([call("compare_images", one), usage]).compared, true);
  assert.throws(() => measure([edit]), /missing usage/);
  assert.throws(() => measure([usage, usage]), /missing usage/);
});
test("pixel oracles have exactly one allowed delta and preserve intentional green", () => {
  for (const key of ["badge", "blink"]) {
    const before = expected(key, false),
      after = expected(key, true);
    const diff = [];
    for (let i = 0; i < before.length; i += 4)
      if (before.readUInt32BE(i) !== after.readUInt32BE(i)) diff.push(i / 4);
    assert.deepEqual(diff, [key === "badge" ? 40 : 94]);
    if (key === "blink") assert.equal(after.readUInt32BE(11 * 4), 0x00ff00ff);
  }
});

test("rebuild the published benchmark tables and reject inconsistent evidence", async (t) => {
  const { mkdtempSync, readFileSync, writeFileSync, rmSync } =
    await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { spawnSync } = await import("node:child_process");
  const dir = mkdtempSync(join(tmpdir(), "studio-report-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(import.meta.dirname, "../bench/skill");
  const read = (name) => readFileSync(join(root, "results", name), "utf8");
  const file = join(dir, "results.json");
  const data = JSON.parse(read("results.json"));
  const run = () => {
    writeFileSync(file, JSON.stringify(data));
    return spawnSync(process.execPath, [join(root, "report.mjs"), file], {
      encoding: "utf8",
    });
  };
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  for (const name of ["SUMMARY.md", "trials.csv"])
    assert.equal(
      readFileSync(join(dir, name), "utf8"),
      read(name).replaceAll("\r\n", "\n"),
    );
  const trial = data.results[0];
  trial.checks[0].pixels--;
  assert.equal(run().status, 1);
  trial.checks[0].pixels++;
  trial.cached = trial.input + 1;
  trial.uncached = trial.total - trial.cached;
  assert.equal(run().status, 1);
});
