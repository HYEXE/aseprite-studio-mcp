export interface Raster {
  width: number;
  height: number;
  x: number;
  y: number;
  palette: string[];
}
export interface Options {
  allowed?: string[];
  limit?: number;
  connectivity?: 4 | 8;
  compact?: boolean;
}
const hex = (n: number) => "#" + n.toString(16).padStart(8, "0").toUpperCase();
const normalize = (s: string) => s.toUpperCase() + (s.length === 7 ? "FF" : "");
export function analyze(
  bytes: Buffer,
  raster: Raster,
  options: Options = {},
  other?: Buffer,
) {
  const { width: w, height: h, x, y, palette } = raster;
  const size = w * h;
  if (bytes.length !== 4 * size || (other && other.length !== bytes.length))
    throw Error("Invalid RGBA raster length");
  const limit = options.limit ?? 32;
  const allowed = new Set((options.allowed ?? palette).map(normalize));
  const colors = new Map<number, number>();
  const pixels = new Uint32Array(size);
  const samples = () => ({
    count: 0,
    samples: [] as { x: number; y: number; color: string }[],
  });
  const outside = samples(),
    partial = samples(),
    isolated = samples(),
    changes = samples();
  const point = (i: number) => ({ x: x + (i % w), y: y + Math.floor(i / w) });
  function hit(bucket: ReturnType<typeof samples>, i: number) {
    bucket.count++;
    if (bucket.samples.length < limit)
      bucket.samples.push({ ...point(i), color: hex(pixels[i]) });
  }
  let transparent = 0;
  for (let i = 0; i < size; i++) {
    const c = bytes.readUInt32BE(4 * i);
    pixels[i] = c;
    if (other && c !== other.readUInt32BE(4 * i)) hit(changes, i);
    if (!(c & 255)) {
      transparent++;
      continue;
    }
    colors.set(c, (colors.get(c) ?? 0) + 1);
    if ((c & 255) !== 255) hit(partial, i);
    if (!allowed.has(hex(c))) hit(outside, i);
  }
  const sorted = [...colors].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const histogram = sorted.slice(0, 256).map(([c, n]) => ({
    color: hex(c),
    count: n,
    share: n / (size - transparent),
  }));
  const used = new Set(sorted.map(([c]) => hex(c)));
  // Walk foreground components without recursion. A pixel's color is not a connectivity boundary.
  const seen = new Uint8Array(size),
    stack = new Int32Array(size);
  const components = [] as {
    area: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
  let count = 0;
  for (let start = 0; start < size; start++) {
    if (seen[start] || !(pixels[start] & 255)) continue;
    count++;
    let length = 1,
      area = 0,
      left = w,
      right = 0,
      top = h,
      bottom = 0;
    seen[start] = 1;
    stack[0] = start;
    while (length) {
      const i = stack[--length],
        u = i % w,
        v = Math.floor(i / w);
      area++;
      left = Math.min(left, u);
      right = Math.max(right, u);
      top = Math.min(top, v);
      bottom = Math.max(bottom, v);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (options.connectivity === 4 && dx && dy) continue;
          if (u + dx < 0 || u + dx >= w || v + dy < 0 || v + dy >= h) continue;
          const j = i + dy * w + dx;
          if (!seen[j] && pixels[j] & 255) {
            seen[j] = 1;
            stack[length++] = j;
          }
        }
    }
    if (area === 1) hit(isolated, start);
    if (components.length < limit)
      components.push({
        area,
        x: x + left,
        y: y + top,
        width: right - left + 1,
        height: bottom - top + 1,
      });
  }
  const symmetry = { leftRight: 0, topBottom: 0 },
    edges = { leftRight: 0, topBottom: 0 };
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const c = pixels[j * w + i];
      if (i < w - 1 - i && c !== pixels[j * w + w - 1 - i])
        symmetry.leftRight++;
      if (j < h - 1 - j && c !== pixels[(h - 1 - j) * w + i])
        symmetry.topBottom++;
      if (!i && c !== pixels[j * w + w - 1]) edges.leftRight++;
      if (!j && c !== pixels[(h - 1) * w + i]) edges.topBottom++;
    }
  const result = {
    ...raster,
    transparent,
    visible: size - transparent,
    unique: colors.size,
    histogram,
    histogramTruncated: colors.size > 256,
    unused: palette.filter((c) => !used.has(c)),
    outside,
    partial,
    isolated,
    clusters: { count, components },
    symmetry,
    edges,
  };
  if (other) return { ...result, changes };
  if (!options.compact) return result;
  if (size > 4096 || sorted.length > 62)
    throw Error("Compact grid needs <=4096 pixels and <=62 visible colors");
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const keys = new Map(sorted.map(([c], i) => [c, chars[i]]));
  const legend = Object.fromEntries(sorted.map(([c], i) => [chars[i], hex(c)]));
  const rows = Array.from({ length: h }, (_, j) =>
    Array.from(
      pixels.subarray(j * w, (j + 1) * w),
      (c) => keys.get(c) ?? "_",
    ).join(""),
  );
  return { ...result, grid: { rows, legend } };
}
