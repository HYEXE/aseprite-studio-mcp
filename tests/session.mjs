import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { join } from "node:path";
import assert from "node:assert/strict";
export async function connect() {
  const c = new Client({ name: "studio-animation", version: "0.9.0-beta.5" });
  await c.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        process.env.TEST_SERVER ||
          join(import.meta.dirname, "..", "server.mjs"),
      ],
      env: { ...process.env },
    }),
  );
  let state;
  const call = async (name, args = {}, reject) => {
    const r = await c.callTool({ name, arguments: args });
    if (reject) {
      assert.ok(r.isError);
      assert.match(r.content[0].text, reject);
      return;
    }
    if (r.isError) throw Error(r.content[0].text);
    const s = r.structuredContent;
    if (name.startsWith("live_")) {
      assert.equal(s.ui, true);
      assert.equal(s.studioVersion, "0.9.0-beta.5");
      state = s;
    }
    return {
      ...s,
      images: r.content
        .filter((b) => b.type === "image")
        .map((b) => Buffer.from(b.data, "base64")),
    };
  };
  const target = () => {
    const { id, layer, revision, frame } = state.active;
    return { id, layer, revision, frame, session: state.session };
  };
  const tx = (operations, opts = {}, reject) =>
    call(
      "live_timeline",
      { ...target(), operations, maxPixels: 100000, ...opts },
      reject,
    );
  const initial = await call("live_status");
  return { call, target, tx, initial, close: () => c.close() };
}
