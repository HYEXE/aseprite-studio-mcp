import { crc32, deflateSync } from "node:zlib";

function word(n: number) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(name: string, payload: Buffer) {
  const body = Buffer.concat([Buffer.from(name, "ascii"), payload]);
  return Buffer.concat([word(payload.length), body, word(crc32(body))]);
}

// Encode a single RGBA frame directly from the live raster, with no disk export.
export function preview(raw: Buffer, w: number, h: number) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w * h > 1048576 ||
    raw.length !== 4 * w * h
  )
    throw Error("Invalid live frame");
  const scale = Math.max(1, Math.min(16, Math.floor(384 / Math.max(w, h))));
  const width = w * scale,
    height = h * scale;
  const stride = 4 * width + 1;
  const scan = Buffer.alloc(height * stride);
  for (let y = 0; y < h; y++) {
    const offset = y * scale * stride;
    for (let x = 0; x < w; x++) {
      const pixel = raw.readUInt32LE((y * w + x) * 4);
      for (let j = 0; j < scale; j++)
        scan.writeUInt32LE(pixel, offset + 1 + (x * scale + j) * 4);
    }
    for (let k = 1; k < scale; k++)
      scan.copy(scan, offset + k * stride, offset, offset + stride);
  }
  const header = Buffer.concat([
    word(width),
    word(height),
    Buffer.from([8, 6, 0, 0, 0]),
  ]);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(scan)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
