# Aseprite Studio Live 0.9

Install the .aseprite-extension archive under Preferences → Extensions and restart the editor. For source builds run npm ci --ignore-scripts and npm run build. The build produces dist/studio-live.aseprite-extension with its manifest, Lua and license. The npm package also includes dist/extension. Do not install two copies. The extension starts with the editor. The Studio Live toggle in File → Scripts pauses polling. Disable the extension in Preferences to keep it off after restart.

Call live_status first. Only the specific read and write prompts for studio-live/request.json and studio-live/response.json are needed. Remembering each specific prompt avoids repeated interruptions. Full trust is unnecessary. The first request may expire while answering dialogs. Inspect state before retrying.

| Tool | Inputs and effects |
|---|---|
| live_status | Empty object. Lists sprite titles and IDs, UI and API version, session and active document metadata. unsaved identifies a tab without a filesystem path, not a dirty flag. |
| live_create | session, width and height up to 512, optional base and palette. Opens a new unsaved RGB tab. |
| live_analyze | session plus active id, revision, frame and layer path. Returns a PNG, palette analysis and optional compact grid. raw=true reads the current layer. |
| live_edit | Same target plus maxPixels, colors, patches and/or draw from the [operation guide](operations.md). Each operation must name the active frame and layer. Uses working images before a single app.transaction. No changes outside a nonempty selection. |
| live_timeline, live_motion | [Animation operations](animation.md) and tag diagnostics. |
| live_history | Same target plus action undo or redo. One latest Studio edit only, invalidated by observed document changes. |

Always copy the latest target values from a response. The outer layer is an array. A stale target or changed session fails. Existing live documents must be RGB, at most 262144 canvas pixels. Avoid concurrent manual edits, pending tool gestures or modal dialogs. The extension checks the active cel at dispatch and listens to change events. It cannot guarantee detection of every transient UI state. It will not open arbitrary files, execute supplied Lua, save, close tabs or switch to a different tab on demand.

## Local transport

The GUI checks a private studio-live directory under app.fs.userConfigPath every 120 ms at rest, switching to 25 ms for a short burst after a request. A targeted operation is ignored by nonmatching sessions. Initial discovery still uses one shared mailbox. Override ASEPRITE_CONFIG_DIR on the Node side for nonstandard installations. Only run one GUI instance per config directory. Multiple clients use an exclusive pending file. A competing request returns busy. Requests carry a unique key and a 12 second dispatch deadline. A timeout does not prove an edit failed. Recheck live_status and live_analyze before deciding whether to retry. No automatic replay. A new server can query the same running editor. A restarted editor requires a fresh session. After an unclean shutdown remove a stale pending file only when no client is active.

## Reproduce

With an idle editor run npm run test:live. The test creates a dedicated new tab. It draws the potion fixture, rejects stale and over-budget requests, uses a symmetry rule to repair four pixels, then compares whole compact grids after undo and redo. It leaves the demo open. LIVE_REPORT can specify a fresh JSON path. LIVE_IMAGES can specify an empty existing directory for four PNGs. Never run this GUI test unattended on live user work.

Official references: [Extensions](https://www.aseprite.org/docs/extensions/), [Plugin](https://github.com/aseprite/api/blob/main/api/plugin.md), [Timer](https://github.com/aseprite/api/blob/main/api/timer.md), [App](https://github.com/aseprite/api/blob/main/api/app.md), [Sprite](https://github.com/aseprite/api/blob/main/api/sprite.md), [Selection](https://github.com/aseprite/api/blob/main/api/selection.md).

See [Maps](maps.md) for native tilemaps and game exports.
