import { homedir } from "node:os";
import { join, win32, posix, dirname } from "node:path";
import { lstat, readFile, realpath } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { existsSync } from "node:fs";
import { findProgram, usable } from "./discovery.js";
import type { Registration } from "./setup.js";

export function locations(
  platform = process.platform,
  home = homedir(),
  env = process.env,
) {
  const p = platform === "win32" ? win32 : posix;
  const local = env.LOCALAPPDATA || p.join(home, "AppData", "Local");
  const exe =
    platform === "win32"
      ? p.join(local, "agy", "bin", "agy.exe")
      : p.join(home, ".local", "bin", "agy");
  const apps =
    platform === "darwin"
      ? [
          "/Applications/Antigravity.app",
          p.join(home, "Applications/Antigravity.app"),
          "/Applications/Antigravity IDE.app",
        ]
      : platform === "win32"
        ? [
            p.join(local, "Programs", "Antigravity", "Antigravity.exe"),
            p.join(
              env.ProgramFiles || "C:\\Program Files",
              "Antigravity",
              "Antigravity.exe",
            ),
          ]
        : [
            "/opt/Antigravity/antigravity",
            "/usr/bin/antigravity",
            p.join(home, ".local", "bin", "antigravity"),
          ];
  return { apps, exe };
}
export function detect() {
  const { apps, exe } = locations();
  return {
    app: apps.find((f) => existsSync(f)) || findProgram("antigravity"),
    agy: findProgram("agy") || (usable(exe) ? exe : undefined),
  };
}
export function configFile(
  project: boolean,
  home = homedir(),
  cwd = process.cwd(),
) {
  return project
    ? join(cwd, ".agents", "mcp_config.json")
    : join(home, ".gemini", "config", "mcp_config.json");
}
// Preserve user-managed symlinks. Never replace a broken link with a new file.
export async function configTarget(file: string) {
  const parent = dirname(file);
  const project = parent === join(dirname(parent), ".agents");
  if (
    project &&
    (
      await lstat(parent).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== "ENOENT") throw e;
      })
    )?.isSymbolicLink()
  )
    throw Error("Use a real project .agents directory");
  const stat = await lstat(file).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== "ENOENT") throw e;
  });
  if (!stat) return file;
  if (!stat.isSymbolicLink()) return file;
  const path = await realpath(file).catch(() => {
    throw Error("Broken Antigravity config link. Repair it before installing.");
  });
  if (project && dirname(path) !== (await realpath(parent)))
    throw Error("Project config link points outside .agents");
  if (!(await lstat(path)).isFile())
    throw Error("Expected a regular Antigravity config target");
  return path;
}
export function matches(existing: unknown, reg: Registration) {
  if (!existing || typeof existing !== "object") return false;
  const v = existing as Record<string, unknown>;
  return (
    !v.disabled &&
    !v.serverUrl &&
    !v.url &&
    (!v.type || v.type === "stdio") &&
    v.command === reg.command &&
    isDeepStrictEqual(v.args, reg.args) &&
    isDeepStrictEqual(v.env, reg.env)
  );
}
export async function inspectRegistration(
  file: string,
  name: string,
  expected: Registration,
) {
  const target = await configTarget(file);
  if (!existsSync(target))
    throw Error(
      "Missing mcp_config.json. Run install --client antigravity in this scope.",
    );
  if (!(await lstat(target)).isFile())
    throw Error("Expected regular mcp_config.json");
  const text = await readFile(target, "utf8");
  let cfg;
  try {
    cfg = JSON.parse(text);
  } catch {
    throw Error("Invalid mcp_config.json. Check the JSON syntax.");
  }
  const record = cfg?.mcpServers?.[name];
  if (!record) throw Error("Missing server " + name + " in selected scope");
  if (record.disabled)
    throw Error(
      "Disabled server " + name + ". Review it in Antigravity MCP settings.",
    );
  if (!matches(record, expected))
    throw Error(
      "Registration mismatch. Compare command, args, profile and artwork directory with config --client antigravity.",
    );
  return file;
}
