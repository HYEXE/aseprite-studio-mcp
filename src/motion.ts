import codec from "gifenc";
import { preview } from "./preview.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

type Frame = { number: number; ms: number; pixels: Buffer };
type Clip = {
  width: number;
  height: number;
  clip: { direction: string; name?: string };
  frames: { number: number; ms: number; rgba: string }[];
};
type Params = {
  expectedMs?: number;
  columns?: number;
  onion?: number;
  gifScale?: number;
  ground?: number;
};
export function gif(seq: Frame[], w: number, h: number, k: number) {
  if (w * h * k * k * seq.length > 32000000) throw Error("Reduce GIF scale");
  const enc = codec.GIFEncoder();
  for (const f of seq) {
    const palette = [[0, 0, 0]];
    const lookup = new Map<number, number>();
    const data = new Uint8Array(w * h * k * k);
    for (let i = 0; i < w * h; i++) {
      const color = f.pixels.readUInt32BE(i * 4);
      if (!(color & 255)) continue;
      if ((color & 255) !== 255) throw Error("GIF requires binary alpha");
      let id = lookup.get(color);
      if (id === undefined) {
        id = palette.length;
        if (id > 255) throw Error("Too many colors for GIF");
        palette.push([color >>> 24, (color >>> 16) & 255, (color >>> 8) & 255]);
        lookup.set(color, id);
      }
      const offset = Math.floor(i / w) * w * k * k + (i % w) * k;
      for (let y = 0; y < k; y++)
        data.fill(id, offset + y * w * k, offset + y * w * k + k);
    }
    if (palette.length === 1) palette.push([0, 0, 0]);
    enc.writeFrame(data, w * k, h * k, {
      palette,
      transparent: true,
      transparentIndex: 0,
      dispose: 2,
      delay: Math.max(10, f.ms),
      repeat: 0,
    });
  }
  enc.finish();
  return Buffer.from(enc.bytes());
}
function measure(f: Frame, w: number, h: number, ground?: number) {
  let minX = w,
    maxX = -1,
    minY = h,
    maxY = -1,
    sx = 0,
    sy = 0,
    area = 0;
  for (let i = 0; i < w * h; i++) {
    if (!f.pixels[4 * i + 3]) continue;
    const x = i % w,
      y = Math.floor(i / w);
    minX = Math.min(x, minX);
    minY = Math.min(y, minY);
    maxX = Math.max(x, maxX);
    maxY = Math.max(y, maxY);
    sx += x;
    sy += y;
    area++;
  }
  return {
    frame: f.number,
    ms: f.ms,
    area,
    bounds: area ? { minX, maxX, minY, maxY } : null,
    center: area ? { x: sx / area, y: sy / area } : null,
    groundOffset: area && ground !== undefined ? maxY - ground : null,
  };
}
export function motion(
  data: Clip,
  args: Params,
  content: CallToolResult["content"],
) {
  const { width: w, height: h, clip } = data;
  const frames = data.frames.map(({ number, ms, rgba }) => ({
    number,
    ms,
    pixels: Buffer.from(rgba, "hex"),
  }));
  if (!frames.length || frames.some((f) => f.pixels.length !== w * h * 4))
    throw Error("Invalid timeline pixels");
  const cols = Math.min(args.columns ?? 4, frames.length),
    rows = Math.ceil(frames.length / cols);
  const sheet = Buffer.alloc(cols * rows * w * h * 4);
  frames.forEach((f, i) => {
    for (let y = 0; y < h; y++)
      f.pixels.copy(
        sheet,
        ((Math.floor(i / cols) * h + y) * cols + (i % cols)) * w * 4,
        y * w * 4,
        (y + 1) * w * 4,
      );
  });
  function image(bytes: Buffer, mimeType = "image/png") {
    content.push({ type: "image", mimeType, data: bytes.toString("base64") });
  }
  image(preview(sheet, w * cols, h * rows));
  const seq = [...frames];
  if (clip.direction === "reverse" || clip.direction === "backpong")
    seq.reverse();
  if (clip.direction === "pingpong" || clip.direction === "backpong")
    seq.push(...seq.slice(1, -1).reverse());
  const metrics = frames.map((f) => measure(f, w, h, args.ground));
  const byFrame = new Map(metrics.map((m) => [m.frame, m]));
  const transitions = seq.map((a, i) => {
    const b = seq[(i + 1) % seq.length];
    let changed = 0;
    for (let j = 0; j < a.pixels.length; j += 4)
      if (a.pixels.readUInt32BE(j) !== b.pixels.readUInt32BE(j)) changed++;
    const u = byFrame.get(a.number)?.center,
      v = byFrame.get(b.number)?.center;
    return {
      from: a.number,
      to: b.number,
      changed,
      dx: u && v ? v.x - u.x : null,
      dy: u && v ? v.y - u.y : null,
    };
  });
  if (args.onion) {
    const at = seq.findIndex((f) => f.number === args.onion);
    if (at < 0) throw Error("Onion frame outside clip");
    const current = seq[at].pixels,
      prev = seq[(at + seq.length - 1) % seq.length].pixels,
      next = seq[(at + 1) % seq.length].pixels;
    const img = Buffer.from(current);
    for (let i = 0; i < img.length; i += 4)
      if (!current[i + 3]) {
        if (prev[i + 3]) img.writeUInt32BE(0xff567fa0, i);
        if (next[i + 3])
          img.writeUInt32BE(prev[i + 3] ? 0xc58dffa0 : 0x28ceffa0, i);
      }
    image(preview(img, w, h));
  }
  if (args.gifScale) image(gif(seq, w, h, args.gifScale), "image/gif");
  const findings = {
    empty: metrics.filter((m) => !m.area).map((m) => m.frame),
    ground: metrics
      .filter((m) => m.groundOffset !== null && m.groundOffset !== 0)
      .map((m) => m.frame),
    timing: metrics
      .filter((m) => args.expectedMs !== undefined && m.ms !== args.expectedMs)
      .map((m) => m.frame),
    holds: transitions
      .filter((t) => t.changed === 0 && t.from !== t.to)
      .map((t) => t.from),
  };
  const jump = (t: (typeof transitions)[number]) =>
    Math.hypot(t.dx ?? 0, t.dy ?? 0);
  const largestStep = transitions.reduce((a, b) =>
    jump(a) >= jump(b) ? a : b,
  );
  return {
    width: w,
    height: h,
    clip,
    metrics,
    transitions,
    findings,
    largestStep,
    loopMs: seq.reduce((n, f) => n + f.ms, 0),
    playback: seq.map((f) => f.number),
  };
}
