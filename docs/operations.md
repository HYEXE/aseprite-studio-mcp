# Tool contract · 0.9

Source and output names omit .aseprite. Use letters, digits, underscore or dash. Coordinates start at zero. Layer indices count from one at the bottom. [2,1] means the first child of root group 2. Frame numbers start at one.

| Tool | Behavior |
|---|---|
| status | Starts a real batch process. Reports app version, API version, UI availability and pixel access. |
| create | width, height, output, optional base name. Begins with one empty frame and layer. |
| inspect | source, optional details. tree captures paths and inherited visibility and editability. Shared image IDs are only meaningful within the response. |
| review | source, optional existing frame. Returns a before/after PNG, reviewId, celChanges and frameChanges for the selected and affected frames. Layer operations compare all frames. |
| edit | source, new output, optional reviewId. Source and plan must match if this ID is supplied. There is no file lock. |
| read_pixels | source, x, y, width, height, optional frame and layer. Reads up to 4096 RGB pixels as rows of #RRGGBBAA. Omit layer for a composite. Raw layer reads ignore opacity and visibility. |
| render | source, optional frame, sheet, columns, scale, exportAs. Returns a PNG. The optional export name omits .png. |

## Ordered work in create, review and edit

1. layers appends root image layer names. append adds blank frames. timing takes {frame,ms} entries and tags takes {name,first,last} entries.
2. layerOps runs sequentially. Resolve each path against the current tree. group and new take name. move takes layer. duplicate takes layer and name, copying ordinary image cels independently. These four accept parent (omit for root) and index (omit for top). delete takes layer. Editing returns a new file.
3. patches applies rows to layer, frame, x, y. Map one-character keys through colors to #RRGGBB or #RRGGBBAA. Dot skips and underscore clears.
4. draw runs sequentially on the resulting images. Every entry has type, layer, frame and a literal color except pattern, which uses colors. Writings replace the pixel value. Coordinates outside the canvas fail the job. The rasterizers use Lua pixel writes and can differ from GUI brush presets.

| type | Other fields |
|---|---|
| line | from and to points, optional square size |
| brush | points array connected by lines, optional square size 1–32 |
| ellipse, rectangle | x, y, width, height, optional filled |
| polygon | points, optional filled using even-odd scanlines |
| fill | x, y for a four-connected exact-color fill |
| replace | from in hex, matches the entire target cel |
| pattern | x, y, width, height and repeating rows |

Points are objects with x and y. Example create input

```json
{"width":16,"height":16,"output":"badge","layerOps":[{"type":"group","name":"Art"},{"type":"new","name":"Disk","parent":2}],"draw":[{"type":"ellipse","layer":[2,1],"frame":1,"x":2,"y":2,"width":12,"height":12,"filled":true,"color":"#46C2A8"}]}
```

## Bounds and verification

Optional guard limits final changes across targeted cels including hidden layers. frames is an allowlist, region uses x,y,width,height and maxPixels caps the sum. A guarded plan cannot add or reorganize layers, change timing or add frames or tags. Structural changes on unguarded plans are reflected in the layer tree and composites. changedCelPixels counts drawing changes only.

Editing supports RGB image layers. Shared images, locked targets, tilemaps, backgrounds and out-of-canvas cels are refused for pixel writes. Existing cels keep their objects and may grow. Before publication the candidate is closed and reopened. Verification compares dimensions, frame durations, tag names and ranges, layer hierarchy and selected properties, cel positions, opacity, z-order, data strings, image-sharing relationships and raw image bytes. It does not cover all palette, slice, custom property or color profile metadata. A difference in the checked fields rejects the file even if visually equivalent.

Use trusted local files and a filesystem supporting hard links. Requests are limited to 96,000 bytes including internal paths. Review supports up to 1,048,576 pixels per frame. Verification allows up to 128 MiB of estimated cel image data. The child timeout is 45 seconds. See [CLI](https://www.aseprite.org/docs/cli/), [Sprite](https://github.com/aseprite/api/blob/main/api/sprite.md), [Image](https://github.com/aseprite/api/blob/main/api/image.md), [Layer](https://github.com/aseprite/api/blob/main/api/layer.md) and [Cel](https://github.com/aseprite/api/blob/main/api/cel.md).

## RGB analysis and palette editing · 0.4

All three tools require a single-palette RGB document. source names omit the extension. Optional frame defaults to 1. Omit layer to analyze the rendered composite or select a raw image layer, ignoring visibility and opacity. Optional region is {x,y,width,height}, limited to 1,048,576 pixels inside the canvas. Sample coordinates are absolute. A crop defines a new analysis boundary. Counts in clipped components may differ from the full image.

- **analyze** returns document palette entries, histogram (up to 256 visible colors by frequency), visible share per color, unique and unused counts or lists. For example, use `{"source":"potion","compact":true}`. Use histogram[].color to extract swatches. Check histogramTruncated before treating it as exhaustive. allowed overrides the palette for exact RGBA validation. Alpha zero is skipped for the histogram and validation. partial identifies alpha 1–254. Components join all visible pixels regardless of color with connectivity 8 by default or 4. Isolated means component size one. Samples and component listings are capped by limit (default 32, max 128), counts are complete. symmetry counts unequal mirrored pairs once. edges compares matching positions on opposite borders. These are measurements, not judgments of artistic intent or proof of seamless tiling.
- **inspect_region** requires region, returns a nearest-neighbor grid PNG and region analysis. Scale 3–32, maximum output 2048 per side. Compact grids use a legend and underscore for transparent. This is automatic for small regions or requested via compact on analyze. Limit 4096 pixels and 62 visible colors.
- **compare_images** adds other, another same-size document. Uses identical frame, layer and region on both. PNG shows source, other and a pink mask. changes counts exact RGBA differences and samples the new colors. All other metrics describe other.

Use palette on create, review or edit to replace 1–256 ordered swatches. This changes the document palette only. Pixel guards forbid palette replacement. If omitted for create, transparency and the first 255 distinct nontransparent colors encountered in final target images form the new palette. derivedPaletteTruncated reports overflow. Editing without palette preserves the existing entries. Saving checks palette lengths, order and RGBA values after reopening.

To change pixels use a draw entry such as `{"type":"remap","layer":1,"frame":1,"map":[{"from":"#FF0000","to":"#0000FF"},{"from":"#0000FF","to":"#FF0000"}]}`. Each original color is mapped once, across the entire targeted canvas for that cel. Duplicate source colors are rejected. Use review and a guard to constrain final changes.

References include the official [Palette](https://github.com/aseprite/api/blob/main/api/palette.md), [Sprite](https://github.com/aseprite/api/blob/main/api/sprite.md) and [Image](https://github.com/aseprite/api/blob/main/api/image.md) APIs.

See [Live tools](live.md) for the ten optional GUI operations.

See [Animation](animation.md) for motion, live_motion and live_timeline.

See [Maps](maps.md) for native tilemaps and game exports.
