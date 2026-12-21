// 首頁自己的引擎：worker＋OffscreenCanvas（lib/gl/worker-shell.ts 的共用骨架）。兩個場景檔一邊收一邊畫（開場看得到的先到），
// 捲動時間軸、火車、鋪軌照 three.js 版（components/home/islands/scene.js、world.js）搬過來，會動的物件用 lib/gl/node.ts 的場景樹。
// 打包：node scripts/launcher/build-worker.mjs home（輸出 public/launcher/home-worker.*.js）
import type { Draw, Renderer } from "@/lib/gl/renderer";
import { identity, lookAt, perspective, type V3 } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import { pixelRatio } from "@/lib/three-quality";
import { createGame } from "@/components/cannon-lite/game";
import { createRig } from "@/components/cannon-lite/rig";
import { parseScene } from "@/components/cannon-lite/scene";
import type { Geo, Mat } from "@/lib/gl/renderer";
import type { createFolk } from "./folk";
import { createToys } from "./toys";
import { streamScene, type Built, type HomeFile, type Pose } from "./scene";

type Init = BaseInit & {
  size: number;
  /** 其餘的世界：開場畫完才抓 */
  rest: { url: string; size: number };
  /** 兩座城堡與砲台（城堡戰的場景檔格式）：開場畫完才抓 */
  field: string;
};
/** width × height 是排版用的畫面（100svh），canvasHeight 是畫布實際的高（100lvh）：手機網址列伸縮時場景不跳 */
type View = { width: number; height: number; canvasHeight: number; dpr: number };
/** 捲動舞台的版面（頁面座標）：四站各從哪裡開始、多高，目錄從哪裡開始 */
type Layout = { stopTops: number[]; stopSpans: number[]; catalogTop: number };

let reduced = false;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => ((k = clamp(k)), k * k * (3 - 2 * k));
const outBack = (k: number) => { k = clamp(k); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
const DEG = Math.PI / 180, HALF_FOV = Math.tan(13 * DEG);

let renderer: Renderer | null = null, canvas: OffscreenCanvas | null = null, view: View | null = null, file: HomeFile | null = null;
let layout: Layout | null = null, line: Float32Array | null = null;
const draws: Draw[] = [];
const roots: { node: Node; parent: Float32Array }[] = [];
const cars: Node[] = [], laid: { node: Node; rest: number }[] = [], blocks: { node: Node; i: number; s: V3; k: number; gone: boolean }[] = [];
let flag: Node | null = null;
const glints: { node: Node; offset: number; fall: number }[] = [], sways: { node: Node; i: number; top: boolean }[] = [];
/** 大富翁站與扭蛋站的玩具（toys.ts）：第二個檔收齊才建 */
const toyNodes: Parameters<typeof createToys>[2] = [];
let toys: ReturnType<typeof createToys> | null = null;
let firstTotal = 0, firstSeen = 0, restStarted = false;
let rest: Init["rest"] | null = null;

// ---------- 鏡頭：scene.js 的 placeOpen、follow、timeline、aim ----------
const dirOf = (az: number, el: number): V3 => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
function openPose(aspect: number): Pose {
  const { wide, narrow } = file!.open!;
  // 比 13:10 窄就放不下左字右島：字在上、島在下（跟 home.css 同一條線）
  if (aspect < 1.3) return { ...narrow, ox: aspect < 0.8 ? 0.04 : -0.14, oy: -0.27 };
  return { ...wide, d: wide.d * Math.max(1, 1.6 / aspect), ox: 0, oy: 0 };
}
/** 單調的三次內插（Fritsch–Carlson）：里程跟著捲動走，每一段的快慢平順地接起來、不會倒退 */
function along(xs: number[], ys: number[], x: number) {
  const n = xs.length - 1;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n]) return ys[n];
  const slope = (i: number) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  const tangent = (i: number) => (i === 0 ? slope(0) : i === n ? slope(n - 1) : slope(i - 1) * slope(i) <= 0 ? 0 : 2 / (1 / slope(i - 1) + 1 / slope(i)));
  const i = xs.findLastIndex((a) => x >= a), h = xs[i + 1] - xs[i], u = (x - xs[i]) / h;
  return (2 * u ** 3 - 3 * u * u + 1) * ys[i] + (u ** 3 - 2 * u * u + u) * h * tangent(i) + (-2 * u ** 3 + 3 * u * u) * ys[i + 1] + (u ** 3 - u * u) * h * tangent(i + 1);
}
const blend = (a: Pose, b: Pose, k: number): Pose => {
  const e = smooth(k);
  return { f: [mix(a.f[0], b.f[0], e), mix(a.f[1], b.f[1], e), mix(a.f[2], b.f[2], e)], az: mix(a.az, b.az, e), el: mix(a.el, b.el, e), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), e)), ox: mix(a.ox, b.ox, e), oy: mix(a.oy, b.oy, e) };
};
function follow(head: number, open: Pose, aspect: number): Pose {
  const T = file!.track!;
  const f: V3 = [along(T.holdAt, T.HX, head), along(T.holdAt, T.HY, head), along(T.holdAt, T.HZ, head)];
  // 一層梯田佔畫面寬的六成、靠右，左邊留給標題；直式置中、字在上面
  const wide = aspect >= 1.3;
  return { f, az: open.az, el: open.el, d: (along(T.holdAt, T.HW, head) * (wide ? 1 : 0.7)) / (2 * HALF_FOV * Math.max(aspect, 0.42)), ox: wide ? -0.17 : 0, oy: wide ? 0 : 0.1 };
}
/** 捲到 y 時：開場→四站的進度、火車車頭的里程、鏡頭 */
function timeline(y: number, H: number, aspect: number) {
  const T = file!.track!, open = openPose(aspect);
  if (!layout) return { head: T.MILES.open, pose: open, p: [0, 0, 0, 0] };
  const s = y / H, start = layout.stopTops.map((t) => t / H - 0.5), end = start.map((a, i) => a + layout!.stopSpans[i] / H - 0.5);
  // 每一站捲進來的進度（玩具一格格翻開、扭蛋一顆顆掉進罩子）；減少動態時直接是 1
  const p = reduced ? start.map(() => 1) : start.map((a, i) => clamp((s - a) / (end[i] - a)));
  if (reduced) {
    // 減少動態：不跟拍，直接換到那一站停好的畫面
    const at = s < start[0] * 0.5 ? -1 : Math.max(0, start.findLastIndex((a) => s >= a - 0.25)), head = at < 0 ? T.MILES.open : T.MILES.stops[at][1];
    return { head, pose: at < 0 ? open : follow(head, open, aspect), p };
  }
  const head = along([0, ...start.flatMap((a, k) => [a, end[k]])], [T.MILES.open, ...T.MILES.stops.flat()], s);
  return { head, pose: blend(open, follow(head, open, aspect), clamp((head - T.MILES.open) / (T.slopes[0][1] - T.MILES.open))), p };
}
// 影子範圍跟著鏡頭的焦點，位置對齊陰影圖的格子（scene.js 的 light）
const SUN: V3 = (() => { const l = Math.hypot(-22, 40, 20); return [-22 / l, 40 / l, 20 / l]; })();
let lightAt = "";
function sunAt(focus: V3, reach: number) {
  const r = lookAt(identity(), SUN, [0, 0, 0]); // 欄是太陽座標的 x、y、z 軸
  const ax: V3 = [r[0], r[1], r[2]], ay: V3 = [r[4], r[5], r[6]], az: V3 = [r[8], r[9], r[10]];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const texel = (reach * 2) / file!.light!.size;
  const qx = Math.round(dot(focus, ax) / texel) * texel, qy = Math.round(dot(focus, ay) / texel) * texel, qz = dot(focus, az);
  const target = [0, 1, 2].map((i) => ax[i] * qx + ay[i] * qy + az[i] * qz) as V3;
  const key = `${qx}|${qy}|${qz.toFixed(3)}`;
  if (key === lightAt) return; // 影子範圍沒動：陰影圖不用重畫
  lightAt = key;
  renderer!.setLight({ ...file!.light!, target, position: target.map((v, i) => v + SUN[i] * 200) as V3, camera: { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 420 } });
}

// ---------- 火車與鋪軌：world.js 的 train、railZone.tick ----------
/** 里程 d 在鐵軌上的位置（land 的座標）：取樣表內插 */
function lineAt(d: number) {
  const L = file!.line!, T = file!.track!, at = (clamp(d, 0, T.length) / L.step), k = Math.min(L.n - 2, Math.floor(at)), u = at - k;
  const a = k * 5, b = a + 5, v = line!;
  let turn = v[b + 3] - v[a + 3];
  turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; // 走短的那一邊
  return { x: mix(v[a], v[b], u), y: mix(v[a + 1], v[b + 1], u), z: mix(v[a + 2], v[b + 2], u), turn: v[a + 3] + turn * u, pitch: mix(v[a + 4], v[b + 4], u) };
}
let lastHead: number | null = null, shown = 0, shadowMoved = false, toot = 0, steam = 0;
/** 車頭煙囪口：車頭座標 (0.29, 1.3, 0) 換到世界座標（world.js 的 localToWorld） */
const chimney = (car: Node): V3 => { const m = car.matrixWorld, x = 0.29, y = 1.3; return [m[0] * x + m[4] * y + m[12], m[1] * x + m[5] * y + m[13], m[2] * x + m[6] * y + m[14]]; };
function animate(t: number, dt: number, head: number) {
  const C = file!.consts!;
  if (toot > 0) { toot = Math.max(0, toot - dt * 1.4); shadowMoved = true; }
  if (line) {
    const speed = lastHead === null ? 0 : Math.abs(head - lastHead) / Math.max(dt, 1e-3);
    if (head !== lastHead) shadowMoved = true;
    lastHead = head;
    cars.forEach((car, i) => {
      const d = head - i * C.GAP, p = lineAt(d);
      car.visible = d >= 0;
      // 鳴笛：三節車廂依序跳一下
      const hop = Math.max(0, Math.sin((toot * 1.6 - i * 0.2) * Math.PI)) * (toot > 0 ? 1.1 : 0);
      car.position.set(p.x, p.y + C.RAIL_TOP - 0.14 * C.TRAIN + hop + (speed > 2 && !reduced ? Math.abs(Math.sin(t * 18 + i * 2)) * 0.1 : 0), p.z);
      car.rotation.set(0, p.turn, p.pitch);
    });
  }
  // 煙：停著慢慢冒，跑起來、鳴笛時冒得又多又大（粒子借城堡戰的）
  if (game && cars[0] && !reduced) {
    const speed = lastHead === null ? 0 : Math.abs(head - lastHead) / Math.max(dt, 1e-3);
    steam += dt * (1 + Math.min(8, speed * 0.12) + toot * 14);
    if (steam > 0.5 && cars[0].visible) {
      steam = 0;
      const [x, y, z] = chimney(cars[0]), big = speed > 6 || toot > 0;
      game.puff(x, y, z, { size: big ? 1 : 0.6, life: big ? 1.3 : 1.6, vy: 3.2, jitter: 0.8, color: "#ffffff" });
    }
  }
  // 車頭前面先鋪好兩節多
  if (laid.length) {
    const want = (head + 2.4 * C.CELL - C.from) / C.CELL, before = shown;
    shown += (want - shown) * (1 - Math.exp(-dt * 14));
    if (Math.abs(shown - before) > 1e-4) shadowMoved = true;
    laid.forEach((r, i) => { const k = clamp(shown - i + 0.02); r.node.visible = k > 0.02; r.node.position.y = r.rest + (1 - outBack(k)) * 5; r.node.scale.setScalar(0.4 + 0.6 * k); });
    for (const b of blocks) {
      const gone = shown > b.i - 0.4, k = b.k + ((gone ? 0 : 1) - b.k) * (1 - Math.exp(-dt * 12));
      // 鋪到這裡、樹石被清掉：冒一陣煙
      if (gone && !b.gone && game) {
        const m = b.node.matrixWorld;
        for (let i = 0; i < 7; i++) game.puff(m[12], m[13] + 1.5, m[14], { size: 0.5 + Math.random() * 0.5, life: 0.6, vy: 2.4, jitter: 9, color: i % 2 ? "#fff6e0" : "#dcd5ee" });
      }
      b.gone = gone;
      if (Math.abs(k - b.k) > 1e-4) shadowMoved = true;
      b.k = k; b.node.visible = k > 0.02; b.node.scale.set(b.s[0] * k, b.s[1] * k, b.s[2] * k);
    }
  }
  if (reduced) return;
  if (flag) flag.rotation.y = Math.sin(t * 3) * 0.3;
  // 瀑布的反光往下流（valley.js 的 flow）
  for (const g of glints) {
    const u = (t * 0.75 + g.offset) % 1;
    g.node.position.y = -2.45 - u * (g.fall - 2.45);
    g.node.scale.y = Math.max(0.001, Math.sin(u * Math.PI));
  }
  // 佈景左右擺（scenery.js 的 tick）
  for (const o of sways) o.node.rotation.y = o.top ? Math.sin(t * 0.35) * 0.4 : Math.sin(t * 2.6 + o.i) * 0.3;
}

// ---------- 兩座城堡：城堡戰的 game.ts（scene.js 的 stepCastles、VOLLEY、meteor） ----------
let folk: ReturnType<typeof createFolk> | null = null, folkFrames = 0;
let game: ReturnType<typeof createGame> | null = null, rigC: ReturnType<typeof createRig> | null = null;
let fieldUrl = "", fieldStarted = false, headWas = Infinity, nextSide = 1;
const down = [0, 0];
/** 碎塊、小人落地的高度（world.js 的 FIELD_PLAN.bare.ground）：城堡的高台是 0，其餘是梯田的地面 */
const KEEP_X = 14, LAND_Y = -1.5;
const ground = ([x, , z]: V3) => (Math.abs(x) > 28 || z < -16 || z > 20 ? null : Math.abs(Math.abs(x) - KEEP_X) < 7 && Math.abs(z) < 7 ? 0 : LAND_Y);
async function loadField() {
  if (fieldStarted || !fieldUrl || !renderer) return;
  fieldStarted = true;
  const res = await fetch(fieldUrl);
  const buffer = await new Response(res.body!.pipeThrough(new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer();
  const { file: F, bodyAt, f32 } = parseScene(buffer);
  renderer.setBody(buffer, bodyAt);
  rigC = createRig(F.teams.map((t) => Float32Array.from(t.castleParent)), reduced);
  const runner = (F as unknown as { runner: { geos: [Geo, Geo]; mat: Mat } }).runner;
  game = createGame(F, f32, rigC, { reducedMotion: reduced, events: { land() {}, collapsed() {}, flash() {} }, ground, runner });
  game.setHp(3);
  shadowMoved = true;
  shell.mark("field");
}
function castles(dt: number, head: number) {
  if (!game) return;
  // 火車穿過兩座城堡中間時，兩邊各開一砲：只算往前開過去的那一下，來回捲不會連發
  for (const [side, at] of file!.track!.VOLLEY.entries()) if (headWas < at && head >= at && !reduced && !game.busyAt(side)) game.fire(side, 1);
  headWas = head;
  // 第三下垮掉，過幾秒重新長出來
  for (let i = 0; i < 2; i++) { if (!game.collapsed(i) || (down[i] += dt) <= 4.2) continue; down[i] = 0; game.regrow(i); }
}
/** 隕石打在點到的那座城堡（按鈕就兩邊輪流） */
function meteor(side = (nextSide = 1 - nextSide)) {
  if (game && !game.busyAt(side)) game.fire(1 - side, 1, true, "meteor");
}

// ---------- 畫面大小 ----------
function place() {
  if (!renderer || !view || !file || !canvas) return;
  const { width: W, canvasHeight: CH, dpr } = view;
  const ratio = pixelRatio({ dpr, cap: 1.75, width: W, height: CH, level: 0 });
  canvas.width = Math.max(1, Math.round(W * ratio));
  canvas.height = Math.max(1, Math.round(CH * ratio));
  renderer.setSize(canvas.width, canvas.height);
}

// ---------- 啟動：場景檔與畫布各自先到，兩個都有了才開始畫 ----------
function take(item: Built) {
  if (item.kind === "draw") draws.push(item.draw);
  else {
    draws.push(...item.draws);
    roots.push({ node: item.node, parent: item.parent });
    if (item.role === "car") cars[item.i] = item.node;
    else if (item.role === "laid") laid[item.i] = { node: item.node, rest: item.node.position.y };
    else if (item.role === "block") blocks.push({ node: item.node, i: item.i, s: item.node.scale.toArray(), k: 1, gone: false });
    else if (item.role === "flag") { flag = item.node; for (const d of item.draws) d.cast = false; } // 一直在擺：不投影子，陰影圖才不用每格重畫
    else if (item.role === "glint") glints.push({ node: item.node, offset: item.extra!.offset as number, fall: item.extra!.fall as number });
    else if (item.role === "sway") sways.push({ node: item.node, i: item.i, top: !!item.extra?.top });
    else toyNodes.push({ role: item.role, i: item.i, extra: item.extra, node: item.node, draws: item.draws });
    item.node.updateWorld(item.parent);
  }
  shadowMoved = true;
}

async function init(m: Init) {
  reduced = m.reducedMotion;
  rest = m.rest;
  fieldUrl = m.field;
  await streamScene(await shell.body(m), m.size, {
    onHeader(f) {
      shell.mark("header");
      file = f;
      firstTotal = f.items.length;
      if (renderer) setup();
    },
    onItem(item) {
      const t0 = performance.now();
      take(item);
      firstSeen++;
      if (firstSeen === 1) shell.mark("first-draw");
      shell.spin(t0);
    },
    onLine(l) { line = l; },
    onFolk(f) { folk = f; draws.push(...f.draws); },
  });
  shell.mark("arrived");
}

/** 其餘的世界：開場畫完才抓，不跟開場搶頻寬 */
async function loadRest() {
  if (restStarted || !rest) return;
  restStarted = true;
  const res = await fetch(rest.url);
  let restFile: HomeFile | null = null;
  await streamScene(res.body!, rest.size, { onHeader(f) { restFile = f; }, onItem: take });
  const R = restFile as HomeFile | null;
  if (R?.toys) toys = createToys(R.toys, R.mats, toyNodes, (text, max) => shell.ctx.postMessage({ type: "write", text, max }));
  shell.mark("rest");
  shell.ctx.postMessage({ type: "rest", marks: shell.marks });
}

function setup() {
  renderer!.setLook({ sideRight: file!.sideRight!, shadowColor: file!.shadowColor! });
  if (file!.lights) renderer!.setLights(file!.lights);
  place();
}

// ---------- 每一格 ----------
let scrollTarget = 0, y = 0, last = 0;
function frame(now: number, r: Renderer) {
  if (!file || !view || !draws.length) return false;
  const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.001;
  last = now;
  y += (scrollTarget - y) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
  if (Math.abs(scrollTarget - y) < 0.05) y = scrollTarget;
  const { width: W, height: H, canvasHeight: CH } = view, aspect = W / H;
  const { head, pose: P, p } = timeline(y, H, aspect);
  animate(now / 1000, dt, head);
  castles(dt, head);
  // 人與羊一直在動：照 folk.js 每格寫回，陰影跟著重畫（three.js 版的陰影本來就每格重畫）
  // 人很小：只有人羊在動時陰影圖每 3 格重畫一次（慢 1/20 秒看不出來），捲動、開砲時照樣每格重畫
  if (folk && !reduced) { const c = cars[0]?.position; folk.tick(now / 1000, dt, c ? [c.x, c.y, c.z] : [1e4, 0, 0]); if (++folkFrames % 3 === 0) shadowMoved = true; }
  game?.step(now / 1000, dt);
  if (game?.busy()) shadowMoved = true;
  for (const root of roots) root.node.updateWorld(root.parent);
  // 目錄進來後，島跟著頁面一起往上捲走；目錄蓋滿就不用畫
  const over = layout ? Math.max(0, y + H - layout.catalogTop) : 0;
  const dir = dirOf(P.az, P.el), eye: V3 = [P.f[0] + dir[0] * P.d, P.f[1] + dir[1] * P.d, P.f[2] + dir[2] * P.d];
  // 開砲、隕石的震動（城堡戰的 game.ts 寫在 rig 上）
  const R = rigC?.rig;
  if (R) {
    if (R.shake > 0.003) for (let a = 0; a < 3; a++) eye[a] += (Math.random() - 0.5) * R.shake * 0.9;
    R.shake *= Math.exp(-dt * 6);
  }
  // 大富翁站、扭蛋站：捲進來的進度與鏡頭位置（棋子、紙籤轉向鏡頭）
  if (toys) { toys.tick(now / 1000, dt, p[2], p[3], eye); if (toys.busy()) shadowMoved = true; }
  const { fov, near, far } = file.camera!;
  r.setCamera(lookAt(identity(), eye, P.f), perspective(identity(), { fov, aspect, near, far, view: { fullWidth: W, fullHeight: H, offsetX: P.ox * W, offsetY: P.oy * H + over, width: W, height: CH } }));
  sunAt(P.f, 64);
  if (shadowMoved) { r.invalidateShadow(); shadowMoved = false; }
  r.render(over < H - 2 ? (game ? game.draws(draws.slice()) : draws) : []);
  if (firstSeen === firstTotal) {
    shell.complete({ drawCalls: r.drawCalls.last });
    void loadRest().catch((error) => shell.fail(error));
    void loadField().catch((error) => shell.fail(error));
  }
}

const shell = runWorker<Init>({
  init,
  canvas(r, c, m) {
    renderer = r;
    canvas = c;
    view = m as unknown as View;
    if (file) setup();
  },
  frame,
  message(data) {
    if (data.type === "resize") { view = data as unknown as View; place(); }
    else if (data.type === "layout") layout = data as unknown as Layout;
    else if (data.type === "scroll") scrollTarget = data.y as number;
    // 四站的動作按鈕（data-play）：城堡戰放隕石、全線通車鳴笛（大富翁、抽籤之後補）
    else if (data.type === "play") { if (data.i === 0) meteor(); else if (data.i === 1) { toot = 1; folk?.cheer(); } else if (data.i === 2) toys?.rollDice(); else if (data.i === 3) toys?.drawCapsule(); }
    // 紙籤：主執行緒寫好字的圖
    else if (data.type === "paper") toys?.setPaper(data.image as ImageBitmap);
  },
});
