import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { homedir } from "node:os";
export const root = resolve(process.env.BENCH_ROOT || "../../work/bench");
export const exe =
  process.env.ASEPRITE_PATH ||
  join(
    homedir(),
    "Library/Application Support/Steam/steamapps/common/Aseprite/Aseprite.app/Contents/MacOS/aseprite",
  );
export const configs = {
  lean: resolve("server.mjs"),
  base: "node_modules/aseprite-studio-mcp/server.mjs",
  studio: resolve("server.mjs"),
  C0wRat: "C0wRat/dist/server.js",
  letsagents: "letsagents/dist/index.js",
  shin2344234: "shin2344234/dist/index.js",
  matttRaw: "go",
  mattt: "go",
  youmucz: "py",
  jcscocca: "py",
  giangdvdotdev: "py",
};
export async function connect(id, dir, extra = {}) {
  await mkdir(dir, { recursive: true });
  const cfg = configs[id];
  const env = {
    PATH: process.env.PATH,
    HOME: homedir(),
    TMPDIR: dir,
    XDG_CONFIG_HOME: dir,
    ASEPRITE_BIN: exe,
    ASEPRITE_PATH: exe,
    ASEPRITE_STUDIO_DIR: dir,
    ASEPRITE_WORKSPACE: dir,
    ASEPRITE_MCP_WORKSPACE: dir,
    ASEPRITE_MCP_WORKDIR: dir,
    ASEPRITE_MCP_PORT: id === "giangdvdotdev" ? "19876" : "19877",
    ...extra,
  };
  let command = process.execPath,
    args = [
      ((id === "lean" || id === "studio") && process.env.TEST_SERVER) ||
        resolve(root, cfg),
    ];
  if (cfg === "py") {
    command = join(root, "py/bin/python");
    args = ["-m", "aseprite_mcp"];
    env.PYTHONPATH = join(root, id, id === "jcscocca" ? "" : "src");
  }
  if (cfg === "go") {
    command = join(root, "mattt-server");
    args = [];
  }
  const c = new Client({ name: "studio-benchmark", version: "0.8.0" });
  const tr = new StdioClientTransport({
    command,
    args,
    cwd: dir,
    env,
    stderr: "pipe",
  });
  let err = "";
  tr.stderr?.on("data", (v) => {
    err = (err + v).slice(-800);
  });
  const start = performance.now();
  try {
    await c.connect(tr, { timeout: 20000 });
    const list = await c.listTools();
    return { c, list, startup: performance.now() - start };
  } catch (e) {
    await c.close();
    throw Error(e.message + " " + err);
  }
}
if (process.argv[1] === import.meta.filename) {
  for (const id of process.argv.slice(2)) {
    try {
      const { c, list } = await connect(id, join(root, "scratch", id));
      await writeFile(join(root, id + ".json"), JSON.stringify(list.tools));
      console.log(
        id,
        list.tools.length,
        list.tools
          .map((t) => t.name)
          .filter((v) =>
            /pixel|create|frame|canvas|batch|sprite_info|script|lua|export_png|new_sprite/.test(
              v,
            ),
          )
          .join(" "),
      );
      await c.close();
    } catch (e) {
      console.log(id, e.message);
    }
  }
}
