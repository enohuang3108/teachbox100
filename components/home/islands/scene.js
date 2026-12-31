// 首頁的 3D 場景：一張固定滿版的畫布，捲動決定鏡頭飛到哪座島。
// 版面與文字是 server 給的 HTML（components/home/HomeStage.tsx），這裡只讀位置、改 inline style，dispose 會還原。
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createBattlefield } from "@/components/cannon/engine";
import { createToon } from "@/components/cannon/toon";
import { ISLANDS, STAGE_COLORS } from "@/components/home/stage";
import { homeCastle } from "./castle";
import { kit, plinth, castleYard, monopolyIsland, gachaIsland, clamp, mix, smooth } from "./models";
import { grove } from "./look";
import { THEMES } from "./themes";
import { cast } from "./cast";
import { runaway } from "./folk";
import { scenery } from "./scenery";
import { buildWorld, DROP, FIELD_PLAN, HERO_AT, LAND_SCALE, LEAD, PASS, toWorld, ZONES } from "./world";

const V3 = THREE.Vector3, DEG = Math.PI / 180;
const HALF_FOV = Math.tan(13 * DEG);
// 開場那一角（構圖鏡頭與骰子是 codex 用 Blender 做的，scripts/home-art/plinth.py）是整塊梯田的最上層
const PLINTH = "/3d_model/home-plinth.glb", PLINTH_AT = toWorld(HERO_AT.clone());
// 棋盤格與紙籤上的字要等字型，先把會用到的字載好
const GLYPHS = "馬祖野柳機會基隆桃園新竹台中命運彰化日月潭雲林阿里山安平高雄屏東太魯閣台東龜山島台北三峽號0123456789";
const BLOCKS = 32;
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
 * @param {{ root: HTMLElement, theme: import("../theme").ThemeKey, intro?: boolean, hold?: boolean, busy?: () => boolean, reducedMotion: boolean, signal: AbortSignal, onGiveUp: () => void }} options
 *   hold：換配色用。整座場景（含三站的玩具）在背後蓋好才回傳，畫布先透明，等 show() 才淡入蓋過舊的
 *   busy：正在蓋另一座場景，這段時間的掉格不算數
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
async function build({ root, theme: themeKey, intro, hold = false, busy = () => false, reducedMotion: reduced, signal, onGiveUp }, start) {
  const mark = (name) => performance.mark(`home:${name}`), theme = THEMES[themeKey];
  mark("start");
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

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  // 正式站不讀編譯紀錄：一讀就得停下來等顯示卡編完
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.capabilities.getMaxAnisotropy(); // 先問先記住：等到貼圖時才問，要排在前面所有繪製後面
  if (hold) canvas.style.opacity = "0";
  mount.append(canvas);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 5, 3000), background = new THREE.Color(STAGE_COLORS[0]);
  scene.background = background;
  scene.add(new THREE.HemisphereLight("#ffffff", "#d8d2e6", 2.1));
  const sun = new THREE.DirectionalLight("#ffffff", 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  let raf = 0, field = null, disposed = false, held = hold;
  const events = new AbortController();
  /** @param {boolean} [replaced] 新場景已經接手：文字與卡片的 inline style 是它在管，不要還原 */
  function dispose(replaced = false) {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf); events.abort(); field?.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); }
    });
    renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    if (replaced) return;
    root.style.cursor = "";
    for (const el of [hero, ...texts, ...root.querySelectorAll('[data-home="card"]')]) {
      for (const name of ["opacity", "visibility", "transform", "pointer-events"]) /** @type {HTMLElement} */ (el).style.removeProperty(name);
    }
  }

  start.dispose = dispose;
  mark("gl");
  warmUp(renderer, scene, cam);
  mark("warm");

  // ---------- 四個站區。城堡戰的粒子與碎片用世界座標，所以它固定在原點，整塊地景繞著它鋪 ----------
  const groups = ISLANDS.map((_, i) => { const g = new THREE.Group(); g.position.copy(ZONES[i]); scene.add(g); return g; });
  for (const g of groups.slice(2)) g.position.y += 1.4; // 矮台坐在草地上
  const runner = runaway([theme.people.red, theme.people.blue]);
  field = createBattlefield(groups[0], {
    durability: 3, reducedMotion: reduced, low: true, onCollapsed() {}, islandX: FIELD_PLAN.islandX, bare: { ...FIELD_PLAN.bare, runner }, plates: false, soil: theme.teams, shade: theme.shade, meteor: { height: 36, fall: 1.15 },
  });
  field.sideRight.set(0.82, 0, -0.57);
  mark("field");
  const K = kit(field, { low: true, palette: theme.palette });
  grove(K, theme.trees, theme.trunk);
  await rest();
  // 開場只看得到最上面那一角：先蓋整塊地景與火車就開始畫，三個站上的玩具等畫面出來了再在背景補（見最後的 furnish）
  const desk = plinth((await plinthFile).scene, K, homeCastle(K, field.teams[0].tm), reduced, { scale: LAND_SCALE, fall: 14.25 });
  const world = buildWorld(K, desk.root, reduced);
  scene.add(world.land);
  mark("world");
  // 鋪軌站的軌道跟著車頭鋪，在 draw 裡跟火車一起更新
  const people = cast(K, theme, world.land, DROP, HERO_AT), loco = new V3();
  mark("cast");
  let props = null; // 下游四層的佈景
  const idle = { play() {}, tick() {} }, units = ISLANDS.map(() => idle);
  units[1] = { play() { world.toot(); people.cheer(); }, tick() {} };

  // 隕石打在點到的那座城堡（按鈕就兩邊輪流）；第三下垮掉，過幾秒重新長出來
  let nextSide = 1, grow = null; const down = [0, 0];
  const meteor = (side = (nextSide = 1 - nextSide)) => { if (!field.busy(side)) field.fire(1 - side, 1, true, "meteor"); };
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

  // ---------- 火車載來的積木。目錄不再放 [data-home="card"]，所以不會跳出來；只有匯出場景檔（export-home.mjs）還讀它，下次重新匯出時一起拿掉 ----------
  const blockMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.13), new THREE.MeshLambertMaterial({ color: "#fff" }), BLOCKS);
  blockMesh.frustumCulled = false; scene.add(blockMesh);
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blocks = Array.from({ length: BLOCKS }, (_, i) => ({ axis: new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), color: new THREE.Color(theme.blocks[(i + Math.floor(i / 4)) % 4]) }));
  blocks.forEach((b, i) => blockMesh.setColorAt(i, b.color));
  // 飄在背景的方塊：比場景遠（會被梯田擋住），黃紅綠藍四色輪流。第一頁不放，離開開場才浮出來
  const DRIFT = 20, driftMesh = new THREE.InstancedMesh(blockMesh.geometry, blockMesh.material, DRIFT);
  driftMesh.frustumCulled = false; scene.add(driftMesh);
  for (let i = 0; i < DRIFT; i++) driftMesh.setColorAt(i, new THREE.Color(theme.blocks[i % 4]));
  const drifts = Array.from({ length: DRIFT }, (_, i) => ({
    x: rnd() * 1.5 - 1.1, y: ((i * 0.618) % 1) * 2.8 - 1.4, d: 1.5 + rnd() * 0.9, size: 16 + rnd() * 34,
    axis: new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), a: rnd() * 6, w: (0.1 + rnd() * 0.22) * (rnd() < 0.5 ? 1 : -1), phase: rnd() * 6,
  }));

  // ---------- 版面 ----------
  // H 是網址列展開時的高度（100svh），CH 是收起時的（100lvh）：畫面照 H 排、畫布畫到 CH，
  // 手機捲動時網址列伸縮才不會讓整個場景跳一下
  let W = 0, H = 0, CH = 0, phone = false, low = false, open, stopTops = [], stopSpans = [], catalogTop = 0;
  const pageTop = (el) => el.getBoundingClientRect().top + window.scrollY;
  function placeOpen() {
    // 鏡頭對著 HeroCamera 看的那一點（看到檯面頂面為止），方向不變；畫面比 16:10 窄就退遠一點
    const { at, dir } = desk.view, back = at.y / -dir.y * LAND_SCALE, f = at.clone().multiplyScalar(LAND_SCALE).addScaledVector(dir, back).add(PLINTH_AT);
    const el = Math.asin(-dir.y), az = Math.atan2(-dir.z, -dir.x);
    // 比 13:10 窄就放不下左字右島（跟 home.css 同一條線）：字在上、島在下，跟手機一樣
    open = cam.aspect < 1.3
      ? { f: desk.focus.clone().multiplyScalar(LAND_SCALE).add(PLINTH_AT), az, el, d: 240 * LAND_SCALE, ox: cam.aspect < 0.8 ? 0.04 : -0.14, oy: -0.27 }
      : { f, az, el, d: back * Math.max(1, 1.6 / cam.aspect), ox: 0, oy: 0 };
  }
  function layout() {
    const w = mount.clientWidth, h = opening.offsetHeight, ch = mount.clientHeight;
    stopTops = stops.map(pageTop); stopSpans = stops.map((el) => el.offsetHeight); catalogTop = pageTop(catalog);
    if (!w || !h || (w === W && h === H && ch === CH)) return;
    W = w; H = h; CH = ch; phone = W / H < 0.8;
    renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, phone ? 2 : 1.75)); renderer.setSize(W, CH, false);
    cam.aspect = W / H; cam.clearViewOffset(); cam.updateProjectionMatrix();
    placeOpen();
  }

  // ---------- 火車的里程：開場停在木橋邊；每一站從下坡的高架開到那一層的另一頭 ----------
  const mile = world.line.near, SL = world.line.slopes;
  const MILES = { open: mile(1.5, -6.5), stops: SL.map(([a, b], j) => [mix(a, b, 0.4), j < 3 ? SL[j + 1][0] - LEAD : world.line.length - 2]) };
  // 單調的三次內插（Fritsch–Carlson）：里程跟著捲動走，每一段的快慢平順地接起來、不會倒退
  function along(xs, ys, x) {
    const n = xs.length - 1;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n]) return ys[n];
    const slope = (i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
    const tangent = (i) => (i === 0 ? slope(0) : i === n ? slope(n - 1) : slope(i - 1) * slope(i) <= 0 ? 0 : 2 / (1 / slope(i - 1) + 1 / slope(i)));
    const i = xs.findLastIndex((a) => x >= a), h = xs[i + 1] - xs[i], u = (x - xs[i]) / h;
    return (2 * u ** 3 - 3 * u * u + 1) * ys[i] + (u ** 3 - 2 * u * u + u) * h * tangent(i) + (-2 * u ** 3 + 3 * u * u) * ys[i + 1] + (u ** 3 - u * u) * h * tangent(i + 1);
  }

  // ---------- 鏡頭：方向跟開場一樣、不轉。每一層一個停好的構圖，火車下高架時才平移到下一層 ----------
  const blend = (a, b, k) => {
    const e = smooth(k);
    return { f: a.f.clone().lerp(b.f, e), az: mix(a.az, b.az, e), el: mix(a.el, b.el, e), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), e)), ox: mix(a.ox, b.ox, e), oy: mix(a.oy, b.oy, e) };
  };
  // 每一站的畫面有多寬（世界單位）：城堡與鋪軌拉近到跟開場差不多大
  const VIEW = [92, 96, 112, 112];
  const HOLD = world.centers.slice(1).map((c, j) => Object.assign(c.clone(), { wide: VIEW[j] })).flatMap((c, j) => [[SL[j][1], c], [j < 3 ? SL[j + 1][0] - LEAD : world.line.length + 1, c]]);
  const holdAt = HOLD.map(([d]) => d), axis = (name) => HOLD.map(([, c]) => c[name]);
  const HX = axis("x"), HY = axis("y"), HZ = axis("z"), HW = axis("wide");
  function follow(head) {
    const f = new V3(along(holdAt, HX, head), along(holdAt, HY, head), along(holdAt, HZ, head));
    // 一層梯田佔畫面寬的六成、靠右，左邊留給標題；直式置中、字在上面
    const wide = cam.aspect >= 1.3;
    return { f, az: open.az, el: open.el, d: along(holdAt, HW, head) * (wide ? 1 : 0.7) / (2 * HALF_FOV * Math.max(cam.aspect, 0.42)), ox: wide ? -0.17 : 0, oy: wide ? 0 : 0.1 };
  }
  // stage：0 是開場、1–4 是四站，小數代表走到一半
  function timeline(y) {
    const s = y / H, start = stopTops.map((t) => t / H - 0.5), end = start.map((a, i) => a + stopSpans[i] / H - 0.5); // 進度從「離頂端半屏」走到「黏住結束」
    const p = start.map((a, i) => clamp((s - a) / (end[i] - a))), hero = 1 - clamp(s / 0.35);
    const i = start.findLastIndex((a) => s >= a), stage = i < 0 ? clamp(s / start[0]) : i + 1 + (start[i + 1] === undefined ? 0 : clamp((s - end[i]) / (start[i + 1] - end[i])));
    if (reduced) {
      // 減少動態：不跟拍，直接換到那一站停好的畫面
      const at = s < start[0] * 0.5 ? -1 : Math.max(0, start.findLastIndex((a) => s >= a - 0.25)), head = at < 0 ? MILES.open : MILES.stops[at][1];
      return { p, hero, stage, head, pose: at < 0 ? open : follow(head) };
    }
    const head = along([0, ...start.flatMap((a, k) => [a, end[k]])], [MILES.open, ...MILES.stops.flat()], s);
    return { p, hero, stage, head, pose: blend(open, follow(head), clamp((head - MILES.open) / (SL[0][1] - MILES.open))) };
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
    { i: 0, side: 0, box: box(-21, -2, -8, -7, 14, 12) }, { i: 0, side: 1, box: box(7, -2, -8, 21, 14, 12) },
    { i: 2, box: box(-15, -3, -15, 15, 10, 15) }, { i: 3, box: box(-13, -3, -13, 13, 18, 13) },
  ];
  const ray = new THREE.Raycaster(), INERT = "a,button,#games,footer";
  function pick(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / CH) * 2), cam);
    const [toy] = ray.intersectObjects([desk.die, ...world.cars], true);
    if (toy) return { toy: desk.die.getObjectById(toy.object.id) ? "die" : "train" };
    let best = null;
    for (const h of HITS) {
      if (!groups[h.i].visible) continue;
      const p = ray.ray.intersectBox(h.box.clone().translate(groups[h.i].position), new V3()), d = p?.distanceTo(ray.ray.origin);
      if (p && (!best || d < best.d)) best = { ...h, d };
    }
    return best;
  }
  const on = { signal: events.signal };
  root.addEventListener("click", (e) => {
    if (held) return;
    const target = /** @type {Element} */ (e.target), act = /** @type {HTMLElement | null} */ (target.closest("[data-play]"));
    if (act) return units[Number(act.dataset.play)].play();
    if (target.closest(INERT)) return;
    const h = pick(e.clientX, e.clientY);
    if (h?.toy) (h.toy === "die" ? desk.play : units[1].play)();
    else if (h) units[h.i].play(h.side);
  }, on);
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") root.style.cursor = !(/** @type {Element} */ (e.target).closest(INERT)) && pick(e.clientX, e.clientY) ? "pointer" : "";
  }, on);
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
  const from = new V3(), to = new V3();
  function stepBlocks(T, over) {
    const P = T.pose, focal = H / 2 / HALF_FOV, d = P.d * 0.4, px = d / focal; // px：卡片那個深度上，一個畫面像素有多大
    blocks.forEach((b, i) => {
      const card = cards[i];
      size3.setScalar(0);
      if (card) {
        const r = card.el.getBoundingClientRect(), stagger = i % 4;
        // k：這張卡的進度。捲過去時一張一張成形，直接跳到目錄時整組一起
        const k = reduced ? 1 : clamp(Math.max((H * 1.02 - r.top - stagger * 26) / (H * 0.34), (over / H - 0.7 - stagger * 0.02) / 0.22)), e = smooth(k);
        card.el.style.opacity = String(clamp((k - 0.82) / 0.18));
        if (k > 0 && k < 1) {
          // 從兩節貨車上跳起來，拋物線飛到卡片的位置，邊飛邊攤平成卡片的大小與顏色
          world.cars[1 + (i % 2)].getWorldPosition(from); from.y += 1.2;
          to.set(((r.left + r.width / 2 - W / 2 + P.ox * W) * d) / focal, ((H / 2 - r.top - r.height / 2 - P.oy * H - over) * d) / focal, -d).applyMatrix4(cam.matrixWorld);
          X.lerpVectors(from, to, e); X.y += Math.sin(Math.PI * e) * 6;
          // 前半段還是一顆積木，快到了才攤開
          const cube = 1.7 * smooth(k / 0.1), open = smooth((k - 0.45) / 0.55);
          size3.set(mix(cube, r.width * px, open), mix(cube, r.height * px, open), mix(cube, 30 * px, open));
          q.setFromAxisAngle(b.axis, (1 - e) * 5).slerp(flat.identity(), open).premultiply(cam.quaternion);
          blockMesh.setColorAt(i, tint.copy(b.color).lerp(card.tint, open));
        }
      }
      blockMesh.setMatrixAt(i, matrix.compose(X, q, size3));
    });
    blockMesh.instanceMatrix.needsUpdate = true; blockMesh.instanceColor.needsUpdate = true;
  }
  function stepDrift(t, dt, T, over) {
    const P = T.pose, focal = H / 2 / HALF_FOV, live = reduced ? 0 : 1, shown = smooth((T.stage - 0.45) / 0.45) * (1 - smooth((over / H) * 2)); // 目錄進來就收掉，不搶卡片
    driftMesh.visible = shown > 0;
    // 文字那一塊不放方塊：飄近了就縮小到沒有。座標是畫面的 -1..1，y 往上
    const r = texts[clamp(Math.round(T.stage) - 1, 0, texts.length - 1)].getBoundingClientRect();
    const text = [(r.left / W) * 2 - 1.08, (r.right / W) * 2 - 0.92, 0.88 - (r.bottom / H) * 2, 1.12 - (r.top / H) * 2];
    drifts.forEach((b, i) => {
      // 越遠的捲得越慢；捲出畫面就從另一頭回來
      const yy = ((((b.y + (y / H) * (0.55 / b.d) + 1.45) % 2.9) + 2.9) % 2.9) - 1.45, d = P.d * b.d;
      const px = (b.x + Math.sin(t * 0.13 + b.phase) * 0.03 * live) * W / 2, py = yy * H / 2 + Math.sin(t * 0.4 + b.phase) * 8 * live;
      b.a += b.w * live * dt;
      X.set(((px + P.ox * W) * d) / focal, ((py - P.oy * H) * d) / focal, -d).applyMatrix4(cam.matrixWorld);
      driftMesh.setMatrixAt(i, matrix.compose(X, q.setFromAxisAngle(b.axis, b.a).premultiply(cam.quaternion), size3.setScalar((b.size * (phone ? 0.62 : 1) * d) / focal * shown * smooth(Math.max(text[0] - b.x, b.x - text[1], text[2] - yy, yy - text[3]) / 0.15))));
    });
    driftMesh.instanceMatrix.needsUpdate = true;
  }
  function stepText(T) {
    hero.style.opacity = String(T.hero); hero.style.transform = `translateY(${(1 - T.hero) * -60}px)`;
    hero.style.visibility = T.hero > 0.02 ? "" : "hidden";
    texts.forEach((c, i) => {
      const r = stops[i].getBoundingClientRect(), o = Math.min(clamp((H * 0.42 - r.top) / (H * 0.3)), clamp((r.bottom - H) / (H * 0.25)));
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

  const VOLLEY = PASS.map((at) => mile(...at));
  let y = window.scrollY, last = performance.now(), headWas = Infinity;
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
    light(P.f, 64);
    return { T, stage, over };
  }
  function draw(now, dt) {
    const t = now / 1000, { T, over } = aim(dt);
    stepCastles(t, dt);
    world.land.visible = over < H - 2; // 目錄蓋滿後場景已經捲出畫面，連影子都不用算
    desk.tick(t, dt); world.flow(t);
    world.train(t, dt, T.head); world.rail.tick(t, dt, T.head);
    // 火車穿過兩座城堡中間時，兩邊各開一砲，砲彈從車頂飛過：只算往前開過去的那一下，來回捲不會連發
    for (const [side, at] of VOLLEY.entries()) if (headWas < at && T.head >= at && !reduced && !field.busy(side)) field.fire(side, 1);
    headWas = T.head;
    if (!reduced) { props?.tick(t); if (world.land.visible) people.tick(t, dt, loco.copy(world.cars[0].position)); }
    units.forEach((u, i) => {
      groups[i].visible = world.land.visible;
      u.tick(t, dt, reduced ? 1 : T.p[i], cam.position);
    });
    stepText(T); syncCards(); stepBlocks(T, over); stepDrift(t, dt, T, over);
    renderer.render(scene, cam);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = now - last, dt = clamp(ms / 1000, 0.001, 0.05); last = now;
    // 對話框開著時（Radix 會把後面的頁面設成 aria-hidden）停在原畫面，把力氣留給對話框
    if (root.closest('[aria-hidden="true"]')) { spent = WARM_UP; counted = 0; return; }
    y += (window.scrollY - y) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
    draw(now, dt);
    if (busy()) { spent = WARM_UP; counted = 0; } else watchSpeed(ms);
  }
  // 開發模式掛出來給 scripts/launcher/export-home.mjs 匯出成自己的引擎讀的檔
  if (process.env.NODE_ENV !== "production") window.__home = { scene, cam, renderer, sun, world, desk, field, K, groups, runner, people, props: () => props, units, flock: { blockMesh, driftMesh, blocks, drifts, HITS, BLOCKS, DRIFT }, layout: () => ({ W, H, CH, open, stopTops, stopSpans, catalogTop }), aim, draw, timeline: (yy) => timeline(yy), track: { MILES, holdAt, HX, HY, HZ, HW, VIEW, VOLLEY, slopes: SL, length: world.line.length } };
  layout(); renderer.compile(scene, cam); // 材質在 warmUp 編過了，這裡只是把它們掛上
  mark("compiled");
  y = window.scrollY; last = performance.now();
  draw(last, 0.001);
  if (!held) raf = requestAnimationFrame(frame);
  mark("ready");

  // 畫面出來之後才補三個站上的玩具。每蓋好一站就對準它、畫到一張看不見的小圖上，
  // 模型與貼圖先送進顯示卡，捲到那一站的第一格才不會卡
  const furnished = (async function furnish() {
    const unseen = new THREE.WebGLRenderTarget(64, 64);
    try {
      await rest();
      const built = scenery(K, world.land, LAND_SCALE, DROP);
      await renderer.compileAsync(built.root, cam, scene); signal.throwIfAborted();
      props = built;
      for (const [i, make] of [[0, castleYard], [2, monopolyIsland], [3, gachaIsland]]) {
        await rest();
        if (i === 2) await glyphs; // 前兩站沒有字，不用等字型
        const unit = await make(K, groups[i], rest);
        if (i === 0) unit.play = meteor;
        await renderer.compileAsync(groups[i], cam, scene); signal.throwIfAborted();
        units[i] = unit;
        const here = y;
        y = stopTops[i] + H * 0.4; aim(0.001);
        renderer.setRenderTarget(unseen); renderer.render(scene, cam); renderer.setRenderTarget(null);
        y = here;
      }
      mark("furnished");
    } catch (error) {
      if (!signal.aborted) console.warn("首頁站上的玩具沒有蓋完", error);
    } finally {
      unseen.dispose();
    }
  })();

  if (hold) { await furnished; signal.throwIfAborted(); }

  return {
    dispose,
    /** 接著目前捲到的地方開始動，淡入蓋過舊場景；淡完才 resolve */
    async show() {
      held = false; y = window.scrollY; last = performance.now();
      draw(last, 0.001); raf = requestAnimationFrame(frame);
      canvas.style.opacity = "";
      await canvas.animate({ opacity: [0, 1] }, { duration: 300, easing: "ease" }).finished;
    },
    /** 開場方塊停好了：鏡頭拉遠。now 就直接到位（早就停好了） */
    reveal(now = false) { revealAt = now ? -Infinity : performance.now(); },
    /** 捲到第 s 屏時鏡頭在哪、車頭在畫面哪裡（0–1）：檢查運鏡有沒有頓挫用 */
    probe(s) {
      const T = timeline(s * H), P = T.pose, eye = dirOf(P.az, P.el).multiplyScalar(P.d).add(P.f), view = new THREE.PerspectiveCamera(26, cam.aspect, 5, 3000);
      view.position.copy(eye); view.lookAt(P.f); view.updateMatrixWorld();
      const loco = world.point(T.head).project(view);
      return { head: T.head, eye: eye.toArray(), d: P.d, loco: [loco.x / 2 + 0.5, 0.5 - loco.y / 2] };
    },
    /** 開場整個畫面（只有檯面），去背，給 scripts/home-stills.mjs 產生 .home-corner 用 */
    corner(width, height) {
      cancelAnimationFrame(raf); y = 0; draw(performance.now(), 0.001);
      blockMesh.visible = driftMesh.visible = false; scene.background = null; renderer.setClearColor(0, 0);
      renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.render(scene, cam);
      return canvas.toDataURL("image/png");
    },
    /** 單座島，去背，給 scripts/home-stills.mjs 產生各站的靜態圖用 */
    still(i, width, height, zoom) {
      cancelAnimationFrame(raf); y = 0; draw(performance.now(), 0.001);
      groups.forEach((g, k) => { g.visible = k === i; }); desk.root.visible = false; blockMesh.visible = driftMesh.visible = false; scene.background = null; renderer.setClearColor(0, 0);
      cam.position.copy(overview); cam.lookAt(dirOf(AZ, EL).negate().add(overview));
      const s = ISLANDS[i].wide, vw = W * zoom, vh = H * zoom;
      renderer.setPixelRatio(1); renderer.setSize(width, height, false);
      cam.setViewOffset(vw, vh, s.x * vw - width / 2, s.y * vh - height / 2, width, height); cam.updateMatrixWorld();
      light(groups[i].position, 32); renderer.render(scene, cam);
      return canvas.toDataURL("image/png");
    },
  };
}
