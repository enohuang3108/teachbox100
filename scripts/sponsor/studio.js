// 贊助頁與感謝頁的場景：首頁那座島的一角。零件跟首頁同一套，這裡只負責搭景與拍照；由 shoot.mjs 打包後在瀏覽器裡跑。
// 鏡頭沒有透視（正交），火車在畫面上平移就等於沿著軌道開，所以火車、咖啡各拍一張去背圖，由網頁擺。
import * as THREE from "three";
import { createToon } from "@/components/cannon/toon";
import { folk } from "@/components/home/islands/folk";
import { grove } from "@/components/home/islands/look";
import { kit, reseed } from "@/components/home/islands/models";
import { THEMES } from "@/components/home/islands/themes";
import { buildProduct } from "@/components/shop/products";

const DEG = Math.PI / 180, AZ = -13 * DEG, EL = 37 * DEG;
const SUN = new THREE.Vector3(-22, 40, 20).normalize();
const DIR = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));
const RIGHT = new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ)), UP = new THREE.Vector3().crossVectors(DIR, RIGHT);
/** 整個舞台（16:10）橫跨多少世界單位。人約 4.4 高 */
const SPAN = 84, STAGE = { w: SPAN, h: (SPAN * 10) / 16 };
const RED = "#e2583a", IRON = "#3b4560", TIMBER = "#a8744c", WOOD = "#c58a5f", CREAM = "#fff3dc", GOLD = "#f2c14e", BLUE = "#4a86c9", GREEN = "#57ad7b";
/** 夏天是模型原本的顏色，themes.js 沒有另外寫 */
const HOUSE = { stone: "#efd3a3", stoneTop: "#f9e3c3", roof: "#e2583a", roofTop: "#ee6f50" };
const TRAIN = 5.6, TRACK_Z = 6, CUP = 1.95;
/** 三節平板車與五杯咖啡的位置，單位是火車的一格（車頭在 0）；咖啡由前往後裝 */
const WAGONS = [-1.42, -3.08, -4.74], CUPS = [-1.42, -2.72, -3.44, -4.38, -5.1];
/** 一杯多高：第 6 到 10 杯疊在前五杯上面 */
const STACK = 1.98 * CUP;
/** 火車停好時車頭在哪 */
const STOP = { sponsor: 27, thanks: -1 };

function world(themeKey) {
  reseed();
  const theme = THEMES[themeKey], toon = createToon({ shade: theme.shade }); toon.sideRight.value.set(0.82, 0, -0.57);
  const K = kit(toon, { palette: theme.palette }); grove(K, theme.trees, theme.trunk);
  return { K, theme, root: new THREE.Group() };
}

/** 一塊台地：草皮、土、往下的岩壁 */
function land(K, g, x0, x1, z0, z1, y = 0, cliff = 60) {
  const { mesh, slab, m } = K, w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  mesh(slab(w, d, 1.1, 3), m("#5fb088", { top: "#80cba7", checker: { color: "#76c49f", size: 5 } }), g, x, y - 1.1, z);
  mesh(slab(w, d, cliff, 3), m("#a66a4a"), g, x, y - 1.1 - cliff, z);
}
function track(K, g, x0, x1) {
  for (let x = x0 + 0.8; x < x1; x += 1.75) K.box(0.7, 0.24, 4.7, TIMBER, g, x, 0.12, TRACK_Z);
  for (const s of [-1, 1]) K.box(x1 - x0, 0.3, 0.36, IRON, g, (x0 + x1) / 2, 0.38, TRACK_Z + s * 0.3 * TRAIN);
}
function river(K, g, x0, x1, z0, z1) {
  const { box } = K, x = (x0 + x1) / 2, w = x1 - x0;
  box(w + 2, 0.5, z1 - z0 - 0.4, "#9fd6f2", g, x, -1.5, (z0 + z1) / 2);
  box(w + 0.6, 60, 0.5, "#7fc4e8", g, x, -31.4, z1 - 0.4);
  // 落下去的水紋
  for (const [dx, y, h] of [[-1.7, -4, 2.2], [0.3, -7, 3], [1.9, -5, 1.6], [-0.7, -12, 2.4], [1.3, -14, 3], [-1.6, -21, 3], [0.6, -26, 2.2], [1.8, -33, 3], [-0.9, -37, 2.4], [0.8, -45, 3]]) box(0.22, h, 0.1, "#d6f3fc", g, x + dx, y, z1 - 0.12);
  // 橋：兩根橋柱、一塊橋面
  box(w + 1.6, 0.5, 5.6, "#935d40", g, x, -0.35, TRACK_Z);
  for (const s of [-1, 1]) for (const e of [x0 + 0.5, x1 - 0.5]) box(0.6, 1.9, 0.6, "#935d40", g, e, -1, TRACK_Z + s * 2.7);
}
const cupModel = (K, s = CUP) => { const g = buildProduct(K, "coffee"); g.scale.multiplyScalar(s); return g; };

/** 一片一片的遮陽棚，前緣是波浪邊 */
function awning(K, g, w, y, z, reach, drop) {
  const n = Math.round(w / 1.25), sw = w / n, half = sw / 2, lean = Math.atan2(drop, reach), len = Math.hypot(reach, drop);
  const flap = new THREE.Shape(); flap.moveTo(-half, 0.15); flap.lineTo(half, 0.15); flap.lineTo(half, -0.35); flap.bezierCurveTo(half, -1, -half, -1, -half, -0.35); flap.closePath();
  const cut = new THREE.ExtrudeGeometry(flap, { depth: 0.16, bevelEnabled: false, curveSegments: 10 });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * sw, c = i % 2 ? CREAM : RED;
    K.box(sw, 0.2, len, c, g, x, y - drop / 2, z + reach / 2).rotation.x = lean;
    K.mesh(cut, K.m(c), g, x, y - drop, z + reach - 0.12);
  }
}

/** 咖啡攤：木屋、吧台、紅白棚子，屋頂上一杯大咖啡當招牌 */
function cafe(K, theme, parent, x, z) {
  const { box, rbox, cyl, mesh, slab, m } = K, g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const { stone, stoneTop } = theme.teams?.red ?? HOUSE;
  mesh(slab(16, 11, 0.35, 2), m(stone, { top: stoneTop }), g, 0, 0, 1.2);
  const W = 11.5, D = 6;
  box(W, 3.3, D, WOOD, g, 0, 2, -0.6);
  for (let i = 0; i < 5; i++) box(W + 0.06, 0.08, D + 0.06, TIMBER, g, 0, 0.75 + i * 0.6, -0.6);
  // 窗口：後牆、兩側柱子、裡面的層架與杯子
  box(W, 6.6, 0.5, "#935d40", g, 0, 6.7, -3.3);
  for (const s of [-1, 1]) { box(0.7, 6.6, D, WOOD, g, s * (W / 2 - 0.35), 6.7, -0.6); }
  for (const y of [5.2, 6.9]) {
    box(W - 1.6, 0.18, 1, CREAM, g, 0, y, -2.6);
    for (let i = 0; i < 7; i++) { const c = [RED, CREAM, BLUE, GOLD][(i + Math.round(y)) % 4]; cyl(0.36, 0.28, 0.72, c, g, -4 + i * 1.33, y + 0.45, -2.5, 14); }
  }
  rbox(W + 1.1, 0.42, 2.6, 0.16, CREAM, g, 0, 3.86, 2.7);
  // 咖啡機
  const machine = new THREE.Group(); machine.position.set(-3.2, 4.07, 2.3); g.add(machine);
  rbox(2.6, 0.4, 1.7, 0.12, IRON, machine, 0, 0.2, 0); rbox(2.6, 0.85, 1.5, 0.16, RED, machine, 0, 1.75, -0.05); box(2.2, 1.1, 0.5, IRON, machine, 0, 0.9, -0.5);
  for (const s of [-1, 1]) { cyl(0.13, 0.13, 0.4, IRON, machine, s * 0.6, 1.2, 0.35, 10); cyl(0.26, 0.2, 0.42, CREAM, machine, s * 0.6, 0.6, 0.35, 14); }
  for (const [cx, s] of [[1.6, 0.62], [3, 0.62]]) { const c = cupModel(K, s); c.position.set(cx, 4.07, 2.7); g.add(c); }
  // 屋頂與招牌
  rbox(W + 1.2, 0.7, D + 1, 0.2, RED, g, 0, 10.3, -0.6);
  awning(K, g, W + 1.2, 10.4, 2.7, 1.9, 0.9);
  const sign = cupModel(K, 2.35); sign.position.set(0, 10.6, -0.8); sign.rotation.z = 0.06; g.add(sign);
  // 小黑板
  const board = new THREE.Group(); board.position.set(8.4, 0, 5.4); board.rotation.y = -0.35; parent.add(board); board.position.x += x; board.position.z += z;
  for (const s of [-1, 1]) { const leg = rbox(2.3, 3.1, 0.16, 0.06, TIMBER, board, 0, 1.55, s * 0.42); leg.rotation.x = -s * 0.24; }
  const face = rbox(1.86, 2.4, 0.1, 0.05, IRON, board, 0, 1.6, 0.53); face.rotation.x = -0.24;
  for (const [y, w] of [[2.25, 1.1], [1.75, 1.35], [1.3, 0.9]]) box(w, 0.13, 0.06, CREAM, board, -0.02, y, 0.65 - (y - 1.6) * 0.24).rotation.x = -0.24;
  return g;
}

/** 作者的小工作室：小木屋、門口一張桌子和筆電 */
function studioHouse(K, theme, parent, x, z) {
  const { box, rbox, cyl, mesh, slab, m } = K, g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const { stone, stoneTop, roof, roofTop } = theme.teams?.red ?? HOUSE, wall = m(stone, { top: stoneTop });
  const W = 10.5, H = 6.2, D = 7;
  mesh(slab(20, 13.5, 0.35, 2), m(theme.ground.sand, { top: theme.ground.sand }), g, 3, 0, 2.2);
  mesh(new THREE.BoxGeometry(W, H, D), wall, g, 0, H / 2 + 0.3, -1.4);
  const gable = new THREE.Shape(); gable.moveTo(-W / 2, 0); gable.lineTo(W / 2, 0); gable.lineTo(0, 3.7); gable.closePath();
  mesh(new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), wall, g, 0, H + 0.3, -1.4 - D / 2);
  const len = Math.hypot(W / 2 + 0.9, 4.35);
  for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(len, 0.55, D + 1.6), m(roof, { top: roofTop }), g, s * (W / 4 + 0.32), H + 2.15, -1.4); r.rotation.z = -s * Math.atan2(4.35, W / 2 + 0.9); }
  box(1.3, 2.6, 1.3, "#cdc6dd", g, 2.9, H + 3.6, -2.6); box(1.7, 0.4, 1.7, IRON, g, 2.9, H + 4.95, -2.6);
  // 門、窗、圓窗
  rbox(2.5, 4.3, 0.3, 0.14, TIMBER, g, -2.6, 2.45, 2.12); rbox(1.95, 3.8, 0.3, 0.12, RED, g, -2.6, 2.2, 2.2); mesh(new THREE.SphereGeometry(0.17, 12, 10), m(GOLD), g, -1.95, 2.2, 2.42);
  rbox(3.2, 2.7, 0.3, 0.12, TIMBER, g, 2, 3.9, 2.12); box(2.6, 2.1, 0.3, "#bfe6f5", g, 2, 3.9, 2.2); box(0.16, 2.1, 0.3, TIMBER, g, 2, 3.9, 2.26); box(2.6, 0.16, 0.3, TIMBER, g, 2, 3.9, 2.26);
  const eye = cyl(0.85, 0.85, 0.3, TIMBER, g, 0, 7.9, 2.12, 24); eye.rotation.x = Math.PI / 2; const glass = cyl(0.58, 0.58, 0.3, "#bfe6f5", g, 0, 7.9, 2.22, 24); glass.rotation.x = Math.PI / 2;
  // 桌子、筆電、檯燈、書
  const desk = new THREE.Group(); desk.position.set(9.2, 0.35, 2); g.add(desk);
  rbox(6.2, 0.36, 3, 0.12, WOOD, desk, 0, 2.55, 0); for (const i of [-1, 1]) for (const j of [-1, 1]) box(0.34, 2.4, 0.34, TIMBER, desk, i * 2.75, 1.2, j * 1.15);
  const lap = new THREE.Group(); lap.position.set(-0.3, 2.74, 0.1); lap.rotation.y = 0.3; desk.add(lap);
  rbox(2.1, 0.14, 1.4, 0.05, IRON, lap, 0, 0.07, 0.3); const lid = new THREE.Group(); lid.position.set(0, 0.12, -0.4); lid.rotation.x = -0.24; lap.add(lid);
  rbox(2.1, 1.45, 0.12, 0.05, IRON, lid, 0, 0.72, 0); box(1.84, 1.2, 0.04, "#bfe6f5", lid, 0, 0.74, 0.07);
  for (const [w, y, c, dx] of [[0.9, 1.05, RED, -0.3], [1.2, 0.78, CREAM, -0.15], [0.7, 0.5, GOLD, -0.4]]) box(w, 0.13, 0.04, c, lid, dx, y, 0.1);
  [[1.5, RED], [1.35, GOLD], [1.42, BLUE]].forEach(([w, c], i) => { rbox(w, 0.3, 1.05, 0.05, c, desk, 2, 2.9 + i * 0.3, -0.3).rotation.y = [0.1, -0.16, 0.06][i]; });
  const lamp = new THREE.Group(); lamp.position.set(-2.4, 2.73, -0.5); desk.add(lamp);
  cyl(0.42, 0.5, 0.16, IRON, lamp, 0, 0.08, 0, 18); cyl(0.07, 0.07, 1.7, IRON, lamp, 0.1, 0.95, 0, 8).rotation.z = -0.12; const shade = cyl(0.24, 0.62, 0.66, GOLD, lamp, 0.42, 1.86, 0.1, 18); shade.rotation.z = 0.5;
  return g;
}

const fence = (K, g, x0, x1, z) => { for (let x = x0; x <= x1 + 0.01; x += 2.6) K.box(0.42, 1.9, 0.42, WOOD, g, x, 0.95, z); for (const y of [0.75, 1.4]) K.box(x1 - x0, 0.24, 0.2, WOOD, g, (x0 + x1) / 2, y, z); };

function sponsorSet({ K, theme, root }) {
  land(K, root, -6.5, 3.5, -22, 17); land(K, root, 9.5, 90, -22, 17); river(K, root, 3.5, 9.5, -22, 17);
  // 後面高一階
  land(K, root, 24, 90, -21, -8.5, 2.6, 3); land(K, root, 50, 90, -20.5, -12.5, 4.8, 3);
  track(K, root, -5.2, 92);
  K.box(0.7, 2, 4.8, RED, root, -5.2, 1, TRACK_Z); K.box(0.74, 0.6, 4.84, CREAM, root, -5.2, 1.3, TRACK_Z);
  cafe(K, theme, root, 20, -5.4);
  for (const [x, z, s, y = 0] of [[-2.8, -13, 2.2], [-3.4, -5.4, 1.7], [0.6, -17.5, 1.9], [11.8, -16.5, 2.3], [35, -12.6, 2, 2.6], [41, -15, 2.4, 2.6], [55, -15.5, 2.1, 4.8]]) K.pine(root, x, z, s, y);
  // 軌道前面只放矮的：火車是疊在最上面的一張圖，高的東西會被它壓過去
  for (const [x, z, s] of [[-2.6, 13.4, 1.5], [12, -9.4, 1.5], [12.6, 13, 1.4], [37, 13.4, 1.6], [39.4, 14.4, 0.9], [45, -3, 1.6]]) K.rock(root, x, z, s);
  fence(K, root, 33, 46.1, -6.6);
  const F = folk(K, root), p = theme.people;
  F.person([31.8, 0, -1.6], -2, { coat: p.blue, scarf: p.red, cap: p.yellow, pose: "up" });
  F.person([36.4, 0, -2.2], -2.2, { coat: p.orange, scarf: p.cream, skin: "#e2aa84", cap: p.night });
  F.sheep([42, 0, -2.4], -2.6); F.sheep([24, 0, 13.4], -0.5, { size: 0.95 }); F.sheep([-1.4, 0, -9.4], -1.1, { size: 0.9 });
  F.duck([6.6, -1.3, 13.4], -1.9); F.duck([5.4, -1.3, 10.6], -2.3, 0.62);
  F.build().tick(2.2, 1, new THREE.Vector3(34, 0, 6));
}

function thanksSet({ K, theme, root }) {
  land(K, root, -90, -28.5, -22, 17); land(K, root, -22.5, 8.5, -22, 17); river(K, root, -28.5, -22.5, -22, 17);
  land(K, root, -90, -37, -21, -9, 2.6, 3);
  track(K, root, -92, 5.6);
  K.box(0.7, 2, 4.8, RED, root, 5.8, 1, TRACK_Z); K.box(0.74, 0.6, 4.84, CREAM, root, 5.8, 1.3, TRACK_Z);
  studioHouse(K, theme, root, -13.4, -7.4);
  for (const [x, z, s, y = 0] of [[5.6, -16, 2.2], [1.4, -18.6, 1.7], [-20, -17.6, 2], [-33, -5, 2], [-41, -13.6, 2.3, 2.6], [-47.6, -12.2, 1.9, 2.6]]) K.pine(root, x, z, s, y);
  for (const [x, z, s] of [[-32.4, 0.8, 1.4], [6, -9.4, 1.5], [-20.4, 13.4, 1.4], [5.2, 13.6, 1.5], [3, 14.8, 0.9], [-33, 14, 1.6], [-47, 13.4, 1.4]]) K.rock(root, x, z, s);
  const F = folk(K, root), p = theme.people;
  // 作者在桌子旁邊舉手，三個人和羊一起歡呼
  F.person([1, 0, -3.2], -1.5, { coat: p.blue, scarf: p.yellow, skin: "#e2aa84", cap: p.night, pose: "up" });
  F.person([-20.9, 0, -4.4], -1.1, { coat: p.green, scarf: p.orange, skin: "#e2aa84", cap: p.red, pose: "up", size: 0.86 });
  F.sheep([-36.6, 0, -0.6], -0.7); F.sheep([-3.4, 0, 13.4], 0.4, { size: 0.95 });
  F.duck([-25.4, -1.3, 13.2], -1.3); F.duck([-26.6, -1.3, 10], -1, 0.62);
  F.build().tick(2.2, 1, new THREE.Vector3(-6, 0, 6));
}

function train({ K, root }) {
  const { box, cyl, rbox } = K, g = new THREE.Group(); g.scale.setScalar(TRAIN); g.position.set(0, 0.16, TRACK_Z); root.add(g);
  const wheels = (o, xs) => { for (const x of xs) for (const z of [-0.3, 0.3]) { cyl(0.15, 0.15, 0.09, "#22203a", o, x, 0.2, z, 18).rotation.x = Math.PI / 2; cyl(0.055, 0.055, 0.1, GOLD, o, x, 0.2, z, 12).rotation.x = Math.PI / 2; } };
  const loco = new THREE.Group(); g.add(loco); wheels(loco, [-0.3, 0.02, 0.3]);
  box(1.02, 0.16, 0.56, IRON, loco, 0, 0.36, 0); box(0.46, 0.62, 0.6, RED, loco, -0.26, 0.74, 0); rbox(0.6, 0.11, 0.74, 0.03, GOLD, loco, -0.26, 1.1, 0);
  for (const s of [-1, 1]) box(0.24, 0.24, 0.02, "#bfe6f5", loco, -0.26, 0.85, s * 0.305);
  const lay = (a, b, h, c, x, y) => { cyl(a, b, h, c, loco, x, y, 0, 24).rotation.z = Math.PI / 2; };
  lay(0.23, 0.23, 0.52, RED, 0.2, 0.66); lay(0.245, 0.245, 0.06, GOLD, 0.12, 0.66); lay(0.25, 0.25, 0.08, IRON, 0.46, 0.66); lay(0.1, 0.1, 0.06, "#ffe9a8", 0.52, 0.68);
  cyl(0.13, 0.085, 0.32, IRON, loco, 0.31, 1.02, 0); cyl(0.075, 0.075, 0.12, GOLD, loco, 0.08, 0.93, 0); box(0.1, 0.14, 0.5, GOLD, loco, 0.54, 0.34, 0);
  // 平板車：矮矮的邊，咖啡整杯看得到
  WAGONS.forEach((x, i) => {
    const o = new THREE.Group(); o.position.x = x; g.add(o); wheels(o, [-0.46, 0.46]);
    box(1.5, 0.12, 0.56, IRON, o, 0, 0.36, 0); rbox(1.52, 0.14, 0.72, 0.03, [GOLD, BLUE, GREEN][i], o, 0, 0.48, 0); box(0.24, 0.07, 0.12, IRON, o, 0.84, 0.36, 0);
  });
}
/** 平板車的台面高度 */
const BED = 0.55 * TRAIN + 0.16;

/** 一杯咖啡，連同貼著台面的一圈影子 */
function cup({ K, root }) {
  const c = cupModel(K); c.rotation.y = -0.16; root.add(c);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(CUP * 0.66, 40).rotateX(-Math.PI / 2).translate(0.24, 0.02, -0.12), new THREE.MeshBasicMaterial({ color: "#1d2742", transparent: true, opacity: 0.22, depthWrite: false })); root.add(dark);
}

const screen = (p) => ({ x: p.dot(RIGHT), y: p.dot(UP) });

/** 拍一張：box 是畫面上的範圍（世界單位，y 往上），px 是輸出寬。catcher：地面只收影子 */
function snap({ root }, box, px, { catcher = false, quality = 0.86, reach = 0.85 } = {}) {
  const w = box.r - box.l, h = box.t - box.b, W = Math.round(px), H = Math.round((px * h) / w), scene = new THREE.Scene(); scene.add(root); root.updateMatrixWorld(true);
  const cam = new THREE.OrthographicCamera(box.l, box.r, box.t, box.b, 1, 900); cam.position.copy(DIR).multiplyScalar(400); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W * 2, H * 2, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const mid = new THREE.Vector3().addScaledVector(RIGHT, (box.l + box.r) / 2).addScaledVector(UP, (box.b + box.t) / 2); mid.addScaledVector(DIR, -mid.y / DIR.y);
  const sun = new THREE.DirectionalLight("#fff", 1), R = Math.max(w, h) * reach; sun.position.copy(SUN).multiplyScalar(200).add(mid); sun.target.position.copy(mid); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(8192, 8192); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 420 });
  if (catcher) { const p = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, 0.02, 0), new THREE.ShadowMaterial({ color: "#1d2742", opacity: 0.2 })); p.receiveShadow = true; scene.add(p); }
  renderer.render(scene, cam);
  const out = Object.assign(document.createElement("canvas"), { width: W, height: H }), c = out.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(renderer.domElement, 0, 0, W, H);
  renderer.dispose(); renderer.forceContextLoss();
  return out.toDataURL("image/webp", quality);
}

/** 舞台的框：x 由各頁決定（贊助頁的島往右出血、感謝頁往左），y 共用 */
const frame = (l, b) => ({ l, r: l + STAGE.w, b, t: b + STAGE.h });
const FRAMES = { sponsor: frame(-42, -20), thanks: frame(-41, -22) };
/** 底圖往下多拍半個舞台的岩壁與瀑布：手機的畫面比舞台高，要接得到底 */
const deep = (f) => ({ ...f, b: f.b - STAGE.h / 2 });
/** 火車的框，跟著車頭的位置 */
const TRAIN_BOX = { l: -34, r: 6, b: -9.5, t: 12 };
const CUP_BOX = { l: -2.4, r: 2.4, b: -1.6, t: 4.6 };

const pct = (n) => Math.round(n * 1e4) / 1e4;
/** 各圖層在舞台上的位置（0–1）；along 是車頭往前 1 單位在畫面上走多少 */
function layout() {
  const rel = (box, inBox) => ({ x: pct((box.l - inBox.l) / (inBox.r - inBox.l)), y: pct((inBox.t - box.t) / (inBox.t - inBox.b)), w: pct((box.r - box.l) / (inBox.r - inBox.l)), ratio: pct((box.r - box.l) / (box.t - box.b)) });
  const moved = (box, p) => { const s = screen(p); return { l: box.l + s.x, r: box.r + s.x, b: box.b + s.y, t: box.t + s.y }; };
  const pages = Object.fromEntries(Object.entries(FRAMES).map(([k, f]) => [k, rel(moved(TRAIN_BOX, new THREE.Vector3(STOP[k], 0, 0)), f)]));
  const cups = [0, STACK].flatMap((up) => CUPS.map((x) => rel(moved(CUP_BOX, new THREE.Vector3(x * TRAIN, BED + up, TRACK_Z)), TRAIN_BOX)));
  const step = screen(new THREE.Vector3(1, 0, 0));
  const at = onMan(1.16, 2.02, 0), mouth = onMan(0.98, 2.3, -0.05), behind = onMan(1.16, 2.02, 0, BACK_TURN), w = MAN.r - MAN.l, h = MAN.t - MAN.b, zx = RIGHT.z, zy = -UP.z;
  const ground = Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, { turf: t.palette["#80cba7"] ?? "#80cba7", check: t.palette["#76c49f"] ?? "#76c49f", edge: t.palette["#5fb088"] ?? "#5fb088" }]));
  return {
    train: pages, cups, slope: pct(step.y / step.x),
    man: { ...cell(MAN), frames: FRAMES_N, walk: WALK_N, sip: { x: pct(mouth.x - at.x), y: pct(at.y - mouth.y) }, back: { x: pct(behind.x - at.x), y: pct(at.y - behind.y) }, looks: LOOKS.length, hold: { x: pct((at.x - MAN.l) / w), y: pct((MAN.t - at.y) / h) } },
    prop: { ...cell(PROP), kinds: PROPS }, pond: cell(POND),
    // 草地格子：地面的 x、z 軸在畫面上（扣掉斜度之後）各走多少，單位是舞台寬
    check: { size: pct(5 / SPAN), x: pct(RIGHT.x), zx: pct(zx), zy: pct(zy + zx * (step.y / step.x)) },
    ground,
    // 感謝頁上，剛加入的小人站的地方（腳底）
    newcomer: (({ x, y }) => ({ x: pct((x - FRAMES.thanks.l) / STAGE.w), y: pct((FRAMES.thanks.t - y) / STAGE.h) }))(screen(new THREE.Vector3(-12.4, 0, 12.6))),
    span: SPAN,
  };
}

// ---------- 岩壁下的咖啡廣場 ----------
/** 地面上的一點，投影後剛好在畫面的 (sx, sy)：一次把很多東西排成一張格子圖 */
const BACK = new THREE.Vector3(Math.sin(AZ), 0, Math.cos(AZ)).negate();
const spot = (sx, sy) => new THREE.Vector3().addScaledVector(RIGHT, sx).addScaledVector(BACK, sy / BACK.dot(UP));

/** 小人的格子（畫面單位）：腳底中心在 (0, 0)。一列一套衣服；前 6 欄是走路（第 0 格是站著），再來是舉杯、喝 */
const MAN = { l: -2.5, r: 3.1, b: -1.1, t: 4.9 }, WALK_N = 6, FRAMES_N = WALK_N + 2;
/** 衣服不跟季節換：付款後看到的小人，下個月回來還是同一個 */
const LOOKS = [
  { coat: "#e2583a", scarf: "#fff3dc", skin: "#e2aa84", cap: "#3b4560" },
  { coat: "#4a86c9", scarf: "#f2c14e", skin: "#8a6244", cap: "#e2583a" },
  { coat: "#f2b632", scarf: "#4a86c9", skin: "#e2aa84", cap: "#2f7a58" },
  { coat: "#2f7a58", scarf: "#f0956a", skin: "#6a5138", cap: "#f2c14e" },
  { coat: "#f09ab4", scarf: "#3b4560", skin: "#e2aa84", cap: "#8b7cc0" },
  { coat: "#3b4560", scarf: "#e2583a", skin: "#8a6244", cap: "#f09ab4" },
  { coat: "#ee8b3c", scarf: "#fff3dc", skin: "#6a5138", cap: "#4a86c9" },
  { coat: "#8b7cc0", scarf: "#f2c14e", skin: "#e2aa84", cap: "#4a3028" },
];
/** TURN：臉朝右前方；BACK_TURN：往右後方走，看到背影。往左的由網頁鏡射 */
const TURN = -0.62, BACK_TURN = 0.72, SIZE = 1, ARM = 1.42;
/** back 只有走路的 6 格：停下來一律轉回正面 */
function people({ K, root }, back = false) {
  const face = back ? BACK_TURN : TURN, cols = back ? WALK_N : FRAMES_N;
  const w = MAN.r - MAN.l, h = MAN.t - MAN.b, F = folk(K, root), list = [];
  LOOKS.forEach((look, j) => { for (let i = 0; i < cols; i++) list.push([F.person(spot(i * w, -j * h).toArray(), face, { ...look, size: SIZE }), i]); });
  const { stage, sets } = F.build();
  for (const [a, i] of list) {
    const sip = i < WALK_N ? 0 : (i - WALK_N + 1) / 2, pace = sip ? 0 : Math.sin((i / WALK_N) * Math.PI * 2);
    a.root.rotation.y = face; a.body.position.y = Math.abs(pace) * 0.1; a.top.rotation.set(pace * 0.05, 0, 0.05); a.neck.rotation.set(0, -0.12, 0.04);
    a.legs.forEach((leg, k) => { leg.rotation.z = (k ? -1 : 1) * 0.62 * pace; });
    // 兩手往前捧著咖啡
    a.arms.forEach((arm, k) => arm.rotation.set((k ? 1 : -1) * 0.34, 0, ARM));
    if (sip) {
      // 一手把杯子送到嘴邊、頭往後仰（繞著脖子轉，不是繞著腳），另一手放下
      const tilt = 0.24 * sip;
      a.neck.rotation.z = tilt; a.neck.position.set(Math.sin(tilt) * 2.35, 2.35 * (1 - Math.cos(tilt)), 0);
      a.arms[0].rotation.set(-0.34 * (1 - sip), -0.5 * sip, ARM + 0.29 * sip); a.arms[1].rotation.set(0.3, 0, 0.5 * (1 - sip) + 0.15);
    }
  }
  stage.updateMatrixWorld(true);
  for (const { im, list: nodes } of sets) { nodes.forEach((n, i) => im.setMatrixAt(i, n.o.matrixWorld)); im.instanceMatrix.needsUpdate = true; }
  return { l: MAN.l, r: MAN.l + w * cols, t: MAN.t, b: MAN.t - h * LOOKS.length };
}
/** 小人身上的一點在畫面的哪裡 */
const onMan = (x, y, z, turn = TURN) => screen(new THREE.Vector3(x, y, z).multiplyScalar(1.36 * SIZE).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn));

const BENCH_TURN = -0.2;
function benchOn(K, bench) {
  bench.rotation.y = BENCH_TURN;
  for (const z of [-0.5, 0, 0.5]) K.rbox(5, 0.2, 0.4, 0.06, WOOD, bench, 0, 1.3, z); for (const y of [1.95, 2.5]) K.rbox(5, 0.42, 0.18, 0.06, WOOD, bench, 0, y, -0.85);
  for (const x of [-1.9, 1.9]) { K.box(0.24, 1.3, 1.2, IRON, bench, x, 0.65, 0); K.box(0.2, 1.7, 0.2, IRON, bench, x, 1.95, -0.98); }
}

/** 廣場的擺設，一格一樣 */
const PROP = { l: -4.6, r: 5.4, b: -2, t: 8 }, PROPS = ["pine", "tree", "bush", "rock", "bench", "table", "graze", "sheep"];
function props({ K, root }) {
  const w = PROP.r - PROP.l, F = folk(K, root), at = (i) => { const g = new THREE.Group(); g.position.copy(spot(i * w, 0)); root.add(g); return g; };
  // pine 照自己的座標決定樹種（look.js），所以用群組去搬
  const tree = (i, x, s) => { const g = at(i), t = K.pine(g, x, 0, s); t.position.set(0, 0, 0); };
  tree(0, 0, 2.3); tree(1, 0.6, 2.3); tree(2, 2.4, 2);
  const stones = at(3); K.rock(stones, 0, 0, 1.6); K.rock(stones, 2.1, 0.8, 0.8);
  benchOn(K, at(4));
  const table = at(5); K.cyl(0.9, 1.1, 0.2, IRON, table, 0, 0.1, 0, 24); K.cyl(0.13, 0.13, 5.6, TIMBER, table, 0, 2.8, 0, 10); K.cyl(1.9, 1.9, 0.24, CREAM, table, 0, 2, 0, 32);
  const N = 10; for (let i = 0; i < N; i++) K.mesh(new THREE.ConeGeometry(3.3, 1.5, 3, 1, false, (i / N) * Math.PI * 2, (Math.PI * 2) / N), K.m(i % 2 ? CREAM : RED), table, 0, 5.6, 0);
  K.mesh(new THREE.SphereGeometry(0.24, 14, 10), K.m(GOLD), table, 0, 6.45, 0);
  for (const [x, z] of [[-1, 0.7], [0.9, 0.9]]) { const c = cupModel(K, 0.5); c.position.set(x, 2.12, z); table.add(c); }
  F.sheep(spot(6 * w, 0).toArray(), -0.5, { size: 1 }); F.sheep(spot(7 * w, 0).toArray(), -2.4, { size: 1 });
  const { actors, stage, sets } = F.build();
  actors.forEach((a, i) => { a.neck.rotation.set(0, i ? -0.3 : 0, i ? 0 : -0.95); a.neck.position.y = i ? 1.92 : 1.37; });
  stage.updateMatrixWorld(true); for (const { im, list } of sets) { list.forEach((n, i) => im.setMatrixAt(i, n.o.matrixWorld)); im.instanceMatrix.needsUpdate = true; }
  return { l: PROP.l, r: PROP.l + w * PROPS.length, b: PROP.b, t: PROP.t };
}

/** 坐在長椅上、筆電放在腿上寫程式的作者，4 格輪流打字。換掉草地上第一張空的長椅，所以格子跟擺設一樣大 */
const TYPING = 4;
function author({ K, root }) {
  const w = PROP.r - PROP.l, turn = -Math.PI / 2 + BENCH_TURN + 0.5, F = folk(K, root), list = [], sock = K.m("#3f2e28", { top: "#3f2e28", right: "#3f2e28", noShade: true });
  for (let i = 0; i < TYPING; i++) {
    const at = spot(i * w, 0), bench = new THREE.Group(), lap = new THREE.Group(); bench.position.copy(at); lap.position.copy(at); lap.rotation.y = turn; root.add(bench, lap); benchOn(K, bench);
    // 小腿、腿上的筆電；正面朝 +x
    for (const z of [-0.36, 0.36]) K.mesh(new THREE.CapsuleGeometry(0.17, 1.35, 8, 14), sock, lap, 1.36, 0.86, z);
    K.rbox(1.05, 0.12, 1.75, 0.05, IRON, lap, 1.1, 2, 0); const lid = new THREE.Group(); lid.position.set(1.6, 2.04, 0); lid.rotation.z = -0.32; lap.add(lid);
    K.rbox(0.1, 1.15, 1.75, 0.04, IRON, lid, 0, 0.58, 0); K.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 24).rotateZ(Math.PI / 2), K.m(CREAM), lid, 0.06, 0.6, 0);
    list.push(F.person(at.toArray(), turn, { ...LOOKS[1], size: SIZE }));
  }
  const { stage, sets } = F.build();
  list.forEach((a, i) => {
    const beat = [0, 1, 0, -1][i];
    a.root.rotation.y = turn; a.body.position.set(0, 0.3, 0); a.top.rotation.set(beat * 0.025, 0, 0); a.neck.rotation.set(0, -0.3, -0.08 - Math.abs(beat) * 0.05);
    a.legs.forEach((leg) => { leg.rotation.z = Math.PI / 2; });
    a.arms.forEach((arm, k) => arm.rotation.set((k ? 1 : -1) * 0.05, 0, 0.86 + (k ? 1 : -1) * beat * 0.1));
  });
  stage.updateMatrixWorld(true);
  for (const { im, list: nodes } of sets) { nodes.forEach((n, i) => im.setMatrixAt(i, n.o.matrixWorld)); im.instanceMatrix.needsUpdate = true; }
  return { ...PROP, r: PROP.l + w * TYPING };
}

/** 瀑布底下的池塘。原點是瀑布落水的地方 */
const POND = { l: -9, r: 10.6, b: -7.5, t: 2.2 };
function pond({ K, root }) {
  const { cyl, mesh, m, rock } = K, g = new THREE.Group(); g.position.set(0.8, 0, 5.2); g.scale.set(1.45, 1, 1); root.add(g);
  cyl(5.1, 5.1, 0.16, "#5fb088", g, 0, 0.02, 0, 48); cyl(4.7, 4.7, 0.2, "#7fc4e8", g, 0, 0.05, 0, 48); cyl(3.9, 3.9, 0.22, "#9fd6f2", g, 0, 0.05, 0.2, 48);
  for (const [x, z, s] of [[-7.2, 4.6, 1.1], [-6, 8, 0.8], [7.6, 7.2, 1.2], [8.2, 4.4, 0.8], [2.4, 10.4, 0.7]]) rock(root, x, z, s);
  // 落水的水花
  for (const [x, z, r] of [[-2.6, 0.4, 0.8], [-1.3, 0.8, 1], [0.2, 0.6, 1.15], [1.6, 0.9, 0.95], [2.8, 0.4, 0.75]]) mesh(new THREE.SphereGeometry(r, 18, 12), m("#d6f3fc", { top: "#ffffff" }), root, x, 0.15, z);
  const F = folk(K, root); F.duck([-2.4, 0.05, 6.4], -1.9, 0.9); F.duck([2.6, 0.05, 5], -1.1, 0.75); F.build().tick(1, 1, new THREE.Vector3(1e3, 0, 0));
}

/** 一件東西的格子換成網頁要的數字：寬是舞台的幾分之幾、腳底在格子裡的位置 */
const cell = (b) => ({ w: pct((b.r - b.l) / SPAN), ratio: pct((b.r - b.l) / (b.t - b.b)), x: pct(-b.l / (b.r - b.l)), y: pct(b.t / (b.t - b.b)) });

window.sponsor = {
  themes: Object.keys(THEMES), layout,
  shoot(kind, theme) {
    const W = world(theme);
    if (kind === "sponsor") { sponsorSet(W); return snap(W, deep(FRAMES.sponsor), 2000); }
    if (kind === "thanks") { thanksSet(W); return snap(W, deep(FRAMES.thanks), 2000); }
    if (kind === "train") { train(W); return snap(W, TRAIN_BOX, 960, { catcher: true }); }
    if (kind === "props") return snap(W, props(W), 2400, { catcher: true });
    if (kind === "pond") { pond(W); return snap(W, POND, 640, { catcher: true }); }
    if (kind === "puff") { W.K.mesh(new THREE.SphereGeometry(1, 40, 28), W.K.m("#f6eee1", { top: "#ffffff", right: "#d9d3de", noShade: true }), W.root); return snap(W, { l: -1.02, r: 1.02, b: -1.02, t: 1.02 }, 96, { quality: 0.9 }); }
    if (kind === "people-back") return snap(W, people(W, true), 1344, { catcher: true });
    if (kind === "author") return snap(W, author(W), 1200, { catcher: true });
    if (kind === "people") return snap(W, people(W), 1792, { catcher: true });
    cup(W); return snap(W, CUP_BOX, 150, { quality: 0.9 });
  },
};
