import { gif } from "./motion.js";
import { mkdir, link, writeFile, rm, readFile, rmdir } from "node:fs/promises";
import { join } from "node:path";
type TileLayer = {
  index: number;
  count: number;
  data: number[];
  kinds: string[];
  name: string;
  visible: boolean;
};
export type World = {
  width: number;
  height: number;
  size: number;
  maps: TileLayer[];
  sprites?: { image: string };
  navigation?: { terrain: number; allowed: number[]; walkable: boolean[] };
  route: { ms: number }[];
  violations: number[];
};
export function navigation(world: World, terrain: number, allowed: number[]) {
  const layer = world.maps.find((m) => m.index === terrain);
  if (!layer) throw Error("Missing terrain layer");
  const accepted = new Set(allowed);
  if (allowed.some((n) => n < 1 || n > layer.count))
    throw Error("Unknown allowed terrain tile");
  world.navigation = {
    terrain,
    allowed,
    walkable: layer.data.map((n) => accepted.has(n)),
  };
  return world;
}
export function tiled(world: World) {
  const { width, height, size, maps } = world;
  let firstgid = 1;
  const tilesets = [];
  const layers = [];
  for (const m of maps) {
    const columns = Math.min(m.count, 16);
    if (
      !columns ||
      m.data.length !== width * height ||
      m.data.some((n) => !Number.isInteger(n) || n < 0 || n > m.count)
    )
      throw Error("Invalid tile grid");
    const filename = "tiles-" + m.index + ".png";
    tilesets.push({
      firstgid,
      name: m.name,
      columns,
      margin: 0,
      spacing: 0,
      image: filename,
      imagewidth: columns * size,
      imageheight: Math.ceil(m.count / columns) * size,
      tilewidth: size,
      tileheight: size,
      tilecount: m.count,
      tiles: m.kinds.map((kind, id) => ({
        id,
        properties: [
          { name: "kind", type: "string", value: kind },
          ...(world.navigation?.terrain === m.index
            ? [
                {
                  name: "walkable",
                  type: "bool",
                  value: world.navigation.allowed.includes(id + 1),
                },
              ]
            : []),
        ],
      })),
    });
    layers.push({
      id: layers.length + 1,
      type: "tilelayer",
      name: m.name,
      opacity: 1,
      visible: m.visible,
      x: 0,
      y: 0,
      width,
      height,
      data: m.data.map((id) => (id === 0 ? 0 : firstgid + id - 1)),
    });
    firstgid += m.count;
  }
  return {
    type: "map",
    version: "1.10",
    orientation: "orthogonal",
    renderorder: "right-down",
    infinite: false,
    nextlayerid: layers.length + 1,
    nextobjectid: 1,
    width,
    height,
    tilewidth: size,
    tileheight: size,
    layers,
    tilesets,
  };
}
export async function publishMap(
  world: World,
  tmp: string,
  folder: string,
  scale?: number,
) {
  const map = tiled(world);
  const extra: string[] = [];
  if (world.sprites) extra.push("actor.png");
  if (scale) {
    const raw = await readFile(join(tmp, "scene.rgba"));
    const w = world.width * world.size,
      h = world.height * world.size,
      len = w * h * 4;
    if (raw.length !== world.route.length * len)
      throw Error("Incomplete frame stream");
    const frames = world.route.map(({ ms }, i) => ({
      ms,
      number: i + 1,
      pixels: raw.subarray(i * len, (i + 1) * len),
    }));
    await writeFile(join(tmp, "scene.gif"), gif(frames, w, h, scale));
    extra.push("scene.gif");
  }
  await mkdir(folder);
  const created: string[] = [];
  try {
    for (const t of [...map.tilesets, ...extra.map((image) => ({ image }))]) {
      const path = join(folder, t.image);
      await link(join(tmp, t.image), path);
      created.push(path);
    }
    for (const [name, data] of [
      ["route.json", world],
      ["map.tmj", map],
    ] as const) {
      const path = join(folder, name);
      await writeFile(path, JSON.stringify(data, null, 2), { flag: "wx" });
      created.push(path);
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true })));
    await rmdir(folder).catch(() => undefined);
    throw error;
  }
  return folder;
}
