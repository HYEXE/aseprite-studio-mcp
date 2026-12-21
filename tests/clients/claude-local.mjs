// Real Claude Code, MCP server and Aseprite. Deterministic localhost model fixture.
// No remote inference, no reading credentials or forwarding requests.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, mkdir, cp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
const home = await mkdtemp(join(tmpdir(), "claude-studio-"));
const config = resolve(process.argv[2]);
const def = JSON.parse(await readFile(config, "utf8")).mcpServers;
assert.deepEqual(Object.keys(def), ["aseprite-studio"]);
const exercise = process.argv.includes("--skill");
const output = exercise ? "Ruby" : "claude-" + Date.now();
const fixed = "RubyFixed";
const allowed = ["#352447", "#E64B65", "#FFF1C1"];
const skillDir = join(home, ".claude", "skills", "aseprite-studio");
if (exercise) {
  await mkdir(skillDir, { recursive: true });
  await cp(
    join(import.meta.dirname, "../../skills/aseprite-studio"),
    skillDir,
    { recursive: true },
  );
}
const plan = {
  source: output,
  colors: { r: allowed[1] },
  guard: { maxPixels: 1 },
};
const steps = exercise
  ? [
      ["status", {}],
      [
        "create",
        {
          output,
          width: 12,
          height: 12,
          colors: { k: allowed[0], r: allowed[1], w: allowed[2], x: "#00FF00" },
          patches: [
            {
              layer: 1,
              frame: 1,
              x: 1,
              y: 2,
              rows: [
                ".kkk..kkk.",
                "kwrrkkrrrk",
                "krrrrrrrrk",
                "krrrxrrrrk",
                ".krrrrrrk.",
                "..krrrrk..",
                "...krrk...",
                "....kk....",
              ],
            },
          ],
        },
      ],
      ["analyze", { source: output, allowed }],
      ["review", plan],
      ["edit", { ...plan, output: fixed }],
      ["analyze", { source: fixed, allowed }],
      ["compare_images", { source: output, other: fixed }],
    ]
  : [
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
    if (exercise) {
      assert.ok(
        JSON.stringify(data.messages).includes("Pixel receipt"),
        "Skill body missing from Claude messages",
      );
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
      if (!exercise && i === 3) assert.equal(result.visible, 4);
      if (exercise && i === 3) {
        assert.equal(result.outside.count, 1);
        const { x, y } = result.outside.samples[0];
        plan.patches = [{ layer: 1, frame: 1, x, y, rows: ["r"] }];
      }
      if (exercise && i === 4) {
        assert.equal(result.changedCelPixels, 1);
        assert.ok(result.reviewId);
        Object.assign(steps[4][1], plan, { reviewId: result.reviewId });
      }
      if (exercise && i === 5) assert.equal(result.verified, true);
      if (exercise && i === 6) assert.equal(result.outside.count, 0);
      if (exercise && i === 7) assert.equal(result.changes.count, 1);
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
      ...(exercise ? [] : ["--bare"]),
      "-p",
      exercise
        ? "/aseprite-studio Draw a heart and repair one off-palette pixel."
        : "Exercise the local Studio test tools.",
      "--strict-mcp-config",
      "--mcp-config",
      config,
      "--tools",
      "",
      "--allowedTools",
      ...steps.map(([t]) => "mcp__aseprite-studio__" + t),
      "--no-session-persistence",
      "--max-turns",
      exercise ? "12" : "6",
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
      timeout: 90000,
    },
  );
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (b) => console.log(b.toString().slice(0, 160)));
  const [code] = await once(child, "exit");
  assert.equal(code, 0);
  assert.deepEqual(
    found,
    steps.map(([name]) => name),
  );
  console.log("Claude Code local fixture verified", found);
} finally {
  server.closeAllConnections();
  server.close();
}
