// 領地戰自己的引擎：跑在 worker 的 OffscreenCanvas 上（lib/gl/stage.ts 的共用舞台）。
// 島的大小照行列數變：場景檔只有零件（components/territory/parts.js 匯出），這裡照 components/territory/layout.ts 擺，跟 three.js 版同一份版面。
// 換大小不刪不建：島底改頂點、樹石與土地改擺放矩陣。動畫照 components/territory/engine.js 逐段搬過來，決勝在 finale.ts。
// 打包：node scripts/launcher/build-worker.mjs territory
import { CELL, cellAt, CROP, FLIP_MS, ISLAND_MARGIN, plantsFor, STAGGER_MS, STRAIGHT, sunFor, TILE_Y, TOUR_DEG, towerAt, type Plant } from "@/components/territory/layout";
import { identity, multiply, type M4, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { follow, framing, orbitCamera, type Orbit } from "@/lib/gl/orbit";
import type { Draw, Geo, Mat, Renderer } from "@/lib/gl/renderer";
import { sphereOf, sphereOfInstances, type SceneFile } from "@/lib/gl/scene-file";
import { runStage } from "@/lib/gl/stage";
import { stretchBatches, type Piece } from "@/lib/gl/stretch";
import type { Owner, Side } from "@/lib/territory/rules";
import { createFinale, type Finale, type FinaleParts } from "./finale";

export interface TerritoryFile extends SceneFile {
  named: { none: number; left: number; right: number };
  extra: { size: [number, number]; colors: Record<Side, { main: V3; light: V3 }> };
}
/** 一塊土地：owner 是現在的主人，shown 是畫面上的顏色（翻到一半才換） */
export interface Tile { node: Node; home: [number, number]; owner: Owner; shown: Owner }
interface Board { cols: number; rows: number; cells: Owner[]; changed: number[] }

const DEG = Math.PI / 180;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// ---------- 零件（場景檔到齊前先收著） ----------
const ground: Piece[] = [], towers: Node[] = [];
const plants: { kind: Plant["kind"]; draw: Draw; local: M4 }[] = [];
let tileGeo: Geo, finaleNode: Node;

// ---------- 島 ----------
let grid: { cols: number; rows: number } | null = null, tiles: Tile[] = [], resizeGround: (dw: number, dd: number) => void;
/** 三種顏色的土地各一次繪製，擺放矩陣照每塊的節點填 */
let tileDraws: { owner: Owner; draw: Draw }[] = [];
let tilesDirty = false;
const still = () => stage.still;

const instanced = (geo: Geo, mat: Mat, template?: Draw): Draw => ({ geo, mat, model: identity(), cast: template?.cast ?? true, receive: template?.receive ?? true, instances: { count: 0, matrices: new Float32Array(0), colors: null } });
/** 舞台只收節點：把一批繪製掛在一個不動的節點上 */
const place = (draws: Draw[]) => { const n = new Node(); n.draws.push(...draws); stage.spawn(n, identity()); };

/** 場景檔到齊後做一次：把零件變成舞台上的繪製 */
function assemble() {
  const file = stage.file!, { none, left, right } = file.named;
  const base = stretchBatches(ground);
  resizeGround = base.resize;
  place(base.draws);
  for (const p of plants) p.draw = instanced(p.draw.geo, p.draw.mat, p.draw);
  place(plants.map((p) => p.draw));
  tileDraws = ([[null, none], ["left", left], ["right", right]] as const).map(([owner, m]) => ({ owner, draw: instanced(tileGeo, file.mats[m]) }));
  place(tileDraws.map((t) => t.draw));
  for (const t of towers) stage.spawn(t, identity());
  finaleNode.visible = false;
  stage.spawn(finaleNode, identity());
}

/** 照行列擺好整座島；行列一樣就不動 */
function build(cols: number, rows: number) {
  if (grid?.cols === cols && grid.rows === rows) return;
  if (!grid) assemble();
  stopFinale();
  stage.tweens.clear();
  grid = { cols, rows };
  const { size } = stage.file!.extra;
  resizeGround(cols * CELL - size[0], rows * CELL - size[1]);
  tiles = Array.from({ length: cols * rows }, (_, i) => {
    const node = new Node(), home = cellAt(i, cols, rows);
    node.position.set(home[0], TILE_Y, home[1]);
    return { node, home, owner: null, shown: null };
  });
  for (const { draw } of tileDraws) draw.instances!.matrices = new Float32Array(tiles.length * 16);
  tilesDirty = true;
  const at = towerAt(cols, rows);
  towers[0].position.set(-at.x, 0, -at.z); towers[1].position.set(at.x, 0, at.z);
  const spots = plantsFor(cols, rows), spot = new Node();
  for (const { kind, draw, local } of plants) {
    const mine = spots.filter((p) => p.kind === kind), matrices = new Float32Array(mine.length * 16);
    mine.forEach((p, i) => {
      // 石頭壓扁、歪一點（three.js 版 models.js 的 rock）；樹整棵等比縮放
      if (kind === "rock") { spot.position.set(p.x, p.s * 0.35, p.z); spot.rotation.set(0.3, p.yaw, 0.2); spot.scale.set(p.s * 1.3, p.s * 0.9, p.s); }
      else { spot.position.set(p.x, 0, p.z); spot.rotation.set(0, 0, 0); spot.scale.setScalar(p.s); }
      spot.updateWorld();
      multiply(matrices.subarray(i * 16, i * 16 + 16), spot.matrixWorld, local);
    });
    Object.assign(draw.instances!, { count: mine.length, matrices });
    draw.bounds = sphereOfInstances(draw.geo, matrices, mine.length); draw.dirty = true;
  }
  stage.setLight({ ...stage.file!.light!, ...sunFor(cols, rows), target: [0, 0, 0] });
}

/** 動過的土地：照顏色分到三次繪製裡 */
function flushTiles() {
  // 每一塊都要更新：用 some() 會停在第一塊會動的
  for (const t of tiles) if (t.node.updateWorld()) tilesDirty = true;
  if (!tilesDirty) return;
  tilesDirty = false;
  for (const { owner, draw } of tileDraws) {
    const inst = draw.instances!;
    inst.count = 0;
    for (const t of tiles) if (t.shown === owner) inst.matrices.set(t.node.matrixWorld, inst.count++ * 16);
    draw.bounds = inst.count ? sphereOfInstances(draw.geo, inst.matrices, inst.count) : undefined; draw.dirty = true;
  }
  stage.moved();
}

/** 換成現在主人的顏色 */
const dye = (t: Tile) => { if (t.shown !== t.owner) { t.shown = t.owner; tilesDirty = true; } };
/** 平放回自己的格子 */
const flat = (t: Tile) => { t.node.setQuaternion(null); t.node.rotation.set(0, 0, 0); t.node.position.y = TILE_Y; };
function settle() { stage.tweens.clear(); for (const t of tiles) { dye(t); flat(t); } }

/** 翻面：跳起來、朝推進的方向轉半圈，側面朝上那一刻換成新主人的顏色 */
function flip(tile: Tile, owner: Owner, delay: number) {
  const turn = owner === "right" ? 1 : -1, n = tile.node;
  stage.tweens.play(FLIP_MS, (k) => {
    const e = smooth(k);
    n.position.y = TILE_Y + Math.sin(k * Math.PI) * 1.9;
    n.rotation.z = turn * Math.PI * (e < 0.5 ? e : e - 1);
    if (e >= 0.5 && tile.shown !== owner) { tile.shown = owner; tilesDirty = true; }
    if (k === 1) { n.position.y = TILE_Y; n.rotation.z = 0; }
  }, delay);
}

function setBoard({ cols, rows, cells, changed }: Board) {
  const fresh = grid?.cols !== cols || grid.rows !== rows;
  build(cols, rows);
  cells.forEach((owner, i) => {
    const tile = tiles[i];
    if (tile.owner === owner) return;
    const order = changed.indexOf(i);
    tile.owner = owner;
    // 不在 changed 裡又跟畫面不同的（重開、換棋盤）直接換，不播
    if (order < 0 || fresh) { dye(tile); flat(tile); }
    // 決勝的這一手由演出換色
    else if (cue) cue.changed = changed;
    else flip(tile, owner, order * STAGGER_MS);
  });
}

// ---------- 決勝（演出在 finale.ts） ----------
let finale: Finale | null = null;
/** 排好還沒開始：等這一手的盤面進來才知道是哪塊土地 */
let cue: { winner: Side; changed: number[] } | null = null;
function stopFinale() {
  cue = null;
  if (finale) { finale.dispose(); finale = null; settle(); }
}
function setFinale(winner: Side | null) {
  stopFinale();
  // 減少動態效果時頁面自己停一下就出結果
  if (!winner || !grid || still()) return;
  settle();
  cue = { winner, changed: [] };
}
function startFinale() {
  const { winner, changed } = cue!, { cols, rows } = grid!;
  cue = null;
  // 這一手最後換手的那塊；題目出完才分勝負就用贏家離棋盤中央最近的一塊
  const mine = tiles.flatMap((t, i) => (t.owner === winner ? [i] : [])).sort((a, b) => Math.hypot(...tiles[a].home) - Math.hypot(...tiles[b].home));
  finale = createFinale(parts!, {
    tiles, towers, target: changed.at(-1) ?? mine[0], span: Math.max(cols * CELL, rows * CELL * 1.5) + 7, dye,
    mat: stage.file!.mats[stage.file!.named[winner]], color: stage.file!.extra.colors[winner],
    say: (event) => stage.shell.ctx.postMessage({ type: event }),
  });
}
let parts: FinaleParts | null = null;

// ---------- 鏡頭（engine.js 的 goal、aim；幾何在 lib/gl/orbit.ts） ----------
let view: "tour" | "game" = "tour", pose: Orbit | null = null, tourAz = -24, swung = 0, cut = 0, eye: M4 = identity();
function goal(t: number, dt: number): Orbit {
  const { width, height } = stage.viewport.current!, { fit, fh, half, ox, oy } = framing(width, height, stage.insets, stage.file!.camera!.fov);
  const bw = grid!.cols * CELL, bd = grid!.rows * CELL;
  if (view === "tour") {
    const W = bw + ISLAND_MARGIN * 2, D = bd + ISLAND_MARGIN * 2;
    // 繞著島等速轉，遠近與高度慢慢變；減少動態時停在斜前方的全景
    if (!still()) tourAz += dt * TOUR_DEG;
    const az = tourAz * DEG, el = (still() ? 40 : 36 + 8 * Math.sin(t * 0.11)) * DEG;
    const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
    const near = still() ? 1 : 0.74 + 0.26 * (0.5 + 0.5 * Math.sin(t * 0.13));
    return { f: [0, 0.6, 0], az, el, d: fit((sx * W + sz * D) * near, ((sz * W + sx * D) * Math.sin(el) + 6) * near), ox, oy };
  }
  // 正上方往下看。高度不夠時靠近一點，最下面一列讓題目框蓋掉一小段，上緣貼齊
  const tall = bd + 0.8, d = fit(bw + 0.8, tall - CROP * CELL - 0.4), seen = (2 * half * d * fh) / height;
  return { f: [0, 0, Math.min(0, (seen - tall) / 2)], az: 0, el: STRAIGHT, d, ox, oy };
}
function aim(t: number, dt: number, r: Renderer) {
  const { width, height } = stage.viewport.current!;
  // 決勝時整個畫面都給演出，鏡頭不讓圓鈕；直拿的螢幕退遠一點才框得進來
  const shot = finale?.pose(Math.max(1, (1.5 * height) / width)), to = shot ? { ...shot, ox: 0, oy: 0 } : goal(t, dt);
  const jump = shot?.cut && shot.cut !== cut;
  cut = shot?.cut ?? 0;
  const k = jump || still() || stage.settling ? 1 : 1 - Math.exp(-dt * (shot ? shot.rate : view === "tour" ? 6 : 2.4));
  swung = mix(swung, shot?.roll ?? 0, k);
  pose = follow(pose, to, k);
  const s = finale && finale.shake > 0.002 ? finale.shake * pose.d * 0.014 : 0;
  const shake: V3 | undefined = s ? [(Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s] : undefined;
  const cam = orbitCamera(pose, { ...stage.file!.camera!, width, height, roll: swung, shake });
  r.setCamera(cam.world, cam.proj);
  eye = cam.world;
  // 天空、雲、塵土的 shader 先在背景編，演出開始才不會卡一下
  if (!warmed) { warmed = true; r.warm([{ kind: "basicTint", defines: ["TINT"] }, { kind: "basicTint", defines: ["INSTANCED", "TINT"] }]); }
}
let warmed = false;

// ---------- 舞台 ----------
type Message = { type: "view"; view: "tour" | "game" } | ({ type: "board" } & Board) | { type: "finale"; winner: Side | null };
const stage = runStage<TerritoryFile>({
  roles: {
    // 全部先收著，到齊才擺：還沒擺好的零件都疊在原點
    ground: ({ node, draws, extra }) => { ground.push({ draw: draws[0], at: node.position.toArray(), move: extra!.move as [number, number], grow: extra!.grow as [number, number] }); return "hidden"; },
    tile: ({ draws }) => { tileGeo = draws[0].geo; return "hidden"; },
    tower: ({ node, i }) => { towers[i] = node; return "hidden"; },
    plant: ({ draws, extra }) => { for (const draw of draws) plants.push({ kind: extra!.kind as Plant["kind"], draw, local: Float32Array.from(draw.model) }); return "hidden"; },
    finale: ({ node }) => { finaleNode = node; parts = finaleParts(node); return "hidden"; },
  },
  // 啟動程式帶來上次的行列數：不等 React 就先蓋好島；真的盤面到了不一樣再改（同一個 key，先到先蓋掉）
  init(m) { stage.whenLoaded(() => build(m.cols as number, m.rows as number), "board"); },
  step(_t, dt) {
    if (cue) startFinale();
    finale?.tick(dt, eye);
    flushTiles();
    if (finale) stage.moved();
  },
  camera: aim,
  message(raw) {
    const data = raw as unknown as Message;
    if (data.type === "view") view = data.view;
    else if (data.type === "finale") stage.whenLoaded(() => setFinale(data.winner), "finale");
    else if (data.type === "board") stage.whenLoaded(() => setBoard(data), "board");
  },
});

/** 決勝特效的零件照 finale.js 取的名字找 */
function finaleParts(root: Node): FinaleParts {
  root.traverse((n) => { for (const d of n.draws) if (d.mat.k === "basic" && (d.geo.colored || d.instances?.colors)) d.mat.tint = true; });
  const by = (name: string) => root.children.filter((c) => c.name === name);
  const puffs = by("puffs")[0].draws[0];
  puffs.bounds = undefined; // 塵土到處飛，不照外框挑
  const drop = by("drop")[0];
  drop.draws[0].bounds = sphereOf(drop.draws[0].geo);
  return { root, clouds: by("cloud").map((node) => ({ node, at: node.position.toArray() })), star: by("star")[0], comet: by("comet")[0], drop, puffs, waves: [0, 1, 2].map((i) => by(`wave${i}`)[0]) };
}
