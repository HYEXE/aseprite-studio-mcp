import { existsSync, statSync, accessSync, constants } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, posix, win32, delimiter, isAbsolute } from "node:path";
export function candidates(
  os = process.platform,
  home = homedir(),
  env = process.env,
) {
  const path = os === "win32" ? win32 : posix;
  const mac = "Aseprite.app/Contents/MacOS/aseprite";
  if (env.ASEPRITE_PATH) {
    const file = env.ASEPRITE_PATH;
    return [
      os === "darwin" && /\.app\/?$/i.test(file)
        ? path.join(file, "Contents/MacOS/aseprite")
        : file,
    ];
  }
  const steam = (lib: string) =>
    path.join(
      lib,
      "steamapps",
      "common",
      "Aseprite",
      os === "darwin" ? mac : os === "win32" ? "Aseprite.exe" : "aseprite",
    );
  const custom = env.ASEPRITE_STEAM_LIBRARY
    ? [steam(env.ASEPRITE_STEAM_LIBRARY)]
    : [];
  if (os === "darwin")
    return [
      ...custom,
      "/Applications/" + mac,
      path.join(home, "Applications", mac),
      steam(path.join(home, "Library/Application Support/Steam")),
    ];
  if (os === "win32") {
    const roots = [
      env.ProgramFiles,
      env["ProgramFiles(x86)"],
      env.LOCALAPPDATA,
    ].filter((v): v is string => !!v);
    return [
      ...new Set([
        ...custom,
        ...roots.flatMap((r) => [
          path.join(r, "Aseprite", "Aseprite.exe"),
          steam(path.join(r, "Steam")),
        ]),
        path.join(
          home,
          "AppData",
          "Local",
          "Programs",
          "Aseprite",
          "Aseprite.exe",
        ),
      ]),
    ];
  }
  return [
    ...custom,
    ...[
      ".local/share/Steam",
      ".steam/steam",
      ".steam/debian-installation",
      ".var/app/com.valvesoftware.Steam/.local/share/Steam",
    ].map((r) => steam(path.join(home, r))),
    path.join(home, ".local/bin/aseprite"),
    "/usr/local/bin/aseprite",
    "/usr/bin/aseprite",
    "/opt/aseprite/aseprite",
  ];
}
export function configRoot(
  os = process.platform,
  home = homedir(),
  env = process.env,
) {
  const p = os === "win32" ? win32 : posix;
  if (env.ASEPRITE_CONFIG_DIR) return env.ASEPRITE_CONFIG_DIR;
  if (os === "darwin")
    return p.join(home, "Library/Application Support/Aseprite");
  if (os === "win32")
    return p.join(
      env.APPDATA || p.join(home, "AppData", "Roaming"),
      "Aseprite",
    );
  return p.join(env.XDG_CONFIG_HOME || p.join(home, ".config"), "aseprite");
}
export function usable(file: string) {
  try {
    if (!statSync(file).isFile()) return false;
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
export function findProgram(cmd: string) {
  const names =
    process.platform === "win32" ? [cmd + ".exe", cmd + ".cmd", cmd] : [cmd];
  for (const d of (process.env.PATH || "").split(delimiter)) {
    if (!isAbsolute(d)) continue;
    for (const n of names) if (usable(join(d, n))) return join(d, n);
  }
}
function findProgramIfBare(file: string) {
  return file === "aseprite" ? findProgram("aseprite") : undefined;
}
const paths = candidates();
export const executable = process.env.ASEPRITE_PATH
  ? (findProgramIfBare(paths[0]) ?? resolve(paths[0]))
  : paths.find(usable) || findProgram("aseprite") || "aseprite";
export const config = resolve(configRoot());
export const entry = join(import.meta.dirname, "../server.mjs");
export const artwork = resolve(
  process.env.ASEPRITE_STUDIO_DIR ||
    (existsSync(join(import.meta.dirname, "../tsconfig.json"))
      ? join(import.meta.dirname, "../sprites")
      : join(homedir(), "Documents", "Aseprite Studio")),
);
