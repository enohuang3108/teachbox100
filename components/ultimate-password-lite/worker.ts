// 終極密碼自己的引擎：跑在 worker 的 OffscreenCanvas 上（lib/gl/stage.ts 的共用舞台）。
// 島、台座、立石、樹石整座由 three.js 版匯出；洞的數量照範圍變（36、100、144、324），洞、刻線、光圈、石頭照
// components/ultimate-password/layout.ts 擺，跟 three.js 版同一份公式。動畫照 components/ultimate-password/engine.js 逐段搬過來。
// 洞的按鈕在主執行緒：鏡頭動了才把整批洞投影後的位置傳回去（type: "holes"）。
// 打包：node scripts/launcher/build-worker.mjs ultimate-password
import { angleOf, boxOf, BUTTON, cine, DEG, grid, grooves, HALF, HALO, HOLE, ISLAND_D, ISLAND_W, LAYERS, LINE, LINK_AT, pebbleSize, ribbon, runes, SOLVE, STRAIGHT, TOP, TOUR_DEG } from "@/components/ultimate-password/layout";
import type { StoneBoard } from "@/components/ultimate-password/PasswordStage";
import { identity, transform, type M4, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { follow, framing, orbitCamera, type Orbit } from "@/lib/gl/orbit";
import { quatFromUnitVectors } from "@/lib/gl/quat";
import type { BasicMat, Draw, Geo, Mat, Renderer } from "@/lib/gl/renderer";
import { sphereOfInstances, type SceneFile } from "@/lib/gl/scene-file";
import { runStage } from "@/lib/gl/stage";
import { carveMats, orbMat, ringMat } from "./materials";
import type { FirstBoard } from "./unit";

interface PasswordFile extends SceneFile {
  extra: {
    pillars: { x: number; z: number; h: number; rot: V3 }[];
    colors: { layers: V3[]; dark: V3; glow: V3; hot: V3; ring: V3; gold: V3; carved: V3 };
  };
}
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- 零件 ----------
/** 執行時才做的形狀：位置照外框壓成 16 位元，跟場景檔的一樣 */
function geoOf(pos: ArrayLike<number>, index: ArrayLike<number>, min?: V3, max?: V3): Geo {
  const lo: V3 = min ?? [Infinity, Infinity, Infinity], hi: V3 = max ?? [-Infinity, -Infinity, -Infinity];
  if (!min) for (let k = 0; k < pos.length; k++) { lo[k % 3] = Math.min(lo[k % 3], pos[k]); hi[k % 3] = Math.max(hi[k % 3], pos[k]); }
  const out = new Uint16Array(pos.length);
  for (let k = 0; k < pos.length; k++) { const a = k % 3; out[k] = Math.round(((pos[k] - lo[a]) / (hi[a] - lo[a] || 1)) * 65535); }
  return { v: pos.length / 3, i: index.length, min: lo, max: hi, big: false, flat: true, pos: 0, nor: 0, idx: 0, version: 0, arrays: { pos: out, nor: null, idx: Uint16Array.from(index) } };
}
/** 直立的方形，邊長 1（three.js 的 PlaneGeometry） */
const card = () => geoOf([-0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 0], [0, 2, 1, 2, 3, 1]);
const instanced = (geo: Geo, mat: Mat, count = 0, colored = false, more: Partial<Draw> = {}): Draw =>
  ({ geo, mat, model: identity(), cast: false, receive: false, instances: { count, matrices: new Float32Array(count * 16), colors: colored ? new Float32Array(count * 3) : null }, ...more });
/** 舞台只收節點：把繪製掛在一個不動的節點上，開關用節點的 visible */
const place = (...draws: Draw[]) => { const n = new Node(); n.draws.push(...draws); stage.spawn(n, identity()); return n; };
/** 改了擺放矩陣：包圍球重算、下一格重新上傳 */
const moved = (d: Draw) => { const { matrices, count } = d.instances!; d.bounds = count ? sphereOfInstances(d.geo, matrices, count) : undefined; d.dirty = true; };
/** 平躺的零件：繞 y 轉 a、放大 size、擺到 (x, y, z) */
const lay = (m: Float32Array, i: number, x: number, y: number, z: number, size: number, a: number) => { const c = Math.cos(a) * size, s = Math.sin(a) * size; m.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16); };

const holeGeos: Draw[] = [], linkDraws: Draw[] = [];
let pebbleTemplate: Draw, glowNode: Node, glowMat: BasicMat;
type Scene = ReturnType<typeof assemble>;
let scene: Scene | null = null;

/** 場景檔到齊後做一次：洞、刻線、光圈、石頭、立石的符文與光點、連線都放上舞台（數量之後再填） */
function assemble() {
  const { pillars, colors } = stage.file!.extra;
  const carve = carveMats(colors), ring = ringMat(colors.ring);
  const layers = holeGeos.map((d) => instanced(d.geo, d.mat, 0, true, { receive: true }));
  place(...layers);

  // 刻線。每排的溝數量跟著範圍變：形狀固定留 18 排的位置，沒用到的縮成一點
  const box: [V3, V3] = [[-HALF, LINE.y, -HALF], [HALF, HALO.y, HALF]];
  const lines = [LINE, HALO].map((kind) => {
    const fixed = ribbon(runes(), kind), rows = ribbon(grooves(grid(324)), kind);
    return { kind, fixed: geoOf(fixed.pos, fixed.index), rows: geoOf(rows.pos, rows.index, ...box) };
  });
  const flat = (geo: Geo, mat: Mat, order?: number): Draw => ({ geo, mat, model: identity(), cast: false, receive: false, order });
  place(flat(lines[0].fixed, carve.line), flat(lines[0].rows, carve.line));
  const halos = place(flat(lines[1].fixed, carve.halo, 1), flat(lines[1].rows, carve.halo, 1));
  halos.visible = false;

  const plate = geoOf([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], [0, 2, 1, 2, 3, 1]);
  const rings = instanced(plate, ring.mat, 0, true, { order: 2 });
  place(rings);

  const stones = instanced(pebbleTemplate.geo, pebbleTemplate.mat, 0, false, { cast: true, receive: true });
  place(stones);

  glowNode.visible = true;
  glowNode.draws[0].order = 2;
  glowMat.blend = "add"; glowMat.opacity = 0;
  stage.spawn(glowNode, identity());

  // 立石四面各一道直刻線，上下各一顆菱形；貼在石面外一點點。每根一個顏色
  const marks: Node[] = [], PER = 12;
  for (const p of pillars) {
    const g = new Node(); g.position.set(p.x, p.h / 2, p.z); g.rotation.set(...p.rot);
    for (const [nx, nz, off] of [[0, 1, 0.431], [0, -1, 0.431], [1, 0, 0.581], [-1, 0, 0.581]]) {
      const side = new Node(); side.position.set(nx * off, 0, nz * off); side.rotation.y = Math.atan2(nx, nz); g.add(side);
      const slit = new Node(); slit.scale.set(0.12, p.h * 0.5, 1); slit.position.y = p.h * 0.02; side.add(slit); marks.push(slit);
      for (const y of [-0.36, 0.36]) { const d = new Node(); d.scale.set(0.2, 0.2, 1); d.position.y = p.h * y; d.rotation.z = Math.PI / 4; side.add(d); marks.push(d); }
    }
    g.updateWorld();
  }
  const runeDraw = instanced(card(), { k: "basic", color: [1, 1, 1], tint: true }, marks.length, true);
  marks.forEach((n, i) => { runeDraw.instances!.matrices.set(n.matrixWorld, i * 16); runeDraw.instances!.colors!.set(colors.carved, i * 3); });
  moved(runeDraw);
  place(runeDraw);

  const orbs = instanced(card(), orbMat(colors.gold), pillars.length, true);
  const orbNode = place(orbs);
  orbNode.visible = false;
  const shrine = pillars.map((p, i) => ({
    p, i, rank: 0, k: 0, opacity: 0, color: [...colors.carved] as V3,
    at: [p.x, p.h + 0.75, p.z] as V3,
    paint(this: { color: V3 }, to: V3) {
      if (this.color.every((v, a) => Math.abs(v - to[a]) < 1e-5)) return;
      this.color = [...to];
      for (let m = 0; m < PER; m++) runeDraw.instances!.colors!.set(to, (i * PER + m) * 3);
      runeDraw.dirty = true;
    },
  }));

  // 繞一圈相鄰的兩根立石之間各一道光：細的芯加一層粗的光暈
  const around = [...shrine].sort((a, b) => Math.atan2(a.p.x, a.p.z) - Math.atan2(b.p.x, b.p.z));
  const links = around.map((a, i) => {
    const b = around[(i + 1) % around.length], dir = b.at.map((v, k) => v - a.at[k]) as V3, len = Math.hypot(...dir);
    const node = new Node(); node.position.set(...a.at); node.setQuaternion(quatFromUnitVectors([0, 1, 0], dir.map((v) => v / len) as V3));
    return { node, len };
  });
  const linkParts = linkDraws.map((d) => { (d.mat as BasicMat).blend = "add"; return instanced(d.geo, d.mat, links.length, false, { order: 3 }); });
  const linkNode = place(...linkParts);
  linkNode.visible = false;

  return { carve, ring, layers, lines, halos, rings, stones, colors, shrine, orbs, orbNode, links, linkParts, linkNode };
}

// ---------- 洞 ----------
let holes = { ...grid(100), box: boxOf(grid(100)), low: 1, count: 100 };
/** 每個洞的光現在多亮、要亮到多少、幾時開始變 */
let lit = new Float32Array(0), litTo = new Float32Array(0), litAt = new Float32Array(0);
/** 只算數字：場景檔還沒到鏡頭就要用 */
function measure(low: number, count: number) {
  const plan = grid(count);
  holes = { ...plan, box: boxOf(plan), low, count };
}
/** 把洞、溝、光圈照現在的範圍擺好 */
function layout() {
  const { layers, lines, rings, colors } = scene!, { pts, pitch, count } = holes, r = pitch * HOLE;
  layers.forEach((draw, k) => {
    const { lift, off } = LAYERS[k], matrices = new Float32Array(count * 16), tints = new Float32Array(count * 3);
    pts.forEach(([x, z], i) => { lay(matrices, i, x - off * r, TOP + 0.02 + lift, z + off * r, r, angleOf(i)); tints.set(colors.layers[k], i * 3); });
    Object.assign(draw.instances!, { count, matrices, colors: tints });
    moved(draw);
  });
  for (const { kind, rows } of lines) {
    const { pos } = ribbon(grooves(holes), kind), out = rows.arrays!.pos;
    out.fill(0);
    for (let k = 0; k < pos.length; k++) { const a = k % 3; out[k] = Math.round(((pos[k] - rows.min[a]) / (rows.max[a] - rows.min[a])) * 65535); }
    rows.version!++;
  }
  const matrices = new Float32Array(count * 16);
  pts.forEach(([x, z], i) => lay(matrices, i, x, TOP + 0.05, z, r * 2.2, angleOf(i)));
  Object.assign(rings.instances!, { count, matrices, colors: new Float32Array(count * 3) });
  moved(rings);
  lit = new Float32Array(count); litTo = new Float32Array(count); litAt = new Float32Array(count);
}
const indexOf = (n: number) => clamp(n - holes.low, 0, holes.count - 1);
const holeAt = (n: number) => holes.pts[indexOf(n)] ?? [0, 0];
const angleAt = (n: number) => angleOf(indexOf(n));

// ---------- 石頭：選洞時浮在洞上，按下去就轉正掉進洞；放過的都留在洞裡。全部一次畫 ----------
const pebble = () => { const n = new Node(); n.visible = false; return n; };
const hover = pebble(), crown = pebble(), rests: Node[] = [];
let stonesDirty = true;
function show(o: Node, on: boolean) { if (o.visible !== on) { o.visible = on; stonesDirty = true; } }
function seat(o: Node, n: number) {
  const [x, z] = holeAt(n), s = pebbleSize(holes.pitch);
  o.scale.set(s, s * 0.5, s); o.position.set(x, TOP + s * 0.15, z); o.rotation.set(0, angleAt(n), 0); show(o, true);
}
function flushStones() {
  const all = [hover, crown, ...rests], d = scene!.stones;
  for (const o of all) if (o.updateWorld() && o.visible) stonesDirty = true;
  if (!stonesDirty) return;
  stonesDirty = false;
  const on = all.filter((o) => o.visible), matrices = new Float32Array(on.length * 16);
  on.forEach((o, i) => matrices.set(o.matrixWorld, i * 16));
  Object.assign(d.instances!, { count: on.length, matrices });
  moved(d);
  stage.moved();
}

// ---------- 狀態（engine.js 的 setBoard） ----------
let board: StoneBoard = { low: 1, high: 100, rangeLow: 1, rangeHigh: 100, guess: null, picking: false, stones: [], solved: null, lost: null };
let view: "tour" | "game" = "tour";
/** 破解演出從哪一刻開始；null 是沒在演 */
let solvedAt: number | null = null, drop: { at: number; n: number } | null = null;
/** 運鏡從哪個鏡頭位置開始（破解那一刻的鏡頭） */
let cineFrom: Orbit | null = null;

function setBoard(next: StoneBoard) {
  const still = stage.still, count = next.high - next.low + 1;
  if (!scene || count !== holes.count || next.low !== holes.low) { scene ??= assemble(); measure(next.low, count); layout(); }
  const prev = board; board = next; sent = null;
  const now = performance.now();
  // 還可能的洞亮起來，範圍縮小時從猜的那洞往外一個個暗下去；爆炸時只剩密碼那洞，破解時全暗
  const from = next.guess ?? next.rangeLow;
  for (let i = 0; i < count; i++) {
    const n = next.low + i;
    const to = next.solved !== null ? 0 : next.lost !== null ? (n === next.lost ? 1 : 0) : n >= next.rangeLow && n <= next.rangeHigh ? 1 : 0;
    if (litTo[i] !== to) { litTo[i] = to; litAt[i] = still ? 0 : now + 200 + Math.abs(n - from) * Math.min(18, 700 / count); }
  }
  const { stones } = next;
  while (rests.length < stones.length) rests.push(pebble());
  rests.forEach((o, i) => { if (i < stones.length) seat(o, stones[i]); else show(o, false); });
  // 剛按下去的那顆：從浮著的位置掉進洞
  const dropped = prev.picking && !next.picking && prev.guess !== null;
  if (dropped) drop = { at: still ? -Infinity : now, n: prev.guess! };
  else if (next.picking || (drop && stones.includes(drop.n))) drop = null;
  if (next.solved !== null) {
    // 剛按下去的那顆自己會掉進去，不用再擺一顆
    if (drop?.n === next.solved) show(crown, false); else seat(crown, next.solved);
    if (prev.solved !== next.solved) {
      solvedAt = still ? -Infinity : now + (dropped ? 320 : 0);
      const [x, z] = holeAt(next.solved);
      scene.carve.uniforms.uOrigin = [x, z];
      // 離密碼洞近的立石先亮
      [...scene.shrine].sort((a, b) => Math.hypot(a.p.x - x, a.p.z - z) - Math.hypot(b.p.x - x, b.p.z - z)).forEach((s, i) => { s.rank = i; });
      cineFrom = pose && view === "game" ? pose : null;
    }
  } else { solvedAt = null; show(crown, false); }
}

function animateHoles(now: number, t: number) {
  const { ring, rings } = scene!;
  // 整片一起慢慢呼吸：最暗幾乎看不到、最亮也只是淡淡一圈
  ring.uniforms.uK = stage.still ? 0.16 : 0.04 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.5));
  for (let i = 0; i < holes.count; i++) {
    if (lit[i] === litTo[i] || now < litAt[i]) continue;
    lit[i] = litTo[i] > lit[i] ? Math.min(1, lit[i] + 0.07) : Math.max(0, lit[i] - 0.07);
    rings.instances!.colors![i * 3] = lit[i]; rings.dirty = true;
  }
}

function animateStones(t: number, now: number) {
  const still = stage.still, s = pebbleSize(holes.pitch);
  if (board.picking && board.guess !== null && board.solved === null) {
    // 浮在選到的洞上慢慢上下、輕輕搖，角度大致對著洞，掉下去剛好放得進
    const [x, z] = holeAt(board.guess);
    hover.scale.set(s, s * 0.5, s);
    hover.position.set(x, TOP + s * 2.4 + (still ? 0 : Math.sin(t * 3) * s * 0.35), z);
    hover.rotation.set(still ? 0 : Math.sin(t * 2.1) * 0.12, angleAt(board.guess) + (still ? 0 : Math.sin(t * 1.3) * 0.25), still ? 0 : Math.cos(t * 1.7) * 0.12);
    show(hover, true);
  } else if (drop) {
    // 掉進洞裡就停在那，等 stones 更新換成留下的那顆
    const k = clamp((now - drop.at) / 300), [x, z] = holeAt(drop.n), y = TOP + s * 0.15 + s * 2.25 * (1 - k * k), a = angleAt(drop.n);
    if (hover.position.y !== y || hover.position.x !== x || hover.position.z !== z || hover.rotation.y !== a) { hover.position.set(x, y, z); hover.rotation.set(0, a, 0); }
    show(hover, true);
  } else show(hover, false);
}

function animateSolve(now: number, t: number) {
  const { carve: { uniforms: u }, halos, shrine, orbs, orbNode, links, linkParts, linkNode, colors: { gold, carved } } = scene!, still = stage.still;
  const orb = (s: Scene["shrine"][number], size: number) => { const m = orbs.instances!.matrices, o = s.i * 16; m[o] = m[o + 5] = m[o + 10] = size; m[o + 12] = s.at[0]; m[o + 13] = s.at[1]; m[o + 14] = s.at[2]; m[o + 15] = 1; };
  const flushOrbs = () => { for (const s of shrine) orbs.instances!.colors![s.i * 3] = s.opacity; orbNode.visible = shrine.some((s) => s.opacity > 0); if (orbNode.visible) orbs.dirty = true; };
  const lerp = (a: V3, b: V3, k: number) => a.map((v, i) => v + (b[i] - v) * k) as V3;
  if (solvedAt === null) {
    u.uK = Math.max(0, u.uK - 0.04); halos.visible = u.uK > 0;
    glowMat.opacity = Math.max(0, glowMat.opacity! - 0.05);
    for (const s of shrine) { s.paint(lerp(s.color, carved, 0.1)); s.opacity = Math.max(0, s.opacity - 0.05); }
    if (orbNode.visible) flushOrbs();
    linkNode.visible = false;
    return;
  }
  const e = now - solvedAt, [x, z] = holeAt(board.solved!);
  // 洞先亮，刻紋從洞往外亮過整面
  glowNode.position.set(x, TOP + 0.05, z); glowNode.rotation.y = angleAt(board.solved!); glowNode.scale.setScalar(holes.pitch * 0.5 * (1 + 0.08 * Math.sin(t * 4)));
  glowMat.opacity = clamp(e / 400) * 0.95;
  u.uK = clamp((e - 300) / 300); halos.visible = u.uK > 0;
  u.uFront = still ? 40 : Math.max(0, (e - 400) / 1600) * 26;
  // 立石一根根亮：符文變金、頂上的光點亮一下再穩住
  for (const s of shrine) {
    const k = clamp((e - SOLVE.ignite - s.rank * SOLVE.gap) / 260), pop = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.6 : 1 + (still ? 0 : Math.sin(t * 4 + s.rank) * 0.07);
    s.paint(lerp(carved, gold, k));
    s.opacity = k * 0.95;
    orb(s, Math.max(0.001, 1.9 * k * pop));
  }
  flushOrbs();
  // 光沿著立石一段段連成一圈：沒輪到的縮成一點
  linkNode.visible = e > LINK_AT;
  if (linkNode.visible) {
    links.forEach(({ node, len }, i) => {
      const k = clamp((e - LINK_AT - i * SOLVE.link) / 220);
      if (k > 0) node.scale.set(1, Math.max(0.001, len * k), 1); else node.scale.setScalar(0);
      if (node.updateWorld()) for (const d of linkParts) { d.instances!.matrices.set(node.matrixWorld, i * 16); d.dirty = true; }
    });
  }
}

// ---------- 鏡頭（engine.js 的 goal、aim；幾何在 lib/gl/orbit.ts） ----------
let pose: Orbit | null = null, tourAz = -24, viewProj: M4 = identity();
/** 重新整理回到這一局：頁面的盤面與留白到齊前，鏡頭直接跳到位，不要從估的位置滑過去 */
let snapUntil = 0;
/** 鏡頭直接就位；留白與畫布大小可能晚一點才到，0.4 秒內都直接跳過去 */
const snap = () => { pose = null; snapUntil = performance.now() + 400; };
function goal(t: number, dt: number): Orbit & { cut?: boolean } {
  const still = stage.still, { width, height } = stage.viewport.current!, { fit, ox, oy } = framing(width, height, stage.insets, stage.file!.camera!.fov);
  if (view === "tour") {
    if (!still) tourAz += dt * TOUR_DEG;
    const az = tourAz * DEG, el = (still ? 42 : 40 + 6 * Math.sin(t * 0.11)) * DEG;
    const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
    // 框島的中間一大塊：島很大，整座框進來台子會太小
    const tw = ISLAND_W * 0.62, td = ISLAND_D * 0.62;
    return { f: [0, 1.2, 0], az, el, d: fit(sx * tw + sz * td, (sz * tw + sx * td) * Math.sin(el) + 5), ox, oy };
  }
  const over = (w: number, h: number, x0: number, x1: number, z0: number, z1: number): Orbit => ({ f: [(x0 + x1) / 2, TOP, (z0 + z1) / 2], az: 0, el: STRAIGHT, d: fit(w, h), ox, oy });
  if (solvedAt !== null) {
    // 重整後直接在破解畫面：沒有剛才的鏡頭，從正上方看整塊石板開始（留白到齊前重算）
    if (!cineFrom || performance.now() < snapUntil) cineFrom = over(HALF * 2, HALF * 2, 0, 0, 0, 0);
    const [x, z] = holeAt(board.solved!);
    return { ...cine(performance.now() - solvedAt, { from: cineFrom, x, z, pitch: holes.pitch, fit }), ox, oy, cut: true };
  }
  // 爆炸時看整個台面，只剩密碼那個洞開著
  if (board.lost !== null) {
    const { x0, x1, z0, z1 } = holes.box, pad = holes.pitch;
    return over(x1 - x0 + pad * 2, z1 - z0 + pad * 2, x0, x1, z0, z1);
  }
  // 框住範圍裡的洞，範圍縮小就跟著拉近；外圈只留不到一個洞距
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const lo = board.solved ?? board.rangeLow, hi = board.solved ?? board.rangeHigh;
  for (let n = lo; n <= hi; n++) { const [x, z] = holeAt(n); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pad = holes.pitch * 0.7, least = holes.pitch * 4;
  return over(Math.max(least, x1 - x0 + pad * 2), Math.max(least, z1 - z0 + pad * 2), x0, x1, z0, z1);
}
let warmed = false;
function aim(t: number, dt: number, r: Renderer) {
  const to = goal(t, dt), jump = stage.still || to.cut || performance.now() < snapUntil;
  pose = follow(pose, to, jump ? 1 : 1 - Math.exp(-dt * (view === "tour" ? 6 : 3.2)));
  const cam = orbitCamera(pose, { ...stage.file!.camera!, ...stage.viewport.current! });
  r.setCamera(cam.world, cam.proj);
  viewProj = cam.viewProj;
  // 刻線、光圈、破解才用到的光暈與光點：shader 先在背景編，用到時才不會卡一下
  if (!warmed) {
    warmed = true;
    const c = stage.file!.extra.colors, { line, halo } = carveMats(c);
    r.warmCustom(line); r.warmCustom(ringMat(c.ring).mat, true); r.warmCustom(halo); r.warmCustom(orbMat(c.gold), true);
    r.warm([{ kind: "basicTint", defines: ["INSTANCED", "TINT"] }]);
  }
}

// ---------- 按鈕：每個洞投影到畫面，按鈕以洞為中心、邊長一個洞距 ----------
let sent: { size: number; xy: Float32Array; from: M4 } | null = null;
function sendHoles() {
  // 鏡頭沒動就不用算
  if (sent?.from.every((v, i) => v === viewProj[i])) return;
  const { width, height } = stage.viewport.current!;
  const project = (x: number, z: number) => { const [nx, ny] = transform(viewProj, [x, TOP, z]); return [((nx + 1) * width) / 2, ((1 - ny) * height) / 2]; };
  const [hx, hz] = holeAt(board.rangeLow), size = Math.abs(project(hx + holes.pitch, hz)[0] - project(hx, hz)[0]) * BUTTON;
  const xy = new Float32Array(holes.count * 2);
  holes.pts.forEach(([x, z], i) => { const [px, py] = project(x, z); xy[i * 2] = px - size / 2; xy[i * 2 + 1] = py - size / 2; });
  if (sent && Math.abs(size - sent.size) < 0.05 && xy.every((v, i) => Math.abs(v - sent!.xy[i]) < 0.1)) { sent.from = viewProj; return; }
  sent = { size, xy, from: viewProj };
  stage.shell.ctx.postMessage({ type: "holes", low: holes.low, count: holes.count, size, xy });
}

// ---------- 舞台 ----------
type Message = { type: "view"; view: "tour" | "game"; cut: boolean } | { type: "board"; board: StoneBoard };
/** 頁面的第一份盤面到了沒（之前是啟動程式從存檔讀的） */
let met = false;
const stage = runStage<PasswordFile>({
  roles: {
    hole: ({ draws, i }) => { holeGeos[i] = draws[0]; return "hidden"; },
    pebble: ({ draws }) => { pebbleTemplate = draws[0]; return "hidden"; },
    glow: ({ node, draws }) => { glowNode = node; glowMat = draws[0].mat as BasicMat; return "hidden"; },
    link: ({ draws, i }) => { linkDraws[i] = draws[0]; return "hidden"; },
  },
  init(m) {
    const { playing, ...first } = m.first as FirstBoard;
    board = { ...board, ...first };
    if (playing) view = "game";
    measure(first.low, first.high - first.low + 1);
    stage.whenLoaded(() => setBoard({ ...board }), "board");
  },
  step(t, _dt, now) {
    if (!scene) return;
    animateHoles(now, t);
    animateStones(t, now);
    animateSolve(now, t);
    flushStones();
  },
  camera: aim,
  after() { if (view === "game" && scene) sendHoles(); },
  message(raw) {
    const data = raw as unknown as Message;
    if (data.type === "view") { view = data.view; sent = null; if (data.cut) snap(); }
    else if (data.type === "board") {
      stage.whenLoaded(() => {
        if (!met) { met = true; snap(); }
        setBoard(data.board);
      }, "board");
    }
  },
});
