import { parseArgs } from "node:util";
import { resolve } from "node:path";
import pkg from "../package.json" with { type: "json" };
import { artwork, usable, executable } from "./discovery.js";
import { extension, install, registration, snippet } from "./setup.js";
import { doctor } from "./doctor.js";
const help = `Aseprite Studio MCP · aseprite-studio-mcp
No arguments: stdio MCP server
doctor [--client antigravity] [--project] [--name NAME] [--live [--recover]] [--compact] [--json] [--dir PATH]
config --client codex|claude|cursor|antigravity [--dir PATH] [--compact] [--name NAME]
install --client codex|claude|cursor|antigravity [--project] [--dir PATH] [--compact] [--name NAME] [--dry-run]
skill --client codex|claude|cursor|antigravity [--dry-run] (current project only)
extension [--dry-run]
Default scope is user. --project supports Claude Code, Cursor and Antigravity.`;
export async function main(argv: string[]) {
  const { values: v, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      client: { type: "string" },
      name: { type: "string" },
      dir: { type: "string" },
      project: { type: "boolean" },
      live: { type: "boolean" },
      recover: { type: "boolean" },
      json: { type: "boolean" },
      compact: { type: "boolean" },
      "dry-run": { type: "boolean" },
    },
  });
  if (v.help) return console.log(help);
  if (v.version) return console.log(pkg.version);
  const [cmd] = positionals;
  if (positionals.length !== 1) throw Error(help);
  const valid: Record<string, string[]> = {
    install: ["client", "project", "dir", "name", "compact", "dry-run"],
    config: ["client", "dir", "name", "compact"],
    skill: ["client", "dry-run"],
    extension: ["dry-run"],
    doctor: [
      "live",
      "recover",
      "json",
      "dir",
      "compact",
      "client",
      "project",
      "name",
    ],
  };
  for (const key of Object.keys(v))
    if (!Object.hasOwn(valid, cmd) || !valid[cmd].includes(key))
      throw Error("Unsupported option for " + cmd + ": --" + key);
  const compact =
    v.compact || process.env.ASEPRITE_STUDIO_PROFILE === "compact";
  const dir = resolve(v.dir || artwork);
  const name =
    v.name ?? (compact ? "aseprite-studio-compact" : "aseprite-studio");
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(name) ||
    name === "constructor" ||
    name === "prototype"
  )
    throw Error("Invalid server name");
  if (cmd === "doctor") {
    if (v.recover && (!v.live || compact))
      throw Error("--recover requires --live in full mode");
    if (v.client && v.client !== "antigravity")
      throw Error("Targeted registration checks support --client antigravity");
    if ((v.project || v.name) && !v.client)
      throw Error("Specify --client antigravity for a targeted check");
    const result = await doctor(
      dir,
      !!v.live,
      compact,
      v.client ? { name, project: !!v.project } : undefined,
      !!v.recover,
    );
    console.log(
      v.json
        ? JSON.stringify(result, null, 2)
        : result.checks
            .map(
              (c) => c.status.toUpperCase() + "  " + c.name + "  " + c.detail,
            )
            .join("\n"),
    );
    if (!result.ok) process.exitCode = 1;
    return;
  }
  if (cmd === "extension") {
    if (v["dry-run"])
      return console.log((await import("./setup.js")).installed);
    return console.log(JSON.stringify(await extension(), null, 2));
  }
  if (
    !v.client ||
    !["codex", "claude", "cursor", "antigravity"].includes(v.client)
  )
    throw Error(help);
  if (cmd === "skill") {
    const { installSkill } = await import("./skill.js");
    return console.log(
      JSON.stringify(await installSkill(v.client, v["dry-run"]), null, 2),
    );
  }
  const reg = registration(dir, compact);
  if (cmd === "config" || (cmd === "install" && v["dry-run"]))
    return console.log(snippet(v.client, name, reg));
  if (cmd !== "install") throw Error(help);
  if (!usable(executable)) throw Error("Set ASEPRITE_PATH before installation");
  if (process.argv[1].includes("_npx"))
    throw Error("Install the package in a stable folder before registering it");
  console.log(
    JSON.stringify(
      {
        client: v.client,
        name,
        ...(await install(v.client, name, reg, !!v.project)),
      },
      null,
      2,
    ),
  );
}
