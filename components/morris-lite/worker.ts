// 圈叉搶答自己的引擎：跑在 worker 的 OffscreenCanvas 上（lib/gl/stage.ts 的共用舞台）。
// 場景由 three.js 版匯出（scripts/launcher/export-unit.mjs morris）；動畫照 components/morris/engine.js 逐段搬過來。
// 九顆格子按鈕在主執行緒：鏡頭一動就把格子投影後的外接框傳回去（type: "cells"）。
// 打包：node scripts/launcher/build-worker.mjs morris
import { identity, screenRect, type M4, type V3 } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import type { Draw, Renderer } from "@/lib/gl/renderer";
import { follow, framing, orbitCamera, type Orbit } from "@/lib/gl/orbit";
import type { SceneFile } from "@/lib/gl/scene-file";
import { runStage } from "@/lib/gl/stage";

type Side = "red" | "blue";
type Cell = Side | null;
interface Board { board: Cell[]; moving: Side | null; relocating: boolean; selectedFrom: number | null; winningLine: number[] | null }
interface MorrisFile extends SceneFile {
  named: { plain: number; win: number };
  extra: { FOV: number; CELL: number; GAP: number; RIM: number; MARGIN: number; BOARD: number; TILE_Y: number; W: number; D: number; TOUR_DEG: number };
}
const DEG = Math.PI / 180, STRAIGHT = 89.9 * DEG;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const tiles: Node[] = [], banners: { g: Node; cloth: Node }[] = [], ghosts: { red?: Node; blue?: Node }[] = [];
const templates: Partial<Record<Side, { node: Node; parent: Float32Array }>> = {};
const file = () => stage.file!;

// ---------- 棋與動作（engine.js 的 add、remove、move、idle） ----------
interface Piece { side: Side; g: Node; draws: Draw[] }
const pieces: (Piece | null)[] = Array(9).fill(null);
let shown: Cell[] = Array(9).fill(null);
let hint: Omit<Board, "board"> = { moving: null, relocating: false, selectedFrom: null, winningLine: null };
let view: "tour" | "game" = "tour";
const busy = new Set<Piece>();

const cellAt = (i: number): V3 => { const { CELL, TILE_Y } = file().extra; return [((i % 3) - 1) * CELL, TILE_Y, (Math.floor(i / 3) - 1) * CELL]; };
const play: typeof stage.tweens.play = (...a) => stage.tweens.play(...a);
const drop = (k: number) => (k < 0.7 ? 1 - (k / 0.7) ** 2 : -Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.12);

function make(side: Side): Piece {
  const t = templates[side]!, g = t.node.clone();
  g.visible = true;
  return { side, g, draws: stage.spawn(g, t.parent) };
}
const drop3d = (p: Piece) => stage.despawn(p.g, p.draws);
function add(i: number, side: Side, delay = 0) {
  const { TILE_Y } = file().extra;
  const p = make(side), g = p.g, [x, , z] = cellAt(i);
  g.position.set(x, TILE_Y + 5, z);
  pieces[i] = p; busy.add(p);
  if (!stage.still) g.visible = delay === 0;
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
  const still = stage.still;
  const { TILE_Y } = file().extra;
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
    if (Math.abs(next - g.position.y) > 1e-4 || (!still && g.rotation.y !== spin)) stage.moved();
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
  const mats = file().mats, { plain, win } = file().named;
  tiles.forEach((t, i) => { for (const d of t.drawsDeep()) d.mat = mats[winningLine?.includes(i) ? win : plain]; });
  // 空格浮出正在下的那隊的淡棋：放棋時每個空格都有，搬棋要先選了才有
  ghosts.forEach((pair, i) => {
    const on = !!moving && !board[i] && (!relocating || selectedFrom !== null);
    if (pair.red) pair.red.visible = on && moving === "red";
    if (pair.blue) pair.blue.visible = on && moving === "blue";
  });
  stage.moved();
}

// ---------- 鏡頭（engine.js 的 goal、aim；幾何在 lib/gl/orbit.ts） ----------
let pose: Orbit | null = null, tourAz = -28;
function goal(t: number, dt: number): Orbit {
  const still = stage.still, { width, height } = stage.viewport.current!, { FOV, W, D, BOARD, TILE_Y, TOUR_DEG } = file().extra;
  const { fit, ox, oy } = framing(width, height, stage.insets, FOV);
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
  // 巡禮可能繞了很多圈，開局只走到最近的正向角度（follow 取最近的一圈）
  pose = follow(pose, goal(t, dt), stage.still || stage.settling ? 1 : 1 - Math.exp(-dt * (view === "tour" ? 6 : 2.4)));
  const { width, height } = stage.viewport.current!, cam = orbitCamera(pose, { ...file().camera!, width, height });
  r.setCamera(cam.world, cam.proj);
  viewProj = cam.viewProj;
}

// 每格四個角投影到畫面，按鈕蓋住外接框；跟上次差不到半像素就不傳
let sent: number[] = [];
function sendCells() {
  const { width, height } = stage.viewport.current!, { CELL, GAP, TILE_Y } = file().extra, h = (CELL - GAP) / 2;
  const rects = Array.from({ length: 9 }, (_, i) => {
    const [x, , z] = cellAt(i);
    return screenRect(viewProj, [[x - h, TILE_Y, z - h], [x + h, TILE_Y, z - h], [x - h, TILE_Y, z + h], [x + h, TILE_Y, z + h]], width, height);
  }).flat();
  if (sent.length === rects.length && rects.every((v, i) => Math.abs(v - sent[i]) < 0.5)) return;
  sent = rects;
  stage.shell.ctx.postMessage({ type: "cells", rects });
}

// ---------- 舞台：場景檔的節點怎麼收、每格做什麼、收什麼訊息 ----------
let clothFrames = 0;
type Message = { type: "view"; view: "tour" | "game" } | ({ type: "board" } & Board);
const stage = runStage<MorrisFile>({
  roles: {
    tile: (item) => { tiles[item.i] = item.node; },
    banner: (item) => { banners[item.i] = { g: item.node, cloth: item.node.getObjectByName("cloth")! }; },
    ghostRed: (item) => { (ghosts[item.i] ??= {}).red = item.node; },
    ghostBlue: (item) => { (ghosts[item.i] ??= {}).blue = item.node; },
    // 範本：不畫，下棋時複製
    piece: (item) => { templates[item.i === 0 ? "red" : "blue"] = { node: item.node, parent: item.parent }; return "hidden"; },
  },
  step(t, dt) {
    if (banners.length === 2) idle(t, dt);
    // 旗子一直在飄：它的影子小，每 3 格重畫一次就夠；棋在動時每格重畫
    if (!stage.still && ++clothFrames % 3 === 0) stage.moved();
  },
  camera: aim,
  after() { if (view === "game") sendCells(); },
  message(raw) {
    const data = raw as unknown as Message;
    if (data.type === "view") { view = data.view; sent = []; }
    // 場景還沒到齊：只留最新的盤面，到齊的當下補做
    else if (data.type === "board") stage.whenLoaded(() => setBoard(data), "board");
  },
});
