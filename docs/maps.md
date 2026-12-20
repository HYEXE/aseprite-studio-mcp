# Native village tiles and game assets · 0.7

![Orchard](../examples/Orchard.png)

Use the matching Studio Live extension for the three GUI tools. The fourth tool, game_map, uses a saved document through the CLI. All use one-based root layer indices and one-based frames. Coordinates are zero-based. The supported interchange profile is RGB, equal square tiles aligned to the canvas origin, normal opacity and untransformed tile references. Nested tilemaps, mixed grids and imported flip flags are outside this profile. Use trusted files. The server has no game engine dependency.

## Build and inspect

Run live_status first. Supply the active session, id, revision, frame and layer to each live request. Stop playback and clear the canvas selection. Refresh the target after each write or failed transaction. The smallest example below creates a tilemap in an existing 8×8 RGB sprite after merging in those target fields.

```json
{
  "colors":{"g":"#89C757","p":"#DFBD90"},
  "request":{
    "action":"create","index":1,"name":"Terrain","size":4,
    "tiles":[
      {"kind":"grass","rows":["gggg","gggg","gggg","gggg"]},
      {"kind":"stone","rows":["pppp","pppp","pppp","pppp"]}
    ],
    "first":1,"last":1,"rows":[[1,1],[2,2]]
  }
}
```

- live_tiles uses native Aseprite tilemaps. The first entry has ID 1. Zero means empty. Use action paint with index, first, last and rows to replace complete grids. Use action tiles with index and tiles to append definitions or update a positive id. Changing a tile changes every reference to it. The kind is stored in tile data. These operations can replace large areas, so work in a new tab first.
- live_actor places one-based pose references on a root image layer index. Pass colors, poses (arrays of pixel rows) and steps with frame, pose, x and y. Placement is by upper left. replace defaults to false, including for an existing empty cel. Explicit replacement overwrites the entire target cel image. Each frame may appear once. Linked cels are refused.
- live_map reads all root tilemaps at sample (default frame 1). Pass terrain, optional actor, its local anchor and allowed terrain IDs. For every frame it reads the actor cel position plus anchor and looks up the actual terrain cell. violations lists frames with missing cels or unapproved contact. navigation.walkable is a row-major boolean mask at sample. Empty allowed approves nothing. This is a point test, not physics, per-foot sliding analysis or collision against decorations.
- game_map accepts the same inspection fields with source in place of the live target. exportAs adds a new output directory. gifScale requests a GIF when the actor is present. Binary alpha only, up to 255 visible colors per frame, no more than 32 million scaled pixels across the clip. Export uses hard links within the artwork directory and refuses an existing folder.

## Orchard example

[Source](../examples/village.mjs) uses a four-neighbor pavement mask, six grass variants and deduplication of 16×16 scenery blocks. The village is a 20×12 tile grid. [Pip](../examples/fox.mjs) supplies 14 poses plus their mirrors. The demo uses 56 walking frames in each direction and six idle frames per endpoint. The sprite anchor is (24,42) inside a 48×48 cel. Tile IDs 7 through 26 are stone. The example scopes allowed movement to stone, not every possible safe area.

Run npm run test:village in a source checkout with Studio Live 0.9 installed and the GUI open. It creates a new 124-frame tab, interrupts the paving for a negative test, restores it and leaves the result open. VILLAGE_REPORT can point at a new empty folder. Save as Pip-Orchard-Village.aseprite. For the supplied example, set ASEPRITE_STUDIO_DIR to a disposable directory with a copy of that file and run npm run test:world-export. The resulting VillageKit must not exist beforehand. Run Aseprite with -b --script-param root=/absolute/parent --script tests/verify-village.lua to recompose all frames and compare them to the native sprite and GIF.

## Files for a game

- map.tmj is a finite orthogonal Tiled JSON map. Each tile layer has an embedded tileset referencing a sibling PNG. Convert a nonzero native ID with firstgid + id − 1. Zero stays empty. The terrain tileset carries boolean walkable properties. This is a snapshot, so tile layers that change over time require additional exports.
- route.json includes the grid, semantic kinds, navigation and a timed sequence. For each route entry, blit sprites.rects[pose − 1] from actor.png at left,top for ms milliseconds. x,y is its anchor. The actor is separate from the static TMJ. The example draws it over both tile layers. No Unity, Godot or other native engine importer is bundled.
- scene.gif shows the composited playback. The atlas keeps original pixel dimensions and the GIF alone is scaled.

References: [Aseprite tilemaps](https://www.aseprite.org/docs/tilemap/), [Sprite](https://github.com/aseprite/api/blob/main/api/sprite.md), [Layer](https://github.com/aseprite/api/blob/main/api/layer.md), [Image](https://github.com/aseprite/api/blob/main/api/image.md), [Tiled JSON](https://doc.mapeditor.org/en/stable/reference/json-map-format/), [global tile IDs](https://doc.mapeditor.org/en/stable/reference/global-tile-ids/).
