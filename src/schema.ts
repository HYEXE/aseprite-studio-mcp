import { z } from "zod";
const id = z
  .string()
  .regex(/^[\p{L}\p{N}_-]{1,80}$/u)
  .describe("Base name without extension");
const index = z.int().min(1).max(4096);
const name = z.string().min(1).max(80);
const layer = z.union([index, z.array(index).min(1).max(32)]);
const coord = z.int().min(0).max(4095);
const point = z.strictObject({ x: coord, y: coord });
const hex = z.string().regex(/^#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?$/);
const target = { layer, frame: index, color: hex };
const stroke = { ...target, size: z.int().min(1).max(32).default(1) };
const shape = {
  ...target,
  ...point.shape,
  width: index,
  height: index,
  filled: z.boolean().default(false),
};
const draw = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("remap"),
    layer,
    frame: index,
    map: z
      .array(z.strictObject({ from: hex, to: hex }))
      .min(1)
      .max(256),
  }),
  z.strictObject({
    type: z.literal("line"),
    ...stroke,
    from: point,
    to: point,
  }),
  z.strictObject({
    type: z.literal("brush"),
    ...stroke,
    points: z.array(point).min(1).max(256),
  }),
  z.strictObject({ type: z.literal("rectangle"), ...shape }),
  z.strictObject({ type: z.literal("ellipse"), ...shape }),
  z.strictObject({
    type: z.literal("polygon"),
    ...target,
    points: z.array(point).min(3).max(128),
    filled: z.boolean().default(false),
  }),
  z.strictObject({ type: z.literal("fill"), ...target, ...point.shape }),
  z.strictObject({ type: z.literal("replace"), ...target, from: hex }),
  z.strictObject({
    type: z.literal("pattern"),
    layer,
    frame: index,
    ...point.shape,
    width: index,
    height: index,
    rows: z.array(z.string().regex(/^[!-~]+$/)).min(1),
  }),
]);
const place = {
  parent: layer.optional().describe("Group path. Omit for root"),
  index: index.optional(),
};
const layerOp = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("group"), name, ...place }),
  z.strictObject({ type: z.literal("new"), name, ...place }),
  z.strictObject({ type: z.literal("move"), layer, ...place }),
  z.strictObject({ type: z.literal("duplicate"), layer, name, ...place }),
  z.strictObject({ type: z.literal("delete"), layer }),
]);
const edits = {
  palette: z
    .array(hex)
    .min(1)
    .max(256)
    .optional()
    .describe(
      "Replace RGB document swatches only. Use draw remap to change cel pixels simultaneously.",
    ),
  layerOps: z
    .array(layerOp)
    .max(64)
    .optional()
    .describe(
      "Sequential layer operations after layers. Resolve paths after each step. Duplicate accepts ordinary RGB image layers.",
    ),
  draw: z
    .array(draw)
    .max(256)
    .optional()
    .describe(
      "Sequential after patches. Literal RGBA overwrite. Brush is square, fill uses four neighbours, pattern repeats rows with colors.",
    ),
  output: id,
  guard: z
    .strictObject({
      region: z
        .strictObject({
          x: z.int().nonnegative(),
          y: z.int().nonnegative(),
          width: index,
          height: index,
        })
        .optional(),
      frames: z.array(index).min(1).optional(),
      maxPixels: z.int().nonnegative().optional(),
    })
    .optional()
    .describe(
      "Pixel-only plan. Limit final changed cel pixels across layers including hidden ones. No timing, layer, tag or frame additions.",
    ),
  layers: z
    .array(name)
    .max(64)
    .optional()
    .describe("Append layers in bottom-to-top order"),
  append: z
    .int()
    .min(0)
    .max(255)
    .optional()
    .describe("Number of extra blank frames"),
  timing: z
    .array(z.strictObject({ frame: index, ms: z.int().min(1).max(65535) }))
    .optional(),
  tags: z.array(z.strictObject({ first: index, last: index, name })).optional(),
  colors: z
    .record(
      z.string().regex(/^[!-~]$/),
      z.string().regex(/^#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?$/),
    )
    .default({}),
  patches: z
    .array(
      z.strictObject({
        layer,
        frame: index,
        x: z.int().nonnegative(),
        y: z.int().nonnegative(),
        rows: z.array(z.string().regex(/^[ -~]+$/)).min(1),
      }),
    )
    .optional(),
};

export const catalog = new Map<
  string,
  { description: string; schema: z.ZodObject }
>();
function define(key: string, description: string, shape: z.ZodRawShape) {
  catalog.set(key, { description, schema: z.strictObject(shape) });
}
const guide =
  " RGB. Coordinates start at 0. Layer indices (bottom up, use an array for nested paths) and frames start at 1. Map row characters to #RRGGBB or #RRGGBBAA in colors. Dot skips, underscore erases. Output must be new.";
define("create", "Create a sprite with one base layer and one frame." + guide, {
  width: index,
  height: index,
  base: name.default("Base"),
  ...edits,
});
const { output, ...changes } = edits;
define(
  "review",
  "Preview drawing and layer edits without saving. Returns before/after for the selected existing frame, visible pixel count and bounds, and a reviewId for edit. Also reports composite differences for all patched, timed and appended frames, and per-cel pixel changes." +
    guide.replace(" Output must be new.", ""),
  { source: id, ...changes, frame: index.default(1) },
);
define(
  "edit",
  "Apply layerOps, patches then draw to a copy. Retains existing cel objects. Shared images and locked layers are rejected." +
    guide,
  {
    source: id,
    ...edits,
    frame: index.default(1),
    reviewId: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional()
      .describe(
        "From review. Repeat the same plan and frame to check the source and inputs.",
      ),
  },
);
define(
  "inspect",
  "Read dimensions, layer paths, frame durations and tags. details adds per-cel bounds and shared image groups.",
  { source: id, details: z.boolean().default(false) },
);
define(
  "render",
  "Preview a frame or all frames as a sheet. Optionally save a new PNG.",
  {
    source: id,
    frame: index.default(1),
    sheet: z.boolean().default(false),
    columns: index.default(4),
    scale: z.int().min(1).max(32).default(1),
    exportAs: id.optional(),
  },
);

define("status", "Probe real Aseprite and Lua API version in batch mode.", {});
define(
  "read_pixels",
  "Return exact #RRGGBBAA rows from RGB composite or raw layer. Max 4096 pixels. Coordinates start at zero.",
  {
    source: id,
    frame: index.default(1),
    layer: layer.optional(),
    ...point.shape,
    width: index,
    height: index,
  },
);

const region = z.strictObject({ ...point.shape, width: index, height: index });
const scope = {
  source: id,
  frame: index.default(1),
  layer: layer.optional(),
  region: region.optional(),
};
const analysis = {
  ...scope,
  allowed: z
    .array(hex)
    .max(256)
    .optional()
    .describe(
      "Exact RGBA allowlist. Defaults to document palette. Transparent pixels excluded.",
    ),
  limit: z.int().min(1).max(128).default(32),
  connectivity: z.union([z.literal(4), z.literal(8)]).default(8),
  compact: z
    .boolean()
    .default(false)
    .describe(
      "Return literal rows + legend, <=4096 pixels, <=62 visible colors.",
    ),
};
define(
  "analyze",
  "RGB histogram, document palette, off-palette, partial alpha, isolated foreground, components, mirror and edge mismatch counts. Optional layer selects raw pixels.",
  analysis,
);
define(
  "inspect_region",
  "Zoom RGB region with one-pixel grid. Coordinates are canvas pixels. Returns PNG and compact colors.",
  { ...scope, region, scale: z.int().min(3).max(32).default(12) },
);
define(
  "compare_images",
  "Compare equal-size RGB sprites. Shows before, after and highlighted differences. Samples refer to after. Same frame, layer and crop for both.",
  { ...scope, other: id, limit: z.int().min(1).max(128).default(32) },
);

const session = z.string().min(1).max(80);
const active = {
  session,
  id: z.int().positive(),
  revision: z.int().nonnegative(),
  frame: index,
  layer: z.array(index).min(1).max(32),
};
define(
  "live_status",
  "Read GUI state. Use recover=true to reclaim an expired lock from a dead local server. Refresh session and target after reconnect. Never replay edits.",
  { recover: z.boolean().optional() },
);
define("live_create", "Open a NEW unsaved RGB tab in the running editor.", {
  session,
  width: z.int().min(1).max(512),
  height: z.int().min(1).max(512),
  base: name.default("Studio"),
  palette: edits.palette,
});
define(
  "live_edit",
  "One undoable edit of the active cel. Match active layer and frame in each operation. Changes outside the current selection reject the whole edit.",
  {
    ...active,
    patches: edits.patches,
    colors: edits.colors,
    draw: edits.draw,
    maxPixels: z.int().min(0).max(262144),
  },
);
define(
  "live_analyze",
  "Return PNG and analysis of the active frame, including unsaved edits. Set raw for the active layer only.",
  {
    ...active,
    raw: z.boolean().default(false),
    allowed: analysis.allowed,
    compact: analysis.compact,
    limit: analysis.limit,
    connectivity: analysis.connectivity,
  },
);
define(
  "live_history",
  "Undo or redo the latest Studio transaction only. Refresh live_status before use.",
  { ...active, action: z.enum(["undo", "redo"]) },
);

const span = { first: index, last: index };
const timelineOp = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("append"), count: z.int().min(1).max(128) }),
  z.strictObject({ type: z.literal("duplicate"), frame: index }),
  z.strictObject({ type: z.literal("delete"), frame: index }),
  z.strictObject({ type: z.literal("move"), frame: index, to: index }),
  z.strictObject({
    type: z.literal("duration"),
    frame: index,
    ms: z.int().min(1).max(65535),
  }),
  z.strictObject({
    type: z.literal("tag"),
    name,
    ...span,
    direction: z
      .enum(["forward", "reverse", "pingpong", "backpong"])
      .default("forward"),
  }),
  z.strictObject({ type: z.literal("untag"), name }),
  z.strictObject({ type: z.literal("link"), layer, ...span }),
  z.strictObject({ type: z.literal("unlink"), layer, ...span }),
  z.strictObject({
    type: z.literal("patch"),
    ...edits.patches.unwrap().element.shape,
  }),
]);
define(
  "live_timeline",
  "Apply ordered frame, tag, layer and cel changes as one transaction. Clear selection first. Layer ops run first. maxPixels bounds patch writes only.",
  {
    ...active,
    layerOps: edits.layerOps,
    operations: z.array(timelineOp).min(1).max(512),
    colors: edits.colors,
    maxPixels: z.int().min(0).max(16777216),
    focus: index.optional(),
  },
);
const clip = {
  expectedMs: z
    .int()
    .min(1)
    .max(65535)
    .optional()
    .describe("Check for timing differences from this explicit cadence"),
  tag: name.optional(),
  track: layer
    .optional()
    .describe("Optional single raw layer; default is the composite"),
  columns: z.int().min(1).max(16).default(4),
  onion: index.optional().describe("Absolute frame number"),
  ground: coord.optional().describe("Expected lowest opaque row"),
  gifScale: z
    .int()
    .min(1)
    .max(16)
    .optional()
    .describe(
      "Include looping GIF; binary alpha and up to 255 visible colors per frame",
    ),
};
define(
  "live_motion",
  "Inspect unsaved animation, loop deltas, contacts, centroids, sheet and optional onion image and GIF.",
  { ...active, ...clip },
);
define(
  "motion",
  "Analyze saved animation using the same metrics as live_motion.",
  { source: id, ...clip },
);

const art = z
  .array(z.string().regex(/^[!-~]{1,128}$/))
  .min(1)
  .max(128);
const tiles = z
  .array(
    z.strictObject({ id: index.optional(), kind: name.optional(), rows: art }),
  )
  .max(256);
const gridRows = z
  .array(z.array(z.int().min(0).max(4096)).min(1).max(128))
  .min(1)
  .max(128);
const tileRequest = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("create"),
    name,
    size: z.int().min(4).max(64),
    index: index.optional(),
    tiles: tiles.min(1),
    rows: gridRows,
    ...span,
  }),
  z.strictObject({
    action: z.literal("paint"),
    index,
    rows: gridRows,
    ...span,
  }),
  z.strictObject({ action: z.literal("tiles"), index, tiles: tiles.min(1) }),
]);
define(
  "live_tiles",
  "Native square tilemaps. Zero is empty, positive IDs start at 1. Paint replaces complete grids. Explicit tile IDs update all references.",
  { ...active, colors: edits.colors, request: tileRequest },
);
define(
  "live_actor",
  "Place reusable RGBA poses at top-left pixel positions on one root image layer. Pose and frame start at 1.",
  {
    ...active,
    index,
    colors: edits.colors,
    poses: z.array(art).min(1).max(64),
    steps: z
      .array(z.strictObject({ frame: index, pose: index, ...point.shape }))
      .min(1)
      .max(512),
    replace: z.boolean().default(false),
  },
);
const world = {
  terrain: index,
  sample: index.default(1),
  actor: index.optional(),
  anchor: point.optional(),
  allowed: z.array(index).max(4096).default([]),
};
define(
  "live_map",
  "Inspect native maps and check actor anchor against allowed terrain IDs each frame.",
  { ...active, ...world },
);
define(
  "game_map",
  "Read a saved native map. Optional exportAs writes a new Tiled directory containing PNG atlases, TMJ and route JSON.",
  {
    source: id,
    ...world,
    exportAs: id.optional(),
    gifScale: z
      .int()
      .min(1)
      .max(6)
      .optional()
      .describe("Export scene.gif with actor and exportAs"),
  },
);
