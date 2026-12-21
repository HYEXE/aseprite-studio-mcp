const $ = (s) => document.querySelector(s);
const languages = document.querySelectorAll(".languages button");
const clients = document.querySelectorAll("[data-client]");
const strings = [...document.querySelectorAll("[data-ko]")].map((el) => [
  el,
  el.textContent,
]);
const url = new URL(location.href);
let ko = url.searchParams.get("lang") === "ko";
let client = "codex";
let feedback;
const tr = (en, kr) => (ko ? kr : en);
const label = (el, text) => {
  el.title = text;
  el.setAttribute("aria-label", text);
};
function chooseClient(key) {
  client = key;
  for (const b of clients)
    b.setAttribute("aria-pressed", b.dataset.client === client);
  const project = ["cursor", "antigravity"].includes(client);
  $("#register").textContent =
    "install --client " + client + (project ? " --project" : "");
  $("#instructions").textContent = project
    ? tr(
        "Run the commands in your project folder. Review and enable the server in your client.",
        "프로젝트 폴더에서 명령을 실행하고 클라이언트에서 서버를 확인해 활성화하세요.",
      )
    : tr(
        "Choose your agent and run the commands in a terminal.",
        "에이전트를 선택하고 터미널에서 명령을 실행하세요.",
      );
  $("#notice").textContent = "";
}
for (const b of clients) b.onclick = () => chooseClient(b.dataset.client);
$("#copy").onclick = async () => {
  const commands = [...document.querySelectorAll("code")]
    .map((el) => el.textContent.trim().replace(/\s+/g, " "))
    .join("\n");
  clearTimeout(feedback);
  try {
    await navigator.clipboard.writeText(commands);
    $("#notice").textContent = tr("Copied!", "복사 완료");
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("#commands"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $("#notice").textContent = tr(
      "Selected. Copy manually.",
      "선택한 명령을 직접 복사하세요.",
    );
  }
  feedback = setTimeout(() => ($("#notice").textContent = ""), 2400);
};

const play = $("#play"),
  grid = $("#grid"),
  slider = $("#frame"),
  canvas = $("canvas");
let playing = false;
function buttons() {
  label(play, playing ? tr("Pause", "일시 정지") : tr("Play", "재생"));
  play
    .querySelector("path")
    .setAttribute(
      "d",
      playing ? "M4 3h6v18H4zM14 3h6v18h-6z" : "M6 3v18l15-9z",
    );
  label(grid, tr("Path grid", "이동 가능 영역"));
}
function language() {
  document.documentElement.lang = ko ? "ko" : "en";
  document.title =
    "Aseprite Studio MCP — " +
    tr("Pixel art with your AI agent", "AI와 함께 그리는 픽셀 아트");
  for (const [el, en] of strings) el.textContent = ko ? el.dataset.ko : en;
  for (const b of languages)
    b.setAttribute("aria-pressed", b.lang === document.documentElement.lang);
  $("#docs").href =
    "https://github.com/HYEXE/aseprite-studio-mcp" +
    tr("#readme", "/blob/main/README.ko.md");
  label($("#copy"), tr("Copy commands", "명령 복사"));
  label(slider, tr("Frame", "프레임"));
  label(
    canvas,
    tr(
      "Pip the fox walks along the stone road in Orchard Village",
      "여우 배달부 Pip이 과수원 마을 돌길을 걷습니다",
    ),
  );
  chooseClient(client);
  buttons();
}
for (const b of languages)
  b.onclick = () => {
    ko = b.lang === "ko";
    const current = new URL(location.href);
    current.searchParams.set("lang", b.lang);
    history.replaceState(null, "", current);
    language();
  };
language();

async function sprite(file) {
  const image = new Image();
  image.src = "./village/" + file;
  await image.decode();
  return image;
}
async function player() {
  const response = await fetch("./village/route.json");
  if (!response.ok) throw Error("Missing route");
  const { route, sprites, navigation, width, size } = await response.json();
  const [actor, terrain, scenery, map] = await Promise.all([
    sprite("actor.png"),
    sprite("tiles-1.png"),
    sprite("tiles-2.png"),
    fetch("./village/map.tmj").then((r) => r.json()),
  ]);
  const background = document.createElement("canvas");
  background.width = canvas.width;
  background.height = canvas.height;
  const tiles = background.getContext("2d");
  for (const layer of map.layers) {
    if (!layer.visible) continue;
    layer.data.forEach((gid, i) => {
      if (!gid) return;
      const z = map.tilesets.findIndex(
        (t) => gid >= t.firstgid && gid < t.firstgid + t.tilecount,
      );
      const t = map.tilesets[z],
        id = gid - t.firstgid;
      tiles.drawImage(
        [terrain, scenery][z],
        (id % t.columns) * size,
        Math.floor(id / t.columns) * size,
        size,
        size,
        (i % width) * size,
        Math.floor(i / width) * size,
        size,
        size,
      );
    });
  }
  const ctx = canvas.getContext("2d");
  let frame = Number(slider.value) - 1,
    elapsed = 0,
    previous = 0,
    animation;
  slider.max = route.length;
  function draw() {
    const f = route[frame],
      p = sprites.rects[f.pose - 1];
    ctx.drawImage(background, 0, 0);
    const show = grid.getAttribute("aria-pressed") === "true";
    if (show)
      navigation.walkable.forEach((ok, i) => {
        const x = (i % width) * size,
          y = Math.floor(i / width) * size;
        ctx.fillStyle = ok ? "#38ffd963" : "#281d3577";
        ctx.fillRect(x, y, size, size);
        ctx.strokeStyle = "#ffffff70";
        ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
      });
    ctx.drawImage(
      actor,
      p.x,
      p.y,
      p.width,
      p.height,
      f.left,
      f.top,
      p.width,
      p.height,
    );
    if (show) {
      ctx.fillStyle = "#ec1456";
      ctx.fillRect(f.x - 1, f.y - 1, 3, 3);
    }
    slider.value = frame + 1;
    $("#counter").textContent =
      String(frame + 1).padStart(3, "0") + " / " + route.length;
  }
  function tick(now) {
    elapsed += Math.max(0, now - previous);
    previous = now;
    if (elapsed >= route[frame].ms) {
      do {
        elapsed -= route[frame].ms;
        frame = (frame + 1) % route.length;
      } while (elapsed >= route[frame].ms);
      draw();
    }
    animation = requestAnimationFrame(tick);
  }
  function toggle(on) {
    cancelAnimationFrame(animation);
    playing = on;
    previous = performance.now();
    if (on && !document.hidden) animation = requestAnimationFrame(tick);
    buttons();
  }
  play.onclick = () => toggle(!playing);
  grid.onclick = () => {
    grid.setAttribute(
      "aria-pressed",
      grid.getAttribute("aria-pressed") !== "true",
    );
    draw();
  };
  slider.oninput = () => {
    toggle(false);
    frame = Number(slider.value) - 1;
    elapsed = 0;
    draw();
  };
  document.addEventListener("visibilitychange", () => toggle(playing));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  motion.addEventListener("change", () => {
    if (motion.matches) toggle(false);
  });
  draw();
  toggle(!motion.matches);
  play.disabled = slider.disabled = grid.disabled = false;
}
player().catch(() => {
  $("#counter").textContent = tr("Preview only", "미리보기");
});
