// 首頁自己的引擎：worker＋OffscreenCanvas（lib/gl/worker-shell.ts 的共用骨架）。兩個場景檔一邊收一邊畫（開場看得到的先到），
// 捲動時間軸、火車、鋪軌照 three.js 版（components/home/islands/scene.js、world.js）搬過來，會動的物件用 lib/gl/node.ts 的場景樹。
// 打包：node scripts/launcher/build-worker.mjs home（輸出 public/launcher/home-worker.*.js）
import { createSlowWatch } from "@/lib/gl/slow-watch";
import type { Draw, Renderer } from "@/lib/gl/renderer";
import { identity, lookAt, perspective, type V3 } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import { LOWEST, startLevel } from "@/lib/three-quality";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import { canvasPixels } from "@/lib/gl/first-frame";
import { createGame } from "@/components/cannon-lite/game";
import { createRig } from "@/components/cannon-lite/rig";
import { parseScene } from "@/components/cannon-lite/scene";
import type { Geo, Mat } from "@/lib/gl/renderer";
import type { createFolk } from "./folk";
import { createToys } from "./toys";
import { createFlock, type Dom } from "./flock";
import { poolDraws } from "@/lib/gl/pool";
import type { ThemeKey } from "@/components/home/theme-key";
import { createPalette, dyeBytes, type ThemeTable } from "./palette";
import { invert, multiply } from "@/lib/gl/math";
import { quatFromEuler, quatAxisAngle, quatMul, type Quat } from "@/lib/gl/quat";
import { streamScene, type Built, type HomeFile, type Pose } from "./scene";

type Init = BaseInit & { keep: boolean;
  deviceMemory?: number;
  size: number;
  /** 其餘的世界：開場畫完才抓 */
  rest: { url: string; size: number };
  /** 兩座城堡與砲台（城堡戰的場景檔格式）：開場畫完才抓 */
  field: string;
  /** 六套配色的哪一套（theme-key.ts） */
  theme: ThemeKey;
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

let cap = 1.75, renderer: Renderer | null = null, canvas: OffscreenCanvas | null = null, view: View | null = null, file: HomeFile | null = null;
let layout: Layout | null = null, line: Float32Array | null = null;
let draws: Draw[] = [], syncPools = () => {};
const roots: { node: Node; parent: Float32Array }[] = [];
const cars: Node[] = [], laid: { node: Node; rest: number }[] = [], blocks: { node: Node; i: number; s: V3; k: number; gone: boolean }[] = [];
let flag: Node | null = null;
const glints: { node: Node; offset: number; fall: number }[] = [], sways: { node: Node; i: number; top: boolean }[] = [];
/** 大富翁站與扭蛋站的玩具（toys.ts）：第二個檔收齊才建 */
const toyNodes: Parameters<typeof createToys>[2] = [];
let toys: ReturnType<typeof createToys> | null = null;
let flock: ReturnType<typeof createFlock> | null = null, flockFile: HomeFile["flock"] | null = null, dom: Dom = { texts: [] };
// 鏡頭這一格的矩陣（點擊、方塊用）
let camWorld = identity(), camProj = identity(), camEye: V3 = [0, 0, 0];
let firstTotal = 0, firstSeen = 0, restStarted = false;
let rest: Init["rest"] | null = null;
/** 配色（palette.ts）；dyeRunner：逃跑的人偶是頂點色，換了要重新上傳 */
let palette: ReturnType<typeof createPalette> | null = null, dyeRunner = () => {};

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
  if (!layout) return { head: T.MILES.open, pose: open, p: [0, 0, 0, 0], stage: 0 };
  const s = y / H, start = layout.stopTops.map((t) => t / H - 0.5), end = start.map((a, i) => a + layout!.stopSpans[i] / H - 0.5);
  // 每一站捲進來的進度（玩具一格格翻開、扭蛋一顆顆掉進罩子）；減少動態時直接是 1
  const p = reduced ? start.map(() => 1) : start.map((a, i) => clamp((s - a) / (end[i] - a)));
  // stage：0 是開場、1–4 是四站，小數代表走到一半（背景方塊何時浮出來、避開哪一站的字）
  const si = start.findLastIndex((a) => s >= a), stage = si < 0 ? clamp(s / start[0]) : si + 1 + (start[si + 1] === undefined ? 0 : clamp((s - end[si]) / (start[si + 1] - end[si])));
  if (reduced) {
    // 減少動態：不跟拍，直接換到那一站停好的畫面
    const at = s < start[0] * 0.5 ? -1 : Math.max(0, start.findLastIndex((a) => s >= a - 0.25)), head = at < 0 ? T.MILES.open : T.MILES.stops[at][1];
    return { head, pose: at < 0 ? open : follow(head, open, aspect), p, stage };
  }
  const head = along([0, ...start.flatMap((a, k) => [a, end[k]])], [T.MILES.open, ...T.MILES.stops.flat()], s);
  return { head, pose: blend(open, follow(head, open, aspect), clamp((head - T.MILES.open) / (T.slopes[0][1] - T.MILES.open))), p, stage };
}
// 影子範圍跟著鏡頭的焦點，位置對齊陰影圖的格子（scene.js 的 light）
const SUN: V3 = (() => { const l = Math.hypot(-22, 40, 20); return [-22 / l, 40 / l, 20 / l]; })();
let lightAt = "", shadowAge = 0;
function sunAt(focus: V3, reach: number) {
  const r = lookAt(identity(), SUN, [0, 0, 0]); // 欄是太陽座標的 x、y、z 軸
  const ax: V3 = [r[0], r[1], r[2]], ay: V3 = [r[4], r[5], r[6]], az: V3 = [r[8], r[9], r[10]];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const texel = (reach * 2) / file!.light!.size;
  const qx = Math.round(dot(focus, ax) / texel) * texel, qy = Math.round(dot(focus, ay) / texel) * texel, qz = dot(focus, az);
  const target = [0, 1, 2].map((i) => ax[i] * qx + ay[i] * qy + az[i] * qz) as V3;
  const key = `${qx}|${qy}|${qz.toFixed(3)}`;
  if (key === lightAt) return false; // 影子範圍沒動：陰影圖不用重畫
  lightAt = key;
  renderer!.setLight({ ...file!.light!, target, position: target.map((v, i) => v + SUN[i] * 200) as V3, camera: { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 420 } });
  return true;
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
function animate(t: number, dt: number, head: number, real: number) {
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
    shown += (want - shown) * (1 - Math.exp(-real * 14));
    if (Math.abs(shown - before) > 1e-4) shadowMoved = true;
    laid.forEach((r, i) => { const k = clamp(shown - i + 0.02); r.node.visible = k > 0.02; r.node.position.y = r.rest + (1 - outBack(k)) * 5; r.node.scale.setScalar(0.4 + 0.6 * k); });
    for (const b of blocks) {
      const gone = shown > b.i - 0.4, k = b.k + ((gone ? 0 : 1) - b.k) * (1 - Math.exp(-real * 12));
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
let folk: ReturnType<typeof createFolk> | null = null, idleFrames = 0;
/** 還沒放進場景的人羊：頂點很多，一格放一群，開場才不會停一下。開場看得到的在第一群 */
const arriving: Draw[][] = [];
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
  const { runner, themes } = F as unknown as { runner: { geos: [Geo, Geo]; mat: Mat }; themes: ThemeTable };
  palette!.mats(F.mats, themes);
  const skins = runner.geos.map((geo) => { const bytes = new Uint8Array(buffer, bodyAt + geo.col!, geo.v * 4); return { geo, bytes, base: bytes.slice() }; });
  // 從場景檔的本體上色再讓渲染器重傳；正在跑的那幾個跑完就沒了，不用追
  dyeRunner = () => { for (const s of skins) { s.bytes.set(dyeBytes(s.base, themes, palette!.theme)); renderer!.freeGeo(s.geo); } };
  dyeRunner();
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

// ---------- 開場檯面的骰子：點了翻滾（models.js 的 plinth.play、tick） ----------
let die: Node | null = null, dieY = 0, dieRoll: { t: number; from: Quat; turns: V3; rock: number } | null = null;
function rollDeskDie() {
  if (dieRoll || !die) return;
  // 往前翻 2–4 個四分之一圈，再隨機側翻、轉向；都是整數圈，落地一定正面朝上
  const quarter = (lo: number, n: number) => ((lo + Math.floor(Math.random() * n)) * Math.PI) / 2;
  dieRoll = { t: 0, from: die.quaternion ?? quatFromEuler(die.rotation.toArray()), turns: [quarter(2, 3), quarter(0, 4), quarter(0, 2)], rock: Math.random() < 0.5 ? -1 : 1 };
}
function stepDeskDie(dt: number) {
  if (!die || !dieRoll || reduced) return;
  // 拋起翻滾 0.4 秒（拋物線、轉速越來越慢），落地再小彈一下、晃回正
  const AIR = 0.4, HOP = 0.18, t = (dieRoll.t += dt), [x, y, z] = dieRoll.turns, from = dieRoll.from;
  const spin = (e: number) => quatMul(quatFromEuler([x * e, y * e, z * e]), from);
  if (t < AIR) { const u = t / AIR; die.position.y = dieY + 12 * u * (1 - u); die.setQuaternion(spin(1 - (1 - u) ** 2)); }
  else if (t < AIR + HOP) { const u = (t - AIR) / HOP; die.position.y = dieY + 2 * u * (1 - u); die.setQuaternion(quatMul(quatAxisAngle([1, 0, 0], dieRoll.rock * 0.2 * Math.sin(Math.PI * u) * (1 - u)), spin(1))); }
  else { die.position.y = dieY; die.setQuaternion(spin(1)); dieRoll = null; }
  shadowMoved = true;
}

// ---------- 點擊：從鏡頭射出一條線，看打中哪個玩具或哪一站（scene.js 的 pick） ----------
/** 射線打中球（包住這個繪製）：回傳距離或 null */
function hitSphere(o: V3, d: V3, draw: Draw) {
  if (!draw.bounds || draw.visible === false) return null;
  const m = draw.model, [cx, cy, cz] = draw.bounds.c;
  const c: V3 = [m[0] * cx + m[4] * cy + m[8] * cz + m[12], m[1] * cx + m[5] * cy + m[9] * cz + m[13], m[2] * cx + m[6] * cy + m[10] * cz + m[14]];
  const r = draw.bounds.r * Math.sqrt(Math.max(m[0] ** 2 + m[1] ** 2 + m[2] ** 2, m[4] ** 2 + m[5] ** 2 + m[6] ** 2, m[8] ** 2 + m[9] ** 2 + m[10] ** 2));
  const oc: V3 = [c[0] - o[0], c[1] - o[1], c[2] - o[2]], t = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2];
  const far = oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - t * t;
  return t > 0 && far <= r * r ? t : null;
}
function hitBox(o: V3, d: V3, min: V3, max: V3) {
  let lo = 0, hi = Infinity;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < min[a] || o[a] > max[a]) return null; continue; }
    let t1 = (min[a] - o[a]) / d[a], t2 = (max[a] - o[a]) / d[a];
    if (t1 > t2) [t1, t2] = [t2, t1];
    lo = Math.max(lo, t1); hi = Math.min(hi, t2);
    if (lo > hi) return null;
  }
  return lo;
}
function pick(x: number, y: number): { toy?: "die" | "train"; i?: number; side?: number | null } | null {
  if (!view || !file) return null;
  const nx = (x / view.width) * 2 - 1, ny = 1 - (y / view.canvasHeight) * 2;
  const inv = invert(identity(), multiply(identity(), camProj, invert(identity(), camWorld)));
  const un = (z: number): V3 => { const w = inv[3] * nx + inv[7] * ny + inv[11] * z + inv[15]; return [(inv[0] * nx + inv[4] * ny + inv[8] * z + inv[12]) / w, (inv[1] * nx + inv[5] * ny + inv[9] * z + inv[13]) / w, (inv[2] * nx + inv[6] * ny + inv[10] * z + inv[14]) / w]; };
  const a = un(-1), b = un(1), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), dir: V3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
  // 先看骰子、火車（玩具本身），再看各站的範圍
  const nearest = (nodes: (Node | null | undefined)[]) => {
    let best: number | null = null;
    for (const n of nodes) n?.traverse((c) => { for (const d of c.draws) { const t = hitSphere(a, dir, d); if (t !== null && (best === null || t < best)) best = t; } });
    return best;
  };
  const tDie = nearest([die]), tTrain = nearest(cars);
  if (tDie !== null || tTrain !== null) return { toy: tTrain === null || (tDie !== null && tDie < tTrain) ? "die" : "train" };
  if (!flockFile) return null;
  let best: { i: number; side: number | null; t: number } | null = null;
  for (const h of flockFile.hits) {
    const g = flockFile.groups[h.i], t = hitBox(a, dir, [h.min[0] + g[0], h.min[1] + g[1], h.min[2] + g[2]], [h.max[0] + g[0], h.max[1] + g[1], h.max[2] + g[2]]);
    if (t !== null && (!best || t < best.t)) best = { i: h.i, side: h.side, t };
  }
  return best;
}
function act(hit: ReturnType<typeof pick>) {
  if (!hit) return;
  if (hit.toy === "die") rollDeskDie();
  else if (hit.toy === "train") { toot = 1; folk?.cheer(); }
  else if (hit.i === 0) meteor(hit.side ?? undefined);
  else if (hit.i === 2) toys?.rollDice();
  else if (hit.i === 3) toys?.drawCapsule();
}

// ---------- 太慢時的退路：先降像素，再降像素並關陰影，還是很慢就放棄 3D；順了會升回來 ----------
let speed = createSlowWatch({ tooSlow: 45 });
let level = 0, stopped = false, warming = false, keep = false;
/** 關陰影時記下原本會投影子的，升回來才還得回去 */
const dimmed = new Set<Draw>();
function watchSpeed(now: number) {
  const act = speed.step(now);
  if (act === null) return;
  if (act === "stop") { stopped = true; shell.fail("這台裝置跑不順，改放靜態圖"); return; }
  level = act;
  if (level < LOWEST) { for (const d of dimmed) d.cast = true; dimmed.clear(); }
  shadowMoved = true;
  place();
}

// ---------- 畫面大小 ----------
function place() {
  if (!view || !canvas) return;
  const { width: W, canvasHeight: CH, dpr } = view;
  const [w, h] = canvasPixels({ width: W, height: CH, dpr }, cap, level);
  // 大小沒變就不要設：設了會清空畫布，第一格要重新等主執行緒掛上
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  renderer?.setSize(canvas.width, canvas.height);
}

// ---------- 啟動：場景檔與畫布各自先到，兩個都有了才開始畫 ----------
/** 份數與頂點都不多的重複擺放（樹、石頭、柵欄）：拆開跟別的東西一起一次畫完 */
const few = (d: Draw) => { if (d.instances && d.mat.k === "toon" && d.instances.count * d.geo.v <= 6000) d.crowd = true; };
function take(item: Built) {
  (item.kind === "draw" ? [item.draw] : item.draws).forEach(few);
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
    else if (item.role === "deskDie") { die = item.node; dieY = item.node.position.y; }
    else toyNodes.push({ role: item.role, i: item.i, extra: item.extra as Record<string, number | boolean> | undefined, node: item.node, draws: item.draws });
    // 扭蛋每一顆各有顏色
    for (const d of item.draws) if (d.instances?.colors) palette!.tints(d.instances.colors, file!.themes!, "items", () => (d.dirty = true));
    item.node.updateWorld(item.parent);
  }
  shadowMoved = true;
}

async function init(m: Init) {
  reduced = m.reducedMotion;
  warming = !!m.warm;
  keep = m.keep;
  cap = m.cap;
  level = startLevel(m.deviceMemory);
  speed = createSlowWatch({ tooSlow: 45, start: level });
  rest = m.rest;
  fieldUrl = m.field;
  palette = createPalette(m.theme, (shadowColor) => renderer?.setLook({ sideRight: file!.sideRight!, shadowColor }));
  await streamScene(await shell.body(m), m.size, {
    onHeader(f) {
      shell.mark("header");
      file = f;
      palette!.mats(f.mats, f.themes!);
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
    onFolk(f) { folk = f; for (const d of f.draws) palette!.tints(d.instances!.colors!, file!.themes!, "folk", () => (d.dirty = true)); arriving.push(...f.groups); },
  });
  shell.mark("arrived");
}

/** 其餘的世界：開場畫完才抓，不跟開場搶頻寬 */
let restDone = false;
async function loadRest() {
  if (restStarted || !rest) return;
  restStarted = true;
  const res = await fetch(rest.url);
  let restFile: HomeFile | null = null;
  let decode: ((g: Geo) => Geo) | null = null;
  await streamScene(res.body!, rest.size, { onHeader(f) { restFile = f; if (f.toys) renderer!.warmLayers(true); palette!.mats(f.mats, file!.themes!); }, onItem: take, onDone(g) { decode = g; } });
  const R = restFile as HomeFile | null;
  if (R?.flock && decode) { flockFile = R.flock; flock = createFlock(R.flock, R.mats, (decode as (g: Geo) => Geo)(R.flock.geo), reduced); const drift = flock.draw; draws.push(drift); palette!.tints(drift.instances!.colors!, file!.themes!, "flock", () => (drift.dirty = true)); }
  if (R?.toys) toys = createToys(R.toys, R.mats, toyNodes, (text, max) => shell.ctx.postMessage({ type: "write", text, max }));
  // 收齊了：同形同材質的合成一批。扭蛋掉出來那顆不合：蓋子每次換材質
  const alone = new Set(toyNodes.filter((n) => n.role === "capsule").flatMap((n) => n.draws)), pooled = poolDraws(draws.filter((d) => !alone.has(d)), { toon: false }); // toon 由渲染器整批畫
  draws = [...draws.filter((d) => alone.has(d)), ...pooled.draws]; syncPools = pooled.sync;
  speed.restart(); // 新東西第一次畫要編 shader，那幾格不算慢
  restDone = true;
  shell.mark("rest");
  shell.ctx.postMessage({ type: "rest", marks: shell.marks });
}

function setup() {
  if (file!.folk) renderer!.warmHerd();
  palette!.shadow(file!.themes!);
  if (file!.lights) renderer!.setLights(file!.lights);
  place();
}

// ---------- 每一格 ----------
let scrollTarget = 0, y = 0, last = 0, asleep = false;
/** 主執行緒要知道這個捲動位置畫好了沒（一次跳很遠、回到首頁）：畫完回報一次 */
let jump = 0;
function frame(now: number, r: Renderer) {
  if (stopped || !file || !view || !draws.length) return false;
  // 滑過 logo 的預熱：人還在別頁（可能正在玩），畫好一格就停，進到首頁（stage.ts 送來版面）才繼續
  if (warming && !layout && firstSeen === firstTotal && shell.marks.drawn) return false;
  // 目錄蓋滿畫面：清空一次之後就整段不跑，看目錄時不佔 CPU 與顯示卡
  const covered = !!layout && scrollTarget >= layout.catalogTop - 2;
  if (covered && asleep) { last = now; return; }
  asleep = covered && restDone && !!game;
  if (covered) speed.restart();
  else if (layout && !keep) watchSpeed(now);
  if (stopped) return false;
  const real = last ? clamp((now - last) / 1000, 0.001, 0.25) : 0.001, dt = Math.min(real, 0.05);
  last = now;
  // 捲動位置由主執行緒平滑好傳來（跟標題、四站文字的淡入淡出用同一個數字）
  y = scrollTarget;
  const { width: W, height: H, canvasHeight: CH } = view, aspect = W / H;
  const { head, pose: P, p, stage } = timeline(y, H, aspect);
  palette?.step(dt);
  animate(now / 1000, dt, head, real);
  stepDeskDie(dt);
  castles(dt, head);
  // 人與羊一直在動：照 folk.js 每格寫回，陰影跟著重畫（three.js 版的陰影本來就每格重畫）
  // 人很小，熱氣球、轉盤很慢：只有它們在動時陰影圖每 3 格重畫一次（慢 1/20 秒看不出來），捲動、開砲時照樣每格重畫
  const next = arriving.shift();
  if (next) { draws.push(...next); shadowMoved = true; }
  if (folk && !reduced) { const c = cars[0]?.position; folk.tick(now / 1000, dt, c ? [c.x, c.y, c.z] : [1e4, 0, 0]); }
  if (((folk && !reduced) || toys) && ++idleFrames % 3 === 0) shadowMoved = true;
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
  camWorld = lookAt(identity(), eye, P.f);
  camProj = perspective(identity(), { fov, aspect, near, far, view: { fullWidth: W, fullHeight: H, offsetX: P.ox * W, offsetY: P.oy * H + over, width: W, height: CH } });
  camEye = eye;
  r.setCamera(camWorld, camProj);
  // 背景方塊照捲動飄
  if (flock) {
    flock.drift(now / 1000, dt, { W, H, pose: P, stage, y, over, camera: camWorld }, dom);
  }
  syncPools();
  // 捲動時火車與光每格都在動，陰影圖隔一格（降過畫質隔兩格）才重畫：影子慢 1/60 秒看不出來，繪製少三成。
  // 光跟陰影圖要一起換，不然影子會錯位
  const due = ++shadowAge > (level ? 2 : 1) || jump > 0 || firstSeen < firstTotal || !layout;
  if (due) {
    if (sunAt(P.f, 64)) shadowMoved = true;
    if (shadowMoved) { r.invalidateShadow(); shadowMoved = false; shadowAge = 0; }
  }
  const list = over < H - 2 ? (game ? game.draws(draws.slice()) : draws) : [];
  if (level >= LOWEST) for (const d of list) if (d.cast) { dimmed.add(d); d.cast = false; }
  r.render(list);
  if (jump) { shell.ctx.postMessage({ type: "placed", jump }); jump = 0; }
  if (firstSeen === firstTotal && (layout || !warming)) {
    shell.complete({ drawCalls: r.drawCalls.last });
    void loadRest().catch((error) => shell.fail(error));
    void loadField().catch((error) => shell.fail(error));
  }
}

const shell = runWorker<Init>({
  batch: true,
  bakeShadow: true,
  init,
  size(c, m) {
    canvas = c;
    view = m as unknown as View;
    place();
  },
  canvas(r) {
    renderer = r;
    if (file) setup();
  },
  frame,
  message(data) {
    if (data.type === "resize") { view = data as unknown as View; place(); }
    else if (data.type === "layout") layout = data as unknown as Layout;
    else if (data.type === "frame") { scrollTarget = data.y as number; if (data.jump) { jump = data.jump as number; asleep = false; } dom = { texts: data.texts as Dom["texts"] }; }
    // 點擊或滑過去：打中什麼（滑過去只回報有沒有，讓主執行緒換游標）
    else if (data.type === "pick") { const hit = pick(data.x as number, data.y as number); if (data.hover) shell.ctx.postMessage({ type: "hover", hit: !!hit }); else act(hit); }
    // 四站的動作按鈕（data-play）：城堡戰放隕石、全線通車鳴笛（大富翁、抽籤之後補）
    else if (data.type === "play") { if (data.i === 0) meteor(); else if (data.i === 1) { toot = 1; folk?.cheer(); } else if (data.i === 2) toys?.rollDice(); else if (data.i === 3) toys?.drawCapsule(); }
    // 換配色：形狀不動，只把顏色淡過去
    else if (data.type === "theme") { palette?.show(data.theme as ThemeKey, reduced); dyeRunner(); }
    // React 接手時問：整座世界是不是早就到了
    else if (data.type === "rest?") { if (restDone) shell.ctx.postMessage({ type: "rest" }); }
    // 紙籤：主執行緒寫好字的圖
    else if (data.type === "paper") toys?.setPaper(data.image as ImageBitmap);
  },
});
