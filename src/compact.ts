import { z } from "zod";
import { run } from "./batch.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
export const pixelInput = z.strictObject({
  output: z.string().regex(/^[\p{L}\p{N}_-]{1,80}$/u),
  colors: z.record(
    z.string().regex(/^[!-~]$/),
    z.string().regex(/^#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?$/),
  ),
  frames: z
    .array(
      z
        .array(z.string().regex(/^[!-~]{1,4096}$/))
        .min(1)
        .max(4096),
    )
    .min(1)
    .max(256),
  ms: z.array(z.int().min(1).max(65535)).max(256).optional(),
});
export function expand(input: z.infer<typeof pixelInput>) {
  const { output, frames, ms, colors } = input;
  const width = frames[0][0].length,
    height = frames[0].length;
  if (ms && ms.length !== frames.length)
    throw Error("Provide one duration per frame");
  if (width * height * frames.length > 16777216)
    throw Error("Sprite too large");
  for (const rows of frames) {
    if (rows.length !== height || rows.some((r) => r.length !== width))
      throw Error("Frames must have equal rectangular dimensions");
    for (const row of rows)
      for (const key of row)
        if (key !== "." && key !== "_" && !Object.hasOwn(colors, key))
          throw Error("Missing color " + key);
  }
  return {
    output,
    colors,
    width,
    height,
    base: "Base",
    append: frames.length - 1,
    timing: ms?.map((v, i) => ({ frame: i + 1, ms: v })),
    patches: frames.map((rows, i) => ({
      layer: 1,
      frame: i + 1,
      x: 0,
      y: 0,
      rows,
    })),
  };
}
export async function pixelArt(
  input: z.infer<typeof pixelInput>,
): Promise<CallToolResult> {
  const result = await run("create", expand(input));
  const info = result.structuredContent!;
  const receipt = {
    output: input.output,
    verified: info.verified,
    frames: info.frames,
    changed: info.changedCelPixels,
    truncated: info.derivedPaletteTruncated,
  };
  return { content: [{ type: "text", text: JSON.stringify(receipt) }] };
}
