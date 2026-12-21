import { lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const files = ["SKILL.md", "agents/openai.yaml"];
const name = "aseprite-studio";
async function directory(path: string) {
  try {
    if (!(await lstat(path)).isDirectory())
      throw Error("Expected a real directory: " + path);
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw e;
  }
}

// Project-only. Never merge instructions into an existing skill or follow project links.
export async function installSkill(
  client: string,
  dryRun = false,
  root = process.cwd(),
) {
  const base =
    client === "claude"
      ? ".claude"
      : client === "cursor"
        ? ".cursor"
        : ".agents";
  const source = join(import.meta.dirname, "..", "skills", name);
  const folder = join(root, base, "skills");
  const target = join(folder, name);
  for (const path of [join(root, base), folder]) {
    if (!(await directory(path)) && !dryRun) await mkdir(path);
  }
  const payload = await Promise.all(
    files.map((f) => readFile(join(source, f))),
  );
  if (await directory(target)) {
    const conflict =
      "Existing skill preserved. Compare it with the bundled skill before updating: " +
      target;
    if (!(await directory(join(target, "agents")))) throw Error(conflict);
    for (const [i, f] of files.entries()) {
      const file = join(target, f);
      const stat = await lstat(file).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== "ENOENT") throw e;
      });
      if (!stat?.isFile() || !(await readFile(file)).equals(payload[i]))
        throw Error(conflict);
    }
    return { status: "unchanged", target };
  }
  if (dryRun) return { status: "preview", target };
  await mkdir(target);
  await mkdir(join(target, "agents"));
  // Write the discoverable entry last.
  for (const i of [1, 0])
    await writeFile(join(target, files[i]), payload[i], { flag: "wx" });
  return { status: "installed", target };
}
