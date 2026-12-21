// 圈叉搶答自己的引擎：跑在 worker 的 OffscreenCanvas 上（lib/gl/worker-shell.ts 的共用骨架）。
// 場景由 three.js 版匯出（scripts/launcher/export-unit.mjs morris）；動畫照 components/morris/engine.js 逐段搬過來。
// 九顆格子按鈕在主執行緒：鏡頭一動就把格子投影後的外接框傳回去（type: "cells"）。
// 打包：node scripts/launcher/build-worker.mjs morris
import { identity, invert, lookAt, multiply, perspective, screenRect, type M4, type V3 } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import type { Draw, Renderer } from "@/lib/gl/renderer";
import { streamScene, type SceneFile } from "@/lib/gl/scene-file";
import { createViewport } from "@/lib/gl/viewport";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";

type Side = "red" | "blue";
type Cell = Side | null;
type Insets = { top: number; right: number; bottom: number; left: number };
interface Board { board: Cell[]; moving: Side | null; relocating: boolean; selectedFrom: number | null; winningLine: number[] | null }
interface MorrisFile extends SceneFile {
  named: { plain: number; win: number };
  extra: { FOV: number; CELL: number; GAP: number; RIM: number; MARGIN: number; BOARD: number; TILE_Y: number; W: number; D: number; TOUR_DEG: number };
}
interface Init extends BaseInit { size: number }

const DEG = Math.PI / 180, STRAIGHT = 89.9 * DEG;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

let file: MorrisFile | null = null, renderer: Renderer | null = null, still = false;
const viewport = createViewport(1.75);
let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const statics: Draw[] = [];
const roots: { node: Node; parent: Float32Array }[] = [];
const tiles: Node[] = [], banners: { g: Node; cloth: Node }[] = [], ghosts: { red?: Node; blue?: Node }[] = [];
const templates: Partial<Record<Side, { node: Node; parent: Float32Array }>> = {};
let arrived = 0, total = Infinity;

// ---------- 棋與動作（engine.js 的 add、remove、move、idle） ----------
interface Piece { side: Side; g: Node; draws: Draw[] }
const pieces: (Piece | null)[] = Array(9).fill(null);
let shown: Cell[] = Array(9).fill(null);
let hint: Omit<Board, "board"> = { moving: null, relocating: false, selectedFrom: null, winningLine: null };
let view: "tour" | "game" = "tour";
let acts: { at: number; ms: number; run: (k: number) => void }[] = [];
const busy = new Set<Piece>();
/** 下棋時才出現的棋：一直加在後面，收掉時拿出來 */
let live: Draw[] = [];
let shadowMoved = true;

const cellAt = (i: number): V3 => { const { CELL, TILE_Y } = file!.extra; return [((i % 3) - 1) * CELL, TILE_Y, (Math.floor(i / 3) - 1) * CELL]; };
function play(ms: number, run: (k: number) => void, delay = 0) {
  if (still) { run(1); return; }
  acts.push({ at: performance.now() + delay, ms, run });
}
const drop = (k: number) => (k < 0.7 ? 1 - (k / 0.7) ** 2 : -Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.12);

function make(side: Side): Piece {
  const t = templates[side]!, g = t.node.clone();
  g.visible = true;
  const draws = g.drawsDeep();
  live.push(...draws);
  roots.push({ node: g, parent: t.parent });
  return { side, g, draws };
}
function drop3d(p: Piece) {
  const gone = new Set(p.draws);
  live = live.filter((d) => !gone.has(d));
  const k = roots.findIndex((r) => r.node === p.g);
  if (k >= 0) roots.splice(k, 1);
}
function add(i: number, side: Side, delay = 0) {
  const { TILE_Y } = file!.extra;
  const p = make(side), g = p.g, [x, , z] = cellAt(i);
  g.position.set(x, TILE_Y + 5, z);
  pieces[i] = p; busy.add(p);
  if (!still) g.visible = delay === 0;
  // 從上面掉下來，落地壓扁一下再彈回
  play(520, (k) => {
    g.visible = true;
    g.position.y = TILE_Y + Math.max(0, drop(k)) * 5;
    const sq = k > 0.7 ? Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.22 : 0;
    g.scale.set(1 + sq, 1 - sq, 1 + sq);
    if (k === 1) { g.position.y = TILE_Y; g.scale.setScalar(1); busy.delete(p); }
  }, delay);
}
function remove(i: number) {
  const p = pieces[i]; if (!p) return; pieces[i] = null; busy.add(p);
  play(260, (k) => {
    p.g.scale.setScalar(1 - k);
    if (k === 1) { drop3d(p); busy.delete(p); }
  });
}
function move(from: number, to: number) {
  const p = pieces[from]!; pieces[from] = null; pieces[to] = p; busy.add(p);
  const a = p.g.position.toArray(), b = cellAt(to);
  // 拎起來沿著弧線搬過去
  play(560, (k) => {
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    p.g.position.set(mix(a[0], b[0], e), mix(a[1], b[1], e) + Math.sin(k * Math.PI) * 2.2, mix(a[2], b[2], e));
    p.g.rotation.y = Math.sin(k * Math.PI) * 0.4;
    if (k === 1) { p.g.position.set(...b); p.g.rotation.y = 0; busy.delete(p); }
  });
}

function idle(t: number, dt: number) {
  const { TILE_Y } = file!.extra;
  const { moving, relocating, selectedFrom, winningLine } = hint;
  pieces.forEach((p, i) => {
    if (!p || busy.has(p)) return;
    const g = p.g;
    let y = TILE_Y, spin = 0;
    if (winningLine?.includes(i)) y += Math.abs(Math.sin(t * 5 + winningLine.indexOf(i) * 0.6)) * 0.7;
    else if (relocating && p.side === moving) {
      // 搬棋：還沒選時自己的棋都在跳；選了的那枚抬起來慢慢轉
      if (selectedFrom === i) { y += 1.1 + Math.sin(t * 3) * 0.12; spin = t * 1.6; }
      else if (selectedFrom === null) y += Math.abs(Math.sin(t * 6 + i)) * 0.45;
    }
    const next = still ? (selectedFrom === i ? TILE_Y + 1.1 : TILE_Y) : mix(g.position.y, y, 1 - Math.exp(-dt * 18));
    if (Math.abs(next - g.position.y) > 1e-4 || (!still && g.rotation.y !== spin)) shadowMoved = true;
    g.position.y = next;
    if (!still) g.rotation.y = spin;
  });
  ghosts.forEach((pair, i) => {
    for (const g of [pair.red, pair.blue]) if (g) g.position.y = TILE_Y + (still ? 0 : 0.12 + Math.sin(t * 3 + i) * 0.1);
  });
  banners.forEach((b, s) => {
    const side: Side = s === 0 ? "red" : "blue", on = moving === side;
    // 輪到誰下棋，那一隊的旗飄得急一點
    b.cloth.rotation.y = still ? 0 : (on ? 0.3 : 0.14) * Math.sin(t * (on ? 7 : 3) + (side === "red" ? 0 : 1.7));
  });
}

function setBoard({ board, moving, relocating, selectedFrom, winningLine }: Board) {
  const added: number[] = [], removed: number[] = [];
  board.forEach((side, i) => {
    if (shown[i] === side) return;
    if (shown[i]) removed.push(i);
    if (side) added.push(i);
  });
  if (added.length === 1 && removed.length === 1 && shown[removed[0]] === board[added[0]] && !board[removed[0]]) move(removed[0], added[0]);
  else {
    for (const i of removed) remove(i);
    added.forEach((i, n) => add(i, board[i]!, n * 110));
  }
  shown = [...board];
  hint = { moving, relocating, selectedFrom, winningLine };
  const mats = file!.mats, { plain, win } = file!.named;
  tiles.forEach((t, i) => { for (const d of t.drawsDeep()) d.mat = mats[winningLine?.includes(i) ? win : plain]; });
  // 空格浮出正在下的那隊的淡棋：放棋時每個空格都有，搬棋要先選了才有
  ghosts.forEach((pair, i) => {
    const on = !!moving && !board[i] && (!relocating || selectedFrom !== null);
    if (pair.red) pair.red.visible = on && moving === "red";
    if (pair.blue) pair.blue.visible = on && moving === "blue";
  });
  shadowMoved = true;
}

// ---------- 鏡頭（engine.js 的 goal、aim） ----------
interface Pose { f: V3; az: number; el: number; d: number; ox: number; oy: number }
let pose: Pose | null = null, tourAz = -28;
const dirOf = (az: number, el: number): V3 => [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
function goal(t: number, dt: number): Pose {
  const { width, height } = viewport.current!, { FOV, W, D, BOARD, TILE_Y, TOUR_DEG } = file!.extra, HALF_FOV = Math.tan((FOV / 2) * DEG);
  const free = insets;
  const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
  const ox = (free.right - free.left) / 2 / width, oy = (free.bottom - free.top) / 2 / height;
  const fit = (w: number, h: number) => Math.max((h * height) / fh, (w * height) / fw) / 2 / HALF_FOV;
  if (view === "tour") {
    // 繞著島等速轉，遠近與高度慢慢變；減少動態時停在斜前方的全景
    if (!still) tourAz += dt * TOUR_DEG;
    const az = tourAz * DEG, el = (still ? 40 : 36 + 8 * Math.sin(t * 0.11)) * DEG;
    const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
    const near = still ? 1 : 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(t * 0.13));
    return { f: [0, 0.6, 0], az, el, d: fit((sx * W + sz * D) * near, ((sz * W + sx * D) * Math.sin(el) + 6) * near), ox, oy };
  }
  // 以棋面為中心，九格都留在圓鈕與題目框之間
  const span = BOARD + 0.25;
  return { f: [0, TILE_Y, 0], az: 0, el: STRAIGHT, d: fit(span, span), ox, oy };
}
let viewProj: M4 = identity();
function aim(t: number, dt: number, r: Renderer) {
  const to = goal(t, dt);
  // 巡禮可能繞了很多圈，開局只走到最近的正向角度
  if (pose) to.az += Math.round((pose.az - to.az) / (2 * Math.PI)) * 2 * Math.PI;
  const k = 1 - Math.exp(-dt * (view === "tour" ? 6 : 2.4));
  pose = !pose || still ? to : {
    f: [mix(pose.f[0], to.f[0], k), mix(pose.f[1], to.f[1], k), mix(pose.f[2], to.f[2], k)],
    az: mix(pose.az, to.az, k), el: mix(pose.el, to.el, k), d: Math.exp(mix(Math.log(pose.d), Math.log(to.d), k)), ox: mix(pose.ox, to.ox, k), oy: mix(pose.oy, to.oy, k),
  };
  const { width, height } = viewport.current!, { fov, near, far } = file!.camera!;
  const dir = dirOf(pose.az, pose.el), eye: V3 = [pose.f[0] + dir[0] * pose.d, pose.f[1] + dir[1] * pose.d, pose.f[2] + dir[2] * pose.d];
  const world = lookAt(identity(), eye, pose.f);
  const proj = perspective(identity(), { fov, aspect: width / height, near, far, view: { fullWidth: width, fullHeight: height, offsetX: pose.ox * width, offsetY: pose.oy * height, width, height } });
  r.setCamera(world, proj);
  viewProj = multiply(viewProj, proj, invert(identity(), world));
}

// 每格四個角投影到畫面，按鈕蓋住外接框；跟上次差不到半像素就不傳
let sent: number[] = [];
function sendCells() {
  const { width, height } = viewport.current!, { CELL, GAP, TILE_Y } = file!.extra, h = (CELL - GAP) / 2;
  const rects = Array.from({ length: 9 }, (_, i) => {
    const [x, , z] = cellAt(i);
    return screenRect(viewProj, [[x - h, TILE_Y, z - h], [x + h, TILE_Y, z - h], [x - h, TILE_Y, z + h], [x + h, TILE_Y, z + h]], width, height);
  }).flat();
  if (sent.length === rects.length && rects.every((v, i) => Math.abs(v - sent[i]) < 0.5)) return;
  sent = rects;
  shell.ctx.postMessage({ type: "cells", rects });
}

// ---------- 啟動：場景檔與畫布各自先到，兩個都有了才開始畫 ----------
const queued: Board[] = [];
async function init(m: Init) {
  still = m.reducedMotion;
  viewport.start(m.deviceMemory);
  await streamScene<MorrisFile>(await shell.body(m), m.size, {
    onHeader(f) {
      shell.mark("header");
      file = f;
      total = f.items.length;
      if (renderer) setup();
    },
    onItem(item) {
      const t0 = performance.now();
      arrived++;
      if (item.kind === "draw") statics.push(item.draw);
      else {
        statics.push(...item.draws);
        const root = { node: item.node, parent: item.parent };
        if (item.role === "piece") {
          // 範本：不畫，下棋時複製
          const side: Side = item.i === 0 ? "red" : "blue";
          templates[side] = root;
          const own = new Set(item.draws);
          for (let k = statics.length - 1; k >= 0; k--) if (own.has(statics[k])) statics.splice(k, 1);
        } else {
          roots.push(root);
          if (item.role === "tile") tiles[item.i] = item.node;
          else if (item.role === "banner") banners[item.i] = { g: item.node, cloth: item.node.getObjectByName("cloth")! };
          else if (item.role === "ghostRed") (ghosts[item.i] ??= {}).red = item.node;
          else if (item.role === "ghostBlue") (ghosts[item.i] ??= {}).blue = item.node;
        }
        item.node.updateWorld(item.parent);
      }
      if (arrived === 1) shell.mark("first-draw");
      // 最後一份到了就補做之前收到的盤面：之後的盤面訊息直接做（init 還在等貼圖解完，不能等它回來才補，順序會反）
      if (arrived === total) for (const b of queued.splice(0)) setBoard(b);
      shell.spin(t0);
    },
  });
  shell.mark("arrived");
}
function setup() {
  if (file!.sideRight) renderer!.setLook({ sideRight: file!.sideRight, shadowColor: file!.shadowColor! });
  if (file!.light) { renderer!.setLight(file!.light); viewport.shadow(file!.light.size); }
}

let last = 0, clothFrames = 0;
function frame(now: number, r: Renderer) {
  if (!file || !viewport.current || !statics.length) return false;
  viewport.watch(now);
  const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0;
  last = now;
  const t = now / 1000;
  if (acts.length) shadowMoved = true;
  acts = acts.filter((a) => {
    if (now < a.at) return true;
    const k = clamp((now - a.at) / a.ms); a.run(k); return k < 1;
  });
  if (banners.length === 2) idle(t, dt);
  for (const root of roots) root.node.updateWorld(root.parent);
  aim(t, dt, r);
  // 旗子一直在飄：它的影子小，每 3 格重畫一次就夠；棋在動時每格重畫
  if (!still && ++clothFrames % 3 === 0) shadowMoved = true;
  if (shadowMoved) { r.invalidateShadow(); shadowMoved = false; }
  r.render(live.length ? statics.concat(live) : statics);
  if (view === "game") sendCells();
  if (arrived === total) shell.complete({ drawCalls: r.drawCalls.last });
}

type Message =
  | { type: "resize"; width: number; height: number; dpr: number; insets: Insets }
  | { type: "view"; view: "tour" | "game" }
  | ({ type: "board" } & Board);
const shell = runWorker<Init>({
  init,
  canvas(r, c, m) {
    renderer = r;
    const v = m as unknown as { width: number; height: number; dpr: number; insets: Insets };
    insets = v.insets;
    viewport.size(v);
    viewport.attach(c, r);
    if (file) setup();
  },
  frame,
  message(raw) {
    const data = raw as unknown as Message;
    if (data.type === "resize") { insets = data.insets; viewport.size(data); }
    else if (data.type === "view") { view = data.view; sent = []; }
    else if (data.type === "board") { if (file && arrived === total) setBoard(data); else { queued.length = 0; queued.push(data); } }
  },
});
