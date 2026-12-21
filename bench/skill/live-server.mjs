// A test-only MCP facade. Expose the production Live schemas and handlers,
// but only for the freshly created demo tab, and never disclose other tabs.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { catalog } from "../../dist/schema.js";
import { live } from "../../dist/live.js";
import pkg from "../../package.json" with { type: "json" };
const file = join(process.env.ASEPRITE_STUDIO_DIR, "target.json");
let target = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
const server = new McpServer({ name: "aseprite-studio", version: pkg.version });
let busy = false;
for (const op of [
  "live_status",
  "live_create",
  "live_motion",
  "live_analyze",
  "live_timeline",
]) {
  const { schema, description } = catalog.get(op);
  server.registerTool(
    op,
    { description, inputSchema: schema },
    async (args) => {
      if (busy) throw Error("Wait for the previous Live result.");
      busy = true;
      try {
        if (args.recover) throw Error("Recovery disabled in demo.");
        if (op === "live_create") {
          if (
            target ||
            args.base !== "Mochi" ||
            args.width !== 24 ||
            args.height !== 24
          )
            throw Error("Only one new 24x24 Mochi sprite allowed.");
        } else if (op !== "live_status") {
          if (
            !target ||
            args.session !== target.session ||
            args.id !== target.id
          )
            throw Error("Not the demo target");
          if (args.layerOps?.length) throw Error("Use one layer.");
        }
        const result = await live(op, args);
        const s = result.structuredContent;
        if (op === "live_create") {
          target = { session: s.session, id: s.active.id };
          writeFileSync(file, JSON.stringify(target), {
            flag: "wx",
            mode: 0o600,
          });
        }
        if (
          s.tabs.length !== (target ? 1 : 0) ||
          (target &&
            (s.session !== target.session || s.active?.id !== target.id))
        )
          throw Error("Use only an empty editor and the new test tab.");
        if (s.connection?.compatible === false)
          throw Error("Install matching Live version.");
        return result;
      } finally {
        busy = false;
      }
    },
  );
}
await server.connect(new StdioServerTransport());
