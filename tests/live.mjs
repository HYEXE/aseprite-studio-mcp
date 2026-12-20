import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { potion, planRepair } from "../examples/potion.mjs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const c = new Client({ name: "studio-live-test", version: "0.5.0" });
const log = [];
const target = ({ session, active: { id, revision, layer, frame } }) => ({
  session,
  id,
  revision,
  layer,
  frame,
});
async function call(name, args = {}, reject) {
  const r = await c.callTool({ name, arguments: args });
  if (reject) {
    assert.ok(r.isError);
    assert.match(r.content[0].text, reject);
    console.log(name, "rejected", reject.source);
    log.push({ name, rejected: reject.source });
    return;
  }
  if (r.isError) throw Error(r.content[0].text);
  const s = r.structuredContent;
  const a = s.analysis;
  if (a) assert.equal(r.content[1].mimeType, "image/png");
  if (a && process.env.LIVE_IMAGES) {
    const step = ["before", "after", "undo", "redo"][
      log.filter((r) => r.name === "live_analyze").length
    ];
    await writeFile(
      join(process.env.LIVE_IMAGES, step + ".png"),
      Buffer.from(r.content[1].data, "base64"),
      { flag: "wx" },
    );
  }
  const record = {
    name,
    ui: s.ui,
    version: s.version,
    document: s.active?.id,
    revision: s.active?.revision,
    changed: s.changedPixels,
    ...(a
      ? {
          visible: a.visible,
          outside: a.outside.count,
          isolated: a.isolated.count,
          partial: a.partial.count,
          symmetry: a.symmetry.leftRight,
        }
      : {}),
  };
  console.log(JSON.stringify(record));
  log.push(record);
  assert.equal(s.ui, true);
  return s;
}
try {
  await c.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        process.env.TEST_SERVER ||
          join(import.meta.dirname, "..", "server.mjs"),
      ],
      env: { ...process.env },
    }),
  );
  const initial = await call("live_status");
  const { width, height, palette, colors, patches } = potion;
  const fresh = await call("live_create", {
    session: initial.session,
    width,
    height,
    palette,
    base: "Studio Live • Elixir",
  });
  assert.equal(fresh.tabs.length, initial.tabs.length + 1);
  const blank = target(fresh);
  const made = await call("live_edit", {
    ...blank,
    patches,
    colors,
    maxPixels: 465,
  });
  assert.equal(made.changedPixels, 465);
  await call(
    "live_edit",
    { ...blank, patches, colors, maxPixels: 465 },
    /Stale/,
  );
  const read = async (state) =>
    await call("live_analyze", { ...target(state), compact: true });
  const before = await read(made);
  assert.equal(before.analysis.outside.count, 3);
  const repair = planRepair(before.analysis);
  const fix = { ...target(before), draw: repair.draw, patches: repair.patches };
  await call("live_edit", { ...fix, maxPixels: 3 }, /budget/);
  const fixed = await call("live_edit", { ...fix, maxPixels: 4 });
  assert.equal(fixed.changedPixels, 4);
  const after = await read(fixed);
  assert.deepEqual(
    [
      after.analysis.outside.count,
      after.analysis.partial.count,
      after.analysis.isolated.count,
      after.analysis.symmetry.leftRight,
    ],
    [0, 0, 0, 0],
  );
  const undo = await call("live_history", { ...target(after), action: "undo" });
  const restored = await read(undo);
  assert.deepEqual(restored.analysis.grid, before.analysis.grid);
  const redo = await call("live_history", {
    ...target(restored),
    action: "redo",
  });
  const final = await read(redo);
  assert.deepEqual(final.analysis.grid, after.analysis.grid);
  assert.equal(final.active.id, blank.id);
  if (process.env.LIVE_REPORT)
    await writeFile(
      process.env.LIVE_REPORT,
      JSON.stringify(
        { log, before: before.analysis, after: final.analysis },
        null,
        2,
      ),
    );
} finally {
  await c.close();
}
