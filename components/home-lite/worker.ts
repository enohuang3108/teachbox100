// 首頁自己的引擎：worker＋OffscreenCanvas。兩個場景檔一邊收一邊畫（開場看得到的先到），
// 捲動時間軸、火車、鋪軌照 three.js 版（components/home/islands/scene.js、world.js）搬過來，會動的物件用 lib/gl/node.ts 的場景樹。
// 打包：node scripts/launcher/build-worker.mjs home（輸出 public/launcher/home-worker.*.js）
import { createRenderer, type Draw, type Renderer } from "@/lib/gl/renderer";
import { identity, lookAt, perspective, type V3 } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import { pixelRatio } from "@/lib/three-quality";
import { streamScene, type Built, type HomeFile, type Pose } from "./scene";

type Init = {
  type: "init";
  /** 啟動程式已經開始下載的場景檔（轉交過來的串流）；沒有就自己抓 url */
  body?: ReadableStream<Uint8Array>;
  url: string;
  size: number;
  /** 其餘的世界：開場畫完才抓 */
  rest: { url: string; size: number };
  reducedMotion?: boolean;
  /** 測試用：Chrome 不能對 worker 做 CPU 節流，這裡每段工作後再空轉 (slow-1) 倍的時間 */
  slow?: number;
};
/** width × height 是排版用的畫面（100svh），canvasHeight 是畫布實際的高（100lvh）：手機網址列伸縮時場景不跳 */
type View = { width: number; height: number; canvasHeight: number; dpr: number };
/** 捲動舞台的版面（頁面座標）：四站各從哪裡開始、多高，目錄從哪裡開始 */
type Layout = { stopTops: number[]; stopSpans: number[]; catalogTop: number };
type Message =
  | Init
  | ({ type: "canvas"; canvas: OffscreenCanvas } & View)
  | ({ type: "resize" } & View)
  | ({ type: "layout" } & Layout)
  | { type: "scroll"; y: number }
  | { type: "dispose" };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const marks: Record<string, number> = {};
const mark = (name: string) => (marks[name] = performance.timeOrigin + performance.now());
let slow = 1, reduced = false;
const spin = (start: number) => { if (slow <= 1) return; const until = performance.now() + (performance.now() - start) * (slow - 1); while (performance.now() < until); };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => ((k = clamp(k)), k * k * (3 - 2 * k));
const outBack = (k: number) => { k = clamp(k); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
const DEG = Math.PI / 180, HALF_FOV = Math.tan(13 * DEG);

let renderer: Renderer | null = null, canvas: OffscreenCanvas | null = null, view: View | null = null, file: HomeFile | null = null;
let layout: Layout | null = null, line: Float32Array | null = null;
const draws: Draw[] = [];
const roots: { node: Node; parent: Float32Array }[] = [];
const cars: Node[] = [], laid: { node: Node; rest: number }[] = [], blocks: { node: Node; i: number; s: V3; k: number }[] = [];
let flag: Node | null = null;
let firstTotal = 0, firstSeen = 0, dead = false, drawnOnce = false, complete = false, restStarted = false;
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
  if (!layout) return { head: T.MILES.open, pose: open };
  const s = y / H, start = layout.stopTops.map((t) => t / H - 0.5), end = start.map((a, i) => a + layout!.stopSpans[i] / H - 0.5);
  if (reduced) {
    // 減少動態：不跟拍，直接換到那一站停好的畫面
    const at = s < start[0] * 0.5 ? -1 : Math.max(0, start.findLastIndex((a) => s >= a - 0.25)), head = at < 0 ? T.MILES.open : T.MILES.stops[at][1];
    return { head, pose: at < 0 ? open : follow(head, open, aspect) };
  }
  const head = along([0, ...start.flatMap((a, k) => [a, end[k]])], [T.MILES.open, ...T.MILES.stops.flat()], s);
  return { head, pose: blend(open, follow(head, open, aspect), clamp((head - T.MILES.open) / (T.slopes[0][1] - T.MILES.open))) };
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
let lastHead: number | null = null, shown = 0, shadowMoved = false;
function animate(t: number, dt: number, head: number) {
  const C = file!.consts!;
  if (line) {
    const speed = lastHead === null ? 0 : Math.abs(head - lastHead) / Math.max(dt, 1e-3);
    if (head !== lastHead) shadowMoved = true;
    lastHead = head;
    cars.forEach((car, i) => {
      const d = head - i * C.GAP, p = lineAt(d);
      car.visible = d >= 0;
      car.position.set(p.x, p.y + C.RAIL_TOP - 0.14 * C.TRAIN + (speed > 2 && !reduced ? Math.abs(Math.sin(t * 18 + i * 2)) * 0.1 : 0), p.z);
      car.rotation.set(0, p.turn, p.pitch);
    });
  }
  // 車頭前面先鋪好兩節多
  if (laid.length) {
    const want = (head + 2.4 * C.CELL - C.from) / C.CELL, before = shown;
    shown += (want - shown) * (1 - Math.exp(-dt * 14));
    if (Math.abs(shown - before) > 1e-4) shadowMoved = true;
    laid.forEach((r, i) => { const k = clamp(shown - i + 0.02); r.node.visible = k > 0.02; r.node.position.y = r.rest + (1 - outBack(k)) * 5; r.node.scale.setScalar(0.4 + 0.6 * k); });
    for (const b of blocks) {
      const gone = shown > b.i - 0.4, k = b.k + ((gone ? 0 : 1) - b.k) * (1 - Math.exp(-dt * 12));
      if (Math.abs(k - b.k) > 1e-4) shadowMoved = true;
      b.k = k; b.node.visible = k > 0.02; b.node.scale.set(b.s[0] * k, b.s[1] * k, b.s[2] * k);
    }
  }
  if (flag && !reduced) flag.rotation.y = Math.sin(t * 3) * 0.3;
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
    else if (item.role === "block") blocks.push({ node: item.node, i: item.i, s: item.node.scale.toArray(), k: 1 });
    else if (item.role === "flag") { flag = item.node; for (const d of item.draws) d.cast = false; } // 一直在擺：不投影子，陰影圖才不用每格重畫
    item.node.updateWorld(item.parent);
  }
  shadowMoved = true;
}

async function init(m: Init) {
  mark("start");
  slow = m.slow ?? 1;
  reduced = !!m.reducedMotion;
  rest = m.rest;
  const body = m.body ?? (await fetch(m.url, { priority: "high" } as RequestInit)).body!;
  await streamScene(body, m.size, {
    onHeader(f) {
      mark("header");
      file = f;
      firstTotal = f.items.length;
      if (renderer) setup();
    },
    onItem(item) {
      const t0 = performance.now();
      take(item);
      firstSeen++;
      if (firstSeen === 1) mark("first-draw");
      spin(t0);
    },
    onLine(l) { line = l; },
  });
  mark("arrived");
}

/** 其餘的世界：開場畫完才抓，不跟開場搶頻寬 */
async function loadRest() {
  if (restStarted || !rest) return;
  restStarted = true;
  const res = await fetch(rest.url);
  await streamScene(res.body!, rest.size, { onHeader() {}, onItem: take });
  mark("rest");
  ctx.postMessage({ type: "rest", marks });
}

function setup() {
  renderer!.setLook({ sideRight: file!.sideRight!, shadowColor: file!.shadowColor! });
  place();
}

function attach(m: { canvas: OffscreenCanvas } & View) {
  const t0 = performance.now();
  mark("canvas");
  canvas = m.canvas;
  view = m;
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return ctx.postMessage({ type: "fail" });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; ctx.postMessage({ type: "fail", error: "webglcontextlost" }); });
  // 先清一格：畫布在頁面第一次上畫面時就掛好，之後的每一格不用等主執行緒
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  renderer = createRenderer(gl); // 趁場景檔還在路上，GPU 在背景編 shader
  if (file) setup();
  spin(t0);
  requestAnimationFrame(frame);
}

// 量測用：每秒回報這一秒最長的一格、畫了幾格、每格幾次繪製（scripts/perf-play.mjs 一類的腳本讀）
let statAt = 0, statMax = 0, statFrames = 0, statDraws = 0, prevNow = 0;
function stats(now: number) {
  if (prevNow) statMax = Math.max(statMax, now - prevNow);
  prevNow = now;
  statFrames++;
  statDraws += renderer?.drawCalls.last ?? 0; // 上一格的繪製次數（含陰影圖）
  if (now - statAt < 1000) return;
  ctx.postMessage({ type: "stats", maxGap: Math.round(statMax), frames: statFrames, draws: renderer?.drawCalls.last ?? 0, drawsAvg: Math.round(statDraws / statFrames) });
  statAt = now; statMax = 0; statFrames = 0; statDraws = 0;
}

// ---------- 每一格 ----------
let scrollTarget = 0, y = 0, last = 0;
function frame(now: number) {
  if (dead) return;
  requestAnimationFrame(frame);
  if (!renderer || !file || !view || !draws.length) return;
  stats(now);
  const t0 = performance.now();
  const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.001;
  last = now;
  y += (scrollTarget - y) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
  if (Math.abs(scrollTarget - y) < 0.05) y = scrollTarget;
  const { width: W, height: H, canvasHeight: CH } = view, aspect = W / H;
  const { head, pose: P } = timeline(y, H, aspect);
  animate(now / 1000, dt, head);
  for (const r of roots) r.node.updateWorld(r.parent);
  // 目錄進來後，島跟著頁面一起往上捲走；目錄蓋滿就不用畫
  const over = layout ? Math.max(0, y + H - layout.catalogTop) : 0;
  const dir = dirOf(P.az, P.el), eye: V3 = [P.f[0] + dir[0] * P.d, P.f[1] + dir[1] * P.d, P.f[2] + dir[2] * P.d];
  const { fov, near, far } = file.camera!;
  renderer.setCamera(lookAt(identity(), eye, P.f), perspective(identity(), { fov, aspect, near, far, view: { fullWidth: W, fullHeight: H, offsetX: P.ox * W, offsetY: P.oy * H + over, width: W, height: CH } }));
  sunAt(P.f, 64);
  if (shadowMoved) { renderer.invalidateShadow(); shadowMoved = false; }
  renderer.render(over < H - 2 ? draws : []);
  spin(t0);
  if (!drawnOnce) {
    drawnOnce = true;
    mark("drawn");
    ctx.postMessage({ type: "drawn", marks, count: firstSeen, total: firstTotal });
  }
  if (!complete && firstSeen === firstTotal) {
    complete = true;
    mark("complete");
    ctx.postMessage({ type: "complete", marks, drawCalls: renderer.drawCalls.last });
    void loadRest().catch((error) => ctx.postMessage({ type: "fail", error: String((error as Error)?.stack ?? error) }));
  }
}

ctx.onmessage = ({ data }: MessageEvent<Message>) => {
  if (data.type === "init") init(data).catch((error) => ctx.postMessage({ type: "fail", error: String((error as Error)?.stack ?? error) }));
  else if (data.type === "canvas") attach(data);
  else if (data.type === "resize") { view = data; place(); }
  else if (data.type === "layout") layout = data;
  else if (data.type === "scroll") scrollTarget = data.y;
  else if (data.type === "dispose") { dead = true; renderer?.dispose(); ctx.close(); }
};
