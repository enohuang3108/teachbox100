// 計算金錢：草地上攤開的野餐布，撲滿裡的錢全部倒出來、整整齊齊排在布上數。
// 布的正中間只有錢，籃子、撲滿、陽傘都在布的外面。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CLOTH } from "@/lib/coin/boards";
import { made } from "@/lib/gl/made";
import { createFlights } from "./flights";
import { moneyMint, packMoney } from "./money3d";

const RED = "#e2583a", CREAM = "#fff3dc", PINK = "#f09ab4", WOOD = "#a8744c", PLANK = "#c58a5f", DARK = "#3b4560", GOLD = "#f2c14e", LEAF = "#57ad7b";
/** 布的大小（錢排在中間的 CLOTH 範圍）與撲滿的位置；直的螢幕換一塊方的 */
const SHEET = {
  wide: { w: 23, d: 9.3, z: 1.3, pig: [7.4, 0, -5.9] },
  tall: { w: 13.6, d: 13, z: 3.2, pig: [3.3, 0, -5.9] },
};
const PLAY = {
  wide: { f: [0, 0.4, -1.85], w: 24.5, h: 11.5, el: 50, az: 0 },
  tall: { f: [0, 0.4, 1], w: 13.8, h: 15, el: 52, az: 0 },
};
const TOP = 0.2;

/** 野餐布：紅白格的邊、米白的中間、一圈縫線、兩端的流蘇；邊緣有一點起伏 */
function cloth(K, { w, d, z }) {
  const g = new THREE.Group(); g.position.set(0, 0, z);
  const edge = (grow, wave) => {
    const s = new THREE.Shape(), a = w / 2 + grow, b = d / 2 + grow, r = 1, n = 24, pts = [];
    const side = (x0, y0, x1, y1, nx, ny) => { for (let i = 0; i <= n; i++) { const k = i / n, bump = wave * Math.sin(k * Math.PI * 7 + x0) * Math.sin(k * Math.PI); pts.push([x0 + (x1 - x0) * k + nx * bump, y0 + (y1 - y0) * k + ny * bump]); } };
    const bend = (cx, cy, from) => { for (let i = 1; i < 6; i++) { const t = from + (i / 6) * (Math.PI / 2); pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } };
    side(-a + r, -b, a - r, -b, 0, 1); bend(a - r, -b + r, -Math.PI / 2); side(a, -b + r, a, b - r, 1, 0); bend(a - r, b - r, 0);
    side(a - r, b, -a + r, b, 0, 1); bend(-a + r, b - r, Math.PI / 2); side(-a, b - r, -a, -b + r, 1, 0); bend(-a + r, -b + r, Math.PI);
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
    return s;
  };
  const sheet = (shape, h, mat, y) => K.mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), mat, g, 0, y, 0);
  sheet(edge(0, 0.16), 0.1, K.m(RED, { top: RED, checker: { color: CREAM, size: 0.56 } }), 0.02);
  sheet(edge(-0.85, 0), 0.07, K.m(CREAM, { top: "#fffaf0" }), 0.1);
  const stitches = made("stitches", [w, d], () => { const line = edge(-1.04, 0); line.holes.push(new THREE.Path(edge(-1.13, 0).getPoints().reverse())); return new THREE.ExtrudeGeometry(line, { depth: 0.02, bevelEnabled: false }).rotateX(-Math.PI / 2); });
  K.mesh(stitches, K.m(RED, { top: RED }), g, 0, 0.17, 0);
  for (const s of [-1, 1]) for (let i = 0, n = Math.round(d / 0.42); i < n; i++) { const o = K.box(0.55, 0.07, 0.13, i % 2 ? CREAM : RED, g, s * (w / 2 + 0.24), 0.05, ((i + 0.5) / n - 0.5) * (d - 1.6)); o.rotation.y = Math.sin(i * 2.7) * 0.22; }
  K.bake(g, []);
  return g;
}

/** 撲滿：粉紅小豬，背上有投錢的縫，兩側各畫一朵花。臉朝 +z */
export function piggy(K) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  // 圓的身體不收影子：自己的影子落在暗面上，邊緣會沿著球面變成鋸齒，看起來像補丁
  const { mesh } = K, m = (c, o) => K.m(c, { ...o, noShade: true });
  const cyl = (a, b, h, c, p, x, y, z, seg) => mesh(new THREE.CylinderGeometry(a, b, h, seg), m(c), p, x, y, z), box = (w, h, d, c, p, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m(c), p, x, y, z);
  const pink = m(PINK), deep = m(PINK, { top: PINK }), dark = m("#4a3028", { top: "#4a3028" });
  const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, to = body, seg = 28) => mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).scale(sx, sy, sz), mat, to, x, y, z);
  ball(2.25, pink, 0, 2.75, 0, 1, 0.92, 1.16);
  for (const x of [-1.1, 1.1]) for (const z of [-1.35, 1.25]) { cyl(0.56, 0.48, 1.3, PINK, body, x, 0.68, z, 16); cyl(0.5, 0.5, 0.2, "#4a3028", body, x, 0.1, z, 16); }
  // 臉：鼻子、小圓眼、豎起來的耳朵
  const snout = cyl(0.82, 0.9, 0.7, PINK, body, 0, 2.62, 2.72, 24); snout.rotation.x = Math.PI / 2; snout.scale.set(1.1, 1, 0.86);
  ball(0.8, deep, 0, 2.62, 3.04, 1.08, 0.84, 0.16);
  for (const s of [-1, 1]) {
    ball(0.15, dark, s * 0.3, 2.64, 3.13, 0.8, 1.2, 0.6, body, 12); ball(0.17, dark, s * 0.98, 3.5, 2.02, 1, 1, 0.8, body, 14);
    ball(0.34, m("#ee7a5c", { top: "#ee7a5c" }), s * 1.5, 2.75, 1.86, 0.7, 0.62, 0.5, body, 14);
    const ear = new THREE.Group(); ear.position.set(s * 1.26, 4.02, 1.02); ear.rotation.set(0.12, s * 0.22, -s * 0.34); body.add(ear);
    const flap = (r, h, d) => { const q = new THREE.Shape(); q.moveTo(-r, 0); q.quadraticCurveTo(-r * 0.95, h * 0.62, 0, h); q.quadraticCurveTo(r * 0.95, h * 0.62, r, 0); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 8 }); };
    mesh(flap(0.66, 1.3, 0.26), pink, ear); mesh(flap(0.36, 0.86, 0.06), m("#ee7a5c", { top: "#ee7a5c" }), ear, 0, 0.16, 0.32);
  }
  // 背上的投幣縫
  mesh(new THREE.TorusGeometry(0.72, 0.13, 8, 26).scale(0.42, 1, 1).rotateX(-Math.PI / 2), deep, body, 0, 4.8, -0.35); box(0.2, 0.1, 1.2, "#4a3028", body, 0, 4.83, -0.35);
  // 捲尾巴
  const curl = new THREE.CatmullRomCurve3(Array.from({ length: 18 }, (_, i) => { const a = i * 0.62; return new THREE.Vector3(Math.sin(a) * 0.3, 3.2 + Math.cos(a) * 0.3, -2.5 - i * 0.045); }));
  mesh(new THREE.TubeGeometry(curl, 40, 0.11, 7), pink, body);
  // 兩側畫一朵小花，脖子繫紅蝴蝶結
  for (const s of [-1, 1]) {
    const flower = new THREE.Group(); flower.position.set(s * 2.2, 2.95, -0.5); flower.rotation.y = (s * Math.PI) / 2 - s * 0.12; body.add(flower);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ball(0.36, m(CREAM, { top: CREAM }), Math.sin(a) * 0.48, Math.cos(a) * 0.48, 0, 1, 1, 0.3, flower, 14); }
    ball(0.26, m(GOLD, { top: GOLD }), 0, 0, 0.08, 1, 1, 0.4, flower, 14);
    const loop = ball(0.52, m(RED), s * 0.62, 1.42, 2.5, 1.2, 0.8, 0.5, body, 16); loop.rotation.z = s * 0.3;
  }
  ball(0.28, m(RED, { top: RED }), 0, 1.42, 2.66, 1, 1, 0.8, body, 14);
  K.bake(body, []);
  return { g, body };
}

/** 藤編野餐籃：一排一排交錯的編條、兩片掀蓋、提把；裡面有麵包、蘋果和格子布 */
function hamper(K, at, turn) {
  const g = new THREE.Group(); g.position.set(...at); g.rotation.y = turn;
  const { mesh, m, cyl, box } = K, W = 4.6, D = 3, H = 2.3, rows = 6;
  mesh(K.slab(W - 0.3, D - 0.3, H, 0.7), m(WOOD), g);
  for (let r = 0; r < rows; r++) {
    const y = 0.2 + (r + 0.5) * ((H - 0.2) / rows), h = (H - 0.2) / rows - 0.03;
    // 180 條，圓角只切一段（每條少三分之二的三角形，這個大小看不出來）
    const strip = (n, len, put) => { for (let i = 0; i < n; i++) { const o = mesh(new RoundedBoxGeometry(len / n - 0.06, h, 0.2, 1, 0.07), m((i + r) % 2 ? PLANK : WOOD), g, 0, y, 0); put(o, ((i + 0.5) / n - 0.5) * len); } };
    for (const s of [-1, 1]) { strip(9, W - 0.7, (o, u) => { o.position.x = u; o.position.z = s * (D / 2 - 0.12); }); strip(6, D - 0.7, (o, u) => { o.rotation.y = Math.PI / 2; o.position.z = u; o.position.x = s * (W / 2 - 0.12); }); }
  }
  mesh(K.slab(W + 0.2, D + 0.2, 0.28, 0.75), m("#b98255"), g, 0, H - 0.05, 0); mesh(K.slab(W - 0.6, D - 0.6, 0.1, 0.5), m("#4a3028", { top: "#4a3028" }), g, 0, H + 0.2, 0);
  const arch = new THREE.CatmullRomCurve3([[0, H - 0.2, -D / 2 - 0.1], [0, H + 1.5, -D / 2 + 0.1], [0, H + 2.5, 0], [0, H + 1.5, D / 2 - 0.1], [0, H - 0.2, D / 2 + 0.1]].map((p) => new THREE.Vector3(...p)));
  mesh(new THREE.TubeGeometry(arch, 30, 0.17, 8), m(WOOD), g);
  for (const k of [0.22, 0.5, 0.78]) { const p = arch.getPoint(k), o = cyl(0.23, 0.23, 0.4, RED, g, p.x, p.y, p.z, 10); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), arch.getTangent(k)); }
  // 籃口的格子布、兩條麵包、蘋果
  const napkin = mesh(K.slab(2.3, D + 0.5, 0.12, 0.3), m("#4a86c9", { top: "#4a86c9", checker: { color: CREAM, size: 0.4 } }), g, 1.2, H + 0.28, 0.1); napkin.rotation.set(0.06, 0.12, 0);
  box(2.1, 1.1, 0.1, "#4a86c9", g, 1.35, H - 0.25, D / 2 + 0.28).rotation.z = 0.04;
  for (const [x, z, a, l] of [[-1.5, -0.5, 0.5, 2.6], [-0.9, 0.2, 0.36, 2.9]]) {
    const loaf = new THREE.Group(); loaf.position.set(x, H + 0.75, z); loaf.rotation.set(0.25, 0.5, Math.PI / 2 - a - 0.5); g.add(loaf);
    mesh(new THREE.CapsuleGeometry(0.44, l, 6, 14), m("#d99a55", { top: "#e8b06c", right: "#c4823f" }), loaf);
    for (let i = -2; i <= 2; i++) { const cut = box(0.9, 0.12, 0.3, "#f7dfae", loaf, 0, i * 0.52, 0.32); cut.rotation.z = 0.5; }
  }
  for (const [x, z, c] of [[0.9, -0.55, RED], [1.75, -0.1, LEAF], [0.75, 0.5, RED]]) { mesh(new THREE.SphereGeometry(0.5, 16, 12).scale(1, 0.92, 1), m(c), g, x, H + 0.72, z); cyl(0.04, 0.06, 0.34, WOOD, g, x + 0.05, H + 1.28, z, 6); }
  return g;
}

/** 紅白條紋的陽傘，插在布的後面 */
function parasol(K, at) {
  const g = new THREE.Group(); g.position.set(...at); g.rotation.set(0.1, 0, 0.13);
  const N = 12, R = 5, H = 2.1, { mesh, m, cyl } = K;
  cyl(0.13, 0.15, 10.2, CREAM, g, 0, 5.1, 0, 10); cyl(0.7, 0.9, 0.5, DARK, g, 0, 0.2, 0, 18);
  for (let i = 0; i < N; i++) {
    // 每一片都是微微鼓起的三角布
    const geo = made("parasol", [i], () => {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, pos = [], steps = 5;
      const at = (k, a) => { const r = R * Math.sin((k * Math.PI) / 2 * 0.98); return [Math.cos(a) * r, 10 - H * k * k, Math.sin(a) * r]; };
      for (let j = 0; j < steps; j++) { const k0 = j / steps, k1 = (j + 1) / steps, A = at(k0, a0), B = at(k0, a1), C = at(k1, a0), D = at(k1, a1); pos.push(...A, ...B, ...D, ...A, ...D, ...C); }
      const A = at(1, a0), B = at(1, a1), drop = (p, y = 0.55) => [p[0] * 1.01, p[1] - y, p[2] * 1.01], M = [(A[0] + B[0]) / 2, A[1], (A[2] + B[2]) / 2];
      pos.push(...A, ...B, ...drop(M, 0.85), ...A, ...drop(M, 0.85), ...drop(A, 0.4), ...B, ...drop(B, 0.4), ...drop(M, 0.85));
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const n = geo.attributes.normal; if (n.getY(0) < 0) { for (let v = 0; v < n.count; v++) n.setXYZ(v, -n.getX(v), -n.getY(v), -n.getZ(v)); }
      return geo;
    });
    const mat = m(i % 2 ? CREAM : RED); mat.side = THREE.DoubleSide;
    mesh(geo, mat, g).castShadow = false;
  }
  mesh(new THREE.SphereGeometry(0.3, 14, 10), m(GOLD), g, 0, 10.2, 0);
  return g;
}

/** set({ coins: 面額陣列（換題就是新的陣列）, wallet: 會出到的面額, tall }) */
export function picnicPlace({ K, P, g, F, theme, still, redraw, picture }) {
  const mint = moneyMint({ P, picture, redraw }), flights = createFlights(still);
  const live = new THREE.Group(), pig = piggy(K); g.add(live); live.add(pig.g);
  const cloths = {};
  g.add(hamper(K, [-7.2, 0, -6.4], 0.34), parasol(K, [-12.6, 0, -7.4]));

  // 布邊的茶具：茶壺、兩個杯子、一疊盤子，都在布的外面
  const { mesh, m, cyl, rbox } = K;
  const tray = new THREE.Group(); tray.position.set(-13.4, 0, 2.2); tray.rotation.y = 0.3; g.add(tray);
  mesh(K.slab(3, 4.2, 0.2, 0.7), m(WOOD), tray); mesh(K.slab(2.6, 3.8, 0.08, 0.6), m(PLANK), tray, 0, 0.2, 0);
  mesh(new THREE.LatheGeometry([[0, 0], [0.7, 0], [0.98, 0.5], [0.9, 1.1], [0.5, 1.4], [0, 1.42]].map(([r, y]) => new THREE.Vector2(r, y)), 22), m("#4a86c9"), tray, 0, 0.28, -0.8);
  mesh(new THREE.SphereGeometry(0.17, 12, 8), m(GOLD), tray, 0, 1.84, -0.8);
  const spout = cyl(0.12, 0.2, 0.9, "#4a86c9", tray, 1.02, 1.05, -0.8, 10); spout.rotation.z = -0.75; mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 18), m("#4a86c9"), tray, -1, 0.98, -0.8);
  for (const [x, z] of [[-0.5, 1.1], [0.62, 0.85]]) { cyl(0.42, 0.3, 0.56, CREAM, tray, x, 0.56, z, 16); cyl(0.36, 0.36, 0.04, "#935d40", tray, x, 0.85, z, 16); mesh(new THREE.TorusGeometry(0.18, 0.06, 6, 14), m(CREAM), tray, x + 0.46, 0.58, z); }
  // 一疊書與球
  const books = new THREE.Group(); books.position.set(13.2, 0, 4.6); books.rotation.y = -0.4; g.add(books);
  [["#4a86c9", 2.5, 1.8], [RED, 2.3, 1.7], [GOLD, 2, 1.5]].forEach(([c, w, d], i) => { const y = 0.22 + i * 0.46; rbox(w, 0.42, d, 0.08, c, books, 0, y, 0).rotation.y = (i - 1) * 0.22; rbox(w - 0.1, 0.28, d, 0.04, CREAM, books, 0.08, y, 0.04).rotation.y = (i - 1) * 0.22; });
  // 草叢與小花
  for (const [x, z, c] of [[-10.6, -9.4, GOLD], [11.4, -8.2, RED], [15.4, -3.4, GOLD], [-15.2, 7.4, RED], [12.4, 8.6, GOLD], [-8.6, 9.2, CREAM], [1.6, -9.6, CREAM]]) {
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + x, r = 0.34 + (i % 2) * 0.22, o = mesh(new THREE.ConeGeometry(0.13, 0.9, 5), m("#4c9a68"), g, x + Math.cos(a) * r, 0.42, z + Math.sin(a) * r); o.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); }
    for (let i = 0; i < 2; i++) mesh(new THREE.IcosahedronGeometry(0.2, 1), m(c), g, x + (i - 0.5) * 0.66, 0.96 + i * 0.18, z + 0.2 - i * 0.3);
  }

  const { people } = theme, FACE = -Math.PI / 2;
  F.person([12.7, 0, -5.4], FACE - 0.55, { coat: people.blue, scarf: people.yellow, skin: "#e2aa84", cap: people.red });
  F.person([-2.2, 0, -6.6], FACE + 0.1, { coat: people.yellow, scarf: people.red, skin: "#a66f4c", cap: people.forest, size: 0.82, pose: "up" });
  F.sheep([-12.4, 0, -2.6], 0.35, { size: 0.9 }); F.sheep([14.6, 0, 0.4], Math.PI - 0.5, { size: 0.82 }); F.sheep([9, 0, 11.6], FACE + 0.8);
  F.duck([-14.2, 0, 6.2], 0.5, 0.95); F.duck([-12.8, 0, 7.4], 0.2, 0.62);

  const shots = { setup: { f: [0.4, 2.2, -1.8], w: 29, h: 17, el: 31, az: -17, sway: 6 }, play: PLAY.wide };
  const board = new THREE.Group(); board.rotation.x = -Math.PI / 2; live.add(board);
  let state = null, laid = [], hop = 0;

  const arrange = (form) => {
    cloths[form] ??= cloth(K, SHEET[form]);
    for (const [k, o] of Object.entries(cloths)) { if (!o.parent) live.add(o); o.visible = k === form; }
    board.position.set(0, TOP, SHEET[form].z); shots.play = PLAY[form];
    pig.g.position.set(...SHEET[form].pig); pig.g.rotation.y = -0.52; pig.g.scale.setScalar(form === "tall" ? 0.92 : 1);
  };

  return {
    moving: [live], shots,
    set(next) {
      const before = state, form = next.tall ? "tall" : "wide", { pig: [px, , pz], z } = SHEET[form]; state = next;
      if (before?.wallet !== next.wallet) mint.preload(next.wallet);
      if (!before || before.tall !== next.tall) arrange(form);
      if (before && before.coins === next.coins && before.tall === next.tall) return;
      const pour = before && before.coins !== next.coins;
      for (const o of laid) { flights.stop(o); o.removeFromParent(); }
      const spots = packMoney(next.coins, ...CLOTH[form].area, CLOTH[form]);
      laid = next.coins.map((value, i) => {
        const o = mint.take(value), { x, y, s } = spots[i]; board.add(o);
        // 換題時從撲滿那邊一枚一枚倒出來
        if (pour) { o.position.set(px, z - pz, 3); o.scale.setScalar(s * 0.5); }
        flights.to(o, { x, y, z: 0, s }, pour ? 420 : 0, { delay: i * 34, lift: 1.6, spin: value < 100 ? 1 : 0 });
        return o;
      });
      if (pour) hop = 0.5;
    },
    cheer() { hop = 1; },
    tick(t, dt) {
      const flying = flights.tick(dt);
      if (hop <= 0) return flying;
      hop = Math.max(0, hop - dt / 1.8);
      pig.body.position.y = Math.abs(Math.sin(t * 8)) * 0.9 * hop; pig.body.rotation.z = Math.sin(t * 8) * 0.08 * hop;
      return true;
    },
    dispose() { mint.dispose(); },
  };
}
