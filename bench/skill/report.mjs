import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";
const file = process.argv[2];
if (!file) throw Error("Pass a results.json file");
const { model, effort, cli, results } = JSON.parse(readFileSync(file, "utf8"));
const tasks = [...new Set(results.map((r) => r.key))];
assert.equal(results.length, 8, "All 8 trials are required");
for (const key of ["badge", "blink"])
  for (const repeat of [1, 2])
    for (const skill of [true, false])
      assert.equal(
        results.filter(
          (r) => r.key === key && r.repeat === repeat && r.skill === skill,
        ).length,
        1,
      );
for (const r of results) {
  for (const value of [
    r.input,
    r.cached,
    r.output,
    r.mcp,
    r.errors,
    ...Object.values(r.counts),
  ])
    assert.ok(Number.isSafeInteger(value) && value >= 0);
  assert.ok(r.cached <= r.input && r.errors <= r.mcp);
  assert.equal(typeof r.preserved, "boolean");
  assert.equal(r.checks.length, 2);
  for (const check of r.checks) {
    assert.equal(check.possible, r.key === "badge" ? 81 : 126);
    assert.ok(
      Number.isInteger(check.pixels) &&
        check.pixels >= 0 &&
        check.pixels <= check.possible,
    );
    assert.equal(typeof check.shape, "boolean");
    assert.equal(typeof check.timing, "boolean");
  }
  assert.equal(
    r.pass,
    r.preserved &&
      r.checks.every((c) => c.shape && c.timing && c.pixels === c.possible),
  );
  if (r.compared) assert.ok(r.counts.compare_images > 0);
  assert.equal(r.total, r.input + r.output);
  assert.equal(r.uncached, r.total - r.cached);
  assert.equal(
    r.mcp,
    Object.values(r.counts).reduce((a, b) => a + b, 0),
  );
}
const cols = [
  "input",
  "cached",
  "output",
  "total",
  "uncached",
  "mcp",
  "hostExec",
  "errors",
  "reviewed",
  "guarded",
  "verified",
  "compared",
  "receipt",
  "elapsedMs",
];
const csv = ["key", "repeat", "skill", "pass", ...cols];
const lines = [
  "# Aseprite Studio · paired Skill trials",
  "",
  model + " · " + effort + " · " + cli,
  "",
  "Tokens and MCP calls are sums. Pass requires both sprites to match the independent oracle. Uncached = input − cached input + output.",
  "",
  "| Task | Skill | Pass | Input | Cached | Output | Total | Uncached | MCP calls | Error calls | Reviewed edits¹ | Compared¹ |",
  "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
];
for (const key of [...tasks, "All"])
  for (const skill of [false, true]) {
    const group = results.filter(
      (r) => r.skill === skill && (key === "All" || r.key === key),
    );
    const sum = (k) => group.reduce((a, r) => a + Number(r[k]), 0);
    lines.push(
      "| " +
        [
          key,
          skill ? "on" : "off",
          sum("pass") + "/" + group.length,
          ...[
            "input",
            "cached",
            "output",
            "total",
            "uncached",
            "mcp",
            "errors",
            "reviewed",
            "compared",
          ].map(sum),
        ].join(" | ") +
        " |",
    );
  }
lines.push(
  "",
  "¹ Number of trials with the matching review ID reused on all successful edits, or a successful one-pixel comparison, respectively.",
  "",
  "[Method and limitations](../README.md) · [Per-trial CSV](trials.csv) · [Detailed counts](results.json)",
  "",
);
writeFileSync(join(dirname(file), "SUMMARY.md"), lines.join("\n"));
writeFileSync(
  join(dirname(file), "trials.csv"),
  [csv, ...results.map((r) => csv.map((k) => r[k]))]
    .map((r) => r.join(","))
    .join("\n") + "\n",
);
console.log(lines.join("\n"));
