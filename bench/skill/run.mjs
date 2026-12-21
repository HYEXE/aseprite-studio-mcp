import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { model, effort, trial, tools } from "./agent.mjs";
import { tasks, prepare, score } from "./cases.mjs";
if (process.argv[2] !== "--run")
  throw Error(
    "Read bench/skill/README.md first. --run makes eight real Codex requests.",
  );
const root = mkdtempSync(join(tmpdir(), "aseprite-ab-"));
console.log("Private trial folder", root);
const report = {
  model,
  effort,
  cli: execFileSync("codex", ["--version"], { encoding: "utf8" }).trim(),
  tools,
  results: [],
};
for (let repeat = 0; repeat < 2; repeat++) {
  for (const [index, key] of Object.keys(tasks).entries()) {
    for (const skill of (index + repeat) % 2 ? [true, false] : [false, true]) {
      const dir = join(root, String(report.results.length));
      mkdirSync(dir);
      const source = await prepare(key, dir);
      const result = {
        key,
        repeat: repeat + 1,
        skill,
        ...(await trial(dir, skill, tasks[key])),
        ...score(key, dir, source),
      };
      report.results.push(result);
      writeFileSync(
        join(root, "results.json"),
        JSON.stringify(report, null, 2) + "\n",
      );
      console.log(JSON.stringify(result));
    }
  }
}
