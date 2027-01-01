const $ = (s) => document.querySelector(s);
const languages = document.querySelectorAll(".languages button");
const clients = document.querySelectorAll("[data-client]");
const strings = [...document.querySelectorAll("[data-ko]")].map((el) => [
  el,
  el.textContent,
]);
const url = new URL(location.href);
let ko = (url.searchParams.get("lang") || navigator.language).startsWith("ko");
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
  const commands = [...document.querySelectorAll("#commands code")]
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
  label(
    $("#map"),
    tr("Orchard Village layers and route", "과수원 마을 레이어와 이동 경로"),
  );
  $("#sunset").alt = tr("Lighthouse at sunset", "노을 속 등대");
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

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v) => Math.min(1, Math.max(0, v));
const padded = (n) => String(n).padStart(3, "0");
const updates = [];
for (const b of languages)
  b.addEventListener("click", () => updates.forEach((fn) => fn()));
async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error("Cannot load " + path);
  return response.json();
}
async function sprite(path) {
  const image = new Image();
  image.src = path;
  await image.decode();
  return image;
}
function bindChoices(selector, select) {
  const choices = [...document.querySelectorAll(selector + " button")];
  choices.forEach((el, i) => (el.onclick = () => select(i)));
  return (active) =>
    choices.forEach((el, i) => el.setAttribute("aria-pressed", i === active));
}
// Only animate visible examples. Explicit controls take priority over scrolling.
function clock(element, advance) {
  let visible = false,
    enabled = false,
    last = 0,
    id;
  function tick(now) {
    if (last) advance(Math.min(now - last, 200));
    last = now;
    id = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(id);
    last = 0;
    if (visible && enabled && !document.hidden)
      id = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(element);
  document.addEventListener("visibilitychange", sync);
  return (on) => {
    enabled = on;
    sync();
  };
}
const sections = [];
function scrollScene(section, render, sticky = false) {
  const el = $(section);
  let overrideY = null;
  function sync() {
    if (reduce.matches) return;
    if (overrideY !== null) {
      if (!sticky || Math.abs(scrollY - overrideY) < 64) return;
      overrideY = null;
    }
    const { top, height, bottom } = el.getBoundingClientRect();
    const start = $("header").offsetHeight;
    if (bottom < start || top > innerHeight) return;
    const progress = sticky
      ? (start - top) / Math.max(1, height - el.firstElementChild.offsetHeight)
      : (innerHeight - top) / (innerHeight - start + height);
    render(clamp(progress));
  }
  sections.push(sync);
  sync();
  return () => {
    overrideY = scrollY;
  };
}
let scheduled = false;
function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    sections.forEach((fn) => fn());
  });
}
window.addEventListener("scroll", schedule, { passive: true });
window.addEventListener("resize", schedule);
reduce.addEventListener("change", schedule);

async function village() {
  const [data, map, actor, terrain, scenery] = await Promise.all([
    json("village/route.json"),
    json("village/map.tmj"),
    sprite("village/actor.png"),
    sprite("village/tiles-1.png"),
    sprite("village/tiles-2.png"),
  ]);
  const { route, sprites, navigation, width, size } = data;
  const layers = map.layers.map((layer) => {
    const surface = document.createElement("canvas");
    surface.width = canvas.width;
    surface.height = canvas.height;
    const ctx = surface.getContext("2d");
    layer.data.forEach((gid, i) => {
      if (!gid) return;
      const z = map.tilesets.findIndex(
        (t) => gid >= t.firstgid && gid < t.firstgid + t.tilecount,
      );
      const t = map.tilesets[z],
        id = gid - t.firstgid;
      ctx.drawImage(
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
    return surface;
  });
  const cells = document.createElement("canvas");
  cells.width = canvas.width;
  cells.height = canvas.height;
  const tiles = cells.getContext("2d");
  navigation.walkable.forEach((ok, i) => {
    const x = (i % width) * size,
      y = Math.floor(i / width) * size;
    tiles.fillStyle = ok ? "#38ffd963" : "#281d3577";
    tiles.fillRect(x, y, size, size);
    tiles.strokeStyle = "#ffffff70";
    tiles.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  });
  function paint(el, index, layer, show) {
    const ctx = el.getContext("2d");
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.drawImage(layers[0], 0, 0);
    if (layer === 0) return;
    ctx.drawImage(layers[1], 0, 0);
    if (show) ctx.drawImage(cells, 0, 0);
    if (layer === 1) return;
    const f = route[index],
      p = sprites.rects[f.pose - 1];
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
  }
  let frame = Number(slider.value) - 1,
    elapsed = 0;
  function hero() {
    paint(canvas, frame, 3, grid.getAttribute("aria-pressed") === "true");
    slider.value = frame + 1;
    $("#counter").textContent = padded(frame + 1) + " / " + route.length;
  }
  const run = clock(canvas, (ms) => {
    elapsed += ms;
    if (elapsed < route[frame].ms) return;
    while (elapsed >= route[frame].ms) {
      elapsed -= route[frame].ms;
      frame = (frame + 1) % route.length;
    }
    hero();
  });
  function toggle(on) {
    playing = on;
    buttons();
    run(on);
  }
  slider.max = route.length;
  play.onclick = () => toggle(!playing);
  grid.onclick = () => {
    grid.setAttribute(
      "aria-pressed",
      grid.getAttribute("aria-pressed") !== "true",
    );
    hero();
  };
  slider.oninput = () => {
    toggle(false);
    frame = Number(slider.value) - 1;
    elapsed = 0;
    hero();
  };
  play.disabled = slider.disabled = grid.disabled = false;
  hero();
  toggle(!reduce.matches);
  reduce.addEventListener("change", () => {
    if (reduce.matches) toggle(false);
  });

  const chapters = [
    [
      "Start with terrain",
      "땅부터 놓기",
      "The Greenway layer lays out grass and a stone road on a 20 × 12 map.",
      "가로 20칸, 세로 12칸의 지형 레이어에 잔디와 돌길을 놓습니다.",
    ],
    [
      "Grow a village",
      "마을 세우기",
      "Add a second tile layer for the cottages, orchard trees and wooden bridge.",
      "두 번째 레이어에 집과 과일나무, 나무다리를 올려 마을을 완성합니다.",
    ],
    [
      "Find the path",
      "길 찾기",
      "Mint tiles mark the 58 walkable cells. The pink dot tracks the anchor at Pip’s feet.",
      "민트색은 이동 가능한 58칸입니다. 분홍색 점으로 Pip의 발밑 기준점을 확인하세요.",
    ],
    [
      "Make the rounds",
      "배달길 따라가기",
      "Scroll to follow Pip across the village and back. The route reuses 28 poses over 124 frames.",
      "계속 스크롤해 마을을 왕복하는 Pip을 따라가세요. 28개 자세를 조합해 124프레임을 만들었습니다.",
    ],
  ];
  let phase = 3,
    step = 28;
  const mark = bindChoices("#layers", (n) => {
    manual();
    phase = n;
    step = 28;
    routeClock(n === 3);
    world();
  });
  const routeClock = clock($("#map"), (ms) => {
    elapsedRoute += ms;
    if (elapsedRoute < route[step].ms) return;
    while (elapsedRoute >= route[step].ms) {
      elapsedRoute -= route[step].ms;
      step = (step + 1) % route.length;
    }
    world();
  });
  let elapsedRoute = 0;
  function world() {
    const [en, kr, info, translated] = chapters[phase];
    $("#mapTitle").textContent = tr(en, kr);
    $("#mapText").textContent = tr(info, translated);
    $("#layerName").textContent =
      phase === 3 ? padded(step + 1) + " / " + route.length : tr(en, kr);
    $(".progress div").style.width =
      (phase === 3 ? (step + 1) / route.length : (phase + 1) / 4) * 100 + "%";
    paint($("#map"), step, phase, phase === 2);
    mark(phase);
  }
  world();
  const manual = scrollScene(
    "#village",
    (t) => {
      routeClock(false);
      const n = t < 0.15 ? 0 : t < 0.3 ? 1 : t < 0.48 ? 2 : 3;
      const f =
        n === 2
          ? Math.round(((t - 0.3) / 0.18) * 28)
          : n === 3
            ? Math.round(28 + clamp((t - 0.48) / 0.49) * 95)
            : 0;
      if (n === phase && step === f) return;
      phase = n;
      step = f;
      world();
    },
    true,
  );
  reduce.addEventListener("change", () => {
    if (reduce.matches) {
      routeClock(false);
      phase = 3;
      step = 28;
      world();
    }
  });
  updates.push(world);
}
async function character({ durations }) {
  const sheets = await Promise.all([sprite("Idle.png"), sprite("Walk.png")]);
  const strip = $("#strip"),
    pose = $("#pose"),
    playClip = $("#animPlay");
  let mode = 1,
    current = 0,
    elapsed = 0,
    auto = !reduce.matches;
  const count = () => (mode === 0 ? 6 : 8);
  function stamp(target, index, alpha = 1) {
    const ctx = target.getContext("2d");
    const cols = mode === 0 ? 3 : 4;
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.drawImage(
      sheets[mode === 0 ? 0 : 1],
      (index % cols) * 96,
      Math.floor(index / cols) * 96,
      96,
      96,
      0,
      0,
      48,
      48,
    );
    ctx.globalAlpha = 1;
  }
  function render() {
    pose.getContext("2d").clearRect(0, 0, 48, 48);
    if (mode === 2) {
      stamp(pose, (current + 7) % 8, 0.22);
      stamp(pose, (current + 1) % 8, 0.32);
    }
    stamp(pose, current);
    [...strip.children].forEach((el, i) =>
      el.setAttribute("aria-pressed", i === current),
    );
    $("#poseCount").textContent = current + 1 + " / " + count();
  }
  const clockClip = clock($("#pip"), (ms) => {
    elapsed += ms;
    const duration = () => durations[current + (mode === 0 ? 0 : 6)];
    if (elapsed < duration()) return;
    while (elapsed >= duration()) {
      elapsed -= duration();
      current = (current + 1) % count();
    }
    render();
  });
  function pause(on) {
    auto = !on;
    playClip.textContent = auto ? "Ⅱ" : "▶";
    label(playClip, auto ? tr("Pause", "일시 정지") : tr("Play", "재생"));
    clockClip(auto);
  }
  function explain() {
    $("#clipText").textContent = [
      tr(
        "The blink lasts 90 ms. Select a frame to hold it.",
        "눈을 감는 시간은 90ms입니다. 프레임을 누르면 멈춥니다.",
      ),
      tr(
        "Each step lasts 100 ms. Select a frame to inspect it.",
        "프레임당 100ms입니다. 아래 프레임을 눌러 살펴보세요.",
      ),
      tr(
        "The previous and next poses show through the current frame.",
        "현재 프레임 뒤에 앞뒤 자세를 반투명하게 겹쳤습니다.",
      ),
    ][mode];
    label(playClip, auto ? tr("Pause", "일시 정지") : tr("Play", "재생"));
    [...strip.children].forEach((el, i) =>
      label(el, tr("Frame ", "프레임 ") + (i + 1)),
    );
  }
  const mark = bindChoices("#clips", (i) => {
    manual();
    change(i);
    pause(reduce.matches || i === 2);
  });
  function change(n) {
    mode = n;
    current = 0;
    elapsed = 0;
    mark(n);
    strip.replaceChildren();
    for (let i = 0; i < count(); i++) {
      const el = document.createElement("button");
      const icon = document.createElement("canvas");
      icon.width = icon.height = 48;
      stamp(icon, i);
      el.append(icon);
      el.onclick = () => {
        manual();
        pause(true);
        elapsed = 0;
        current = i;
        render();
      };
      strip.append(el);
    }
    render();
    explain();
  }
  change(mode);
  pause(!auto);
  const manual = scrollScene("#pip", (p) => {
    const n = p < 0.35 ? 0 : p < 0.66 ? 1 : 2;
    if (mode !== n) change(n);
  });
  playClip.onclick = () => {
    manual();
    pause(auto);
  };
  reduce.addEventListener("change", () => {
    if (reduce.matches) pause(true);
  });
  updates.push(explain);
}
function repair({ changes }) {
  let state = 1;
  const diff = $("#diff");
  for (const { x, y } of changes) {
    const i = document.createElement("i");
    i.style.left = (x / 32) * 100 + "%";
    i.style.top = (y / 32) * 100 + "%";
    i.title = x + ", " + y;
    diff.append(i);
  }
  const mark = bindChoices("#repairModes", (n) => {
    manual();
    show(n);
  });
  function show(n) {
    state = n;
    mark(n);
    $("#result").src = n === 2 ? "after.png" : "before.png";
    for (const i of diff.querySelectorAll("i")) i.hidden = n !== 1;
    $("#result").alt = [
      tr("Original", "원본"),
      tr("Four marked changes", "바뀐 픽셀 네 곳"),
      tr("Repaired", "수정본"),
    ][n];
    $("#repairLabel").textContent = [
      tr("Before", "수정 전"),
      tr("4 changes", "변경 위치 4곳"),
      tr("After", "수정 후"),
    ][n];
  }
  show(state);
  const manual = scrollScene("#repair", (p) => {
    const n = p < 0.32 ? 0 : p < 0.55 ? 1 : 2;
    if (n !== state) show(n);
  });
  updates.push(() => show(state));
}
async function palette() {
  const image = $("#sunset");
  await image.decode();
  const buffer = document.createElement("canvas");
  buffer.width = 80;
  buffer.height = 56;
  const ctx = buffer.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, 80, 56);
  const hex = $("#hex"),
    value = hex.querySelector("span");
  let timer,
    locked = false;
  function select(color) {
    value.textContent = color;
    hex.querySelector("i").style.background = color;
    for (const b of $("#swatches").children)
      b.setAttribute("aria-pressed", b.title === color);
  }
  const colors = [
    "#282553",
    "#684273",
    "#DC6C73",
    "#FF966D",
    "#FFDE9F",
    "#FFF1BC",
    "#E96357",
  ];
  for (const color of colors) {
    const b = document.createElement("button");
    label(b, color);
    b.style.background = color;
    b.onclick = () => {
      locked = true;
      select(color);
    };
    $("#swatches").append(b);
  }
  select("#FFDE9F");
  function pick(e) {
    const r = image.getBoundingClientRect();
    const x = Math.min(
      79,
      Math.floor(80 * clamp((e.clientX - r.left) / r.width)),
    );
    const y = Math.min(
      55,
      Math.floor(56 * clamp((e.clientY - r.top) / r.height)),
    );
    const rgb = ctx.getImageData(x, y, 1, 1).data.slice(0, 3);
    select(
      "#" +
        Array.from(rgb, (v) => v.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase(),
    );
  }
  image.onpointermove = (e) => {
    if (e.pointerType === "mouse" && !locked) pick(e);
  };
  image.onclick = (e) => {
    pick(e);
    locked = true;
  };
  image.onpointerenter = () => {
    locked = false;
  };

  const manual = scrollScene("#beacon", (t) =>
    select(colors[Math.floor(6 * clamp((t - 0.22) / 0.56))]),
  );
  $("#beacon").addEventListener("pointerdown", manual);
  image.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") manual();
  });
  $("#swatches").addEventListener("click", manual);
  hex.onclick = async () => {
    clearTimeout(timer);
    const status = hex.lastElementChild;
    try {
      await navigator.clipboard.writeText(value.textContent);
      status.textContent = tr("Copied!", "복사 완료");
    } catch {
      window.getSelection().selectAllChildren(value);
      status.textContent = tr("Copy manually", "직접 복사");
    }
    timer = setTimeout(() => (status.textContent = tr("Copy", "복사")), 1800);
  };
}
village().catch((error) => {
  console.warn(error);
  $("#counter").textContent = tr("Preview only", "미리보기");
  $("#layers").hidden = true;
  $("#mapText").textContent = tr(
    "Showing the original village render.",
    "과수원 마을의 원본 이미지입니다.",
  );
});
json("exhibits.json")
  .then((data) => {
    repair(data);
    return character(data);
  })
  .catch((error) => {
    console.warn(error);
    $("#pose").hidden = true;
    $(".character").innerHTML = '<img src="Walk.png" alt="Pip">';
    $(".timeline").hidden = true;
    $("#clips").hidden = true;
  });
palette().catch((error) => {
  console.warn(error);
  $("#hex").hidden = true;
});
