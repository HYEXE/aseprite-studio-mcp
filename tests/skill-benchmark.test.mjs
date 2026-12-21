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
