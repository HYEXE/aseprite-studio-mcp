import assert from "node:assert/strict";
import test from "node:test";
import { checkBetaEvent, checkNewerBeta } from "../scripts/beta-policy.mjs";

const version = "1.0.0-beta.10";
const ref = "refs/tags/v" + version;
function check(type, event, target = ref) {
  checkBetaEvent(
    { GITHUB_EVENT_NAME: type, GITHUB_REF: target },
    event,
    "aseprite-studio-mcp",
    version,
  );
}

test("publish only on new matching beta tags or explicit retries", () => {
  const create = { created: true, deleted: false };
  check("push", create);
  check("workflow_dispatch", { inputs: { publish: "true" } });
  assert.throws(() => check("push", create, "refs/heads/main"));
  assert.throws(() => check("push", create, ref + "1"));
  assert.throws(() => check("push", { created: false, deleted: false }));
  assert.throws(() => check("push", { created: false, deleted: true }));
  assert.throws(() =>
    check("workflow_dispatch", { inputs: { publish: "false" } }),
  );
  assert.throws(() => check("pull_request", create));
});

test("compare beta components numerically and reject rollback or missing tags", () => {
  checkNewerBeta(version, "1.0.0-beta.9");
  checkNewerBeta(version, "0.9.0-beta.11");
  for (const current of [
    version,
    "1.1.0-beta.1",
    "1.0.0-beta.11",
    undefined,
    "1.0.0",
  ])
    assert.throws(() => checkNewerBeta(version, current));
});
