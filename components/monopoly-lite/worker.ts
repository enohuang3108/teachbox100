// 大富翁自己的引擎：跑在 worker 的 OffscreenCanvas 上（lib/gl/stage.ts 的共用舞台）。
// 島、佈景、熱氣球由 three.js 版整座匯出；格子、房子、旅館、棋子各一個範本，這裡照遊戲狀態複製、換色（components/monopoly/parts.js）。
// 位置、鏡頭的算式兩版共用 components/monopoly/layout.ts，格子的面共用 tile-face.ts；每格的動作照 components/monopoly/island.js 逐段搬過來。
// 只有動到才畫。骰子是另一張畫布，在 dice.ts。
// 打包：node scripts/launcher/build-worker.mjs monopoly
import { advance, balloonAt, blend, CELLS, CENTER_CORNERS, centerBox, FLY, goalPose, growAt, HOP, houseAt, leanOf, OVERVIEW, slot, standing, TOP, type Pose } from "@/components/monopoly/layout";
import { blockColor, FACE, faceColor, paintPortrait, paintTile, PORTRAIT } from "@/components/monopoly/tile-face";
import { loadBitmap, loadTextFonts, scratch, TEXT_FAMILY, type FontSource } from "@/lib/gl/canvas-text";
import { identity, transform, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { orbitCamera } from "@/lib/gl/orbit";
import type { BasicMat, Draw, Geo, LambertMat, Renderer, TextureSlot, ToonMat } from "@/lib/gl/renderer";
import { sphereOf, type SceneFile } from "@/lib/gl/scene-file";
import { flatGeo } from "@/lib/gl/shapes";
import { runStage } from "@/lib/gl/stage";
import { linear, toonOf } from "@/lib/gl/toon-color";
import { BOARD } from "@/lib/monopoly/board";
import { characterById } from "@/lib/monopoly/characters";
import { isProperty } from "@/lib/monopoly/types";
import { createDice, type DiceMessage, type Glaze } from "./dice";
import type { BoardPlayer, FirstBoard } from "./unit";

interface MonopolyFile extends SceneFile { named: { owner: number }; extra: { glaze: Glaze[] } }

const DEG = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const ROOT = identity();

// ---------- 在這裡做的平面形狀（貼圖座標 v 朝上，跟 three.js 一樣） ----------
function shape(points: [number, number, number][], uv: [number, number][] | null): Geo {
  const geo = flatGeo(points.flat());
  geo.arrays!.uv = uv && Float32Array.from(uv.flat());
  return geo;
}
/** 格子的面：three.js 的 PlaneGeometry(3.06, 3.06) 躺平 */
const faceGeo = (() => { const h = 1.53, a: [number, number, number] = [-h, 0, -h], b: typeof a = [-h, 0, h], c: typeof a = [h, 0, h], d: typeof a = [h, 0, -h]; return shape([a, b, c, a, c, d], [[0, 1], [0, 0], [1, 0], [0, 1], [1, 0], [1, 1]]); })();
/** 立牌的頭像：CircleGeometry(0.87, 36) */
const discGeo = (() => {
  const at = (i: number) => { const a = (i / 36) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; }, points: [number, number, number][] = [], uv: [number, number][] = [];
  for (let i = 0; i < 36; i++) for (const [x, y] of [[0, 0], at(i), at(i + 1)]) { points.push([x * 0.87, y * 0.87, 0]); uv.push([x / 2 + 0.5, y / 2 + 0.5]); }
  return shape(points, uv);
})();
/** 落點圈：RingGeometry(1.2, 1.42, 48) 躺平 */
const ringGeo = (() => {
  const at = (r: number, i: number): [number, number, number] => { const a = (i / 48) * Math.PI * 2; return [Math.cos(a) * r, 0, -Math.sin(a) * r]; }, points: [number, number, number][] = [];
  for (let i = 0; i < 48; i++) points.push(at(1.2, i), at(1.42, i), at(1.42, i + 1), at(1.2, i), at(1.42, i + 1), at(1.2, i + 1));
  return shape(points, null);
})();
function plain(geo: Geo, mat: Draw["mat"], receive = false) {
  const n = new Node();
  n.draws.push({ geo, mat, model: n.matrixWorld, cast: false, receive, bounds: sphereOf(geo) });
  return n;
}

// ---------- 顏色：同一個顏色共用一份材質 ----------
const toons = new Map<string, ToonMat>();
const toon = (hex: string) => { let m = toons.get(hex); if (!m) toons.set(hex, (m = toonOf(hex, stage.file!.mats[stage.file!.named.owner] as ToonMat))); return m; };
/** 範本裡用 OWNER 佔位的零件換成這個顏色 */
const dye = (n: Node, hex: string) => { const owner = stage.file!.mats[stage.file!.named.owner]; for (const d of n.drawsDeep()) if (d.mat === owner) d.mat = toon(hex); return n; };

// ---------- 狀態 ----------
let dirty = true, casting = true, touring = true, u = 0, pose: Pose | null = null, from: Pose | null = null, flyAt = 0, flyMs = 0;
let arrived = false, told = false, sunk = 0, upright = false, turn = 0, spin = 1, wasSettling = false;
let frame = { width: 0, height: 0, free: { top: 0, right: 0, bottom: 0, left: 0 } };
let town: Node | null = null, balloon: Node | null = null, plaza: Node | null = null;
const templates: { block?: Node; pawn?: Node; house?: Node; hotel?: Node } = {};
const still = () => stage.still;
const post = (message: Record<string, unknown>) => stage.shell.ctx.postMessage(message);

// ---------- 格子 ----------
interface House { node: Node; draws: Draw[] }
const tiles = BOARD.map((tile, i) => {
  const { x, z } = CELLS[i], node = new Node(), map: TextureSlot = { slot: true };
  node.position.set(x, 0.72, z);
  const mat: LambertMat = { k: "lambert", color: linear(faceColor(tile)) };
  const face = plain(faceGeo, mat, true); face.position.y = 0.236;
  node.add(face);
  return { i, tile, node, mat, map, block: null as Node | null, image: null as ImageBitmap | null, owner: null as string | null, level: 0, dip: 0, shown: "", houses: [] as House[], grow: [] as { o: Node; t: number }[], stale: false };
});
type Tile = (typeof tiles)[number];

/** 排隊等著畫的面：字型、圖、換地主都只標記，每格最多花這麼多毫秒（至少畫一張），運鏡才不會頓 */
const PAINT_MS = 3;
/** 字型、最後一張圖什麼時候到（絕對時間）：太慢時送去 Sentry，看得出慢在哪一邊 */
const ready = { text: 0, pictures: 0 };
const clock = () => performance.timeOrigin + performance.now();
let lettered = false, imagesLeft = BOARD.filter((t) => t.image).length, reported = false;
const board = scratch(FACE), portrait = scratch(PORTRAIT);
const repaint = (t: Tile) => { t.stale = true; };
function paintSome(r: Renderer) {
  const start = performance.now();
  let n = 0;
  const full = () => n++ > 0 && performance.now() - start >= PAINT_MS;
  for (const t of tiles) {
    if (!t.stale) continue;
    if (full()) return;
    t.stale = false;
    paintTile(board.ctx, t.tile, t.image, t.owner, t.level, lettered ? TEXT_FAMILY : null);
    r.setTexture(t.map, board.canvas, 8);
    t.mat.map = t.map; t.mat.color = [1, 1, 1];
  }
  for (const [character, p] of portraits) {
    if (!p.image || p.mat.map) continue;
    if (full()) return;
    paintPortrait(portrait.ctx, p.image);
    r.setTexture(p.map, portrait.canvas, 8);
    p.mat.map = p.map; p.mat.color = [1, 1, 1];
    p.image.close(); portraits.set(character, { ...p, image: null });
  }
  if (!reported && lettered && !imagesLeft && ![...portraits.values()].some((p) => p.loading)) { reported = true; post({ type: "tiles", ...ready }); }
}
const waiting = () => tiles.some((t) => t.stale) || [...portraits.values()].some((p) => p.image) || (!reported && lettered && !imagesLeft);

const house = (t: Tile, hotel: boolean): House => { const node = dye((hotel ? templates.hotel : templates.house)!.clone(), t.owner!); return { node, draws: stage.spawn(node, ROOT) }; };
function build(t: Tile, instant: boolean) {
  const key = t.owner && t.level ? `${t.owner}:${t.level}` : "";
  if (key === t.shown) return;
  const [color, level] = t.shown.split(":"), hotel = isProperty(t.tile) && t.level > t.tile.maxHouses, keep = color === t.owner && Number(level) < t.level && !hotel;
  if (!keep) { for (const h of t.houses) stage.despawn(h.node, h.draws); t.houses = []; t.grow = []; }
  t.shown = key;
  const n = key ? (hotel ? 1 : t.level) : 0;
  while (t.houses.length < n) {
    const h = house(t, hotel); t.houses.push(h);
    if (instant || still()) continue;
    h.node.scale.setScalar(0.001); t.grow.push({ o: h.node, t: 0 });
  }
  settle(t);
}
/** 房子靠棋盤中央那側排開、正面朝鏡頭 */
function settle(t: Tile) {
  const hotel = isProperty(t.tile) && t.level > t.tile.maxHouses;
  t.houses.forEach(({ node }, i) => { const { x, z } = houseAt(t.i, i, t.houses.length, hotel); node.position.set(CELLS[t.i].x + x, 0.6, CELLS[t.i].z + z); node.rotation.y = turn; });
}

// ---------- 棋子：動物頭像的立牌 ----------
interface Pawn { g: Node; card: Node; draws: Draw[]; look: string; character: string; pos: number; from: V3; to: V3; s0: number; s: number; t: number; hop: number }
const pawns = new Map<string, Pawn>();
/** 同一個角色共用一張頭像貼圖；image 是載好、還沒上傳的 */
const portraits = new Map<string, { mat: BasicMat; map: TextureSlot; image: ImageBitmap | null; loading: boolean }>();
let origin = "";
/** 圖片（約 900 KB）什麼時候開始抓：滑到連結預熱時等頁面接手（mount），不然會跟換頁要的 JS 搶頻寬，換頁慢 0.2 秒；沒點進來就不抓 */
let openImages = () => {};
let images = Promise.resolve();
const picture = (src: string) => images.then(() => loadBitmap(origin + src));
function portraitOf(character: string) {
  let p = portraits.get(character);
  if (!p) {
    portraits.set(character, (p = { mat: { k: "basic", color: linear("#fffdf6") }, map: { slot: true }, image: null, loading: true }));
    void picture(characterById(character).src).then((image) => { const now = portraits.get(character); if (now) { now.image = image; now.loading = false; } });
  }
  return p.mat;
}
function pawn(color: string, character: string): Pawn {
  const g = dye(templates.pawn!.clone(), color), card = g.getObjectByName("card")!, mat = portraitOf(character);
  for (const s of [1, -1]) { const f = plain(discGeo, mat); f.position.set(0, 1.06, s * 0.105); if (s < 0) f.rotation.y = Math.PI; card.add(f); }
  const draws = stage.spawn(g, ROOT);
  return { g, card, draws, look: color + character, character, pos: -1, from: [0, 0, 0], to: [0, 0, 0], s0: 1, s: 1, t: 1, hop: 0 };
}
function removePawn(p: Pawn) { stage.despawn(p.g, p.draws); casting = true; }

let crowd: { p: Pawn; pos: number }[] = [];
function place(instant: boolean) {
  const c = Math.cos(turn), s = Math.sin(turn);
  for (const { p, pos } of crowd) {
    const mates = crowd.filter((q) => q.pos === pos), at = slot(mates.findIndex((q) => q.p === p), mates.length, !touring), { x, z } = CELLS[pos];
    const to: V3 = [x + at.x * c + at.z * s, TOP, z - at.x * s + at.z * c], moved = p.pos !== pos, fresh = p.pos < 0;
    if (!moved && Math.hypot(to[0] - p.to[0], to[1] - p.to[1], to[2] - p.to[2]) < 0.01 && p.s === at.s) continue;
    p.from = p.g.position.toArray(); p.s0 = p.g.scale.x; p.to = to; p.s = at.s; p.pos = pos; p.hop = moved ? 1.5 : 0;
    p.t = instant || fresh || still() ? 1 : 0;
    if (p.t === 1) { p.g.position.set(...to); p.hop = 0; }
  }
  dirty = true;
}

const ringMat: BasicMat = { k: "basic", color: [1, 1, 1], transparent: true, opacity: 1 }, ring = plain(ringGeo, ringMat);
ring.visible = false;
let ringAt = 0;

/** 頁面的元件剛接上：第一批玩家直接就位，不播動畫 */
let fresh = true;
/** 開在結算畫面：島先照那一局畫好但沒有元件接，等真的接上時（重新開始、離開）從頭來 */
let over = false;
/** 誰在哪一格、地是誰的、蓋了幾棟。walking 是正在走的棋子目前踩到哪 */
function setPlayers(players: BoardPlayer[], walking: { playerId: string; pos: number } | null, instant = fresh) {
  fresh = false;
  const seen = new Set<string>();
  crowd = players.filter((p) => !p.bankrupt).map((player) => {
    seen.add(player.id);
    let p = pawns.get(player.id);
    if (p && p.look !== player.color + player.character) { removePawn(p); p = undefined; }
    if (!p) { p = pawn(player.color, player.character); pawns.set(player.id, p); }
    return { p, pos: walking?.playerId === player.id ? walking.pos : player.position };
  });
  for (const [id, p] of pawns) if (!seen.has(id)) { removePawn(p); pawns.delete(id); }
  place(instant);
  for (const t of tiles) {
    const owner = players.find((p) => p.ownedTiles.includes(t.i)), color = owner?.color ?? null, level = owner?.houses[t.i] ?? 0;
    if (color === t.owner && level === t.level) continue;
    t.owner = color; t.level = level; repaint(t); build(t, instant);
    for (const d of t.block!.draws) d.mat = toon(blockColor(t.tile, t.owner));
  }
  // 換掉的角色：貼圖不留
  const used = new Set([...pawns.values()].map((p) => p.character));
  for (const [character, p] of portraits) if (!used.has(character)) { p.image?.close(); portraits.delete(character); freed.push(p.map); }
}
const freed: TextureSlot[] = [];

// ---------- 鏡頭 ----------
function face(instant: boolean) {
  const next = upright && !touring ? -Math.PI / 2 : 0;
  if (next === turn) return;
  turn = next; spin = instant || still() ? 1 : 0; place(instant); tiles.forEach(settle); dirty = true;
}
function fly(ms: number) { from = pose; flyAt = performance.now(); flyMs = still() || !pose ? 0 : ms; dirty = true; }
function tour(on: boolean) { if (on === touring) return; touring = on; fly(stage.settling ? 0 : FLY); face(!flyMs); place(!flyMs); }
/** 新的一局（three.js 版每次重掛都是新的引擎）：棋子、地主、鏡頭從頭來 */
function reset(on: boolean) {
  for (const p of pawns.values()) removePawn(p);
  pawns.clear(); crowd = [];
  for (const t of tiles) {
    for (const h of t.houses) stage.despawn(h.node, h.draws);
    if (t.owner) { t.owner = null; t.level = 0; repaint(t); for (const d of t.block?.draws ?? []) d.mat = toon(blockColor(t.tile, null)); }
    t.houses = []; t.grow = []; t.shown = ""; t.dip = 0;
  }
  ring.visible = false;
  touring = on; u = still() ? OVERVIEW : 0; pose = from = null; flyMs = 0; arrived = told = false; sunk = on ? 0 : 1; sent = "";
  turn = 0; spin = 1; face(true); dirty = casting = true;
}

/** 畫布大小、被蓋住的邊變了（island.js 的 resize） */
function fitted() {
  const { width, height } = stage.viewport.current!, free = stage.insets, old = frame;
  const sized = width !== old.width || height !== old.height, moved = free.top !== old.free.top || free.right !== old.free.right || free.bottom !== old.free.bottom || free.left !== old.free.left;
  if (!sized && !moved) return;
  frame = { width, height, free: { ...free } };
  const stand = standing(width, height);
  if (stand !== upright) { upright = stand; face(true); }
  if (moved && !(flyMs && performance.now() - flyAt < flyMs)) fly(arrived || stage.settling ? 0 : 900);
  dirty = true;
}
/** 藏著的舞台（手機的設定頁）剛露出來：three.js 版藏著時不算鏡頭，露出來直接就位 */
function appear() {
  flyMs = 0; spin = 1; sunk = touring ? 0 : 1;
  for (const p of pawns.values()) if (p.t < 1) { p.t = 1; p.hop = 0; }
  dirty = true;
}

let busy = true, balloonFrames = 0;
function step(t: number, dt: number, now: number) {
  if (frame.width === 0) { u = still() ? OVERVIEW : 0; stage.spawn(ring, ROOT); }
  fitted();
  if (stage.settling !== wasSettling) { wasSettling = stage.settling; if (wasSettling) appear(); }
  busy = dirty; if (dirty) casting = true; dirty = false;
  if (touring && !still()) { u = advance(u, dt); busy = true; if (++balloonFrames % 3 === 0) stage.moved(); } // 熱氣球飄、棋子轉向鏡頭都很慢，影子隔幾格更新
  const k = flyMs ? clamp((now - flyAt) / flyMs) : 1, to = goalPose(frame, touring, u, upright, turn);
  if (k < 1) busy = casting = true;
  pose = k < 1 && from ? blend(from, to, smooth(k)) : to;
  arrived = !touring && k === 1;
  // 佈景收進地裡，熱氣球往上飛走
  const want = touring ? 0 : 1;
  if (sunk !== want) { sunk = still() || !flyMs ? want : clamp(sunk + Math.sign(want - sunk) * dt * 0.85); busy = casting = true; }
  if (plaza) { plaza.visible = sunk > 0.4; plaza.position.y = mix(-0.14, 0.06, smooth((sunk - 0.4) / 0.6)); }
  if (town) { town.visible = sunk < 1; town.position.y = 0.6 - 17 * sunk ** 1.6; }
  const s = still() ? 0 : t;
  if (balloon) { balloon.visible = sunk < 1; balloon.position.set(...balloonAt(s, sunk)); balloon.rotation.y = s * 0.12; }
  // 棋子：一格一跳；立牌面向鏡頭
  const { lay, lean } = leanOf(pose.el);
  for (const p of pawns.values()) {
    if (p.t < 1) { p.t = Math.min(1, p.t + dt / HOP); busy = casting = true; }
    const e = smooth(p.t), g = p.g;
    g.position.set(mix(p.from[0], p.to[0], e), mix(p.from[1], p.to[1], e) + Math.sin(p.t * Math.PI) * p.hop, mix(p.from[2], p.to[2], e)); g.scale.setScalar(mix(p.s0, p.s, e));
    g.rotation.y = pose.az; p.card.rotation.x = -lean; p.card.position.set(0, 0.2 + lay * 0.16, lay * 1.06);
    if (p.t === 1 && p.hop) { p.hop = 0; if (!still()) tiles[p.pos].dip = 1; }
  }
  if (spin < 1) { spin = Math.min(1, spin + dt / 1.2); busy = casting = true; }
  const spun = turn ? smooth(spin) : 1 - smooth(spin), shrink = 1 - Math.sin(spin * Math.PI) * 0.3;
  for (const b of tiles) {
    b.node.rotation.y = (-Math.PI / 2) * spun; b.node.scale.setScalar(shrink);
    if (b.dip > 0) { b.dip = Math.max(0, b.dip - dt / 0.28); busy = casting = true; }
    b.node.position.y = 0.72 - Math.sin(b.dip * Math.PI) * 0.14;
    if (b.grow.length) { for (const h of b.grow) { h.t = Math.min(1, h.t + dt / 0.45); h.o.scale.setScalar(growAt(h.t)); } b.grow = b.grow.filter((h) => h.t < 1); busy = casting = true; }
  }
  if (ring.visible) { const q = clamp((now - ringAt) / 550); ring.scale.setScalar(mix(0.4, 1.7, 1 - (1 - q) ** 3)); ringMat.opacity = 1 - q; if (q === 1) ring.visible = false; busy = true; }
  if (arrived !== told || waiting()) busy = true;
  if (casting) { stage.moved(); casting = false; }
}

let sent = "", warmed = false, viewProj = identity();
function aim(r: Renderer) {
  if (!warmed) { warmed = true; r.warm([{ kind: "lambert", defines: ["FLAT", "MAP", "SLOT"] }, { kind: "basicUv", defines: ["MAP", "UV", "SLOT"] }]); }
  for (const map of freed.splice(0)) r.freeTexture(map);
  paintSome(r);
  const cam = orbitCamera(pose!, { fov: (2 * Math.atan(pose!.lens)) / DEG, near: 2, far: 600, width: frame.width, height: frame.height });
  r.setCamera(cam.world, cam.proj);
  viewProj = cam.viewProj;
}
/** 中央空地在畫面上的位置、鏡頭到了沒：告訴頁面擺玩家資訊 */
function report() {
  if (arrived) {
    const box = centerBox(CENTER_CORNERS.map(([x, z]) => { const [px, py] = transform(viewProj, [x, 0.6, z]); return [((px + 1) * frame.width) / 2, ((1 - py) * frame.height) / 2]; }));
    const key = Object.values(box).map((v) => v.toFixed(2)).join();
    if (key !== sent) { sent = key; post({ type: "center", box }); }
  }
  if (arrived !== told) { told = arrived; post({ type: "arrive", arrived }); }
}

// ---------- 舞台 ----------
type Message =
  /** 頁面的元件接上了。fresh：換了一局（重新掛上），從頭來；不然只補送現在的狀態 */
  | { type: "mount"; fresh: boolean; touring: boolean }
  | { type: "tour"; on: boolean }
  | { type: "players"; players: BoardPlayer[]; walking: { playerId: string; pos: number } | null }
  | { type: "land"; pos: number; color: string }
  | { type: "fonts"; faces: FontSource[] }
  /** 測試用：假裝顯示卡被收走（畫布交給 worker 後，頁面碰不到它的 WebGL） */
  | { type: "lose" }
  | DiceMessage;

const dice = createDice(post);
let gl: WebGL2RenderingContext | null = null;
const stage = runStage<MonopolyFile>({
  bakeShadow: true,
  roles: {
    town: ({ node }) => { town = node; dirty = true; },
    balloon: ({ node }) => { balloon = node; dirty = true; },
    plaza: ({ node }) => { plaza = node; dirty = true; },
    // 34 格一到就鋪好（先是底色），字與圖之後一張一張補
    block: ({ node }) => {
      for (const t of tiles) {
        const b = node.clone(); b.position.set(0, 0, 0);
        for (const d of b.draws) d.mat = toon(blockColor(t.tile, t.owner));
        t.block = b; t.node.add(b); stage.spawn(t.node, ROOT);
      }
      dirty = true;
      return "hidden";
    },
    pawn: ({ node }) => { templates.pawn = node; return "hidden"; },
    house: ({ node, i }) => { templates[i ? "hotel" : "house"] = node; return "hidden"; },
    die: ({ node }, file) => { dice.model(node, file.extra.glaze); return "hidden"; },
  },
  init(m) {
    const first = m.first as FirstBoard;
    origin = m.origin as string;
    if (m.warm) images = new Promise<void>((done) => { openImages = done; });
    over = first.phase === "over"; touring = first.phase === "setup"; sunk = touring ? 0 : 1;
    dice.start(origin, m);
    stage.whenLoaded(() => { setPlayers(first.players, null, true); fresh = true; }, "players");
    stage.whenLoaded(() => {
      for (const t of tiles) if (t.tile.image) void picture(t.tile.image).then((image) => { imagesLeft--; ready.pictures = clock(); t.image = image; repaint(t); });
    });
  },
  step,
  busy: () => busy,
  camera: (_t, _dt, r) => { gl = r.gl; aim(r); },
  after: report,
  message(raw) {
    const data = raw as unknown as Message;
    if (data.type === "mount") {
      openImages();
      fresh = true;
      if (reported) post({ type: "tiles", ...ready });
      const again = data.fresh || over;
      over = false;
      if (again) stage.whenLoaded(() => reset(data.touring));
      else { told = false; sent = ""; dirty = true; }
    } else if (data.type === "tour") stage.whenLoaded(() => tour(data.on), "tour");
    else if (data.type === "players") stage.whenLoaded(() => setPlayers(data.players, data.walking), "players");
    else if (data.type === "land") {
      if (still()) return;
      const { x, z } = CELLS[data.pos]; ring.position.set(x, TOP + 0.03, z); ringMat.color = linear(data.color); ring.visible = true; ringAt = performance.now(); dirty = true;
    } else if (data.type === "fonts") void loadTextFonts(data.faces).finally(() => { lettered = true; ready.text = clock(); tiles.forEach(repaint); });
    else if (data.type === "lose") gl?.getExtension("WEBGL_lose_context")?.loseContext();
    else dice.message(data);
  },
});
