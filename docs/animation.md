# Animation tools · 0.6

Use the matching Studio Live 0.9 extension for timeline editing. A saved file can be analyzed without the extension. The sample contains an original fox courier on four 48×48 layers. [Idle](../examples/Idle.gif) uses frames 1–6 and [Walk](../examples/Walk.gif) uses 7–14.

## Creating a timeline

Start with live_status. Pass session to live_create or use the active sprite. Supply the current session, id, revision, frame and layer from the response to live_timeline. Clear the canvas selection first. Optional layerOps run first using the same [layer operations](operations.md) as batch edits. Operations run in order against the resulting frame numbers and layer paths. All frame numbers are one-based. Use focus to select a frame after a successful edit. The following fields illustrate an edit on a new one-frame document. Merge in the current target fields before calling.

```json
{
  "maxPixels": 5,
  "colors": {"y":"#FFBB55"},
  "operations": [
    {"type":"append","count":1},
    {"type":"patch","frame":2,"layer":1,"x":1,"y":1,"rows":[".y.","yyy",".y."]},
    {"type":"duration","frame":2,"ms":150},
    {"type":"tag","name":"Blink","first":1,"last":2,"direction":"forward"}
  ]
}
```

| Operation | Behavior |
|---|---|
| append | Add count blank frames. At most 128 per operation and 512 total after addition. |
| duplicate | Duplicate frame with Sprite:newFrame. |
| delete | Delete frame including its cels. Cannot delete the last frame. |
| move | Move frame content and duration to the final index to. Keep tag slots fixed. Ordinary editable layers only. |
| duration | Set frame to ms milliseconds. |
| tag, untag | Create or update by unique name and first/last, or remove by name. Directions are forward, reverse, pingpong and backpong. |
| link, unlink | Use a contiguous first/last range on layer. Keep the timeline panel open. Use identical cels for linking. Linking shares data, so check any additional metadata first. Range selection changes. |
| patch | Apply rows with colors to a single layer and frame. Use underscore to clear. Shared cels must be unlinked first. The cel image can grow to canvas size. |

maxPixels bounds the sum of changed pixels across patch steps only. It does not bound layer deletion, frame edits, linking or timing. Review the plan before sending. Aseprite groups operations with app.transaction. Use Edit → Undo for a timeline transaction. live_history is reserved for live_edit. Refresh live_status after failures because rollback can invalidate a revision. Avoid edits during playback.

## Analyzing frames

Pass the following to motion with the sample copied into ASEPRITE_STUDIO_DIR. For live_motion replace source with live target fields. Omit track for visible composites. track indexes a raw layer without blend, opacity or visibility. This isolates boot contacts from the shadow below the feet.

```json
{"source":"Pip-Courier","tag":"Walk","track":3,"ground":42,"expectedMs":100,"columns":4,"onion":10,"gifScale":6}
```

The first image is a contact sheet in timeline order. The optional onion image shows the current frame over previous-only pink, next-only cyan and shared purple silhouettes. The optional GIF loops in the tag direction. A ping-pong cycle visits each end once. Tag repeat counts, nested tag playback and editor speed overrides are not simulated. PNGs and GIFs return as MCP image content. The agent decides where to save them.

- metrics reports duration, visible area, inclusive pixel bounds, unweighted center and optional lowest visible row minus ground. Negative means above the expected row.
- transitions includes the last-to-first pair, changed RGBA pixels and centroid motion in pixels. largestStep is the largest centroid displacement. This is a diagnostic, not a quality score.
- findings lists empty frames, exact holds, nonzero ground offsets and timing differences from expectedMs. Ground contact does not track individual feet or prove absence of sliding. Intentional jumps and pauses can trigger findings.
- One RGB clip up to 128 frames and 524288 source pixels total. GIF accepts binary alpha and up to 255 visible colors per frame. GIF delays use 10 ms units. Reduce scale if the expanded animation exceeds 32 million pixels.

## Verification

With Aseprite idle, run npm run test:animation from a built checkout. This creates two disposable tabs without saving them. Set ANIMATION_REPORT to an empty existing directory for image and JSON evidence. The test deliberately lifts the boots 2 px on frame 10 and extends frame 12 to 240 ms. It checks the findings, regenerates the affected boots from the procedural pose, repairs the duration and checks Idle again. To compare a saved Pip-Courier.aseprite with the active version, set ASEPRITE_STUDIO_DIR to the file's directory and run npm run test:roundtrip.

Official references include [Sprite](https://github.com/aseprite/api/blob/main/api/sprite.md), [Frame](https://github.com/aseprite/api/blob/main/api/frame.md), [Tag](https://github.com/aseprite/api/blob/main/api/tag.md), [Cel](https://github.com/aseprite/api/blob/main/api/cel.md), [Range](https://github.com/aseprite/api/blob/main/api/range.md) and [App](https://github.com/aseprite/api/blob/main/api/app.md).
