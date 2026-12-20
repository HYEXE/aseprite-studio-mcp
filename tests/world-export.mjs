import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { allowed, land, scenery, steps } from "../examples/village.mjs";
const c = new Client({ name: "export", version: "0.8.0" });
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
  const args = {
    source: "Pip-Orchard-Village",
    actor: 3,
    terrain: 1,
    allowed,
    anchor: { x: 24, y: 42 },
    exportAs: process.env.EXPORT_NAME || "VillageKit",
    gifScale: 2,
  };
  const r = await c.callTool({ name: "game_map", arguments: args });
  if (r.isError) throw Error(r.content[0].text);
  const { world, path } = r.structuredContent;
  console.log(
    path,
    world.route.length,
    world.violations,
    world.maps.map((m) => [m.index, m.name, m.count]),
    world.sprites.rects.length,
  );
  const map = JSON.parse(await readFile(join(path, "map.tmj")));
  assert.equal(world.violations.length, 0);
  assert.equal(world.route.length, steps.length);
  assert.equal(world.sprites.rects.length, 28);
  for (const [i, v] of world.route.entries()) {
    assert.deepEqual(
      [v.left, v.top, v.x, v.y],
      [steps[i].x, steps[i].y, steps[i].x + 24, 131],
    );
    assert.equal(land.tiles[v.tile - 1].kind, "stone");
  }
  for (const [i, src] of [land, scenery].entries()) {
    assert.deepEqual(world.maps[i].data, src.rows.flat());
    assert.deepEqual(
      world.maps[i].kinds,
      src.tiles.map((t) => t.kind),
    );
    assert.deepEqual(
      map.layers[i].data,
      src.rows.flat().map((id) => (id ? id + map.tilesets[i].firstgid - 1 : 0)),
    );
  }
  for (const entry of world.route) {
    assert.ok(
      world.navigation.walkable[
        Math.floor(entry.y / 16) * world.width + Math.floor(entry.x / 16)
      ],
    );
  }
  const occupied = await c.callTool({
    name: "game_map",
    arguments: { ...args, gifScale: undefined },
  });
  assert.ok(occupied.isError);
  assert.match(occupied.content[0].text, /already exists/);
  console.log("Native grids, metadata, GIDs, positions match");
} finally {
  await c.close();
}
