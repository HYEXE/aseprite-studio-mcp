import assert from "node:assert/strict";

export function checkBetaEvent(e, event, name, version) {
  assert.ok(
    (e.GITHUB_EVENT_NAME === "push" &&
      event.created === true &&
      event.deleted === false) ||
      (e.GITHUB_EVENT_NAME === "workflow_dispatch" &&
        event.inputs?.publish === "true"),
    "Expected new tag or explicit retry",
  );
  assert.equal(e.GITHUB_REF, "refs/tags/v" + version);
  assert.equal(name, "aseprite-studio-mcp");
  assert.match(version, /^\d+\.\d+\.\d+-beta\.\d+$/);
}

export function checkNewerBeta(version, beta) {
  const parts = (value) => {
    assert.match(value, /^\d+\.\d+\.\d+-beta\.\d+$/);
    return value.split(/\.|-beta\./).map(BigInt);
  };
  const current = parts(beta);
  const next = parts(version);
  const index = next.findIndex((part, i) => part !== current[i]);
  assert.ok(
    index >= 0 && next[index] > current[index],
    "Expected a newer beta",
  );
}
