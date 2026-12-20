import { configFile, configTarget, matches } from "./antigravity.js";
import { spawnSync } from "node:child_process";
import {
  readFile,
  writeFile,
  rename,
  mkdir,
  rm,
  copyFile,
  lstat,
  mkdtemp,
} from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { randomUUID } from "node:crypto";
import { entry, executable, config, findProgram, usable } from "./discovery.js";
export const bundle = join(import.meta.dirname, "extension");
export const installed = join(config, "extensions", "aseprite-studio-live");
export type Registration = {
  command: string;
  args: string[];
  env: Record<string, string>;
};
export function registration(dir: string, compact = false): Registration {
  const env: Record<string, string> = { ASEPRITE_STUDIO_DIR: resolve(dir) };
  if (usable(executable)) env.ASEPRITE_PATH = executable;
  if (process.env.ASEPRITE_CONFIG_DIR) env.ASEPRITE_CONFIG_DIR = config;
  if (compact) env.ASEPRITE_STUDIO_PROFILE = "compact";
  return { command: process.execPath, args: [entry], env };
}
export function snippet(client: string, name: string, reg: Registration) {
  if (client === "codex")
    return [
      "[mcp_servers." + name + "]",
      "command = " + JSON.stringify(reg.command),
      "args = " + JSON.stringify(reg.args),
      "[mcp_servers." + name + ".env]",
      ...Object.entries(reg.env).map(([k, v]) => k + " = " + JSON.stringify(v)),
    ].join("\n");
  return JSON.stringify({ mcpServers: { [name]: reg } }, null, 2);
}
export async function jsonInstall(
  file: string,
  name: string,
  reg: Registration,
  antigravity = false,
) {
  await mkdir(dirname(file), { recursive: true });
  const exists = existsSync(file);
  if (exists && !(await lstat(file)).isFile())
    throw Error("Expected regular config file");
  const source = exists ? await readFile(file, "utf8") : "{}";
  let cfg;
  try {
    cfg = JSON.parse(source);
  } catch {
    throw Error(
      "Invalid JSON or JSONC. File left untouched. Use config to merge manually.",
    );
  }
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg))
    throw Error("Invalid client config");
  if (!Object.hasOwn(cfg, "mcpServers")) cfg.mcpServers = {};
  const servers = cfg.mcpServers;
  if (!servers || typeof servers !== "object" || Array.isArray(servers))
    throw Error("Invalid mcpServers section");
  if (Object.hasOwn(servers, name)) {
    if (
      isDeepStrictEqual(servers[name], reg) ||
      (antigravity && matches(servers[name], reg))
    )
      return "unchanged";
    throw Error("Registration conflict. Existing server preserved.");
  }
  servers[name] = reg;
  const tmp = file + "." + randomUUID() + ".tmp";
  try {
    await writeFile(tmp, JSON.stringify(cfg, null, 2) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
    if (exists ? (await readFile(file, "utf8")) !== source : existsSync(file))
      throw Error("Configuration changed during setup");
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
  return "installed";
}
function cli(client: string, args: string[]) {
  let bin = findProgram(client);
  if (!bin)
    throw Error(client + " CLI missing. Use config for a manual snippet.");
  if (basename(bin).toLowerCase().endsWith(".cmd")) {
    const js = join(
      dirname(bin),
      "node_modules",
      ...(client === "codex"
        ? ["@openai", "codex", "bin", "codex.js"]
        : ["@anthropic-ai", "claude-code", "cli.js"]),
    );
    if (!existsSync(js))
      throw Error("Unrecognized Windows shim. Use config instead.");
    args = [js, ...args];
    bin = process.execPath;
  }
  const r = spawnSync(bin, args, {
    encoding: "utf8",
    timeout: 30000,
    windowsHide: true,
  });
  if (r.error) throw r.error;
  return r;
}
export async function install(
  client: string,
  name: string,
  reg: Registration,
  project: boolean,
) {
  if (client === "antigravity") {
    const file = configFile(project);
    const target = await configTarget(file);
    return { status: await jsonInstall(target, name, reg, true), file };
  }
  if (client === "cursor" || (client === "claude" && project)) {
    const folder = project ? process.cwd() : homedir();
    const file =
      client === "cursor"
        ? join(folder, ".cursor", "mcp.json")
        : join(folder, ".mcp.json");
    return { status: await jsonInstall(file, name, reg), file };
  }
  if (project)
    throw Error("Codex CLI uses user scope. Use config for a project snippet.");
  if (client === "codex") {
    const get = cli(client, ["mcp", "get", name, "--json"]);
    if (get.status === 0) {
      const found = JSON.parse(get.stdout);
      if (
        found.enabled &&
        found.transport.command === reg.command &&
        isDeepStrictEqual(found.transport.args, reg.args) &&
        isDeepStrictEqual(found.transport.env ?? {}, reg.env)
      )
        return { status: "unchanged" };
      throw Error("Registration conflict. Existing Codex server preserved.");
    }
    if (!/no mcp server named/i.test(get.stderr + get.stdout))
      throw Error("Could not check existing Codex registration");
    const add = cli(client, [
      "mcp",
      "add",
      name,
      ...Object.entries(reg.env).flatMap(([k, v]) => ["--env", k + "=" + v]),
      "--",
      reg.command,
      ...reg.args,
    ]);
    if (add.status !== 0)
      throw Error("codex mcp add failed. Check local CLI configuration.");
  } else {
    const add = cli(client, [
      "mcp",
      "add-json",
      "--scope",
      "user",
      name,
      JSON.stringify({ type: "stdio", ...reg }),
    ]);
    if (add.status !== 0)
      throw Error(
        "Claude registration declined or already present. Check claude mcp get " +
          name,
      );
  }
  return { status: "installed" };
}
export async function extension(target = installed) {
  const files = ["package.json", "bridge.lua"];
  const parent = dirname(target);
  await mkdir(parent, { recursive: true });
  const stage = await mkdtemp(join(parent, ".studio-install-"));
  let backup: string | undefined;
  try {
    for (const f of files) await copyFile(join(bundle, f), join(stage, f));
    if (existsSync(target)) {
      if (!(await lstat(target)).isDirectory())
        throw Error("Refusing non-directory extension path");
      const old = JSON.parse(
        await readFile(join(target, "package.json"), "utf8"),
      );
      if (old.name !== "aseprite-studio-live")
        throw Error("Unrelated extension preserved");
      if (
        (
          await Promise.all(
            files.map(async (f) =>
              (await readFile(join(target, f))).equals(
                await readFile(join(stage, f)),
              ),
            ),
          )
        ).every(Boolean)
      )
        return { status: "unchanged", target };
      const backups = join(dirname(parent), "studio-backups");
      await mkdir(backups, { recursive: true });
      backup = join(backups, randomUUID());
      await rename(target, backup);
    }
    try {
      await rename(stage, target);
    } catch (e) {
      if (backup) await rename(backup, target);
      throw e;
    }
    return { status: "installed", target, backup, restart: true };
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}
