import { pixelInput, pixelArt } from "./compact.js";
import { live } from "./live.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import pkg from "../package.json" with { type: "json" };
import { catalog } from "./schema.js";
import { run } from "./batch.js";
const server = new McpServer({ name: "aseprite-studio", version: pkg.version });
let queue: Promise<unknown> = Promise.resolve();
const profile = process.env.ASEPRITE_STUDIO_PROFILE || "full";
if (!["full", "compact"].includes(profile))
  throw Error("Unknown ASEPRITE_STUDIO_PROFILE");
const compact = profile === "compact";
function schedule(
  action: () => Promise<
    import("@modelcontextprotocol/sdk/types.js").CallToolResult
  >,
) {
  const result = queue.then(action);
  queue = result.catch(() => undefined);
  return result;
}
if (compact)
  server.registerTool(
    "pixel_art",
    {
      description:
        "Save new RGB sprite. Each frame is an array of equal-width rows. Map characters to hex colors. Dot or underscore means clear. Optional ms per frame.",
      inputSchema: pixelInput,
    },
    async (args) => {
      try {
        return await schedule(() => pixelArt(args));
      } catch (error) {
        return failure(error);
      }
    },
  );
for (const [key, { description, schema }] of catalog) {
  if (compact && !["inspect", "render", "read_pixels"].includes(key)) continue;
  server.registerTool(
    key,
    { description, inputSchema: schema },
    async (args) => {
      const result = schedule(() =>
        key.startsWith("live_") ? live(key, args) : run(key, args),
      );

      try {
        return await result;
      } catch (error) {
        return failure(error);
      }
    },
  );
}
await server.connect(new StdioServerTransport());

function failure(error: unknown) {
  const e = error as NodeJS.ErrnoException & {
    stderr?: string;
    stdout?: string;
  };
  const message =
    e.code === "EEXIST"
      ? "Choose a new name. File already exists."
      : e.code === "ENOENT" && e.syscall?.startsWith("spawn")
        ? "Aseprite not found. Set ASEPRITE_PATH."
        : (e.stderr || e.stdout || e.message).slice(-700);
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}
