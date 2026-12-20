import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = join(import.meta.dirname, "results");
const load = (name) =>
  JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
const batch = load("batch"),
  control = load("lua-control"),
  edit = load("edit"),
  repeat = load("repeat");
const versions = load("../revisions");
const labels = {
  base: "Studio 0.7",
  studio: "Studio 0.8",
  lean: "Studio 0.8 Compact",
  mattt: "mattt · 보정 Lua",
  matttRaw: "mattt · 기본 Lua",
};
const display = (k) => labels[k] || k;
const median = (v) => {
  const sorted = v.slice().sort((a, b) => a - b);
  return (sorted[(v.length - 1) >> 1] + sorted[v.length >> 1]) / 2;
};
const fixed = (v) => Math.round(v * 10) / 10;
const set = [];
for (const [group, d] of [
  ["batch", batch],
  ["repeat", repeat],
  ["control", control],
]) {
  for (const s of d.samples.filter((s) => s.index > 0))
    set.push({ group, ...s, schema: d.servers[s.id].schema });
}
for (const s of edit.filter((s) => s.index > 0))
  set.push({
    group: "edit",
    ...s,
    calls: 1,
    task: "offset",
    schema: batch.servers[s.id].schema,
  });
for (const id of ["base", "studio", "giangdvdotdev"]) {
  const d = load(id === "giangdvdotdev" ? id : "live-" + id);
  for (const s of d.samples.filter((s) => s.index > 0))
    set.push({ group: "live", id, ...s, schema: d.schema });
}
const names = [
  "group",
  "id",
  "task",
  "index",
  "ms",
  "calls",
  "input",
  "output",
  "schema",
  "mismatch",
  "metadata",
  "exact",
];
writeFileSync(
  join(dir, "runs.csv"),
  [
    names.join(","),
    ...set.map((r) =>
      names.map((k) => (k === "ms" ? r.ms.toFixed(3) : r[k])).join(","),
    ),
  ].join("\n") + "\n",
);
const sum = [];
for (const group of new Set(set.map((r) => r.group)))
  for (const id of new Set(
    set.filter((r) => r.group === group).map((r) => r.id),
  )) {
    const all = set.filter((r) => r.group === group && r.id === id);
    for (const task of ["all", ...new Set(all.map((r) => r.task))]) {
      const rows = all.filter((r) => task === "all" || r.task === task),
        times = rows.map((r) => r.ms).sort((a, b) => a - b);
      const avg = (fn) =>
        fixed(rows.reduce((a, r) => a + fn(r), 0) / rows.length);
      sum.push({
        group,
        id,
        task,
        n: rows.length,
        pass: rows.filter((r) => r.exact).length,
        ms: fixed(median(times)),
        p95: fixed(times[Math.ceil(times.length * 0.95) - 1]),
        calls: avg((r) => r.calls),
        request: avg((r) => r.input),
        response: avg((r) => r.output),
        tokens: avg((r) => r.input + r.output),
        schema: rows[0].schema,
      });
    }
  }
writeFileSync(join(dir, "summary.json"), JSON.stringify(sum, null, 2));
console.table(sum.filter((r) => r.task === "all"));
const table = sum
  .filter((r) => r.task === "all")
  .map(
    (r) =>
      "| " +
      [
        r.group,
        display(r.id),
        r.pass + "/" + r.n,
        r.ms,
        r.p95,
        r.calls,
        r.tokens,
        r.schema,
      ].join(" | ") +
      " |",
  )
  .join("\n");
writeFileSync(
  join(dir, "SUMMARY.md"),
  "# Aseprite MCP · 0.8.0\n\n| 구간 | 구현 | 일치 | 중앙값 ms | p95 ms | 평균 호출 | 평균 토큰 | 전체 도구 명세 |\n|---|---|---:|---:|---:|---:|---:|---:|\n" +
    table +
    "\n\n[측정 방법과 한계](../README.md)\n",
);
const html = readFileSync(join(import.meta.dirname, "report.html"), "utf8");
writeFileSync(
  join(dir, "index.html"),
  html
    .replace(
      "/*DATA*/",
      JSON.stringify(sum.map((r) => ({ ...r, name: display(r.id) }))),
    )
    .replace(
      "<!--LINKS-->",
      Object.entries(versions)
        .map(
          ([id, sha]) =>
            '<a href="https://github.com/' +
            id +
            "/aseprite-mcp/tree/" +
            sha +
            '">' +
            id +
            " · " +
            sha.slice(0, 7) +
            "</a>",
        )
        .join(" "),
    ),
);
