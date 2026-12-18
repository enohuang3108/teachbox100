// 首頁的 3D 場景：一張固定滿版的畫布，捲動決定鏡頭飛到哪座島。
// 版面與文字是 server 給的 HTML（components/home/HomeStage.tsx），這裡只讀位置、改 inline style，dispose 會還原。
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createBattlefield } from "@/components/cannon/engine";
import { createToon } from "@/components/cannon/toon";
import { ISLANDS, STAGE_COLORS, TALL_LIMIT, WIDE_LIMIT } from "@/components/home/stage";
import { homeCastle } from "./castle";
import { kit, plinth, castleIsland, railIsland, monopolyIsland, gachaIsland, clamp, mix, smooth } from "./models";

const V3 = THREE.Vector3, DEG = Math.PI / 180;
// 島的模型寬度（世界單位），順序同 ISLANDS
const ISLAND_WIDTH = [56, 40, 38, 33];
// 四座島彼此的擺法沿用當年開場的鏡頭角度
const AZ = 78 * DEG, EL = 30 * DEG, HALF_FOV = Math.tan(13 * DEG);
// 開場的檯面（codex 用 Blender 做的，scripts/home-art/plinth.py）擺在城堡島正下方，往下捲鏡頭就往上飛到城堡
const PLINTH = "/3d_model/home-plinth.glb", PLINTH_AT = new THREE.Vector3(0, -90, 0);
// 棋盤格與紙籤上的字要等字型，先把會用到的字載好
const GLYPHS = "馬祖野柳機會基隆桃園新竹台中命運彰化日月潭雲林阿里山安平高雄屏東太魯閣台東龜山島台北三峽號0123456789";
const BLOCK_COLORS = ["#f8b003", "#e2583a", "#4a86c9", "#57ad7b", "#f2a6b8", "#fffaf0"], BLOCKS = 32;
// 平均一格超過這個毫秒數：先降畫質，還是慢就收掉 3D
const SLOW_MS = 30, TOO_SLOW_MS = 45;
// 熱身 0.6 秒不算，之後每 1.5 秒結算一次：用時間不用格數，越慢的機器才不會等越久
const WARM_UP = -600, SAMPLE = 1500;

/**
 * 還沒有模型就先請顯示卡編最慢的材質：三色平塗與影子，各有一般、多份、多份加顏色三種。
 * 之後蓋出來的模型用的是同一份程式，不會再編一次；影子那幾個 three 平常要到第一次畫才編，會卡住畫面。
 */
function warmUp(renderer, scene, cam) {
  const shape = new THREE.BufferGeometry(), target = new THREE.WebGLRenderTarget(1, 1);
  const load = (material) => {
    const tinted = new THREE.InstancedMesh(shape, material, 1); tinted.setColorAt(0, new THREE.Color());
    renderer.compile(new THREE.Group().add(new THREE.Mesh(shape, material), new THREE.InstancedMesh(shape, material, 1), tinted), cam, scene);
  };
  load(createToon().mat("#fff"));
  renderer.setRenderTarget(target); // 影子畫在 render target 上，編出來的程式跟直接畫到螢幕的不同
  load(new THREE.MeshDepthMaterial({ side: THREE.BackSide }));
  renderer.setRenderTarget(null); target.dispose();
}

const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));

/**
 * @param {{ root: HTMLElement, intro?: boolean, reducedMotion: boolean, signal: AbortSignal, onGiveUp: () => void }} options
 *   intro：開場方塊在播，鏡頭先貼近、往下看，等 reveal() 才拉遠到開場位置
 *   onGiveUp：太慢或 WebGL context 掉了，呼叫端要 dispose 並換回靜態圖
 */
export async function createIslandScene(options) {
  const start = { dispose() {} };
  try {
    return await build(options, start);
  } catch (error) {
    start.dispose();
    if (options.signal.aborted) return null;
    throw error;
  }
}

/** @param {{ dispose: () => void }} start 還沒蓋完就出錯或離開時，要清掉已經建立的東西 */
async function build({ root, intro, reducedMotion: reduced, signal, onGiveUp }, start) {
  const all = (name) => /** @type {HTMLElement[]} */ ([...root.querySelectorAll(`[data-home="${name}"]`)]);
  const [mount] = all("canvas"), [opening] = all("open"), [hero] = all("hero");
  const stops = all("stop"), texts = all("copy");
  const plinthFile = new GLTFLoader().loadAsync(PLINTH);
  plinthFile.catch(() => {}); // 失敗由下面的 await 丟出去
  const catalog = /** @type {HTMLElement} */ (root.querySelector("#games"));
  const glyphs = document.fonts.load('900 60px "TeachBox Home"', GLYPHS);
  glyphs.catch(() => {}); // 失敗由下面的 await 丟出去
  // 蓋一座島就讓瀏覽器喘口氣，慢的手機啟動 3D 時還是捲得動、按得到
  const rest = async () => { await new Promise((ok) => setTimeout(ok)); signal.throwIfAborted(); };
  await rest();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  // 正式站不讀編譯紀錄：一讀就得停下來等顯示卡編完
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.capabilities.getMaxAnisotropy(); // 先問先記住：等到貼圖時才問，要排在前面所有繪製後面
  mount.append(canvas);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 5, 3000), background = new THREE.Color(STAGE_COLORS[0]);
  scene.background = background;
  scene.add(new THREE.HemisphereLight("#ffffff", "#d8d2e6", 2.1));
  const sun = new THREE.DirectionalLight("#ffffff", 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  let raf = 0, field = null, disposed = false;
  const events = new AbortController();
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf); events.abort(); field?.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); }
    });
    renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    root.style.cursor = "";
    for (const el of [hero, ...texts, ...root.querySelectorAll('[data-home="card"]')]) {
      for (const name of ["opacity", "visibility", "transform", "pointer-events"]) /** @type {HTMLElement} */ (el).style.removeProperty(name);
    }
  }

  start.dispose = dispose;
  warmUp(renderer, scene, cam);
  await rest();

  // ---------- 四座島。城堡戰的粒子與碎片用世界座標，所以它固定在原點，其他三座繞著它擺 ----------
  const groups = ISLANDS.map(() => { const g = new THREE.Group(); scene.add(g); return g; });
  field = createBattlefield(groups[0], {
    durability: 3, reducedMotion: reduced, low: true, onCollapsed() {}, islandX: 13.6, plates: false, meteor: { height: 36, fall: 1.15 },
    soil: { red: { soil: "#a84a3a", band: "#c96350", deep: "#83382d" }, blue: { soil: "#4866a8", band: "#5f80c4", deep: "#3a5390" } },
  });
  field.sideRight.set(0.82, 0, -0.57);
  const K = kit(field, { low: true });
  const units = [];
  for (const [i, make] of [castleIsland, railIsland, monopolyIsland, gachaIsland].entries()) {
    await rest();
    if (i === 2) await glyphs; // 前兩座島沒有字，不用等字型
    units.push(await make(K, groups[i], rest));
    renderer.compile(groups[i], cam, scene); // 讓顯示卡邊編材質，這裡邊蓋下一座
  }
  await rest();
  const desk = plinth((await plinthFile).scene, K, homeCastle(K, field.teams[0].tm), reduced);
  scene.add(desk.root);
  desk.root.position.copy(PLINTH_AT);
  renderer.compile(desk.root, cam, scene);
  await rest();

  // 隕石打在點到的那座城堡（按鈕就兩邊輪流）；第三下垮掉，過幾秒重新長出來
  let nextSide = 1, grow = null; const down = [0, 0];
  units[0].play = (side = (nextSide = 1 - nextSide)) => { if (!field.busy(side)) field.fire(1 - side, 1, true, "meteor"); };
  function stepCastles(t, dt) {
    field.step(t, dt);
    field.teams.forEach((team, i) => {
      if (!team.castle.done || (down[i] += dt) <= 4.2) return;
      down[i] = 0; field.resetCastle(team); grow = { root: team.castle.root, t: 0 };
    });
    if (!grow) return;
    grow.t += dt / 0.7;
    const k = clamp(grow.t), e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, w = 1.5 * Math.min(1, 0.6 + 0.4 * e);
    grow.root.scale.set(w, 1.5 * e + 0.001, w);
    if (k >= 1) grow = null;
  }

  // ---------- 飄在背景的方塊：位置記在畫面座標，離鏡頭越近捲得越快 ----------
  const blockMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.13), new THREE.MeshLambertMaterial({ color: "#fff" }), BLOCKS);
  blockMesh.frustumCulled = false; scene.add(blockMesh);
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blocks = Array.from({ length: BLOCKS }, (_, i) => {
    const near = i % 6 === 5, side = i % 4 > 1 ? 1 : -1;
    return {
      near, x: near ? side * (0.93 + rnd() * 0.12) : rnd() * 2.2 - 1.1, y: ((i * 0.618) % 1) * 2.8 - 1.4,
      d: near ? 0.42 : 1.5 + rnd() * 0.9, size: near ? 58 + rnd() * 40 : 14 + rnd() * 34,
      axis: new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), a: rnd() * 6, w: (0.1 + rnd() * 0.22) * (rnd() < 0.5 ? 1 : -1), phase: rnd() * 6,
      ox: 0, oy: 0, vx: 0, vy: 0, kick: 0, sx: 0, sy: 0, r: 0, color: new THREE.Color(BLOCK_COLORS[(i + Math.floor(i / 6)) % 6]),
    };
  });
  blocks.forEach((b, i) => blockMesh.setColorAt(i, b.color));

  // ---------- 版面 ----------
  // H 是網址列展開時的高度（100svh），CH 是收起時的（100lvh）：畫面照 H 排、畫布畫到 CH，
  // 手機捲動時網址列伸縮才不會讓整個場景跳一下
  let W = 0, H = 0, CH = 0, phone = false, low = false, open, overview, stopTops = [], stopSpan = 0, catalogTop = 0;
  const pageTop = (el) => el.getBoundingClientRect().top + window.scrollY;
  // 開場時每座島落在畫面上的 spot，反推它的世界位置
  function placeIslands() {
    cam.position.set(0, 0, 0); cam.lookAt(dirOf(AZ, EL).negate()); cam.updateMatrixWorld();
    const shrink = phone ? Math.min(1, (H / W) * TALL_LIMIT) : Math.min(1, (H / W) * WIDE_LIMIT);
    const rays = ISLANDS.map((isle, i) => {
      const s = phone ? isle.tall : isle.wide, depth = ISLAND_WIDTH[i] / (s.w * shrink) / 2 / (HALF_FOV * cam.aspect);
      return { depth, at: new V3((s.x * 2 - 1) * HALF_FOV * cam.aspect * depth, (1 - s.y * 2) * HALF_FOV * depth, -depth).applyQuaternion(cam.quaternion) };
    });
    const eye = rays[0].at.clone().negate();
    groups.forEach((g, i) => { if (i) g.position.copy(eye).add(rays[i].at); g.updateMatrixWorld(true); });
    overview = eye;
    // 鏡頭對著 HeroCamera 看的那一點（看到檯面頂面為止），方向不變；畫面比 16:10 窄就退遠一點
    const { at, dir } = desk.view, back = at.y / -dir.y, f = at.clone().addScaledVector(dir, back).add(PLINTH_AT);
    const el = Math.asin(-dir.y), az = Math.atan2(-dir.z, -dir.x);
    // 比 13:10 窄就放不下左字右島（跟 home.css 同一條線）：字在上、島在下，跟手機一樣
    open = cam.aspect < 1.3
      ? { f: desk.focus.clone().add(PLINTH_AT), az, el, d: 240, ox: cam.aspect < 0.8 ? 0.04 : -0.14, oy: -0.27 }
      : { f, az, el, d: back * Math.max(1, 1.6 / cam.aspect), ox: 0, oy: 0 };
  }
  function layout() {
    const w = mount.clientWidth, h = opening.offsetHeight, ch = mount.clientHeight;
    stopTops = stops.map(pageTop); stopSpan = stops[0].offsetHeight; catalogTop = pageTop(catalog);
    if (!w || !h || (w === W && h === H && ch === CH)) return;
    W = w; H = h; CH = ch; phone = W / H < 0.8;
    renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, phone ? 2 : 1.75)); renderer.setSize(W, CH, false);
    cam.aspect = W / H; cam.clearViewOffset(); cam.updateProjectionMatrix();
    placeIslands();
  }

  // ---------- 每一站的鏡頭：捲動進度 p 決定繞到哪裡 ----------
  const at = (i, x, y, z) => groups[i].position.clone().add(new V3(x, y, z));
  const STOPS = [
    (p) => ({ f: at(0, mix(-12, 12, smooth(p)), 2.6, 0), az: mix(132, 52, smooth(p)) * DEG, el: mix(19, 24, p) * DEG, R: 21 }),
    (p) => ({ f: at(1, 0, 0, 0), az: mix(112, 66, p) * DEG, el: mix(33, 40, p) * DEG, R: 20 }),
    (p) => ({ f: at(2, 0, 1.5, 0), az: mix(116, 62, p) * DEG, el: mix(30, 38, p) * DEG, R: 20.5 }),
    (p) => ({ f: at(3, 0, 5.2, 0), az: mix(112, 80, p) * DEG, el: mix(13, 19, p) * DEG, R: 16.5 }),
  ];
  const stop = (i, p) => {
    const s = STOPS[i](p), fit = phone ? Math.min(cam.aspect, 0.62) : Math.min(1, cam.aspect * 0.58);
    return { ...s, d: s.R / (HALF_FOV * fit), ox: phone ? 0 : i % 2 ? 0.19 : -0.19, oy: phone ? 0.13 : 0 };
  };
  const blend = (a, b, k, lift) => {
    const e = smooth(k);
    return { f: a.f.clone().lerp(b.f, e), az: mix(a.az, b.az, e), el: mix(a.el, b.el, e), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), e)) * (1 + lift * Math.sin(Math.PI * k) ** 2), ox: mix(a.ox, b.ox, e), oy: mix(a.oy, b.oy, e) };
  };
  // stage：0 是開場、1–4 是四站，小數代表飛到一半
  function timeline(y) {
    const s = y / H, span = stopSpan / H - 0.5, start = stopTops.map((t) => t / H - 0.5); // 進度從「離頂端半屏」走到「黏住結束」
    const p = start.map((a) => clamp((s - a) / span));
    if (s < start[0]) {
      const k = clamp((s - 0.06) / (start[0] - 0.06));
      return { p, pose: reduced ? open : blend(open, stop(0, 0), k, 0), hero: 1 - clamp(s / 0.35), stage: smooth(k) };
    }
    const i = Math.max(0, start.findLastIndex((a) => s >= a)), end = start[i] + span, next = start[i + 1];
    if (s <= end || next === undefined) return { p, pose: stop(i, p[i]), hero: 0, stage: i + 1 };
    const k = (s - end) / (next - end);
    const pose = reduced ? (k < 0.5 ? stop(i, 1) : stop(i + 1, 0)) : blend(stop(i, 1), stop(i + 1, 0), k, 0.28);
    return { p, pose, hero: 0, stage: i + 1 + smooth(k) };
  }

  // 影子範圍跟著鏡頭走，位置對齊 shadow map 的格子，邊緣才不會閃
  const sunDir = new V3(-22, 40, 20).normalize(), toSun = new THREE.Matrix4().lookAt(sunDir, new V3(), new V3(0, 1, 0)), fromSun = toSun.clone().invert();
  function light(focus, reach) {
    const texel = (reach * 2) / 2048, q = focus.clone().applyMatrix4(fromSun);
    q.x = Math.round(q.x / texel) * texel; q.y = Math.round(q.y / texel) * texel; q.applyMatrix4(toSun);
    sun.target.position.copy(q); sun.position.copy(q).addScaledVector(sunDir, 200);
    const c = sun.shadow.camera;
    if (c.right !== reach) { Object.assign(c, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 420 }); c.updateProjectionMatrix(); }
  }

  let spent = WARM_UP, counted = 0; // watchSpeed 的累計

  // ---------- 點擊 ----------
  const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new V3(x0, y0, z0), new V3(x1, y1, z1));
  const HITS = [
    { i: 0, side: 0, box: box(-27, -5, -11, -1, 14, 11) }, { i: 0, side: 1, box: box(1, -5, -11, 27, 14, 11) },
    { i: 1, box: box(-17, -5, -12, 17, 6, 12) }, { i: 2, box: box(-15, -5, -15, 15, 9, 15) }, { i: 3, box: box(-12, -5, -12, 12, 16, 12) },
  ];
  const ray = new THREE.Raycaster(), INERT = "a,button,#games,footer";
  function pick(x, y) {
    const hit = (b, extra = 0) => b.r > 0 && Math.hypot(b.sx - x, b.sy - y) < b.r + extra;
    const front = blocks.find((b) => b.near && hit(b));
    if (front) return { block: front };
    ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / CH) * 2), cam);
    if (desk.root.visible) {
      const [hit] = ray.intersectObjects([desk.meshes.die, ...desk.meshes.train].filter(Boolean), true);
      if (hit) return { desk: desk.meshes.die?.getObjectById(hit.object.id) ? "die" : "train" };
    }
    let best = null;
    for (const h of HITS) {
      if (!groups[h.i].visible) continue;
      const p = ray.ray.intersectBox(h.box.clone().translate(groups[h.i].position), new V3()), d = p?.distanceTo(ray.ray.origin);
      if (p && (!best || d < best.d)) best = { ...h, d };
    }
    if (best) return best;
    const back = blocks.find((b) => hit(b, 10));
    return back ? { block: back } : null;
  }
  const on = { signal: events.signal };
  root.addEventListener("click", (e) => {
    const target = /** @type {Element} */ (e.target), act = /** @type {HTMLElement | null} */ (target.closest("[data-play]"));
    if (act) return units[Number(act.dataset.play)].play();
    if (target.closest(INERT)) return;
    const h = pick(e.clientX, e.clientY);
    if (h?.block) {
      const b = h.block, dx = b.sx - e.clientX || 1, dy = b.sy - e.clientY || 1, l = Math.hypot(dx, dy);
      b.vx += (dx / l) * 1500; b.vy += (dy / l) * 1500 - 500; b.kick = 1;
    } else if (h?.desk) desk.play(h.desk);
    else if (h) units[h.i].play(h.side);
  }, on);
  const mouse = { x: 0, y: 0, on: false };
  root.addEventListener("pointermove", (e) => {
    Object.assign(mouse, { x: e.clientX, y: e.clientY, on: e.pointerType === "mouse" });
    if (mouse.on) root.style.cursor = !(/** @type {Element} */ (e.target).closest(INERT)) && pick(e.clientX, e.clientY) ? "pointer" : "";
  }, on);
  root.addEventListener("pointerleave", () => { mouse.on = false; }, on);
  root.addEventListener("focusin", (e) => {
    const target = /** @type {Element} */ (e.target), i = stops.findIndex((s) => s.contains(target));
    if (i >= 0 && target.matches(":focus-visible")) window.scrollTo({ top: stopTops[i] + H * 0.1 });
  }, on);
  window.addEventListener("resize", layout, on);
  // 切走分頁時不會畫，回來那一格的間隔很長，重新量
  document.addEventListener("visibilitychange", () => { spent = WARM_UP; counted = 0; }, on);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onGiveUp(); }, on);

  // ---------- 目錄：目前這個 tab 的卡片，就是方塊最後要排成的樣子 ----------
  let panel = null, cards = [];
  function syncCards() {
    const now = catalog.querySelector("[role=tabpanel][data-state=active]");
    if (now === panel) return;
    cards.forEach((c) => c.el.style.removeProperty("opacity"));
    panel = now;
    cards = [...(now?.querySelectorAll('[data-home="card"]') ?? [])].map((el) => ({ el: /** @type {HTMLElement} */ (el), tint: new THREE.Color(/** @type {HTMLElement} */ (el).dataset.tint) }));
  }

  // ---------- 每格更新 ----------
  const X = new V3(), q = new THREE.Quaternion(), flat = new THREE.Quaternion(), matrix = new THREE.Matrix4(), size3 = new V3(), tint = new THREE.Color();
  const SKY = STAGE_COLORS.map((c) => new THREE.Color(c));
  function stepBlocks(t, dt, y, T, over) {
    const P = T.pose, focal = H / 2 / HALF_FOV, drift = reduced ? 0 : 1, spots = cards.map((c) => c.el.getBoundingClientRect());
    // 方塊會讓開文字
    const readable = [...(T.hero > 0.05 ? hero.children : []), ...texts.filter((c) => Number(c.style.opacity) > 0.05)].map((e) => e.getBoundingClientRect());
    blocks.forEach((b, i) => {
      const r = spots[i], stagger = i % 4, size = b.size * (phone ? 0.62 : 1);
      // k：排成卡片的進度。捲過去時一張一張成形，直接跳到目錄時整組一起
      const k = !r ? 0 : reduced ? 1 : clamp(Math.max((H * 1.02 - r.top - stagger * 26) / (H * 0.34), (over / H - 0.7 - stagger * 0.02) / 0.22)), e = smooth(k);
      const speed = b.near ? 1.5 : (0.34 / b.d) * 1.6, yy = ((((b.y + (y / H) * speed + 1.45) % 2.9) + 2.9) % 2.9) - 1.45;
      let px = ((b.x + Math.sin(t * 0.13 + b.phase) * 0.03 * drift) * W) / 2 + W / 2, py = H / 2 - (yy * H) / 2 + Math.sin(t * 0.4 + b.phase) * 8 * drift, tx = 0, ty = 0;
      if (mouse.on) {
        const dx = px + b.ox - mouse.x, dy = py + b.oy - mouse.y, l = Math.hypot(dx, dy) || 1, R = 130 + size;
        if (l < R) { const f = (1 - l / R) * 2600 * dt; b.vx += (dx / l) * f; b.vy += (dy / l) * f; }
      }
      for (const z of readable) {
        const m = size * 0.8 + 14;
        if (Math.max(z.left - px, px - z.right) >= m || Math.max(z.top - py, py - z.bottom) >= m) continue;
        const qx = px < (z.left + z.right) / 2 ? z.left - m - px : z.right + m - px, qy = py < (z.top + z.bottom) / 2 ? z.top - m - py : z.bottom + m - py;
        if (Math.abs(qx) < Math.abs(qy)) tx = qx; else ty = qy;
      }
      b.kick = Math.max(0, b.kick - dt * 0.7);
      const spring = b.kick > 0 ? 2 : 14, damp = Math.exp(-dt * (b.kick > 0 ? 0.8 : 3.4));
      b.vx = (b.vx + (tx - b.ox) * spring * dt) * damp; b.vy = (b.vy + (ty - b.oy) * spring * dt) * damp;
      b.ox += b.vx * dt; b.oy += b.vy * dt; b.a += (b.w * drift + Math.hypot(b.vx, b.vy) * 0.006) * dt;
      px += b.ox; py += b.oy; b.sx = px; b.sy = py;
      let sx = size, sy = size, sz = size, d = P.d * b.d;
      q.setFromAxisAngle(b.axis, b.a); tint.copy(b.color);
      if (r && k > 0) {
        px = mix(px, r.left + r.width / 2, e); py = mix(py, r.top + r.height / 2, e);
        sx = mix(size, r.width, e); sy = mix(size, r.height, e); sz = mix(size, 30, e); d = mix(d, P.d * 0.4, e);
        q.slerp(flat.identity(), e); tint.lerp(cards[i].tint, e);
      }
      blockMesh.setColorAt(i, tint);
      if (r) cards[i].el.style.opacity = String(clamp((k - 0.82) / 0.18));
      // 開場留白：方塊跟著鏡頭飛向城堡島才長出來
      const shown = (r && k >= 1) || (!b.near && !r && over > H * 0.9 && i % 2) ? 0 : Math.max(k > 0 ? 1 : 0, smooth(T.stage * 1.4 - 0.4)), u = (d / focal) * shown;
      b.r = shown ? size * 0.72 : 0;
      X.set(((px - W / 2 + P.ox * W) * d) / focal, ((H / 2 - py - P.oy * H - over) * d) / focal, -d).applyMatrix4(cam.matrixWorld);
      blockMesh.setMatrixAt(i, matrix.compose(X, q.premultiply(cam.quaternion), size3.set(sx * u, sy * u, sz * u)));
    });
    blockMesh.instanceMatrix.needsUpdate = true; blockMesh.instanceColor.needsUpdate = true;
  }
  function stepText(T) {
    hero.style.opacity = String(T.hero); hero.style.transform = `translateY(${(1 - T.hero) * -60}px)`;
    hero.style.visibility = T.hero > 0.02 ? "" : "hidden";
    texts.forEach((c, i) => {
      const r = stops[i].getBoundingClientRect(), o = Math.min(clamp((H * 0.42 - r.top) / (H * 0.3)), clamp((r.bottom - H * 0.62) / (H * 0.28)));
      // 淡掉時只擋滑鼠、不設 visibility：鍵盤還是要走得到，focus 到會自己捲過來
      c.style.opacity = String(o); c.style.pointerEvents = o > 0.5 ? "" : "none";
    });
  }

  // 一直量：掉格就降畫質，降完還是慢就放棄 3D
  function watchSpeed(ms) {
    spent += ms;
    if (spent <= 0) return;
    if (!counted++) { spent = 0; return; } // 熱身剛結束，從下一格開始算
    if (spent < SAMPLE) return;
    const average = spent / (counted - 1); spent = 0; counted = 1;
    if (!low && average > SLOW_MS) { low = true; spent = WARM_UP; counted = 0; sun.castShadow = false; renderer.setPixelRatio(1); renderer.setSize(W, CH, false); }
    else if (low && average > TOO_SLOW_MS) onGiveUp();
  }

  let y = window.scrollY, last = performance.now();
  // 鏡頭與光對準目前捲到的地方
  // 開場方塊停好後拉遠到開場鏡頭：0 是貼近往下看，1 是平常的位置
  let revealAt = intro ? Infinity : -Infinity;
  const REVEAL_MS = 1300;
  function aim(dt) {
    const T = timeline(y), stage = T.stage, k = smooth((performance.now() - revealAt) / REVEAL_MS), out = 1 - (1 - k) ** 2;
    const P = k >= 1 ? T.pose : { ...T.pose, d: T.pose.d * mix(0.42, 1, out), el: mix(64 * DEG, T.pose.el, out), az: T.pose.az + (1 - out) * 0.35 };
    const over = Math.max(0, y + H - catalogTop); // 目錄進來後，島跟著頁面一起往上捲走
    dirOf(P.az, P.el, cam.position).multiplyScalar(P.d).add(P.f);
    const shake = field.rig.shake;
    if (shake > 0.003) cam.position.add(X.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(shake * 0.9));
    field.rig.shake *= Math.exp(-dt * 6);
    cam.lookAt(P.f); cam.setViewOffset(W, H, P.ox * W, P.oy * H + over, W, CH); cam.updateMatrixWorld();
    const from = Math.min(4, Math.floor(stage));
    background.copy(SKY[from]).lerp(SKY[from + 1], from === 4 ? smooth((over / H) * 1.3) : stage - from);
    light(P.f, stage < 1 ? mix(Math.min(150, 60 + P.d * 0.25), 42, smooth(stage)) : 42);
    return { T, stage, over };
  }
  function draw(now, dt) {
    const t = now / 1000, { T, stage, over } = aim(dt);
    stepCastles(t, dt);
    desk.root.visible = stage < 0.95 && over < H - 2;
    if (desk.root.visible) desk.tick(t, dt);
    units.forEach((u, i) => {
      const away = Math.abs(stage - 1 - i);
      groups[i].visible = over < H - 2 && stage > 0.05 && (stage < 2 || away < 1.01); // 目錄蓋滿後島已經捲出畫面，連影子都不用算
      // 直式螢幕放不下鄰居，飛近一座島時其他的縮起來
      if (phone && i && stage > 0.2) groups[i].scale.setScalar(Math.max(0.001, stage < 1 ? 1 - smooth((stage - 0.2) / 0.6) : smooth(1.25 - away * 1.5)));
      else groups[i].scale.setScalar(1);
      if (phone && !i) groups[0].visible &&= stage < 1.75;
      u.tick(t, dt, reduced ? 1 : T.p[i], cam.position);
    });
    stepText(T); syncCards(); stepBlocks(t, dt, y, T, over);
    renderer.render(scene, cam);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = now - last, dt = clamp(ms / 1000, 0.001, 0.05); last = now;
    // 對話框開著時（Radix 會把後面的頁面設成 aria-hidden）停在原畫面，把力氣留給對話框
    if (root.closest('[aria-hidden="true"]')) { spent = WARM_UP; counted = 0; return; }
    y += (window.scrollY - y) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
    draw(now, dt); watchSpeed(ms);
  }
  // 編譯材質、把模型送進顯示卡都很花時間：畫面還是靜態圖的時候，一座一座先畫過
  layout(); await renderer.compileAsync(scene, cam); signal.throwIfAborted();
  // 沒對準的話島都在鏡頭外，等於沒畫，全部會擠到第一格：一座一座對準了先畫一次
  const waiting = revealAt;
  revealAt = -Infinity;
  for (const [i, g] of groups.entries()) {
    groups.forEach((o) => { o.visible = o === g; });
    y = stopTops[i] - H * 0.4; aim(0.001); renderer.render(scene, cam);
    await rest();
  }
  revealAt = waiting;
  y = window.scrollY; last = performance.now();
  layout(); draw(last, 0.001);
  raf = requestAnimationFrame(frame);

  return {
    dispose,
    /** 開場方塊停好了：鏡頭拉遠。now 就直接到位（早就停好了） */
    reveal(now = false) { revealAt = now ? -Infinity : performance.now(); },
    /** 開場整個畫面（只有檯面），去背，給 scripts/home-stills.mjs 產生 .home-corner 用 */
    corner(width, height) {
      cancelAnimationFrame(raf); y = 0; draw(performance.now(), 0.001);
      blockMesh.visible = false; scene.background = null; renderer.setClearColor(0, 0);
      renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.render(scene, cam);
      return canvas.toDataURL("image/png");
    },
    /** 單座島，去背，給 scripts/home-stills.mjs 產生各站的靜態圖用 */
    still(i, width, height, zoom) {
      cancelAnimationFrame(raf); y = 0; draw(performance.now(), 0.001);
      groups.forEach((g, k) => { g.visible = k === i; }); desk.root.visible = false; blockMesh.visible = false; scene.background = null; renderer.setClearColor(0, 0);
      cam.position.copy(overview); cam.lookAt(dirOf(AZ, EL).negate().add(overview));
      const s = ISLANDS[i].wide, vw = W * zoom, vh = H * zoom;
      renderer.setPixelRatio(1); renderer.setSize(width, height, false);
      cam.setViewOffset(vw, vh, s.x * vw - width / 2, s.y * vh - height / 2, width, height); cam.updateMatrixWorld();
      light(groups[i].position, 32); renderer.render(scene, cam);
      return canvas.toDataURL("image/png");
    },
  };
}
