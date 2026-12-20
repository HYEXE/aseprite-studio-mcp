import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import assert from "node:assert/strict";
if (!process.env.CODEX_HOME)
  throw Error("Use an isolated CODEX_HOME with the test registration");
const child = spawn("codex", ["app-server", "--listen", "stdio://"], {
  stdio: ["pipe", "pipe", "ignore"],
});
const inbox = new Map();
let next = 0;
const send = (packet) => child.stdin.write(JSON.stringify(packet) + "\n");
createInterface({ input: child.stdout }).on("line", (line) => {
  const msg = JSON.parse(line);
  if (msg.method) return;
  inbox.get(msg.id)?.(msg);
});
function rpc(method, params) {
  const id = ++next;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Error("Timeout " + method)), 30000);
    inbox.set(id, (msg) => {
      clearTimeout(t);
      inbox.delete(id);
      if (msg.error)
        reject(Error(method + " " + msg.error.message.slice(0, 220)));
      else resolve(msg.result);
    });
    send({ id, method, params });
  });
}
try {
  const server = "aseprite-studio";
  await rpc("initialize", {
    clientInfo: {
      name: "studio_check",
      title: "Studio check",
      version: "0.9.0",
    },
    capabilities: { experimentalApi: true },
  });
  send({ method: "initialized" });
  const { thread } = await rpc("thread/start", {
    ephemeral: true,
    cwd: process.cwd(),
  });
  const threadId = thread.id;
  const { data } = await rpc("mcpServerStatus/list", {
    threadId,
    serverName: server,
  });
  const tools = Object.keys(data.find((d) => d.name === server)?.tools ?? {});
  console.log("tools", tools.length);
  const call = async (tool, args = {}) => {
    const r = await rpc("mcpServer/tool/call", {
      threadId,
      server,
      tool,
      arguments: args,
    });
    assert.ok(!r.isError, r.content[0]?.text?.slice(-240));
    return r.structuredContent;
  };
  const info = await call("status");
  assert.ok(info.pixelAccess);
  const output = "codex-" + Date.now();
  const result = await call("create", {
    output,
    width: 4,
    height: 4,
    colors: { x: "#28AE91" },
    patches: [{ layer: 1, frame: 1, x: 1, y: 1, rows: ["xx", "xx"] }],
  });
  assert.equal(result.verified, true);
  assert.equal((await call("analyze", { source: output })).visible, 4);
  console.log("Codex status + create + analyze OK", info.version);
} finally {
  child.stdin.end();
  child.kill();
}
