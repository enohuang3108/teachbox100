// 認識金錢分類頁：首頁世界裡的一座小園區，一條小鐵路繞一圈，六站就是六個單元，照學習順序 1 到 6。
// 後排由左到右是 1、2、3，前排由右到左是 4、5、6，火車照這個方向開。每一站擺那個單元的主角（縮小、簡化）。
import * as THREE from "three";
import { piggy } from "@/components/coin/picnic-place";
import { moneyMint } from "@/components/coin/money3d";
import { register, screen } from "@/components/coin/till-place";
import { priceSign } from "@/components/shop/props";
import { clamp, toyTrain } from "@/components/home/islands/models";

const RED = "#e2583a", CREAM = "#fff3dc", GOLD = "#f2c14e", IRON = "#3b4560", TIMBER = "#a8744c", WOOD = "#c58a5f", BLUE = "#4a86c9", LEAF = "#57ad7b", FELT = "#a9b8a2", NAVY = "#33507a";
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = Math.PI / 2;
/** 兩排的 z、三欄的 x；後排往右偏，左上角留給標題 */
const BACK = -6.6, FRONT = 7.2;
export const STOPS = [[-2.6, BACK], [7.2, BACK], [17, BACK], [13.6, FRONT], [3.6, FRONT], [-6.4, FRONT]];
/** 軌道：兩段直線加兩個半圓。x0、x1 是半圓的圓心，z 是中線，r 是半徑 */
const LOOP = { x0: -5.6, x1: 13.2, z: 6.2, r: 6.6 };
const SIDE = LOOP.x1 - LOOP.x0, BEND = Math.PI * LOOP.r, LAP = 2 * (SIDE + BEND);
/** 小火車的大小、一節多長、每秒開多遠 */
const CAR = 2.7, PITCH = 1.02 * CAR, SPEED = 2.1;

/** 沿著軌道走 s：位置與車頭朝的方向（繞 y 的角度）。後段往右、右彎、前段往左、左彎 */
function along(s) {
  s = ((s % LAP) + LAP) % LAP;
  const { x0, x1, z, r } = LOOP;
  if (s < SIDE) return { x: x0 + s, z: z - r, turn: 0 };
  s -= SIDE;
  if (s < BEND) { const a = s / r; return { x: x1 + Math.sin(a) * r, z: z - Math.cos(a) * r, turn: -a }; }
  s -= BEND;
  if (s < SIDE) return { x: x1 - s, z: z + r, turn: Math.PI };
  const a = (s - SIDE) / r;
  return { x: x0 - Math.sin(a) * r, z: z + Math.cos(a) * r, turn: Math.PI - a };
}

/** 軌道形狀的一圈帶子：中線往外 out、往內 inn */
function band(out, inn, h) {
  const { x0, x1, r } = LOOP, oval = (path, q) => { path.moveTo(x0, -q); path.lineTo(x1, -q); path.absarc(x1, 0, q, -UP, UP, false); path.lineTo(x0, q); path.absarc(x0, 0, q, UP, UP * 3, false); return path; };
  const s = oval(new THREE.Shape(), r + out); s.holes.push(oval(new THREE.Path(), r + inn));
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 28 }).rotateX(-UP);
}

export function hubPlace({ K, P, g, F, theme, still, redraw, picture }) {
  const { m, mesh, slab, box, rbox, cyl } = K, { people } = theme, { stone, stoneTop } = theme.teams.red, { sand, moss } = theme.ground;
  const mint = moneyMint({ P, picture, redraw }), trash = [mint];
  const ball = (r, c, to, x, y, z, seg = 16) => mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), m(c), to, x, y, z);

  // ---------- 鐵軌 ----------
  const bed = mesh(band(1.5, -1.5, 0.08), m(sand, { top: sand }), g, 0, 0.02, LOOP.z); bed.castShadow = false;
  const ties = Math.round(LAP / 1.12);
  for (let i = 0; i < ties; i++) { const p = along((i / ties) * LAP), o = box(0.42, 0.12, 2.35, TIMBER, g, p.x, 0.15, p.z); o.rotation.y = p.turn; o.castShadow = false; }
  for (const s of [-0.81, 0.81]) mesh(band(s + 0.1, s - 0.1, 0.16), m(IRON), g, 0, 0.2, LOOP.z).castShadow = false;
  const cars = toyTrain(K, g);
  for (const o of cars) o.scale.setScalar(CAR);

  // ---------- 六站：一塊石板地（不動），上面是那個單元的主角（滑過去會跳一下） ----------
  const stations = STOPS.map(([x, z]) => {
    const o = new THREE.Group(), money = new THREE.Group(); o.position.set(x, 0, z); g.add(o); o.add(money);
    mesh(slab(8.4, 6.2, 0.26, 1.5), m(stone, { top: stoneTop }), g, x, 0, z);
    return { o, money, hop: 0, live: /** @type {any[]} */ ([]) };
  });
  /** 放一枚錢：預設平躺；lean 往前立起來多少（0 躺平、1 站直） */
  const coin = ({ money }, value, [x, y, z], s, { lean = 0, spin = 0 } = {}) => { const o = mint.take(value); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set((lean - 1) * UP, 0, spin); money.add(o); return o; };

  // 1 認識新臺幣：美術館的一面牆，金框裡掛鈔票，前面展台立著硬幣
  {
    const s = stations[0], { o } = s, gold = m(GOLD);
    rbox(7, 4.7, 0.5, 0.12, NAVY, o, 0, 2.65, -1.7); rbox(7.4, 0.42, 0.9, 0.1, CREAM, o, 0, 5.1, -1.7); rbox(7.3, 0.44, 0.8, 0.1, CREAM, o, 0, 0.48, -1.65);
    for (const [w, h, x, y] of [[4.3, 0.3, 0, 4.13], [4.3, 0.3, 0, 1.87], [0.3, 2.5, -2, 3], [0.3, 2.5, 2, 3]]) mesh(new THREE.BoxGeometry(w, h, 0.34), gold, o, x, y, -1.34);
    box(3.9, 2.1, 0.08, CREAM, o, 0, 3, -1.42);
    coin(s, 100, [0, 3, -1.36], 0.52, { lean: 1 });
    // 畫燈：從牆頂伸出來，照著畫
    cyl(0.07, 0.07, 1.1, IRON, o, 0, 5.12, -0.95, 8).rotation.x = UP; const shade = cyl(0.3, 0.52, 0.6, IRON, o, 0, 4.95, -0.42, 16); shade.rotation.x = 0.7; mesh(new THREE.SphereGeometry(0.34, 14, 10), m("#ffe1a0", { top: "#fff3cf", right: "#ffd27a" }), o, 0, 4.77, -0.56);
    for (const [x, value] of [[-2.5, 10], [2.5, 50]]) { rbox(1.5, 1.5, 1.5, 0.1, CREAM, o, x, 1, 0.9); rbox(1.7, 0.2, 1.7, 0.07, stoneTop, o, x, 1.8, 0.9); coin(s, value, [x, 2.78, 0.9], 0.52, { lean: 0.94 }); }
    F.person([STOPS[0][0] + 0.1, 0.26, BACK + 1.1], UP, { size: 0.86, coat: people.orange, scarf: people.cream, skin: "#a66f4c", cap: people.blue });
  }

  // 2 金錢等值換算：天平兩邊一樣重，左盤 10 元、右盤兩枚 5 元
  {
    const s = stations[1], { o } = s, brick = m(stone, { top: stoneTop, brick: true }), beam = new THREE.Group(); s.live.push(beam);
    mesh(slab(3.4, 3, 0.4, 0.7), m(stoneTop), o, 0, 0.26, -0.7); mesh(new THREE.CylinderGeometry(0.82, 0.96, 0.9, 8), brick, o, 0, 1.1, -0.7);
    mesh(new THREE.LatheGeometry([[0, 0], [0.66, 0], [0.6, 0.2], [0.36, 0.5], [0.28, 1], [0.25, 3.2], [0.4, 3.45], [0.4, 3.7], [0, 3.7]].map(([r, y]) => new THREE.Vector2(r, y)), 18), m(IRON), o, 0, 1.5, -0.7);
    for (const [y, r] of [[2.3, 0.4], [4.5, 0.36]]) cyl(r, r, 0.16, GOLD, o, 0, y, -0.7, 18);
    beam.position.set(0, 5.2, -0.7); o.add(beam); ball(0.42, GOLD, beam, 0, 0.42, 0); rbox(6.3, 0.34, 0.4, 0.14, RED, beam, 0, 0, 0); ball(0.36, GOLD, beam, 0, 0, 0.12);
    s.pans = [-1, 1].map((side) => {
      const pan = new THREE.Group(); s.live.push(pan); pan.position.set(side * 2.85, 5.2, -0.7); o.add(pan);
      ball(0.2, GOLD, pan, 0, 0, 0, 12);
      for (const [x, z] of [[-1.05, 0], [1.05, 0], [0, -0.95]]) { const a = V(0, -0.1, 0), b = V(x, -3.05, z), way = b.clone().sub(a), rod = cyl(0.045, 0.045, way.length(), IRON, pan, x / 2, -1.57, z / 2, 6); rod.quaternion.setFromUnitVectors(V(0, 1, 0), way.normalize()); }
      cyl(1.3, 0.8, 0.42, stone, pan, 0, -3.3, 0, 28); cyl(1.42, 1.36, 0.2, stoneTop, pan, 0, -3.04, 0, 28); cyl(1.2, 1.2, 0.05, FELT, pan, 0, -2.93, 0, 28);
      const held = new THREE.Group(); held.position.y = -2.9; pan.add(held);
      return { pan, held, side };
    });
    const [left, right] = s.pans;
    for (const [held, value, x, z] of [[left.held, 10, 0, 0.08], [right.held, 5, -0.52, 0.2], [right.held, 5, 0.52, -0.1]]) { const c = coin(s, value, [x, 0, z], value === 10 ? 0.62 : 0.4); held.add(c); }
  }

  // 3 計算金錢價值：野餐布上排好的錢和撲滿
  {
    const s = stations[2], { o } = s;
    mesh(slab(7.4, 4.4, 0.08, 0.5), m(RED, { top: RED, checker: { color: CREAM, size: 0.5 } }), o, 0, 0.26, 0.45); mesh(slab(6.2, 3.2, 0.06, 0.3), m(CREAM, { top: "#fffaf0" }), o, 0, 0.34, 0.45);
    for (const [value, x, z] of [[1, -2.2, -0.35], [5, -1.05, -0.3], [10, 0.2, -0.3], [50, -1.9, 1.15], [10, -0.45, 1.2]]) coin(s, value, [x, 0.42, z], 0.4);
    const pig = piggy(K); pig.g.position.set(2.35, 0.34, 0.2); pig.g.rotation.y = -0.42; pig.g.scale.setScalar(0.62); o.add(pig.g); s.live.push(pig.g); s.pig = pig.g;
    // 後面一把紅白陽傘
    const N = 10, top = new THREE.Group(); top.position.set(-1.6, 4.5, -2.1); top.rotation.set(0.16, 0, 0.12); o.add(top); cyl(0.1, 0.12, 4.8, CREAM, o, -1.4, 2.4, -2.2, 10).rotation.z = 0.08; cyl(0.5, 0.62, 0.4, IRON, o, -1.2, 0.44, -2.2, 16);
    for (let i = 0; i < N; i++) mesh(new THREE.CylinderGeometry(0.1, 2.7, 1.15, 3, 1, false, (i / N) * Math.PI * 2, (Math.PI * 2) / N), m(i % 2 ? CREAM : RED), top, 0, 0, 0);
    ball(0.2, GOLD, top, 0, 0.68, 0, 12);
  }

  // 4 付款：櫃台上一個標了價的商品，木盤裡放著要付的錢
  {
    const s = stations[3], { o } = s, sign = priceSign(K, redraw); trash.push(sign);
    rbox(7, 1.7, 2.5, 0.12, WOOD, o, 0, 1.1, -0.1); rbox(7.5, 0.3, 2.9, 0.1, TIMBER, o, 0, 2.05, -0.1); for (const x of [-2.3, 0, 2.3]) rbox(1.9, 1, 0.14, 0.08, x ? CREAM : RED, o, x, 1.12, 1.18);
    // 商品：小熊坐在台子上，前面立著價格牌（65 元，盤子裡剛好 50＋10＋5）
    const bear = new THREE.Group(); bear.position.set(-2.35, 2.2, -0.55); bear.rotation.y = 0.24; o.add(bear);
    const fur = "#c98f5a", pale = "#f0d2a2";
    ball(0.78, fur, bear, 0, 0.75, 0, 20); ball(0.5, pale, bear, 0, 0.72, 0.42, 16); ball(0.66, fur, bear, 0, 1.86, 0.04, 20); ball(0.3, pale, bear, 0, 1.72, 0.55, 14); ball(0.1, "#4a3028", bear, 0, 1.82, 0.82, 10);
    for (const x of [-1, 1]) { ball(0.24, fur, bear, x * 0.5, 2.36, 0, 12); ball(0.26, fur, bear, x * 0.8, 0.92, 0.3, 12); ball(0.32, fur, bear, x * 0.5, 0.26, 0.62, 12); ball(0.08, "#4a3028", bear, x * 0.24, 1.98, 0.6, 10); }
    for (const x of [-1, 1]) { const loop = mesh(new THREE.SphereGeometry(0.24, 12, 8).scale(1.2, 0.8, 0.5), m(RED), bear, x * 0.26, 1.27, 0.55); loop.rotation.z = x * 0.3; }
    sign.g.position.set(-1.5, 2.2, 0.75); sign.g.scale.setScalar(0.38); o.add(sign.g); sign.write(65);
    // 往前斜的木盤
    const tray = new THREE.Group(); tray.position.set(1.55, 2.2, 0.9); tray.rotation.x = 0.5; o.add(tray);
    box(4, 0.22, 2.3, "#b98255", tray, 0, 0.1, -1.15); box(3.6, 0.06, 1.9, FELT, tray, 0, 0.23, -1.15); for (const x of [-1, 1]) rbox(0.22, 0.42, 2.4, 0.08, TIMBER, tray, x * 1.95, 0.2, -1.15); for (const z of [0, -2.3]) rbox(4.1, 0.42, 0.22, 0.08, TIMBER, tray, 0, 0.2, z);
    box(3.6, 0.9, 0.3, TIMBER, o, 1.55, 2.55, -1);
    const bedding = new THREE.Group(); bedding.position.copy(tray.position); bedding.rotation.copy(tray.rotation); s.money.add(bedding);
    for (const [value, x, z] of [[50, -1.05, -1.15], [10, 0.12, -1.15], [5, 1.12, -1.15]]) bedding.add(coin(s, value, [x, 0.27, z], 0.32));
    F.person([STOPS[3][0] + 1.5, 1.5, FRONT - 2.1], UP, { size: 0.94, coat: people.green, scarf: people.yellow, skin: "#e2aa84", cap: people.red });
  }

  // 5 購物：遮陽棚攤子，木箱裡的水果，前面一個購物籃
  {
    const s = stations[4], { o } = s, N = 7, w = 7.6 / N;
    for (const x of [-3.4, 3.4]) { cyl(0.17, 0.2, 3.9, WOOD, o, x, 2.1, 0.4, 10).castShadow = false; cyl(0.17, 0.2, 4.4, TIMBER, o, x, 2.3, -2.1, 10); }
    box(6.8, 2.6, 0.2, "#9cc4dc", o, 0, 2.7, -2.1);
    const roof = new THREE.Shape(); roof.moveTo(-2.4, 4.8); roof.quadraticCurveTo(-0.7, 4.4, 1.1, 4); roof.lineTo(1.1, 4.16); roof.quadraticCurveTo(-0.7, 4.6, -2.4, 5); roof.closePath();
    const strip = new THREE.ExtrudeGeometry(roof, { depth: w, bevelEnabled: false, curveSegments: 8 }).rotateY(-UP).translate(w / 2, 0, 0), edge = new THREE.Shape(), r = w / 2;
    edge.moveTo(-r, 0.1); edge.lineTo(r, 0.1); edge.lineTo(r, -0.2); edge.bezierCurveTo(r, -0.66, -r, -0.66, -r, -0.2); edge.closePath();
    const flap = new THREE.ExtrudeGeometry(edge, { depth: 0.12, bevelEnabled: false, curveSegments: 8 });
    for (let i = 0; i < N; i++) { const x = (i - (N - 1) / 2) * w, mat = m(i % 2 ? CREAM : RED); mesh(strip, mat, o, x, 0, 0).castShadow = false; mesh(flap, mat, o, x, 4.06, 1.02).castShadow = false; }
    rbox(7, 1.3, 1.9, 0.1, WOOD, o, 0, 0.9, 0.2);
    // 斜斜排開的三箱水果
    for (const [x, c] of [[-2.25, RED], [0, "#ee8b3c"], [2.25, LEAF]]) {
      const bin = new THREE.Group(); bin.position.set(x, 1.62, 0.25); bin.rotation.x = 0.34; o.add(bin);
      box(2.05, 0.5, 1.7, "#b98255", bin, 0, 0.2, 0); for (const k of [-1, 1]) { rbox(2.15, 0.66, 0.16, 0.05, TIMBER, bin, 0, 0.26, k * 0.86); rbox(0.16, 0.66, 1.8, 0.05, TIMBER, bin, k * 1.02, 0.26, 0); }
      for (let i = 0; i < 9; i++) mesh(new THREE.SphereGeometry(0.33, 12, 9), m(c), bin, ((i % 3) - 1) * 0.6, 0.62 + (i % 2) * 0.08, (Math.floor(i / 3) - 1) * 0.52);
    }
    // 紅色購物籃放在前面地上
    const basket = new THREE.Group(); basket.position.set(2.2, 0.26, 2.15); basket.rotation.y = -0.24; o.add(basket);
    mesh(slab(2.2, 1.35, 0.9, 0.25), m(RED), basket, 0, 0, 0); rbox(2.45, 0.2, 1.6, 0.08, "#c9482f", basket, 0, 0.92, 0); mesh(slab(1.95, 1.1, 0.05, 0.2), m("#4a3028", { top: "#4a3028" }), basket, 0, 1, 0);
    const bend = new THREE.CatmullRomCurve3([[-1.1, 0.95, 0], [-1, 1.7, 0], [0, 2.05, 0], [1, 1.7, 0], [1.1, 0.95, 0]].map((p) => V(...p))); mesh(new THREE.TubeGeometry(bend, 24, 0.08, 8), m(IRON), basket);
    for (const [x, c] of [[-0.5, GOLD], [0.1, LEAF], [0.6, RED]]) ball(0.3, c, basket, x, 1.14, 0.06, 12);
    F.person([STOPS[4][0] - 2.3, 0.26, FRONT + 2.2], UP, { size: 0.86, coat: people.blue, scarf: people.red, skin: "#e2aa84", cap: people.yellow });
  }

  // 6 找零：收銀機的抽屜拉開，藍色小盤裡是要找的錢
  const total = screen(4.4, 1.62, picture, redraw); total.write(35);
  {
    const s = stations[5], { o } = s, till = register(K, total); s.live.push(till.g); s.till = till;
    rbox(7, 1.5, 3, 0.12, WOOD, o, 0, 1, -0.4); rbox(7.5, 0.3, 3.4, 0.1, TIMBER, o, 0, 1.9, -0.4); for (const x of [-2.3, 0, 2.3]) rbox(1.9, 0.9, 0.14, 0.08, x ? CREAM : BLUE, o, x, 1, 1.12);
    till.g.position.set(-1.35, 2.05, -0.75); till.g.rotation.y = 0.1; till.g.scale.setScalar(0.74); till.drawer.position.z = 1; o.add(till.g);
    const dish = new THREE.Group(); dish.position.set(2.35, 2.05, 0.1); o.add(dish);
    mesh(slab(2.3, 1.9, 0.2, 0.45), m("#3f6fc4"), dish, 0, 0, 0); mesh(slab(2.5, 2.1, 0.14, 0.5), m(BLUE), dish, 0, 0.16, 0); mesh(slab(2.05, 1.65, 0.04, 0.35), m("#bfe6f5", { top: "#bfe6f5" }), dish, 0, 0.29, 0);
    F.person([STOPS[5][0] + 2.3, 1.3, FRONT - 2.5], UP, { size: 0.94, coat: people.yellow, scarf: people.blue, skin: "#a66f4c", cap: people.forest });
    for (const [value, x, z] of [[10, 1.85, -0.2], [5, 2.85, 0.3]]) coin(s, value, [x, 2.4, z], 0.32);
  }

  // ---------- 站與站之間：矮木欄、花、樹和羊 ----------
  for (const [x, z, w] of [[2.3, BACK - 2.4, 1], [12.1, BACK - 2.4, 1]]) for (const k of [-1, 0, 1]) { box(0.24, 1.3, 0.24, "#fff3dc", g, x + k * w, 0.65, z); if (k < 1) for (const y of [0.55, 1]) box(w, 0.14, 0.1, "#fff3dc", g, x + (k + 0.5) * w, y, z); }
  for (const [x, z, c] of [[2, -4.6, people.yellow], [2.6, -5.6, people.red], [11.8, -4.8, people.orange], [12.4, -5.8, people.yellow], [8.4, 5.4, people.red], [-1.6, 7.6, people.orange], [-1.1, 6.6, people.red], [-12.6, 14.6, people.yellow], [-11.4, 15.6, people.orange], [20, 14.8, people.red], [18.8, 15.8, people.yellow]])
    for (let i = 0; i < 3; i++) { const a = i * 2.1, px = x + Math.cos(a) * 0.42, pz = z + Math.sin(a) * 0.42; cyl(0.04, 0.05, 0.5, "#4fae7d", g, px, 0.25, pz, 5); mesh(new THREE.SphereGeometry(0.2, 10, 7), m(c), g, px, 0.58, pz); }
  F.sheep([22.4, 0, 0.6], -UP - 0.5, { size: 0.86 }); F.sheep([-1.4, 0, 3], -UP + 0.6, { size: 0.86 }); F.sheep([9, 0, 2.8], -UP - 0.4, { size: 0.8 });
  // 對著火車揮手的小孩
  F.person([8.6, 0, 9.4], -UP, { size: 0.84, coat: people.red, scarf: people.cream, skin: "#6a5138", cap: people.night, pose: "up" });

  // ---------- 合併靜態零件 ----------
  for (const s of stations) { for (const o of s.live) if (o !== s.pig && o !== s.till?.g) K.bake(o, s.pans?.some((p) => p.pan === o) ? s.pans.map((p) => p.held) : []); K.bake(s.o, [s.money, ...s.live]); }
  for (const o of cars) K.bake(o, []);

  // ---------- 會動的 ----------
  let run = SIDE * 1.45 + BEND;
  const drive = () => cars.forEach((o, i) => { const p = along(run - i * PITCH), y = 0.36 - 0.14 * CAR; o.position.set(p.x, y, p.z); o.rotation.y = p.turn; });
  drive();
  /** 天平兩邊一上一下，最後會平 */
  const sway = (a) => { const [beam] = stations[1].live; beam.rotation.z = a; for (const { pan, side } of stations[1].pans) pan.position.set(side * 2.85 * Math.cos(a), 5.2 + side * 2.85 * Math.sin(a), -0.7); };

  const spots = STOPS.map(([x, z], i) => ({ key: `stop${i + 1}`, box: new THREE.Box3(V(x - 4.1, 0, z - 2.4), V(x + 4.1, 5, z + 3)) }));
  const shot = { f: [4, 0.7, 3.1], w: 36, h: 21, el: 40, az: 0, sway: Number.MIN_VALUE };
  return {
    moving: [...stations.map((s) => s.o), ...cars], shots: { setup: shot, play: shot }, land: { rail: false },
    spots: () => spots,
    /** 滑過去或停在哪一站：那一站輕輕跳一下 */
    hop(i) { if (!still) stations[i].hop = 1; },
    tick(t, dt) {
      if (still) return false;
      run += dt * SPEED; drive(); sway(Math.sin(t * 0.9) * 0.035);
      for (const s of stations) {
        if (s.hop <= 0) continue;
        s.hop = Math.max(0, s.hop - dt / 0.5); const k = 1 - s.hop;
        s.o.position.y = Math.sin(clamp(k * 1.25) * Math.PI) * 0.55 * (1 - k * 0.3);
      }
      return true;
    },
    dispose() { trash.forEach((o) => o.dispose()); },
  };
}
