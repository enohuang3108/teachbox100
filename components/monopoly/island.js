// 大富翁島：遊戲的 34 格棋盤放在首頁那座島上。設定時鏡頭繞島慢慢飛，開始後拉到正上方往下看，棋子、房子、地主顏色都照遊戲狀態擺。
// 規則與走幾格由呼叫端決定（MonopolyGame），這裡只演出來。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createToon } from "@/components/cannon/toon";
import { clamp, kit, mix, smooth } from "@/components/home/islands/models";
import { MONOPOLY_SKY } from "@/components/home/stage";
import { BRAND } from "@/lib/design-tokens";
import { BOARD } from "@/lib/monopoly/board";
import { characterById } from "@/lib/monopoly/characters";
import { tilePos } from "./tile-pos";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";

const V3 = THREE.Vector3, DEG = Math.PI / 180, UP = new V3(0, 1, 0);
const FAMILY = CANVAS_FAMILY;
/** 一格多寬；棋盤 12×7 格，中心在原點 */
const T = 3.5, TOP = 0.96;
const CELLS = BOARD.map((_, i) => { const { row, col } = tilePos(i); return { x: (col - 6.5) * T, z: (row - 4) * T }; });
/** 從格子往棋盤中央的方向，房子蓋在那一側 */
const INWARD = BOARD.map((_, i) => (i <= 11 ? [0, 1] : i <= 17 ? [-1, 0] : i <= 28 ? [0, -1] : [1, 0]));
/** 開始後要整個放進畫面的範圍，與中央給玩家資訊和骰子的範圍（半寬、半深） */
const RING = [6 * T + 0.45, 3.5 * T + 0.45], CENTER = [5 * T - 2.5, 2.5 * T - 2.3];
const HOP = 0.2, FLY = 1600;
/** 開始後從正上方看，棋盤不傾斜。差 0.1 度是為了讓鏡頭還分得出哪邊是上 */
const STRAIGHT = 89.9 * DEG;
/** 視角一半的正切：繞島時廣一點，遊戲時用長鏡頭，遠近的格子才差不多大 */
const WIDE = Math.tan(13 * DEG), LONG = Math.tan(6.5 * DEG);

const loadImage = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

// ---------- 格子的面 ----------
const FACE = 320;
function fitText(c, text, y, max, weight, color) {
  c.font = `${weight} ${max}px ${FAMILY}`;
  const size = Math.min(max, (max * (FACE - 22)) / c.measureText(text).width);
  c.font = `${weight} ${size}px ${FAMILY}`; c.fillStyle = color; c.fillText(text, FACE / 2, y);
}
function paintTile(c, tile, image, owner, level) {
  const card = tile.type === "chance" ? BRAND.blue : tile.type === "fate" ? BRAND.red : null, land = tile.type === "property";
  c.fillStyle = card ?? "#fffdf6"; c.fillRect(0, 0, FACE, FACE);
  c.textAlign = "center"; c.textBaseline = "middle";
  const named = tile.type !== "start", top = named ? 72 : 12, bottom = land ? 62 : 10, size = Math.min(FACE - 20, FACE - top - bottom);
  if (image) c.drawImage(image, (FACE - size) / 2, top, size, size);
  if (named) fitText(c, tile.name, 44, 56, 900, card ? "#fffdf6" : BRAND.ink);
  if (!land) return;
  if (owner) {
    c.fillStyle = owner; c.fillRect(0, FACE - 60, FACE, 60); c.strokeStyle = owner; c.lineWidth = 20; c.strokeRect(0, 0, FACE, FACE);
    const { r, g, b } = new THREE.Color(owner), light = 0.21 * r + 0.72 * g + 0.07 * b > 0.3;
    fitText(c, `過路費 $${tile.toll[Math.min(level, tile.toll.length - 1)].toLocaleString()}`, FACE - 31, 46, 900, light ? BRAND.ink : "#fffdf6");
  } else fitText(c, `售 $${tile.price.toLocaleString()}`, FACE - 32, 48, 700, "#5a6068");
}

// ---------- 中央的佈景：首頁那座島上的 101、燈塔、小屋、骰子。開始後收進地裡，讓出中央給玩家資訊 ----------
function buildTown(K, g) {
  const { m, box, cyl, mesh } = K;
  const at = (x, z, r = 0) => { const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = r; g.add(o); return o; };
  const A = at(-6.5, -3.2);
  box(3.2, 1.5, 3.2, "#3f8f6e", A, 0, 0.75, 0); cyl(1.45, 1.75, 1.5, "#55aa86", A, 0, 2.2, 0, 4).rotation.y = Math.PI / 4;
  for (let i = 0; i < 8; i++) { const s = 1 - i * 0.02; cyl(1.62 * s, 1.18 * s, 1.15, "#4ea381", A, 0, 3.5 + i * 1.18, 0, 4).rotation.y = Math.PI / 4; box(1.8 * s, 0.08, 1.8 * s, "#f2c14e", A, 0, 3.02 + i * 1.18, 0); }
  cyl(0.5, 0.8, 1, "#3f8f6e", A, 0, 12.8, 0, 4).rotation.y = Math.PI / 4; cyl(0.06, 0.16, 2.4, "#f2c14e", A, 0, 14.4, 0, 8);
  const L = at(12, -4); K.rock(L, -0.6, 0.5, 1.5); K.rock(L, 0.8, 0.2, 1.2);
  for (let i = 0; i < 4; i++) cyl(0.95 - i * 0.12, 1.05 - i * 0.12, 1.2, i % 2 ? "#fff8ea" : "#e2583a", L, 0, 1.1 + i * 1.2, 0);
  cyl(0.8, 0.8, 0.14, "#3b4560", L, 0, 5.4, 0); cyl(0.42, 0.42, 0.7, "#ffe48a", L, 0, 5.8, 0); mesh(new THREE.ConeGeometry(0.66, 0.7, 18), m("#e2583a"), L, 0, 6.5, 0);
  for (const [x, z, c, r] of [[-12.6, -2.6, "#e2583a", 0.5], [-13, 2.6, "#3f6fc4", 0.9], [-9.6, 4.6, "#f2a52e", 0.2], [8.2, -4.6, "#3f6fc4", -0.3], [13, 2.4, "#f2a52e", -0.7]]) {
    const h = at(x, z, r); box(1.9, 1.35, 1.6, "#fff3dc", h, 0, 0.67, 0);
    mesh(new THREE.CylinderGeometry(1.12, 1.12, 2.2, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.66, 1), m(c), h, 0, 1.7, 0); box(0.44, 0.74, 0.06, "#4a3028", h, 0, 0.37, 0.81);
  }
  for (const [x, z, s] of [[-10.2, -5, 1], [-14, -5.2, 0.8], [-3, -5.4, 0.9], [-14.2, 5.4, 0.9], [-6.4, 5.6, 0.75], [4.8, -5.6, 0.8], [14.6, -1, 0.8], [10.4, 5.4, 1], [14.4, 5.6, 0.8], [-9.6, 0.6, 0.7]]) K.round(g, x, z, s);
  // 圓台上兩顆骰子，5 與 6
  mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.16, 56), m("#e9dfc8", { top: "#fff6e3" }), g, 2.6, 0.06, 1.6);
  const R = 1.25, dot = m(BRAND.ink, { top: BRAND.ink, right: BRAND.ink }), red = m(BRAND.red, { top: BRAND.red, right: BRAND.red });
  const P = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]] };
  for (const [x, z, r, faces] of [[0.9, 2.1, 0.5, [5, 2, 3, 4, 1]], [4.4, 1.1, -0.3, [6, 3, 5, 2, 4]]]) {
    const D = at(x, z, r); D.position.y = 0.14 + R; mesh(new RoundedBoxGeometry(R * 2, R * 2, R * 2, 5, 0.4), m("#f3e9d4", { top: "#fffaf0", right: "#dccfb4" }), D);
    [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]].forEach((n, i) => {
      const num = faces[i], q = new THREE.Quaternion().setFromUnitVectors(UP, new V3(...n)), big = num === 1 ? 0.4 : 0.23;
      for (const [a, b] of P[num]) { const o = mesh(new THREE.CylinderGeometry(big, big, 0.05, 20), num === 1 ? red : dot, D); o.position.copy(new V3(a * 0.62, R, b * 0.62).applyQuaternion(q)); o.quaternion.copy(q); o.castShadow = false; }
    });
  }
}

function buildBalloon(K, g) {
  const { m, mesh, box, cyl } = K;
  for (let i = 0; i < 12; i++) mesh(new THREE.SphereGeometry(2, 4, 18, (i / 12) * Math.PI * 2, Math.PI / 6, 0, Math.PI * 0.82), m(["#e2583a", "#fff3dc", "#f2a52e", "#fff3dc"][i % 4]), g);
  box(0.9, 0.7, 0.9, "#a8744c", g, 0, -3.2, 0);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cyl(0.03, 0.03, 1.4, "#5b4030", g, x * 0.55, -2.2, z * 0.55, 5).rotation.set(z * 0.16, 0, -x * 0.16);
}

// ---------- 鏡頭 ----------
const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
/**
 * 設定頁繞島一圈，一路不停：[看哪裡 x, y, z, 從哪邊看（0 正面）, 仰角, 多遠]
 * 起點的棋子 → 沿著上排 → 101 → 熱氣球與燈塔 → 右下角 → 中央的骰子 → 沿著下排 → 全景 → 回起點
 */
const STOPS = [
  [-18, 1.6, -9, 20, 26, 26],
  [-9, 1, -9.5, 10, 34, 30],
  [-5.5, 7, -4, -12, 17, 52],
  [3, 6.6, -4, -26, 19, 50],
  [13, 3, -4, -14, 26, 34],
  [17, 1, 5, 10, 34, 32],
  [4, 1.2, 4, 22, 30, 32],
  [-9, 1, 8, 14, 36, 30],
  [-5, 1, 2, -8, 34, 70],
  [-2, 1, 0, -14, 36, 88],
  [-12, 1.4, -4, 2, 32, 48],
];
const OVERVIEW = 9;
/** 每秒走「鏡頭距離的幾成」：照距離算，拉近時畫面才不會突然變快 */
const SPEED = 0.085;
const stopAt = (i) => { const [x, y, z, az, el, d] = STOPS[((i % STOPS.length) + STOPS.length) % STOPS.length]; return [x, y, z, az * DEG, el * DEG, Math.log(d)]; };
function tourAt(u) {
  const i = Math.floor(u), k = u - i, [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(stopAt);
  const [x, y, z, az, el, far] = b.map((p, n) => p + 0.5 * k * (c[n] - a[n] + k * (2 * a[n] - 5 * p + 4 * c[n] - d[n] + k * (3 * (p - c[n]) + d[n] - a[n]))));
  return { f: new V3(x, y, z), az, el, d: Math.exp(far), lens: WIDE };
}
const eyeOf = (p) => dirOf(p.az, p.el).multiplyScalar(p.d).add(p.f);
function advance(u, dt) {
  const here = tourAt(u), next = tourAt(u + 0.01);
  return (u + (dt * SPEED * 0.01 * here.d) / (eyeOf(here).distanceTo(eyeOf(next)) + here.f.distanceTo(next.f))) % STOPS.length;
}

/** 同一格有 n 顆棋子時，第 i 顆站哪裡、多大。flat：從正上方看、棋子躺平，放在格子正中間，上下的地名與價錢才看得到 */
function slot(i, n, flat) {
  const cols = Math.ceil(Math.sqrt(n * 1.2)), rows = Math.ceil(n / cols), row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
  return { x: ((i % cols) - (inRow - 1) / 2) * (2.9 / cols), z: (flat ? 0.05 : n === 1 ? 0.9 : 0.5) + (row - (rows - 1) / 2) * ((flat ? 1.8 : 2.1) / rows), s: n === 1 ? 0.84 : Math.min(0.68, 1.6 / cols) };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void, onArrive: (arrived: boolean) => void, onCenter: (box: { left: number, top: number, width: number, height: number }) => void }} options
 *   onCenter：開始後中央空地在畫面上的位置
 */
export function createMonopolyIsland(canvas, { reducedMotion: still, onLost, onArrive, onCenter }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(MONOPOLY_SKY);
  const cam = new THREE.PerspectiveCamera(26, 1, 2, 600);
  // 三色平塗只拿方向光投影子；格子的面用一般材質，跟首頁同一組光
  scene.add(new THREE.HemisphereLight("#ffffff", "#d8d2e6", 2.1));
  const sun = new THREE.DirectionalLight("#ffffff", 1.5); sun.position.set(-20, 46, 26); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 2, lights: [sun], scene });
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 28, bottom: -28, near: 1, far: 120 });

  let dirty = true, dead = false;
  const toon = createToon(); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon), { m, mesh, slab, cyl } = K, isle = new THREE.Group(); scene.add(isle);
  K.base(isle, 58, 42, "#c98a2e", "#e5ac4c", "#8f5c1c");
  mesh(slab(12 * T + 1.5, 7 * T + 1.5, 0.5, 1.6), m("#e9dfc8", { top: "#f6efdf" }), isle);
  mesh(slab(10 * T - 0.4, 5 * T - 0.4, 0.5, 1.2), m("#5fae8c", { top: "#86cfaa" }), isle, 0, 0.1, 0);
  for (const [x, z, s] of [[-25.6, -17.6, 1.5], [-22, -18.6, 1], [-26.6, -12, 1.1], [-12, -18, 1.2], [-8.6, -18.8, 0.9], [5, -18.4, 1.3], [9, -17.8, 0.9], [20, -18.6, 1.1], [25.4, -17.4, 1.5], [26.6, -9.6, 1], [26.4, 4, 1.2], [26.8, 8, 0.8], [25, 17.8, 1.4], [13, 18.6, 1], [-2, 18.4, 0.9], [-16, 18.8, 1.1], [-25.8, 17, 1.4], [-26.6, 4, 1]]) K.round(isle, x, z, s);
  for (const [x, z, s] of [[-17, -18.4, 1], [0.6, -18.6, 0.8], [15, -18.2, 1], [26.2, -2, 0.9], [19.6, 18.4, 1], [5, 18.8, 0.8], [-21, 18.2, 0.9], [-26.4, -4, 0.9]]) K.rock(isle, x, z, s);
  K.bake(isle, []);
  const town = new THREE.Group(); town.position.y = 0.6; scene.add(town); buildTown(K, town); K.bake(town, []);
  // 開始後佈景收掉，中央升起一塊淺色地面，玩家資訊在上面才看得清楚
  const plaza = mesh(slab(CENTER[0] * 2 + 0.6, CENTER[1] * 2 + 0.6, 0.7, 1.4), m("#e9dfc8", { top: "#f8f1e0" }), scene);
  const balloon = new THREE.Group(); scene.add(balloon); buildBalloon(K, balloon); K.bake(balloon, []);

  // ---------- 格子 ----------
  const blockGeo = new RoundedBoxGeometry(3.28, 0.46, 3.28, 3, 0.15), faceGeo = new THREE.PlaneGeometry(3.06, 3.06).rotateX(-Math.PI / 2);
  const tiles = BOARD.map((tile, i) => {
    const o = new THREE.Group(), { x, z } = CELLS[i]; o.position.set(x, 0.72, z); scene.add(o);
    const block = mesh(blockGeo, m("#e6d3a8"), o);
    const c = document.createElement("canvas"); c.width = c.height = FACE;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const face = new THREE.Mesh(faceGeo, new THREE.MeshLambertMaterial({ map })); face.position.y = 0.236; face.receiveShadow = true; o.add(face);
    return { tile, o, block, face, map, ctx: c.getContext("2d"), image: null, owner: null, level: 0, dip: 0, houses: new THREE.Group(), shown: "", grow: [] };
  });
  const paint = (t) => {
    paintTile(t.ctx, t.tile, t.image, t.owner, t.level); t.map.needsUpdate = true; dirty = true;
    t.block.material = m(t.owner ?? (t.tile.type === "chance" ? BRAND.blue : t.tile.type === "fate" ? BRAND.red : "#e6d3a8"));
  };
  tiles.forEach((t, i) => {
    paint(t);
    const { x, z } = CELLS[i], [ix, iz] = INWARD[i]; t.houses.position.set(x, 0.6, z); t.inward = [ix, iz]; scene.add(t.houses);
    if (t.tile.image) loadImage(t.tile.image).then((image) => { if (!dead && image) { t.image = image; paint(t); } });
  });
  // 字型分很多小檔，用到的字到了再畫一次
  const glyphs = BOARD.map((t) => t.name).join("") + "售過路費$,0123456789";
  Promise.all([900, 700].map((w) => loadCanvasFont(`${w} 60px`, glyphs))).then(() => { if (!dead) tiles.forEach(paint); }, () => {});

  // ---------- 房子與旅館：地主的顏色 ----------
  const roofGeo = new THREE.CylinderGeometry(1, 1, 1, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  function house(color, hotel) {
    const g = new THREE.Group(), [w, h, d] = hotel ? [2, 1.9, 1.25] : [1.05, 0.8, 0.95];
    K.box(w, h, d, "#fffaf0", g, 0, h / 2, 0);
    const roof = mesh(roofGeo, m(color), g, 0, h + d * 0.2, 0); roof.scale.set(w * 1.16, d * 0.42, d * 0.68);
    if (hotel) { K.box(w + 0.02, 0.16, d + 0.02, color, g, 0, 0.98, 0); for (const x of [-0.6, 0, 0.6]) K.box(0.32, 0.4, 0.04, "#4a3028", g, x, 1.4, d / 2); K.box(0.46, 0.7, 0.04, "#4a3028", g, 0, 0.35, d / 2); }
    else K.box(0.28, 0.44, 0.04, "#4a3028", g, 0, 0.22, d / 2);
    K.bake(g, []); return g;
  }
  const drop = (g) => g.traverse((o) => { if (o.geometry && o.geometry !== roofGeo) o.geometry.dispose(); });
  function build(t, instant) {
    const key = t.owner && t.level ? `${t.owner}:${t.level}` : "";
    if (key === t.shown) return;
    const [color, level] = t.shown.split(":"), hotel = t.level > t.tile.maxHouses, keep = color === t.owner && Number(level) < t.level && !hotel;
    if (!keep) for (const o of [...t.houses.children]) { drop(o); o.removeFromParent(); }
    t.shown = key;
    const n = key ? (hotel ? 1 : t.level) : 0;
    for (let i = t.houses.children.length; i < n; i++) { const o = house(t.owner, hotel); t.houses.add(o); if (instant || still) continue; o.scale.setScalar(0.001); t.grow.push({ o, t: 0 }); }
    settle(t);
  }
  /** 房子靠棋盤中央那側排開、正面朝鏡頭 */
  function settle(t) {
    const [ix, iz] = t.inward, hotel = t.level > t.tile.maxHouses, n = t.houses.children.length;
    const gap = hotel ? 3.3 : 2.7;
    t.houses.children.forEach((o, i) => { const side = (i - (n - 1) / 2) * 1.35; o.position.set(ix * gap + (ix ? 0 : side), 0, iz * gap + (ix ? side : 0)); o.rotation.y = turn; });
  }

  // ---------- 棋子：動物頭像的立牌 ----------
  const pawns = new Map();
  function pawn(color, character) {
    const g = new THREE.Group(), card = new THREE.Group(), src = characterById(character).src; scene.add(g);
    cyl(0.78, 0.86, 0.24, color, g, 0, 0.12, 0, 28); g.add(card); card.position.y = 0.2;
    const disc = cyl(1.02, 1.02, 0.2, color, card, 0, 1.06, 0, 40); disc.rotation.x = Math.PI / 2;
    const c = document.createElement("canvas"); c.width = c.height = 256; const ctx = c.getContext("2d"), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    ctx.fillStyle = "#fffdf6"; ctx.fillRect(0, 0, 256, 256);
    const face = new THREE.MeshBasicMaterial({ map });
    for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.87, 36), face); f.position.set(0, 1.06, s * 0.105); if (s < 0) f.rotation.y = Math.PI; card.add(f); }
    loadImage(src).then((image) => { if (dead || !image) return; ctx.drawImage(image, 22, 22, 212, 212); map.needsUpdate = dirty = true; });
    return { g, card, map, face, look: color + character, pos: -1, from: new V3(), to: new V3(), s0: 1, s: 1, t: 1, hop: 0 };
  }
  function removePawn(p) { p.g.traverse((o) => o.geometry?.dispose()); p.map.dispose(); p.face.dispose(); p.g.removeFromParent(); }

  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.42, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); ring.visible = false; scene.add(ring);
  let ringAt = 0;

  // ---------- 狀態 ----------
  let width = 0, height = 0, free = { top: 0, right: 0, bottom: 0, left: 0 };
  let touring = /** @type {boolean | null} */ (null), u = still ? OVERVIEW : 0, pose = null, from = null, flyAt = 0, flyMs = 0, arrived = false, sunk = 0, upright = false, turn = 0, spin = 1;

  /** 整個棋盤剛好放進空著的範圍。直拿的手機把棋盤轉 90 度，格子才夠大 */
  function playPose() {
    const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom), az = turn, el = STRAIGHT;
    const [a, b] = upright ? [RING[1], RING[0]] : RING;
    const right = new V3(Math.cos(az), 0, -Math.sin(az)), near = new V3(Math.sin(az), 0, Math.cos(az)), p = new V3();
    let d = 160, shift = 0; const dir = dirOf(az, el), up = new V3().crossVectors(dir, right);
    for (let i = 0; i < 12; i++) {
      // 四角投影到焦距 1 的畫面，置中再照比例拉遠拉近
      const ys = [], xs = [];
      for (const z of [-b, b]) { p.copy(near).multiplyScalar(z - shift).addScaledVector(right, a).setY(TOP); const depth = d - p.dot(dir); xs.push(p.dot(right) / depth); ys.push(p.dot(up) / depth); }
      const [far, close] = ys, scale = Math.max(((far - close) * height) / fh, (Math.max(...xs) * 2 * height) / fw) / 2 / LONG;
      shift -= (((far + close) / 2) * d) / Math.sin(el) * 0.9; d *= scale;
    }
    return { f: near.multiplyScalar(shift), az, el, d, lens: LONG };
  }
  function offsets(p) { return { ...p, ox: (free.right - free.left) / 2 / width, oy: (free.bottom - free.top) / 2 / height }; }
  function goal() {
    if (!touring) return offsets(playPose());
    const p = tourAt(u), fw = Math.max(80, width - free.left - free.right);
    return offsets({ ...p, d: p.d * Math.max(1, (1.25 * height) / fw) });
  }
  const blend = (a, b, k) => {
    const spin = Math.atan2(Math.sin(b.az - a.az), Math.cos(b.az - a.az)), lens = mix(a.lens, b.lens, k);
    return { f: a.f.clone().lerp(b.f, k), az: a.az + spin * k, el: mix(a.el, b.el, k), d: (a.d * a.lens * ((b.d * b.lens) / (a.d * a.lens)) ** k) / lens, lens, ox: mix(a.ox, b.ox, k), oy: mix(a.oy, b.oy, k) };
  };
  /** 直拿時開始後從側面看棋盤，格子、棋子、房子跟著轉正 */
  function face(instant) {
    const next = upright && !touring ? -Math.PI / 2 : 0;
    if (next === turn) return;
    turn = next; spin = instant || still ? 1 : 0; place(instant); tiles.forEach(settle); dirty = true;
  }
  function fly(ms) { from = pose; flyAt = performance.now(); flyMs = still || !pose ? 0 : ms; dirty = true; }

  function reportCenter() {
    const p = new V3(), [a, b] = CENTER, at = (x, z) => { p.set(x, 0.6, z).project(cam); return [((p.x + 1) * width) / 2, ((1 - p.y) * height) / 2]; };
    const c = [at(-a, -b), at(a, -b), at(-a, b), at(a, b)], xs = c.map((q) => q[0]).sort((m, n) => m - n), ys = c.map((q) => q[1]).sort((m, n) => m - n);
    onCenter({ left: xs[1], top: ys[1], width: xs[2] - xs[1], height: ys[2] - ys[1] });
  }

  function render(now, dt) {
    let busy = dirty; dirty = false;
    if (touring && !still) { u = advance(u, dt); busy = true; }
    const k = flyMs ? clamp((now - flyAt) / flyMs) : 1, to = goal(), was = arrived;
    if (k < 1) busy = true;
    pose = k < 1 && from ? blend(from, to, smooth(k)) : to;
    arrived = !touring && k === 1;
    // 佈景收進地裡，熱氣球往上飛走
    const want = touring ? 0 : 1;
    if (sunk !== want) { sunk = still || !flyMs ? want : clamp(sunk + Math.sign(want - sunk) * dt * 0.85); busy = true; }
    plaza.visible = sunk > 0.4; plaza.position.y = mix(-0.14, 0.06, smooth((sunk - 0.4) / 0.6));
    town.visible = balloon.visible = sunk < 1;
    town.position.y = 0.6 - 17 * sunk ** 1.6;
    const t = still ? 0 : now / 1000;
    balloon.position.set(4.5 + Math.sin(t * 0.3) * 0.8, 12.5 + Math.sin(t * 0.7) * 0.5 + sunk * sunk * 40, -5 + Math.cos(t * 0.25) * 0.8); balloon.rotation.y = t * 0.12;
    // 棋子：一格一跳；立牌面向鏡頭，鏡頭越高越往後仰，到正上方就整片躺平朝上
    const high = pose.el / DEG, lay = clamp((high - 64) / 26), lean = (clamp(high - 22, 0, 42) + lay * 48) * DEG;
    for (const p of pawns.values()) {
      if (p.t < 1) { p.t = Math.min(1, p.t + dt / HOP); busy = true; }
      const e = smooth(p.t); p.g.position.lerpVectors(p.from, p.to, e); p.g.position.y += Math.sin(p.t * Math.PI) * p.hop; p.g.scale.setScalar(mix(p.s0, p.s, e));
      p.g.rotation.y = pose.az; p.card.rotation.x = -lean; p.card.position.set(0, 0.2 + lay * 0.16, lay * 1.06);
      if (p.t === 1 && p.hop) { p.hop = 0; if (!still) tiles[p.pos].dip = 1; }
    }
    if (spin < 1) { spin = Math.min(1, spin + dt / 1.2); busy = true; }
    const spun = turn ? smooth(spin) : 1 - smooth(spin), shrink = 1 - Math.sin(spin * Math.PI) * 0.3;
    for (const b of tiles) {
      b.o.rotation.y = (-Math.PI / 2) * spun; b.o.scale.setScalar(shrink);
      if (b.dip > 0) { b.dip = Math.max(0, b.dip - dt / 0.28); busy = true; }
      b.o.position.y = 0.72 - Math.sin(b.dip * Math.PI) * 0.14;
      if (b.grow.length) { for (const h of b.grow) { h.t = Math.min(1, h.t + dt / 0.45); const q = h.t - 1; h.o.scale.setScalar(Math.max(0.001, 1 + 2.7 * q ** 3 + 1.7 * q ** 2)); } b.grow = b.grow.filter((h) => h.t < 1); busy = true; }
    }
    if (ring.visible) { const q = clamp((now - ringAt) / 550); ring.scale.setScalar(mix(0.4, 1.7, 1 - (1 - q) ** 3)); ring.material.opacity = 1 - q; if (q === 1) ring.visible = false; busy = true; }
    if (!busy && arrived === was) return;
    cam.position.copy(eyeOf(pose)); cam.lookAt(pose.f); cam.aspect = width / height; cam.fov = (2 * Math.atan(pose.lens)) / DEG;
    cam.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height); cam.updateMatrixWorld();
    if (arrived) reportCenter();
    renderer.render(scene, cam);
    if (arrived !== was) onArrive(arrived);
  }

  let last = performance.now(), raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (quality.frame(now)) dirty = true;
    if (width > 1 && height > 1 && touring !== null) render(now, dt);
  }
  raf = requestAnimationFrame(frame);
  const lost = (e) => { e.preventDefault(); if (!dead) onLost(); };
  canvas.addEventListener("webglcontextlost", lost);

  let first = true, crowd = [];
  function place(instant) {
    const c = Math.cos(turn), s = Math.sin(turn);
    for (const { p, pos } of crowd) {
      const mates = crowd.filter((q) => q.pos === pos), at = slot(mates.findIndex((q) => q.p === p), mates.length, !touring), { x, z } = CELLS[pos];
      const to = new V3(x + at.x * c + at.z * s, TOP, z - at.x * s + at.z * c), moved = p.pos !== pos, fresh = p.pos < 0;
      if (!moved && to.distanceTo(p.to) < 0.01 && p.s === at.s) continue;
      p.from.copy(p.g.position); p.s0 = p.g.scale.x; p.to.copy(to); p.s = at.s; p.pos = pos; p.hop = moved ? 1.5 : 0;
      p.t = instant || fresh || still ? 1 : 0; if (p.t === 1) { p.g.position.copy(to); p.hop = 0; }
    }
    dirty = true;
  }

  return {
    /** insets 是畫布四邊被頂列、設定卡蓋住多少 */
    resize(w, h, insets) {
      const sized = w !== width || h !== height, moved = ["top", "right", "bottom", "left"].some((e) => insets[e] !== free[e]);
      width = w; height = h; free = { ...insets };
      if (w < 2 || h < 2) return;
      const stand = w / h < 0.8;
      if (stand !== upright) { upright = stand; face(true); }
      if (sized) { quality.size(w, h); dirty = true; }
      if (moved && touring !== null && !(flyMs && performance.now() - flyAt < flyMs)) fly(arrived ? 0 : 900);
      dirty = true;
      // 改大小會清空畫布，當場補畫才不會閃一格
      if (sized && touring !== null) render(performance.now(), 0);
    },
    tour(on) { if (on === touring) return; touring = on; fly(FLY); face(!flyMs); place(!flyMs); },
    /** 誰在哪一格、地是誰的、蓋了幾棟。walking 是正在走的棋子目前踩到哪 */
    setPlayers(players, walking) {
      const alive = players.filter((p) => !p.bankrupt), seen = new Set();
      crowd = alive.map((player) => {
        seen.add(player.id);
        let p = pawns.get(player.id);
        if (p && p.look !== player.color + player.character) { removePawn(p); p = undefined; }
        if (!p) { p = pawn(player.color, player.character); pawns.set(player.id, p); }
        return { p, pos: walking?.playerId === player.id ? walking.pos : player.position };
      });
      for (const [id, p] of pawns) if (!seen.has(id)) { removePawn(p); pawns.delete(id); }
      place(first);
      for (const [i, t] of tiles.entries()) {
        const owner = players.find((p) => p.ownedTiles.includes(i)), color = owner?.color ?? null, level = owner?.houses[i] ?? 0;
        if (color === t.owner && level === t.level) continue;
        t.owner = color; t.level = level; paint(t); build(t, first);
      }
      first = false;
    },
    /** 走完最後一格，落點擴散一圈玩家的顏色 */
    land(pos, color) {
      if (still) return;
      const { x, z } = CELLS[pos]; ring.position.set(x, TOP + 0.03, z); ring.material.color.set(color); ring.visible = true; ringAt = performance.now(); dirty = true;
    },
    dispose() {
      quality.dispose();
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => { o.geometry?.dispose(); for (const x of [o.material ?? []].flat()) { x.map?.dispose(); x.dispose(); } });
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
