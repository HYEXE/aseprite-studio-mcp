// Run only with a trusted, dedicated one-server configuration.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const servers = JSON.parse(await readFile(process.argv[2], "utf8")).mcpServers;
assert.deepEqual(Object.keys(servers), ["aseprite-studio"]);
const { command, args, env } = servers["aseprite-studio"];
const c = new Client({ name: "registration-check", version: "0.9.0" });
try {
  await c.connect(
    new StdioClientTransport({
      command,
      args,
      env: { ...process.env, ...env },
    }),
  );
  assert.equal((await c.listTools()).tools.length, 22);
  const call = async (name, args = {}) => {
    const result = await c.callTool({ name, arguments: args });
    assert.ok(!result.isError, result.content[0]?.text);
    return result.structuredContent;
  };
  assert.ok((await call("status")).pixelAccess);
  const output = "config-" + Date.now();
  const created = await call("create", {
    output,
    width: 4,
    height: 4,
    colors: { x: "#28AE91" },
    patches: [{ layer: 1, frame: 1, x: 1, y: 1, rows: ["xx", "xx"] }],
  });
  assert.equal(created.verified, true);
  assert.equal((await call("analyze", { source: output })).visible, 4);
  console.log("SDK through config: 22 tools, status + create + analyze OK");
} finally {
  await c.close();
}
