// Real Claude Code, MCP server and Aseprite. Deterministic localhost model fixture.
// No remote inference, no reading credentials or forwarding requests.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
const home = await mkdtemp(join(tmpdir(), "claude-studio-"));
const config = resolve(process.argv[2]);
const def = JSON.parse(await readFile(config, "utf8")).mcpServers;
assert.deepEqual(Object.keys(def), ["aseprite-studio"]);
const output = "claude-" + Date.now();
const steps = [
  ["status", {}],
  [
    "create",
    {
      output,
      width: 4,
      height: 4,
      colors: { x: "#28AE91" },
      patches: [{ layer: 1, frame: 1, x: 1, y: 1, rows: ["xx", "xx"] }],
    },
  ],
  ["analyze", { source: output }],
];
const found = [];
const server = createServer(async (req, res) => {
  try {
    let body = "";
    for await (const chunk of req) body += chunk;
    if (!req.url.startsWith("/v1/messages")) {
      res.writeHead(404).end();
      return;
    }
    const data = JSON.parse(body);
    if (req.url.includes("count_tokens")) {
      res.end('{"input_tokens":10}');
      return;
    }
    const blocks = data.messages.flatMap((m) =>
      Array.isArray(m.content) ? m.content : [],
    );
    const answers = blocks.filter(
      (b) =>
        b.type === "tool_result" && b.tool_use_id.startsWith("toolu_studio"),
    );
    const i = answers.length;
    const tool = steps[i];
    if (i > 0) {
      const last = answers.at(-1);
      assert.ok(!last.is_error, "Claude Code refused tool " + i);
      const text =
        typeof last.content === "string"
          ? last.content
          : last.content.find((c) => c.type === "text").text;
      const result = JSON.parse(text);
      if (i === 1) assert.equal(result.pixelAccess, true);
      if (i === 2) assert.equal(result.verified, true);
      if (i === 3) assert.equal(result.visible, 4);
      found.push(steps[i - 1][0]);
    }
    const name = tool && "mcp__aseprite-studio__" + tool[0];
    if (name)
      assert.ok(
        data.tools.some((t) => t.name === name),
        "MCP tool not available: " + name,
      );
    const block = tool
      ? { type: "tool_use", id: "toolu_studio" + i, name, input: tool[1] }
      : { type: "text", text: "Local check complete" };
    const message = {
      id: "msg_check" + i,
      type: "message",
      role: "assistant",
      model: data.model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 1 },
    };
    const end = {
      stop_reason: tool ? "tool_use" : "end_turn",
      stop_sequence: null,
    };
    if (!data.stream) {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ ...message, ...end, content: [block] }));
      return;
    }
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    function emit(type, payload = {}) {
      res.write(
        "event: " +
          type +
          "\ndata: " +
          JSON.stringify({ type, ...payload }) +
          "\n\n",
      );
    }
    emit("message_start", { message });
    emit("content_block_start", {
      index: 0,
      content_block: tool
        ? { ...block, input: {} }
        : { type: "text", text: "" },
    });
    emit("content_block_delta", {
      index: 0,
      delta: tool
        ? {
            type: "input_json_delta",
            partial_json: JSON.stringify(block.input),
          }
        : { type: "text_delta", text: block.text },
    });
    emit("content_block_stop", { index: 0 });
    emit("message_delta", { delta: end, usage: { output_tokens: 10 } });
    emit("message_stop");
    res.end();
  } catch (e) {
    console.error(e.message.slice(0, 130));
    res.writeHead(400).end("local fixture failed");
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const child = spawn(
    "claude",
    [
      "--bare",
      "-p",
      "Exercise the local Studio test tools.",
      "--strict-mcp-config",
      "--mcp-config",
      config,
      "--tools",
      "",
      "--allowedTools",
      ...steps.map(([t]) => "mcp__aseprite-studio__" + t),
      "--no-session-persistence",
      "--max-turns",
      "6",
    ],
    {
      cwd: home,
      env: {
        HOME: home,
        PATH: process.env.PATH,
        CLAUDE_CONFIG_DIR: join(home, ".claude"),
        ANTHROPIC_BASE_URL: "http://127.0.0.1:" + server.address().port,
        ANTHROPIC_AUTH_TOKEN: "localhost-test-only",
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        ENABLE_TOOL_SEARCH: "false",
      },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 45000,
    },
  );
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (b) => console.log(b.toString().slice(0, 160)));
  const [code] = await once(child, "exit");
  assert.equal(code, 0);
  assert.deepEqual(found, ["status", "create", "analyze"]);
  console.log("Claude Code local fixture verified", found);
} finally {
  server.closeAllConnections();
  server.close();
}
