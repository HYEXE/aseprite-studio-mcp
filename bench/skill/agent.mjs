import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { installSkill } from "../../dist/skill.js";
import { executable } from "../../dist/discovery.js";

export const model = "gpt-6.3-astra";
export const effort = "medium";
export const server = resolve(import.meta.dirname, "../../server.mjs");
const id = "aseprite-studio";
export const tools = [
  "status",
  "create",
  "inspect",
  "read_pixels",
  "analyze",
  "review",
  "edit",
  "compare_images",
  "render",
  "motion",
];
export function measure(events) {
  const completed = events
    .filter((e) => e.type === "item.completed")
    .map((e) => e.item);
  const calls = completed.filter(
    (i) => i.type === "mcp_tool_call" && i.server === id,
  );
  const successes = calls.filter(
    (i) =>
      i.status === "completed" &&
      !i.result?.isError &&
      !i.result?.is_error &&
      i.result?.structured_content,
  );
  const edits = successes.filter((i) => i.tool === "edit");
  const reviewed =
    edits.length > 0 &&
    edits.every((edit) =>
      successes
        .slice(0, successes.indexOf(edit))
        .some(
          (r) =>
            r.tool === "review" &&
            r.result.structured_content.reviewId &&
            r.result.structured_content.reviewId === edit.arguments?.reviewId,
        ),
    );
  const counts = {};
  for (const c of calls) counts[c.tool] = (counts[c.tool] ?? 0) + 1;
  const turns = events.filter((e) => e.type === "turn.completed");
  const usage = turns[0]?.usage;
  if (
    turns.length !== 1 ||
    ![
      usage?.input_tokens,
      usage?.cached_input_tokens,
      usage?.output_tokens,
    ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    usage.cached_input_tokens > usage.input_tokens
  )
    throw Error(
      "Incomplete turn or missing usage. Inspect the private run directory.",
    );
  const input = usage.input_tokens,
    cached = usage.cached_input_tokens,
    output = usage.output_tokens;
  return {
    input,
    cached,
    output,
    total: input + output,
    uncached: input - cached + output,
    mcp: calls.length,
    hostExec: completed.filter(
      (i) => i.type === "tool_call" && i.tool === "exec",
    ).length,
    errors: calls.length - successes.length,
    counts,
    reviewed,
    guarded:
      edits.length > 0 &&
      edits.every((e) => e.arguments?.guard?.maxPixels === 1),
    verified:
      edits.length > 0 &&
      edits.every((e) => e.result.structured_content.verified === true),
    compared: successes.some(
      (i) =>
        i.tool === "compare_images" &&
        i.result.structured_content.changes?.count === 1,
    ),
    receipt: completed.some(
      (i) => i.type === "agent_message" && /pixel receipt/i.test(i.text),
    ),
  };
}
export async function trial(dir, skill, task, allowed = tools, entry = server) {
  const cwd = join(dir, "workspace"),
    art = join(dir, "art");
  mkdirSync(cwd, { mode: 0o700 });
  mkdirSync(art, { recursive: true, mode: 0o700 });
  if (skill) await installSkill("codex", false, cwd);
  const q = JSON.stringify;
  const settings = {
    command: q(process.execPath),
    args: q([entry]),
    env:
      "{ASEPRITE_STUDIO_DIR=" +
      q(art) +
      ",ASEPRITE_PATH=" +
      q(executable) +
      "}",
    enabled_tools: q(allowed),
  };
  for (const tool of allowed)
    settings["tools." + tool + ".approval_mode"] = '"approve"';
  const args = [
    "exec",
    "--ignore-user-config",
    "--ephemeral",
    "--skip-git-repo-check",
    "--disable",
    "apps",
    "--sandbox",
    "read-only",
    "--json",
    "--model",
    model,
    "-c",
    "model_reasoning_effort=" + effort,
    ...Object.entries(settings).flatMap(([k, v]) => [
      "-c",
      "mcp_servers." + id + "." + k + "=" + v,
    ]),
    (skill ? "$aseprite-studio\n" : "") + task,
  ];
  const start = performance.now();
  const result = spawnSync("codex", args, {
    cwd,
    encoding: "utf8",
    timeout: 420000,
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const elapsedMs = Math.round(performance.now() - start);
  for (const file of ["stdout", "stderr"])
    writeFileSync(join(dir, file + ".log"), result[file] ?? "", {
      mode: 0o600,
      flag: "wx",
    });
  if (result.status !== 0)
    throw Error(
      "Codex did not finish: " +
        (result.error?.code ?? result.status) +
        " in " +
        dir,
    );
  const events = result.stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  return { elapsedMs, ...measure(events) };
}
