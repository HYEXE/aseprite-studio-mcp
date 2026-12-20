import { pose, colors } from "../examples/fox.mjs";
const icon = [
  "................",
  "................",
  "................",
  "....aa....aa....",
  "...abba..abba...",
  "..abbbbaabbbba..",
  "..abccbbbbbbba..",
  "..abcbbbbbbbba..",
  "...abbbbbbbba...",
  "....abbbbbba....",
  ".....abbbba.....",
  "......abba......",
  ".......aa.......",
  "................",
  "................",
  "................",
];
const legend = { a: "#382741", b: "#E95F72", c: "#FFF0BC" };
const pip = pose(7);
const rows = pip[0].map((line, y) =>
  [...line]
    .map(
      (_, x) =>
        pip
          .map((part) => part[y][x])
          .reverse()
          .find((c) => c !== "_") ?? ".",
    )
    .join(""),
);
export const tasks = {
  icon: { frames: [icon], legend, ms: [100] },
  blink: {
    frames: [icon, icon.map((r) => r.replaceAll("b", "c"))],
    legend,
    ms: [100, 180],
  },
  pulse: {
    frames: [
      icon,
      icon.map((r) => r.replaceAll("c", "b").replaceAll("b", "c")),
    ],
    legend,
    ms: [100, 1001],
  },
  pip: {
    frames: [rows],
    legend: Object.fromEntries(
      Object.entries(colors).filter(([k]) => rows.join("").includes(k)),
    ),
    ms: [100],
  },
};
export function pixels(rows, legend) {
  return rows.flatMap((row, y) =>
    [...row].flatMap((v, x) => (legend[v] ? [{ x, y, color: legend[v] }] : [])),
  );
}
export function calls(id, task, output, dir) {
  const { frames, legend, ms } = task;
  const file = output + ".aseprite",
    path = dir + "/" + file,
    width = frames[0][0].length,
    height = frames[0].length;
  const size = { width, height },
    anim = frames.length > 1;
  const result = [],
    add = (name, args) => result.push({ name, arguments: args });
  if (id === "base" || id === "studio") {
    add("create", {
      output,
      ...size,
      colors: legend,
      ...(anim ? { append: 1, timing: [{ frame: 2, ms: ms[1] }] } : {}),
      patches: frames.map((rows, i) => ({
        frame: i + 1,
        layer: 1,
        x: 0,
        y: 0,
        rows,
      })),
    });
  } else if (id === "lean") {
    add("pixel_art", {
      output,
      colors: legend,
      frames,
      ...(anim ? { ms } : {}),
    });
  } else if (id === "C0wRat") {
    const ops = [{ op: "create_sprite", args: size }];
    frames.forEach((rows, i) => {
      if (i) ops.push({ op: "add_frame", args: { durationMs: ms[i] } });
      ops.push({ op: "draw_pixels", args: { rows, legend, frame: i + 1 } });
    });
    add("batch", { file, ops });
  } else if (id === "mattt" || id === "matttRaw") {
    const pal = Object.entries(legend)
      .map(([k, v]) => k + "=0xFF" + v.slice(5) + v.slice(3, 5) + v.slice(1, 3))
      .join(",");
    const script =
      "local s=Sprite(" +
      width +
      "," +
      height +
      ") local p={" +
      pal +
      "} local a=" +
      JSON.stringify(frames.map((f) => f.join("")))
        .replace("[", "{")
        .replace("]", "}") +
      " for i,r in ipairs(a) do if i>1 then s:newEmptyFrame() end s.frames[i].duration=(({" +
      ms +
      '})[i]+0.5)/1000 local m=Image(s.spec) for j=1,#r do local v=p[r:sub(j,j)] if v then m:drawPixel((j-1)%s.width,(j-1)//s.width,v) end end s:newCel(s.layers[1],i,m) end s:saveAs(app.fs.joinPath(app.params.aseprite_mcp_workspace,"' +
      file +
      '"))';
    add("execute_lua", {
      script: id === "matttRaw" ? script.replace("+0.5", "") : script,
    });
  } else if (id === "shin2344234") {
    add("new_sprite", {
      ...size,
      file,
      backend: "batch",
      ...(anim ? { frames: 2 } : {}),
    });
    frames.forEach((rows, i) =>
      add("draw_pixels", {
        sprite: file,
        rows,
        legend,
        frame: i + 1,
        backend: "batch",
      }),
    );
    if (anim)
      add("set_frame_duration", {
        sprite: file,
        frame: 2,
        durationMs: ms[1],
        backend: "batch",
      });
  } else if (id === "letsagents") {
    add("create_canvas", { ...size, filename: path });
    frames.forEach((rows, i) => {
      if (i) {
        add("add_frame", { filename: path, empty: true });
        add("set_frame_duration", {
          filename: path,
          frame: i + 1,
          duration: ms[i] / 1000,
        });
      }
      add("draw_pixels", {
        filename: path,
        frame_index: i + 1,
        pixels: pixels(rows, legend),
      });
    });
  } else if (id === "jcscocca") {
    add("create_canvas", { path, ...size });
    frames.forEach((rows, i) => {
      if (i) add("add_frame", { path, duration_ms: ms[i], mode: "empty" });
      add("draw_pixels", { path, frame: i + 1, pixels: pixels(rows, legend) });
    });
  } else if (id === "youmucz") {
    const operations = [
      { type: "create_canvas", params: { ...size, filename: path } },
    ];
    frames.forEach((rows, i) => {
      if (i)
        operations.push({ type: "add_frame", params: { duration_ms: ms[i] } });
      operations.push({
        type: "draw_pixels",
        params: {
          layer_name: "Layer 1",
          frame_number: i + 1,
          pixels: pixels(rows, legend),
        },
      });
    });
    add("batch_operations", { sprite_path: "", operations });
  } else if (id === "giangdvdotdev") {
    add("create_sprite", size);
    frames.forEach((rows, i) => {
      if (i) {
        add("add_frame", { duplicate: false });
        add("set_frame_duration", { frame: i + 1, duration: ms[i] });
      }
      add("draw_pixels_batch", {
        pixels: pixels(rows, legend)
          .map((p) => [p.x, p.y, p.color.slice(1)].join(","))
          .join(";"),
      });
    });
    add("save_sprite", { path });
  } else throw Error(id);
  return result;
}
