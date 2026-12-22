// 認識新臺幣自己的引擎：跑在 worker 的 OffscreenCanvas 上。沒有場景檔，形狀都在這裡做（models.ts、people.ts），所以直接用 worker-shell.ts。
// 位置與鏡頭在 components/coin-intro/layout.ts、顏色在 look.ts，跟 three.js 版（只在開發時的 /three/coin-intro）共用；這裡是動畫、鏡頭與貼圖。
// 只有動到才畫。打包：node scripts/launcher/build-worker.mjs coin-intro
import { MONEY as SIZE } from "@/components/coin/money-size";
import { EDGE, FLIP, PLATE, STAND_Z, introLayout, lampAt, lampFor, pieceAt, type IntroLayout, type Piece } from "@/components/coin-intro/layout";
import { CARD, FLOOR_COLORS, PAPER, SEASONS, wallColors } from "@/components/coin-intro/look";
import { paintPlate, plateSize } from "@/components/coin-intro/plate";
import type { ThemeKey } from "@/components/home/theme-key";
import { TEXT_FAMILY, loadTextFonts, type FontSource } from "@/lib/gl/canvas-text";
import { identity, screenRect, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { follow, framing, orbitCamera, type Insets, type Orbit } from "@/lib/gl/orbit";
import type { BasicMat, Draw, Geo, Mat, Renderer, TextureSlot, ToonMat } from "@/lib/gl/renderer";
import { sphereOf } from "@/lib/gl/scene-file";
import { flatGeo } from "@/lib/gl/shapes";
import { linear, toonOf } from "@/lib/gl/toon-color";
import { createViewport } from "@/lib/gl/viewport";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import { SIDE_RIGHT, cardGeo, frameGeo, moneyGeo, rigGeo, standsGeo } from "./models";
import { litMat, pictureMat, type PictureMat } from "./materials";
import { createGuests } from "./people";

const FOV = 26, DEG = Math.PI / 180, SHADOW_SIZE = 2048;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (k: number) => k * k * (3 - 2 * k);

// ---------- 材質 ----------
const wall = litMat(false), floor = litMat(true), shadow: V3 = [1, 1, 1];
const tint: BasicMat = { k: "basic", color: [1, 1, 1], tint: true };
const plainToon: ToonMat = { k: "toon", top: [1, 1, 1], left: [1, 1, 1], right: [1, 1, 1], brick: 0, ao: 0, aoBase: 0, crack: 0, shade: 0, tint: 0, pane: [0, 0, 0], hole: [0, 0, 0], depth: 0 };
const draw = (geo: Geo, mat: Mat, model: Draw["model"] = identity(), cast = false): Draw => ({ geo, mat, model, cast, receive: mat.k === "custom" && !!mat.shadow });
/** 沒有上下左右之分的平面：兩個三角形 */
const slab = (corners: [V3, V3, V3, V3]) => { const [a, b, c, d] = corners; return flatGeo([a, b, c, a, c, d].flat()); };
const wallDraw = draw(slab([[-80, 0, 0], [80, 0, 0], [80, 90, 0], [-80, 90, 0]]), wall.mat), floorDraw = draw(slab([[-80, 0, 30], [80, 0, 30], [80, 0, -30], [-80, 0, -30]]), floor.mat);
wallDraw.model[14] = -5; floorDraw.model[14] = 25;

// ---------- 照片 ----------
/** 圖到之前牆上是暗的：先用這枚錢的底色壓暗頂著，照片到了再淡入 */
interface Photo { mat: PictureMat; map: TextureSlot; image: ImageBitmap | null; done: boolean }
const photos: Photo[] = [];
let origin = "";
/** 滑到連結預熱時等頁面接手再抓：先抓會跟換頁要的 JS 搶頻寬 */
let openPhotos = () => {};
let mounted = Promise.resolve();
function photo(edge: string): Photo {
  const map: TextureSlot = { slot: true }, p: Photo = { mat: pictureMat(map, linear(edge).map((x) => x * 0.3) as V3, shadow), map, image: null, done: false };
  photos.push(p);
  return p;
}
async function load(p: Photo, name: string, edge: string) {
  try {
    const res = await fetch(`${origin}/images/coins/${name}.webp`, { priority: "low" } as RequestInit);
    if (!res.ok) throw new Error(String(res.status));
    p.image = await createImageBitmap(await res.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none" });
  } catch { p.mat.uniforms.uPlain = linear(edge); } // 抓不到：錢的底色，面額看牌子
  p.done = dirty = true;
}

// ---------- 展品 ----------
interface Item { p: Piece; node: Node; pivot: Node; front: Photo; back: Photo; plate: { mat: PictureMat; map: TextureSlot }; at: number; from: number; to: number; k: number; lift: number }
const items = new Map<number, Item>(), room = new Node();
const hang = (node: Node, geo: Geo, mat: Mat, cast = false) => { const d = draw(geo, mat, node.matrixWorld, cast); d.bounds = sphereOf(geo); node.draws.push(d); };
const child = (parent: Node, z = 0) => { const n = new Node(); n.position.z = z; parent.add(n); return n; };
function furnish(p: Piece): Item {
  // node 是整件展品、pivot 繞直軸翻面
  const node = child(room), pivot = child(node), { edge } = SIZE[p.value], money = moneyGeo(p), front = photo(edge), back = photo(edge), spot = PLATE[p.bill ? "bill" : "coin"];
  hang(pivot, money.body, toonOf(edge, plainToon), true);
  hang(child(pivot, money.lift), money.front, front.mat);
  const behind = child(pivot, -money.lift); behind.rotation.y = Math.PI; hang(behind, money.back, back.mat);
  const map: TextureSlot = { slot: true }, plate = { map, mat: pictureMat(map, linear(CARD), shadow) };
  if (p.bill) {
    hang(node, frameGeo(p), tint, true);
    hang(child(node, 0.1), cardGeo(p.w + EDGE * 2 - 0.3, p.h + EDGE * 2 - 0.3), pictureMat({ slot: true }, linear(PAPER), shadow));
    const tag = child(node, spot.z + PLATE.ahead); tag.position.y = -(p.h / 2 + EDGE); hang(tag, cardGeo(spot.w, PLATE.h), plate.mat);
  }
  return { p, node, pivot, front, back, plate, at: 0, from: 0, to: 0, k: 1, lift: 0 };
}

// ---------- 擺好 ----------
let theme: ThemeKey = "winter", tall = false, L: IntroLayout = introLayout(false), arranged = "";
let rig: Draw | null = null, stands: Draw | null = null, people: ReturnType<typeof createGuests> | null = null, draws: Draw[] = [];
/** 硬幣的面額牌不跟著硬幣動 */
const coinTags = new Map<number, Node>();
/** 直橫不同排法、季節不同顏色：畫框與錢搬位置就好，牆邊的燈、展台與人重做 */
function arrange(r: Renderer) {
  const key = `${theme}|${tall}`;
  if (key === arranged) return;
  arranged = key; L = introLayout(tall);
  const { navy, shade, people: clothes } = SEASONS[theme], tone = wallColors(navy);
  shadow.splice(0, 3, ...shade);
  wall.dye(tone); wall.aim(L.wall); floor.dye(FLOOR_COLORS); floor.aim(L.floor);
  for (const old of [rig, stands]) if (old) r.freeGeo(old.geo);
  rig = draw(rigGeo(L, tone.skirting), tint); stands = draw(standsGeo(L), tint, undefined, true);
  for (const p of L.pieces) {
    let item = items.get(p.value);
    if (!item) items.set(p.value, (item = furnish(p)));
    item.p = p; item.node.position.set(p.x, p.y, p.z); place(item);
    if (p.bill) continue;
    let tag = coinTags.get(p.value);
    if (!tag) { coinTags.set(p.value, (tag = child(room))); hang(tag, cardGeo(PLATE.coin.w, PLATE.h), item.plate.mat); }
    tag.position.set(p.x, PLATE.coin.y, STAND_Z + PLATE.coin.z + PLATE.ahead);
  }
  people = createGuests(L.guests, clothes, navy, tint);
  // 牆與地板鋪滿畫面，最後畫：被擋住的地方不用算
  draws = [stands, rig, ...people.draws, ...room.drawsDeep(), wallDraw, floorDraw];
  sent = ""; dirty = true;
}
function place(o: Item) {
  const { z, pivotY, pivotZ } = pieceAt(o.p, o.at, o.lift);
  o.node.position.z = z; o.pivot.rotation.y = o.at; o.pivot.position.set(0, pivotY, pivotZ);
}

// ---------- 燈 ----------
const lamps = [...L.bills.map((value, i) => ({ value, on: 0, set: (k: number) => wall.on(i, k) })), ...L.stands.map((value, i) => ({ value, on: 0, set: (k: number) => floor.on(i, k) }))];
let since = 0;
/** 一進來一盞一盞亮；照片還沒到的那盞先等（最多 4 秒） */
function dim(dt: number) {
  let busy = false;
  since += dt;
  lamps.forEach((lamp, order) => {
    const dark = !still && (since < lampAt(order) || (since < 4 && !items.get(lamp.value)!.front.done)), to = dark ? 0 : lampFor(lamp.value, view.value, view.hover);
    if (Math.abs(to - lamp.on) < 0.004) return;
    lamp.on = still ? to : lamp.on + (to - lamp.on) * (1 - Math.exp(-dt * 9)); lamp.set(lamp.on); busy = true;
  });
  return busy;
}

// ---------- 狀態與鏡頭 ----------
interface View { value: number | null; back: boolean; hover: number | null }
let view: View = { value: null, back: false, hover: null };
let still = false, dirty = true, insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }, pose: Orbit | null = null, from: Orbit | null = null, flyAt = 0, flyMs = 0, last = 0, alive = 0, beat = 0;
const fly = (ms: number) => { from = pose; flyAt = performance.now(); flyMs = still || !pose ? 0 : ms; dirty = true; };
function look(next: View) {
  if (next.value !== view.value) fly(1100);
  view = next; dirty = true;
  for (const [value, o] of items) {
    const to = value === view.value && view.back ? Math.PI : 0;
    if (to !== o.to) { o.from = o.at; o.to = to; o.k = still ? 1 : 0; if (still) { o.at = to; place(o); } }
  }
}
const viewport = createViewport();
let drawn = -1, sent = "";
function goal(width: number, height: number): Orbit {
  const s = L.shots[view.value ?? "all"], fit = framing(width, height, insets, FOV);
  return { f: s.f, el: s.el * DEG, az: s.az * DEG, d: fit.fit(s.w, s.h), ox: fit.ox, oy: fit.oy };
}

// ---------- 貼圖：一格最多上傳兩張，不會卡一大格 ----------
let lettered = false;
const plates: Item[] = [];
function upload(r: Renderer) {
  let n = 0;
  for (const p of photos) {
    if (!p.image || n === 2) continue;
    n++; r.setTexture(p.map, p.image, 8); p.image.close(); p.image = null; p.mat.uniforms.uShow = still ? 1 : 0.01;
  }
  for (; lettered && n < 2 && plates.length; n++) {
    const { p, plate } = plates.shift()!, [w, h] = plateSize(PLATE[p.bill ? "bill" : "coin"].w), canvas = new OffscreenCanvas(w, h);
    paintPlate(canvas.getContext("2d")!, p.value, h, TEXT_FAMILY);
    r.setTexture(plate.map, canvas, 8); plate.mat.uniforms.uShow = 1;
  }
  return n > 0;
}

// ---------- 每一格 ----------
function frame(now: number, r: Renderer) {
  const size = viewport.current;
  if (!size || size.width < 2) return false;
  viewport.watch(now);
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now;
  if (tall !== size.height >= size.width) { tall = !tall; pose = null; }
  arrange(r);
  let busy = dirty || viewport.version !== drawn; dirty = false; drawn = viewport.version;
  if (upload(r)) busy = true;
  for (const { mat: { uniforms: u } } of photos) if (u.uShow > 0 && u.uShow < 1) { u.uShow = Math.min(1, u.uShow + dt / 0.18); busy = true; }
  if (dim(dt)) busy = true;
  for (const [value, o] of items) {
    const up = !still && view.value === null && view.hover === value ? 1 : 0;
    if (o.k >= 1 && Math.abs(up - o.lift) < 0.002) continue;
    o.k = Math.min(1, o.k + dt / FLIP); o.at = o.from + (o.to - o.from) * smooth(o.k);
    o.lift += (up - o.lift) * (1 - Math.exp(-dt * 14));
    place(o); busy = true;
  }
  const k = flyMs ? clamp((now - flyAt) / flyMs) : 1;
  if (k < 1) busy = true;
  // 全景時人一直輕輕晃；只有人在動的時候隔一格畫一次，看不出差別，省一半顯示卡
  if (!still && view.value === null) { alive += dt; if (busy || ++beat % 2) { people!.tick(alive, dt, [1e4, 0, 0]); busy = true; } }
  if (!busy) return false;

  const { width, height } = size, to = goal(width, height);
  pose = k < 1 && from ? follow(from, to, smooth(k)) : to;
  const cam = orbitCamera(pose, { fov: FOV, near: 4, far: 900, width, height });
  if (room.updateWorld()) r.invalidateShadow();
  r.setCamera(cam.world, cam.proj);
  r.setLook({ sideRight: SIDE_RIGHT, shadowColor: shadow });
  r.render(draws);
  if (view.value === null) {
    // 疊在錢上的按鈕：打開說明卡時頁面自己收起來，這裡不用送
    const rects = L.boxes.flatMap(({ min, max }) => screenRect(cam.viewProj, [0, 1, 2, 3, 4, 5, 6, 7].map((i): V3 => [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]), width, height)).map((v) => Math.round(v * 10) / 10), key = rects.join();
    if (key !== sent) { sent = key; shell.ctx.postMessage({ type: "spots", rects }); }
  }
  if (lettered && !plates.length && [...items.values()].every((o) => o.front.done && !o.front.image)) shell.complete({ drawCalls: r.drawCalls.last });
}

let gl: WebGL2RenderingContext | null = null;
const shell = runWorker<BaseInit & { theme: ThemeKey; origin: string }>({
  init(m) {
    viewport.start(m);
    still = m.reducedMotion; theme = m.theme; origin = m.origin;
    if (m.warm) mounted = new Promise((done) => { openPhotos = done; });
    for (const p of L.pieces) { const o = furnish(p); items.set(p.value, o); plates.push(o); }
    // 先抓朝外的那面，都到了再抓背面
    void mounted.then(async () => {
      const both = [...items.values()].map((o) => ({ o, edge: SIZE[o.p.value].edge }));
      await Promise.all(both.map(({ o, edge }) => load(o.front, `${o.p.value}`, edge)));
      await Promise.all(both.map(({ o, edge }) => load(o.back, `${o.p.value}_back`, edge)));
    });
    shell.mark("built");
  },
  size(c, m) {
    const v = m as unknown as { width: number; height: number; dpr: number; insets: Insets };
    insets = v.insets;
    viewport.size(v);
    viewport.attach(c, null);
  },
  canvas(r, c) {
    gl = r.gl;
    r.setShadowSize(SHADOW_SIZE);
    viewport.shadow(SHADOW_SIZE);
    viewport.attach(c, r);
    // 只拿來投影子（畫框的內緣、翻面的錢），明暗由顏色決定
    r.moveLight({ position: [-52, 92, 60], target: [0, 0, 0], camera: { left: -48, right: 48, top: 40, bottom: -34, near: 20, far: 220 }, bias: -0.0006, normalBias: 0.05, radius: 1 });
    // 跟第一格要用的一起在背景編
    r.warm([{ kind: "basicTint", defines: ["TINT"] }, { kind: "basicTint", defines: ["INSTANCED", "TINT"] }]);
    for (const mat of [wall.mat, floor.mat, photos[0].mat]) r.warmCustom(mat);
  },
  frame,
  message(data) {
    if (data.type === "resize") {
      const v = data as unknown as { width: number; height: number; dpr: number; insets: Insets }, moved = (["top", "right", "bottom", "left"] as const).some((e) => v.insets[e] !== insets[e]);
      viewport.size(v); insets = v.insets;
      if (moved) fly(700);
    } else if (data.type === "mount") {
      // 頁面的元件接上了：按鈕的位置再送一次；預熱之後又換了配色就重新上色
      theme = data.theme as ThemeKey; sent = ""; dirty = true; openPhotos();
    } else if (data.type === "view") look(data as unknown as View);
    else if (data.type === "fonts") void loadTextFonts(data.faces as FontSource[]).finally(() => { lettered = true; });
    // 測試用：假裝顯示卡被收走（畫布交給 worker 後，頁面碰不到它的 WebGL）
    else if (data.type === "lose") gl?.getExtension("WEBGL_lose_context")?.loseContext();
  },
});
