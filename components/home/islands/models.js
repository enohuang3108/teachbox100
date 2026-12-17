// 首頁四座浮島的模型與點擊動畫。材質與幾何零件借城堡戰的三色平塗（components/cannon/engine.js）。
// 每座島回傳 { play, tick(t, dt, p, cam) }：p 是捲動進度（0–1），往回捲就自然倒退；play 是點擊效果，用時間驅動、疊在捲動狀態上。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import atlas from "@/components/home/generated/monopoly-atlas.webp";
const V3 = THREE.Vector3, v = (x, y, z) => new V3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => ((k = clamp(k)), k * k * (3 - 2 * k));
const outBack = (k) => { k = clamp(k); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
const bounce = (k) => { k = clamp(k); const a = 7.5625, d = 2.75; return k < 1/d ? a*k*k : k < 2/d ? a*(k -= 1.5/d)*k + .75 : k < 2.5/d ? a*(k -= 2.25/d)*k + .9375 : a*(k -= 2.625/d)*k + .984375; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("圖片載入失敗：" + src)); i.src = src; });
// 大富翁用的圖拼成一張，檔名在 public/images/monopoly/。改了要重跑 scripts/home-assets.py，它讀這裡的順序
const ATLAS_COLS = 5, ATLAS_CELL = 192;
const ATLAS = `start-v3 jail-v4 chance-v2 fate-v2 landmark-01-v2
  landmark-02-v2 landmark-03-v2 landmark-04-v2 landmark-05-v2 landmark-06a-v2
  landmark-07b-v2 landmark-08-v2 landmark-09-v2 landmark-10-v2 landmark-11-v2
  landmark-12-v2 landmark-13-v2 landmark-14-v2 landmark-15-v2 landmark-17-v2
  landmark-01x-v2 landmark-24-v2 character/capybara character/panda character/tiger`.split(/\s+/);
const canvasTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const FONT = '"TeachBox Home","Chiron GoRound TC Variable",sans-serif';

// 這幾個深色自動調暗會變全黑，暗面直接給色
const DARK = { "#3b4560": "#2c3449", "#22203a": "#17152b", "#7b332f": "#5e2623" };

// low：首頁的島看得遠，圓的東西少切幾面；遊戲與抽籤頁維持高面數
export function kit(C, { low = false } = {}) {
  const { mesh, mat, slab, mergeGeos } = C;
  const cache = new Map(), m = (c, o) => { const k = c + JSON.stringify(o || ""); if (!cache.has(k)) cache.set(k, mat(c, { right: DARK[c], ...o })); return cache.get(k); };
  const box = (w, h, d, c, p, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m(c), p, x, y, z);
  const rbox = (w, h, d, r, c, p, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, low ? 2 : 4, r), m(c), p, x, y, z);
  const cyl = (a, b, h, c, p, x, y, z, seg = 20) => mesh(new THREE.CylinderGeometry(a, b, h, seg), m(c), p, x, y, z);
  const base = (g, w, d, soil, band, deep, grass = "#5fae8c", top = "#7cc6a3") => {
    mesh(slab(w, d, .7, 2.6), m(grass, { top }), g, 0, -.7, 0);
    mesh(slab(w - .4, d - .4, .4, 2.4), m(band), g, 0, -1.1, 0);
    mesh(slab(w - .4, d - .4, 3, 2.4), m(soil), g, 0, -4.1, 0);
    mesh(slab(w - 2.4, d - 2.4, .35, 2), m(band), g, 0, -4.45, 0);
    mesh(slab(w - 3.8, d - 3.8, 2.2, 1.8), m(deep), g, 0, -6.65, 0);
    for (const [x, z, r, h] of [[-.24, -.14, 2.5, 4.4], [.2, .14, 2.1, 3.8], [.3, -.24, 1.4, 2.4], [-.3, .25, 1.3, 2.3], [0, -.3, 1.1, 2]])
      mesh(new THREE.ConeGeometry(r, h, 7).rotateX(Math.PI), m(deep), g, x * w, -6.65 - h / 2, z * d);
    for (const [x, z, a, b, y] of [[-.5, .18, 3, 5, -1.5], [.28, .5, 6, 2.8, -1.9], [.5, -.2, 2.8, 5, -1.3]]) {
      mesh(slab(a, b, .4, .9), m(grass, { top }), g, x * w, y - .4, z * d);
      mesh(slab(a - .2, b - .2, 2, .8), m(soil), g, x * w, y - 2.4, z * d);
    }
  };
  const round = (g, x, z, s, y = 0) => { cyl(.14 * s, .2 * s, 1.1 * s, "#9b6fc4", g, x, y + .5 * s, z, 8); mesh(new THREE.SphereGeometry(.9 * s, low ? 14 : 20, low ? 10 : 14), m("#8e9ee0", { top: "#b2bff2" }), g, x, y + 1.6 * s, z); };
  const pine = (g, x, z, s, y = 0) => {
    const t = new THREE.Group(); t.position.set(x, y, z); t.scale.setScalar(s); g.add(t);
    cyl(.16, .2, .8, "#9b6f4c", t, 0, .4, 0, 7);
    mesh(new THREE.ConeGeometry(.95, 1.4, 9), m("#3f9a6c", { top: "#4fae7d" }), t, 0, 1.35, 0); mesh(new THREE.ConeGeometry(.68, 1.2, 9), m("#4fb07c", { top: "#63c18e" }), t, 0, 2.15, 0);
    return t;
  };
  const rock = (g, x, z, s, y = 0) => { const o = mesh(new THREE.DodecahedronGeometry(.8, 0), m("#b9b1d4"), g, x, y + s * .35, z); o.scale.set(s * 1.3, s * .9, s); o.rotation.set(.3, rnd() * 6, .2); return o; };
  // 不會動的零件依材質合併成一個網格，手機才畫得動；moving 列出會自己動的物件
  const bake = (root, moving) => {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), skip = new Set(moving), by = new Map();
    const visit = (o) => { if (skip.has(o)) return; if (o.isMesh && !o.isInstancedMesh && o.material.isShaderMaterial && !o.material.transparent) { const k = o.material.uuid + o.castShadow; by.set(k, [...(by.get(k) ?? []), o]); } o.children.forEach(visit); };
    visit(root);
    for (const list of by.values()) {
      if (list.length < 2) continue;
      const parts = list.map((o) => { const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); });
      const merged = new THREE.BufferGeometry();
      for (const name of ["position", "normal"]) { const out = new Float32Array(parts.reduce((n, p) => n + p.attributes[name].array.length, 0)); let at = 0; for (const p of parts) { out.set(p.attributes[name].array, at); at += p.attributes[name].array.length; } merged.setAttribute(name, new THREE.BufferAttribute(out, 3)); }
      parts.forEach((p) => p.dispose());
      const one = new THREE.Mesh(merged, list[0].material); one.castShadow = list[0].castShadow; one.receiveShadow = true; root.add(one);
      // 底下可能還掛著別的東西，只換掉網格本身
      for (const o of list) { if (o.children.length) { o.geometry = new THREE.BufferGeometry(); } else o.removeFromParent(); }
    }
  };
  return { low, bake, m, box, rbox, cyl, base, round, pine, rock, mesh, slab, mergeGeos, C };
}

// 紅藍兩座城堡放在同一座島上：中間一條河、一座橋
export function castleIsland(K, g) {
  const { mesh, slab, m, box } = K;
  mesh(slab(8.4, 18.6, 3.2, .8), m("#8f86a8"), g, 0, -4.4, 0);
  mesh(slab(7, 15.6, 2.6, .8), m("#6d6488"), g, 0, -7, 0);
  const water = m("#7fc4e8", { top: "#9fd6f2", right: "#66b4de", noShade: true });
  mesh(slab(4.4, 18.9, .5, .3), water, g, 0, -1.2, 0);
  const falls = [];
  for (const s of [1, -1]) { mesh(new RoundedBoxGeometry(3.4, 9, .5, 3, .24), water, g, 0, -5.1, s * 9.5); for (let i = 0; i < 5; i++) { const o = mesh(new RoundedBoxGeometry(.22, 1.5, .12, 2, .05), m("#e6f6ff", { noShade: true }), g, -1.2 + i * .6, 0, s * 9.8); o.castShadow = false; falls.push([o, rnd()]); } }
  for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1; const o = box(.78, .18, 2.6, "#b98255", g, u * 3.1, .12 + (1 - u * u) * .8, 1.2); o.rotation.z = -u * .42; for (const z of [-.05, 2.45]) box(.16, .9, .16, "#8d5d3b", g, u * 3.1, .6 + (1 - u * u) * .8, z); }
  K.bake(g, [...falls.map(([o]) => o), ...K.C.teams.flatMap((t) => [t.castle.root, t.cannon.g])]);
  return { tick: (t) => falls.forEach(([o, k], i) => { const u = (t * .55 + k + i * .13) % 1; o.position.y = -1.2 - u * 7.4; o.scale.y = Math.sin(u * Math.PI) + .05; }) };
}

/** 鋪軌島的山洞：三層紫色小山、雪頂、兩端拱門。軌道沿 x 穿過原點，單位是鋪軌島的一格 */
export function tunnel(K, parent) {
  const { m, box, mesh } = K, G = new THREE.Group(); parent.add(G);
  // 橫斷面挖一個拱，沿軌道方向長出去
  const hill = (w, h, len, c, x, bump) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w * .86, h * .5); s.lineTo(-w * .5, h * .86 + bump); s.lineTo(-w * .08, h); s.lineTo(w * .45, h * .82 - bump); s.lineTo(w * .88, h * .42); s.lineTo(w, 0); s.lineTo(.5, 0); s.lineTo(.5, .95); s.absarc(0, .95, .5, 0, Math.PI, false); s.lineTo(-.5, 0); s.closePath();
    mesh(new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 1 }).rotateY(Math.PI / 2), m(c), G, x - len / 2, 0, 0); };
  hill(1.28, 2.1, 3, "#a79fc8", 0, .08); hill(1.12, 2.75, 2, "#b9b1d4", .15, -.08); hill(.92, 3.25, 1, "#cdc6e4", .05, .05);
  mesh(new THREE.ConeGeometry(.5, .6, 5), m("#ffffff", { top: "#ffffff", right: "#e6e2f2" }), G, .05, 3.4, -.05);
  for (const s of [-1, 1]) { const o = mesh(new THREE.TorusGeometry(.56, .1, 6, 16, Math.PI), m("#6f678f"), G, s * 1.6, .95, 0); o.rotation.y = Math.PI / 2; for (const z of [-.56, .56]) box(.22, .95, .2, "#6f678f", G, s * 1.6, .47, z); }
  return G;
}

/** 鋪軌島的小火車：車頭、木材車、貨車，車頭朝 +x，單位是鋪軌島的一格 */
export function toyTrain(K, parent) {
  const { box, cyl } = K;
  const car = (build) => { const o = new THREE.Group(); parent.add(o); for (const x of [-.25, .25]) for (const z of [-.3, .3]) cyl(.14, .14, .09, "#22203a", o, x, .28, z, 14).rotation.x = Math.PI / 2; build(o); return o; };
  return [car((o) => {
    box(.9, .16, .56, "#3b4560", o, 0, .42, 0); box(.4, .58, .58, "#e2583a", o, -.23, .78, 0); box(.52, .1, .68, "#f2c14e", o, -.23, 1.12, 0);
    for (const s of [-1, 1]) box(.2, .22, .02, "#bfe6f5", o, -.23, .88, s * .3);
    cyl(.22, .22, .5, "#e2583a", o, .19, .7, 0).rotation.z = Math.PI / 2; cyl(.24, .24, .07, "#3b4560", o, .42, .7, 0).rotation.z = Math.PI / 2; cyl(.1, .1, .06, "#ffe9a8", o, .47, .72, 0).rotation.z = Math.PI / 2;
    cyl(.12, .08, .3, "#3b4560", o, .29, 1.05, 0); box(.1, .13, .45, "#f2c14e", o, .47, .44, 0);
  }), car((o) => { box(.82, .14, .56, "#3b4560", o, 0, .42, 0); box(.76, .28, .54, "#4a86c9", o, 0, .63, 0); for (const [z, y] of [[-.14, .84], [.11, .84], [-.02, 1.01]]) cyl(.1, .1, .64, "#a8744c", o, 0, y, z, 10).rotation.z = Math.PI / 2; }),
  car((o) => { box(.82, .14, .56, "#3b4560", o, 0, .42, 0); box(.76, .28, .54, "#f2c14e", o, 0, .63, 0); for (let i = 0; i < 5; i++) box(.22, .2, .22, "#c9bfe4", o, -.2 + rnd() * .4, .84, -.12 + rnd() * .24).rotation.y = rnd() * 3; })];
}

export function railIsland(K, g) {
  const { m, box, cyl, base, mesh, mergeGeos, C } = K, S = 2.5, W = 13, H = 9;
  base(g, 35, 25, "#a66a4a", "#c58a5f", "#74452f", "#5fb088", "#80cba7");
  const G = new THREE.Group(); G.scale.setScalar(S); g.add(G);
  const at = ([x, y]) => v(x - (W - 1) / 2, 0, y - (H - 1) / 2);
  const dark = []; for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if ((x + y) % 2) dark.push(new THREE.BoxGeometry(1, .02, 1).translate(...at([x, y]).toArray()));
  mesh(mergeGeos(dark), m("#76c29e", { top: "#74c29d" }), G).castShadow = false;
  // 一圈軌道：站前出發，繞過石頭、鑽過山洞再回來
  const way = [[2, 7], [11, 7], [11, 4], [8, 4], [8, 1], [1, 1], [1, 7], [2, 7]], path = [];
  for (let i = 0; i < way.length - 1; i++) { let [x, y] = way[i]; const [a, b] = way[i + 1]; while (x !== a || y !== b) { path.push([x, y]); x += Math.sign(a - x); y += Math.sign(b - y); } }
  const N = path.length, cell = (i) => at(path[((i % N) + N) % N]);
  const along = (t) => { const i = Math.round(t), u = t - i + .5, c = cell(i), a = c.clone().add(cell(i - 1)).multiplyScalar(.5), b = c.clone().add(cell(i + 1)).multiplyScalar(.5);
    return { p: a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(b, u * u), h: c.clone().sub(a).multiplyScalar(1 - u).add(b.clone().sub(c).multiplyScalar(u)).normalize() }; };
  const rails = path.map((_, i) => {
    const r = new THREE.Group(); G.add(r); const c = cell(i); r.position.copy(c);
    const piece = (u, w, h, d, side, y) => { const { p, h: q } = along(i + u - .5); return new THREE.BoxGeometry(w, h, d).rotateY(-Math.atan2(q.z, q.x)).translate(p.x - q.z * side - c.x, y, p.z + q.x * side - c.z); };
    mesh(mergeGeos([.17, .5, .83].map((u) => piece(u, .15, .07, .74, 0, .05))), m("#a8744c"), r);
    mesh(mergeGeos([-.22, .22].flatMap((s) => Array.from({ length: 7 }, (_, k) => piece((k + .5) / 7, .18, .08, .08, s, .12)))), m("#3b4560"), r);
    return r;
  });
  const tun = tunnel(K, G); tun.position.set(at([4, 0]).x, 0, at([0, 1]).z);
  // 車站
  const st = new THREE.Group(); st.position.copy(at([4, 6])); st.position.z -= .02; G.add(st);
  box(2.6, .2, .8, "#cdc6dd", st, 0, .1, 0); box(1.7, .8, .6, "#f5dcb0", st, 0, .6, -.06);
  for (const s of [-1, 1]) box(2, .1, .52, "#3f6fc4", st, 0, 1.16, s * .2 - .06).rotation.x = s * .5;
  box(.28, .46, .04, "#4a3028", st, -.4, .43, .26); for (const x of [.1, .52]) box(.28, .24, .04, "#7fc4e8", st, x, .66, .26);
  box(.06, 1.4, .06, "#3b4560", st, 1.1, .9, .2); const flag = box(.46, .28, .04, "#f2c14e", st, 1.34, 1.44, .2);
  // 佈景
  for (const [x, y, s] of [[0, 0, .42], [7, 0, .5], [9, 0, .42], [10, 1, .55], [12, 0, .5], [11, 2, .42], [12, 3, .4], [3, 3, .42], [5, 3, .5], [0, 8, .42], [12, 8, .5], [10, 8, .38], [9, 5, .42], [6, 5, .36], [0, 4, .4], [12, 6, .42]]) K.pine(G, at([x, y]).x + rnd() * .2 - .1, at([x, y]).z + rnd() * .2 - .1, s);
  for (const [x, y, s] of [[4, 4, .42], [10, 3, .5], [9.5, 2.3, .4], [7, 3, .36], [2.6, 5, .4], [9, 6, .34], [6, 8, .36]]) K.rock(G, at([x, y]).x, at([x, y]).z, s);
  mesh(new THREE.CylinderGeometry(1, 1, .03, 28).scale(1.5, 1, .9), m("#ece5d3"), G, at([6.2, 0]).x - .6, .02, at([0, 4.6]).z); mesh(new THREE.CylinderGeometry(.86, .86, .04, 28).scale(1.5, 1, .88), m("#7fc4e8", { top: "#9fd6f2" }), G, at([6.2, 0]).x - .6, .03, at([0, 4.6]).z);
  // 擋在路線上的樹石，鋪到就清掉
  const blocks = [10, 13, 16, 18, 28].map((i, k) => { const c = cell(i), o = k % 2 ? K.rock(G, c.x, c.z, .42) : K.pine(G, c.x, c.z, .42); return { i, o, s: o.scale.clone(), gone: false, k: 1 }; });
  const train = toyTrain(K, G);
  K.bake(g, [...rails, ...blocks.map((b) => b.o), ...train, flag]);
  const HOME = 4.2; let run = null, extra = 0, acc = 0, shown = 7;
  const cruise = (u) => { const a = .18, b = .3, pk = 1 / (1 - a / 2 - b / 2); return u < a ? pk * u * u / (2 * a) : u < 1 - b ? pk * (u - a / 2) : 1 - pk * (1 - Math.min(1, u)) ** 2 / (2 * b); };
  return {
    play: () => { if (!run) run = { t: 0 }; },
    tick: (t, dt, p) => {
      let head = HOME;
      if (run) { run.t += dt; const u = run.t / 8; head = HOME + N * cruise(Math.min(1, u)); extra = Math.max(extra, head + 3.5); if (u > 1.12) run = null; }
      else extra = Math.max(0, extra - dt * 26);
      const want = Math.max(7 + p * (N - 7), Math.min(N, extra)); shown += (want - shown) * (1 - Math.exp(-dt * 14));
      rails.forEach((r, i) => { const k = clamp(shown - i + .02); r.visible = k > .02; r.position.y = (1 - outBack(k)) * 1.6; r.scale.setScalar(.4 + .6 * k); });
      for (const b of blocks) { const gone = shown > b.i - .4; if (gone && !b.gone) { const w = b.o.getWorldPosition(v(0, 0, 0)); for (let i = 0; i < 7; i++) C.puff(w.x, w.y + 1, w.z, { size: .3 + rnd() * .3, life: .6, vy: 2, jitter: 7, color: i % 2 ? "#fff6e0" : "#dcd5ee" }); } b.gone = gone; b.k += ((gone ? 0 : 1) - b.k) * (1 - Math.exp(-dt * 12)); b.o.visible = b.k > .02; b.o.scale.copy(b.s).multiplyScalar(b.k); }
      train.forEach((o, i) => { const { p: q, h } = along(head - i * 1.02); o.position.copy(q); o.position.y = .05 + (run ? Math.abs(Math.sin(t * 18 + i * 2)) * .02 : 0); o.rotation.y = -Math.atan2(h.z, h.x); });
      acc += dt; if (acc > (run ? .09 : .5)) { acc = 0; const w = train[0].localToWorld(v(.29, 1.3, 0)); C.puff(w.x, w.y, w.z, { size: run ? .6 : .34, life: run ? 1.3 : 1.6, vy: 2.2, jitter: .5, color: "#ffffff" }); }
      flag.rotation.y = Math.sin(t * 3) * .3;
    },
  };
}

export async function monopolyIsland(K, g, rest) {
  const { m, box, cyl, base, mesh, slab } = K, n = 7, T = 3.5, half = (n - 1) / 2 * T;
  base(g, 31, 31, "#c98a2e", "#e5ac4c", "#8f5c1c");
  mesh(slab(27, 27, .5, 1.6), m("#e9dfc8", { top: "#f6efdf" }), g, 0, 0, 0);
  mesh(slab(16.6, 16.6, .5, 1.2), m("#5fae8c", { top: "#86cfaa" }), g, 0, .3, 0);
  const cells = []; for (let i = 0; i < n - 1; i++) cells.push([half - i * T, half]); for (let i = 0; i < n - 1; i++) cells.push([-half, half - i * T]); for (let i = 0; i < n - 1; i++) cells.push([-half + i * T, -half]); for (let i = 0; i < n - 1; i++) cells.push([half, -half + i * T]);
  const names = [["", "start"], ["馬祖", "01"], ["野柳", "02"], ["機會", "chance"], ["基隆", "03"], ["桃園", "04"], ["", "jail"], ["新竹", "05"], ["台中", "06a"], ["命運", "fate"], ["彰化", "07b"], ["日月潭", "08"], ["雲林", "09"], ["阿里山", "10"], ["安平", "11"], ["機會", "chance"], ["高雄", "12"], ["屏東", "13"], ["太魯閣", "14"], ["台東", "15"], ["龜山島", "17"], ["命運", "fate"], ["台北", "01x"], ["三峽", "24"]];
  const sheet = await img(atlas.src);
  const stamp = (c, key, x, y, size) => { const i = ATLAS.findIndex((f) => f.startsWith(/^\d/.test(key) ? `landmark-${key}-` : key)); c.drawImage(sheet, (i % ATLAS_COLS) * ATLAS_CELL, Math.floor(i / ATLAS_COLS) * ATLAS_CELL, ATLAS_CELL, ATLAS_CELL, x, y, size, size); };
  const backs = ["#cb2108", "#02569b", "#f8b003", "#2c7a4b"];
  const tileGeo = new RoundedBoxGeometry(3.24, .4, 3.24, 2, .14), face = new THREE.PlaneGeometry(3.06, 3.06).rotateX(-Math.PI / 2);
  const tiles = cells.map(([x, z], i) => {
    const o = new THREE.Group(); o.position.set(x, .75, z); g.add(o); const [name, key] = names[i], hot = key === "chance" ? "#02569b" : key === "fate" ? "#cb2108" : null;
    const turn = [0, -Math.PI / 2, Math.PI, Math.PI / 2][Math.floor(i / (n - 1))]; o.rotation.order = "YXZ"; o.rotation.y = 0;
    mesh(tileGeo, m(backs[i % 4]), o);
    const tex = canvasTex(256, 256, (c) => { c.fillStyle = hot || "#fffdf6"; c.fillRect(0, 0, 256, 256); const big = !name, s = big ? 226 : 168; stamp(c, key, 128 - s / 2, big ? 15 : 74, s); if (name) { c.fillStyle = hot ? "#fffdf6" : "#020d15"; c.font = `900 ${name.length > 2 ? 58 : 64}px ${FONT}`; c.textAlign = "center"; c.fillText(name, 128, 64); } });
    const f = new THREE.Mesh(face, new THREE.MeshLambertMaterial({ map: tex })); f.position.y = .206; f.receiveShadow = true; o.add(f);
    return { o, k: 0, touched: 0, turn };
  });
  // 中央：101、燈塔、熱氣球、小樹
  const y0 = .8, A = new THREE.Group(); A.position.set(-3.4, y0, -3.6); g.add(A);
  box(3.2, 1.5, 3.2, "#3f8f6e", A, 0, .75, 0); cyl(1.45, 1.75, 1.5, "#55aa86", A, 0, 2.2, 0, 4).rotation.y = Math.PI / 4;
  for (let i = 0; i < 8; i++) { const s = 1 - i * .02; cyl(1.62 * s, 1.18 * s, 1.15, "#4ea381", A, 0, 3.5 + i * 1.18, 0, 4).rotation.y = Math.PI / 4; box(1.8 * s, .08, 1.8 * s, "#f2c14e", A, 0, 3.02 + i * 1.18, 0); }
  cyl(.5, .8, 1, "#3f8f6e", A, 0, 12.8, 0, 4).rotation.y = Math.PI / 4; cyl(.06, .16, 2.4, "#f2c14e", A, 0, 14.4, 0, 8);
  const L = new THREE.Group(); L.position.set(4.9, y0, -4.6); g.add(L); K.rock(L, -.6, .5, 1.5); K.rock(L, .8, .2, 1.2); for (let i = 0; i < 4; i++) cyl(.95 - i * .12, 1.05 - i * .12, 1.2, i % 2 ? "#fff8ea" : "#e2583a", L, 0, 1.1 + i * 1.2, 0); cyl(.8, .8, .14, "#3b4560", L, 0, 5.4, 0); cyl(.42, .42, .7, "#ffe48a", L, 0, 5.8, 0); mesh(new THREE.ConeGeometry(.66, .7, 18), m("#e2583a"), L, 0, 6.5, 0);
  for (const [x, z, s] of [[-6.6, -6.3, .9], [-.4, -6.6, .8], [2, -5.8, .7], [-6.8, 1, .8], [-6.4, 5.6, .7], [6.8, 6.4, .75], [7, .2, .7]]) K.round(g, x, z, s, y0);
  const house = (x, z, c, r) => { const h = new THREE.Group(); h.position.set(x, y0, z); h.rotation.y = r; g.add(h); box(1.7, 1.2, 1.4, "#fff3dc", h, 0, .6, 0); mesh(new THREE.CylinderGeometry(1, 1, 1.95, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, .66, 1), m(c), h, 0, 1.52, 0); box(.4, .66, .05, "#4a3028", h, 0, .33, .71); };
  house(-6.2, -2.4, "#e2583a", .9); house(-5.9, 3.4, "#3f6fc4", 1.2); house(6.4, -1.8, "#f2a52e", -1);
  const B = new THREE.Group(); g.add(B); const stripe = (i) => ["#e2583a", "#fff3dc", "#f2a52e", "#fff3dc"][i % 4];
  for (let i = 0; i < 12; i++) mesh(new THREE.SphereGeometry(2, 4, 18, i / 12 * Math.PI * 2, Math.PI / 6, 0, Math.PI * .82), m(stripe(i)), B, 0, 0, 0); box(.9, .7, .9, "#a8744c", B, 0, -3.2, 0); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const o = cyl(.03, .03, 1.4, "#5b4030", B, x * .55, -2.2, z * .55, 5); o.rotation.set(z * .16, 0, -x * .16); }
  mesh(new THREE.CylinderGeometry(4.1, 4.1, .16, 48), m("#e9dfc8", { top: "#fff6e3" }), g, 1.6, y0 + .05, 2.6);
  // 骰子
  const D = new THREE.Group(); g.add(D); const R = 1.35; mesh(new RoundedBoxGeometry(R * 2, R * 2, R * 2, 5, .42), m("#f3e9d4", { top: "#fffaf0", right: "#dccfb4" }), D);
  const faces = [[1, [0, 1, 0]], [6, [0, -1, 0]], [2, [0, 0, 1]], [5, [0, 0, -1]], [3, [1, 0, 0]], [4, [-1, 0, 0]]], P = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]] };
  for (const [num, nn] of faces) { const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), v(...nn)); for (const [a, b] of P[num]) { const o = mesh(new THREE.CylinderGeometry(num === 1 ? .42 : .25, num === 1 ? .42 : .25, .05, 20), m(num === 1 ? "#cb2108" : "#1b2430", { top: num === 1 ? "#cb2108" : "#1b2430", right: num === 1 ? "#cb2108" : "#1b2430" }), D); o.position.copy(v(a * .68, R, b * .68).applyQuaternion(q)); o.quaternion.copy(q); o.castShadow = false; } }
  const REST = v(1.6, y0 + .13 + R, 2.6), up = (num) => new THREE.Quaternion().setFromUnitVectors(v(...faces.find((f) => f[0] === num)[1]), v(0, 1, 0));
  D.position.copy(REST); D.quaternion.setFromAxisAngle(v(0, 1, 0), .5).multiply(up(5));
  // 棋子：遊戲裡的動物頭像做成立牌
  const tokens = ["capybara", "panda", "tiger"].map((k, i) => {
    const o = new THREE.Group(); g.add(o); const col = ["#cb2108", "#02569b", "#f8b003"][i];
    cyl(1, 1.1, .3, col, o, 0, .15, 0, 28); const d = cyl(1.4, 1.4, .28, col, o, 0, 1.75, 0, 36); d.rotation.x = Math.PI / 2;
    const tex = canvasTex(256, 256, (c) => { c.fillStyle = "#fffdf6"; c.arc(128, 128, 128, 0, 7); c.fill(); stamp(c, "character/" + k, 26, 26, 204); });
    for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(1.2, 36), new THREE.MeshBasicMaterial({ map: tex })); f.position.set(0, 1.75, s * .15); if (s < 0) f.rotation.y = Math.PI; o.add(f); }
    return { o, at: [0, 4, 20][i], off: (i - 1) * .55 };
  });
  const put = (tk, pos, lift = 0) => { const a = cells[Math.floor(pos) % 24], b = cells[(Math.floor(pos) + 1) % 24], k = pos - Math.floor(pos); tk.o.position.set(mix(a[0], b[0], k) + tk.off, .95 + lift, mix(a[1], b[1], k) - tk.off); };
  K.bake(g, [B, D, ...tiles.map((x) => x.o), ...tokens.map((x) => x.o)]); for (const o of [B, D, ...tokens.map((x) => x.o)]) K.bake(o, []);
  let roll = null, walk = null, turnIdx = 0;
  return {
    play: () => { if (roll || walk) return; const num = 1 + Math.floor(Math.random() * 6); roll = { t: 0, num, q0: D.quaternion.clone(), q1: new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), Math.random() * 6).multiply(up(num)), ax: v(1, .3, -.8).normalize() }; },
    tick: (t, dt, p, cam) => {
      if (roll) {
        roll.t += dt; const u = roll.t / 1.7;
        if (u >= 1) { D.position.copy(REST); D.quaternion.copy(roll.q1); walk = { tk: tokens[turnIdx++ % 3], t: 0, n: roll.num }; walk.from = walk.tk.at; roll = null; }
        else {
          const a = clamp(u / .22), b = clamp((u - .22) / .78), from = v(5.4, 10, 6.4);
          if (u < .22) D.position.lerpVectors(REST, from, smooth(a)); else { D.position.lerpVectors(from, REST, 1 - (1 - b) ** 2); D.position.y = mix(from.y, REST.y, bounce(Math.min(1, b * 1.12))); }
          const spin = new THREE.Quaternion().setFromAxisAngle(roll.ax, (1 - b) ** 2 * -17); D.quaternion.copy(u < .22 ? roll.q0.clone().slerp(spin.clone().multiply(roll.q1), smooth(a)) : spin.multiply(roll.q1));
        }
      }
      if (walk) { walk.t += dt * 3; const s = Math.min(walk.n, walk.t), i = Math.floor(s), k = s - i; put(walk.tk, walk.from + i + smooth(k), Math.sin(k * Math.PI) * 1.7); for (let j = 0; j <= Math.ceil(s); j++) tiles[(walk.from + j) % 24].touched = 5; if (walk.t >= walk.n) { walk.tk.at = (walk.from + walk.n) % 24; walk = null; } }
      for (const tk of tokens) { if (!walk || walk.tk !== tk) put(tk, tk.at); tk.o.rotation.y = Math.atan2(cam.x - g.position.x, cam.z - g.position.z) * .85; }
      tiles.forEach((tl, i) => { tl.touched = Math.max(0, tl.touched - dt); const occupied = tokens.some((k) => k.at === i); const want = Math.max(clamp(p * 27 - i - .5), tl.touched > 0 || occupied ? 1 : 0); tl.k += (want - tl.k) * (1 - Math.exp(-dt * 9)); const k = tl.k; tl.o.rotation.x = Math.PI * (1 - k); tl.o.position.y = .75 + Math.sin(k * Math.PI) * 2.2; });
      B.position.set(3.4 + Math.sin(t * .3) * .8, 13.5 + Math.sin(t * .7) * .5, -6 + Math.cos(t * .25) * .8); B.rotation.y = t * .12;
    },
  };
}

// 扭蛋機本體、掉出來的那顆與紙籤：首頁與抽籤頁（components/draw/engine.js）共用。r 是扭蛋半徑
export function gachaMachine(K, g, x, z) {
  const { m, box, rbox, cyl, mesh } = K;
  const Mx = new THREE.Group(); Mx.position.set(x, .3, z); g.add(Mx);
  rbox(9.4, 1, 8, .4, "#3b4560", Mx, 0, .5, 0); rbox(8.6, 6.4, 7.2, .7, "#d8432a", Mx, 0, 4, 0); rbox(9.2, .9, 7.8, .4, "#f2b632", Mx, 0, 7.4, 0);
  rbox(6.8, 4.9, .3, .14, "#fff3dc", Mx, 0, 4.1, 3.62);
  const crank = new THREE.Group(); crank.position.set(0, 5.1, 3.9); Mx.add(crank); const cd = cyl(1.12, 1.12, .34, "#f2b632", crank, 0, 0, 0, 32); cd.rotation.x = Math.PI / 2; rbox(1.9, .5, .5, .2, "#02569b", crank, 0, 0, .34);
  box(.5, .07, .05, "#3b4560", Mx, 2.3, 5.6, 3.8); rbox(.9, 1.2, .2, .08, "#f2b632", Mx, 2.3, 5.1, 3.78);
  rbox(3, 2.2, .3, .14, "#22203a", Mx, 0, 2.6, 3.68); rbox(3.6, .45, 1.6, .2, "#02569b", Mx, 0, 1.35, 4.3);
  // 玻璃圓罩與裡面的扭蛋
  const CY = 12.1, GR = 4.9, r = 1.06; const glass = new THREE.Mesh(new THREE.SphereGeometry(GR, 40, 28), new THREE.MeshBasicMaterial({ color: "#e8f7ff", transparent: true, opacity: .26, depthWrite: false })); glass.position.y = CY; glass.renderOrder = 5; Mx.add(glass);
  const rim = new THREE.Mesh(new THREE.SphereGeometry(GR * 1.012, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);f=1.-abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}", fragmentShader: "varying float f;void main(){gl_FragColor=vec4(1.,1.,1.,smoothstep(.62,.98,f)*.85);}" })); rim.position.y = CY; rim.renderOrder = 6; Mx.add(rim);
  const shine = new THREE.Mesh(new THREE.TorusGeometry(GR * .8, .2, 8, 24, .8), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: .9 })); shine.position.set(0, CY, 0); shine.renderOrder = 7; const shineG = new THREE.Group(); shineG.position.y = CY; shine.position.set(0, 0, GR * .62); shine.rotation.z = 2.1; shineG.add(shine); Mx.add(shineG);
  cyl(3.1, 3.6, .8, "#f2b632", Mx, 0, 7.9, 0, 36); cyl(1.6, 2.3, .8, "#d8432a", Mx, 0, CY + GR - .1, 0, 32); mesh(new THREE.SphereGeometry(.75, 20, 14), m("#f2b632"), Mx, 0, CY + GR + .85, 0);
  const half = (R0, from, seg = 12) => new THREE.SphereGeometry(R0, seg * 3, seg, 0, 6.2832, from, Math.PI / 2), hemi = half(r, 0), low = half(r, Math.PI / 2);
  const cols = ["#e2583a", "#f2b632", "#4a86c9", "#57ad7b", "#f09ab4"];
  // 裝在罩子裡的扭蛋：上下兩半各一組，顏色給 IT。掉出來的那顆會靠近鏡頭，面數不減
  const capsules = (N) => { const tint = K.C.mat("#ffffff", { top: "#ffffff", right: "#cfc9dc", tint: 1 }), seg = K.low ? 7 : 12, IT = K.C.inst(half(r, 0, seg), tint, N, Mx, true), IB = K.C.inst(half(r, Math.PI / 2, seg), tint, N, Mx, true); IT.frustumCulled = IB.frustumCulled = false; for (let i = 0; i < N; i++) IB.setColorAt(i, new THREE.Color("#fffaf0")); return { IT, IB }; };
  // 掉出來的那一顆
  const one = new THREE.Group(); Mx.add(one); one.visible = false; const lid = new THREE.Group(); lid.position.z = -r; one.add(lid); const lidMats = cols.map((c) => K.C.mat(c)), lidM = mesh(hemi, lidMats[0], lid, 0, 0, r); mesh(low, K.C.mat("#fffaf0", { right: "#ddd5e6" }), one);
  // 殼有厚度：往內縮的內壁（只畫背面）加切口那圈
  const inside = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }), lipGeo = new THREE.RingGeometry(r * .9, r, 48).rotateX(-Math.PI / 2);
  const lidIn = cols.map((c) => inside(new THREE.Color(c).multiplyScalar(.62))), lidLip = cols.map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).lerp(new THREE.Color("#fff"), .25), side: THREE.DoubleSide }));
  const lidInM = mesh(half(r * .9, 0), lidIn[0], lid, 0, 0, r), lidLipM = mesh(lipGeo, lidLip[0], lid, 0, 0, r), parts = [lidInM, lidLipM, mesh(half(r * .9, Math.PI / 2), inside("#cfc5d8"), one), mesh(lipGeo, new THREE.MeshBasicMaterial({ color: "#ffffff" }), one)];
  parts.forEach((o) => { o.castShadow = o.receiveShadow = false; });
  const pg = new THREE.PlaneGeometry(1, 1, 1, 40), tex = canvasTex(1024, 640, (c) => c.scale(2, 2)), paper = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); paper.castShadow = true; Mx.add(paper); paper.visible = false; const PW = 6.4, PH = 4;
  // 字多就折成兩三行，挑字最大的排法
  const write = (txt, { max = 180, family = FONT } = {}) => {
    const c = tex.image.getContext("2d"), ch = [...txt]; c.fillStyle = "#fffdf4"; c.fillRect(0, 0, 512, 320); c.strokeStyle = "#cb2108"; c.lineWidth = 10; c.strokeRect(22, 22, 468, 276); c.fillStyle = "#020d15"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 100px ${family}`;
    const fits = [1, 2, 3].map((n) => { const per = Math.ceil(ch.length / n), rows = Array.from({ length: Math.ceil(ch.length / per) }, (_, i) => ch.slice(i * per, (i + 1) * per).join("")); return { rows, size: Math.min(max, 240 / rows.length / 1.1, 43000 / Math.max(...rows.map((r) => c.measureText(r).width), 1)) }; });
    const { rows, size } = fits.reduce((a, b) => (b.size > a.size * 1.05 ? b : a));
    c.font = `900 ${size}px ${family}`; rows.forEach((r, i) => c.fillText(r, 256, 168 + (i - (rows.length - 1) / 2) * size * 1.1)); tex.needsUpdate = true;
  };
  // 紙捲：還沒攤開的部分繞成一卷
  const unroll = (k) => { const a = pg.attributes.position; for (let i = 0; i < a.count; i++) { const col = i % 2, s = Math.floor(i / 2) / 40 * PH, flat = k * PH; let y = -s, z = 0; if (s > flat) { const R0 = .32, th = (s - flat) / R0; y = -flat - Math.sin(th) * R0; z = R0 - Math.cos(th) * R0 + th * .004; } a.setXYZ(i, (col - .5) * PW, y + PH * k / 2, z); } a.needsUpdate = true; pg.computeBoundingSphere(); };
  const END = v(0, r - .02, 9.4);
  // 抽一顆的動作，s 是秒：0 轉旋鈕、0.8 掉出來、1.7 停住、1.9 掀蓋、2.1 紙籤跳出來攤開、3 攤平；gone 是收掉的進度。cam 是世界座標的鏡頭位置
  const tmp = v(0, 0, 0);
  const pose = (s, gone, cam) => {
    crank.rotation.z = -smooth(s / .9) * Math.PI * 2;
    const out = clamp((s - .8) / .9); one.visible = s > .8; const z = mix(3.3, END.z, 1 - (1 - out) ** 2); one.position.set(0, out < .18 ? 2.5 : mix(2.5, END.y, bounce((out - .18) / .5)), z); const open = smooth((s - 1.9) / .35);
    one.rotation.x = out < 1 ? -(1 - (1 - out) ** 2) * 0 + (1 - out) ** 2 * -7 : 0; lid.rotation.x = -open * 1.9;
    const rise = outBack((s - 2.1) / .5), flat = smooth((s - 2.5) / .5); paper.visible = s > 2.1 && gone < 1; unroll(.04 + flat * .96); paper.position.set(0, mix(END.y, 5.2, rise), END.z + .2); paper.scale.setScalar((.5 + .5 * clamp((s - 2.1) / .4)) * (1 - gone)); one.scale.setScalar(1 - gone || .001);
    Mx.worldToLocal(tmp.copy(cam)); paper.rotation.set(0, Math.atan2(tmp.x, tmp.z - END.z), 0); paper.rotateX(-.3);
  };
  const hide = () => { one.visible = paper.visible = false; crank.rotation.z = 0; };
  // 玻璃反光永遠在鏡頭的左上方
  const shineAt = (cam) => { g.worldToLocal(tmp.copy(cam)); shineG.rotation.y = Math.atan2(tmp.x - x, tmp.z - z) - .75; shineG.rotation.x = -.15; };
  return { root: Mx, moving: [crank, one, paper, shineG], crank, CY, GR, r, cols, capsules, write, pose, hide, shineAt, wobble: (a) => { one.rotation.z = a; }, setLid: (i) => { lidM.material = lidMats[i]; lidInM.material = lidIn[i]; lidLipM.material = lidLip[i]; } };
}

// 轉盤的架子：盤面（半徑 2.7、厚 0.36，面向 +z）由呼叫端放進 wheel
export function wheelStand(K, g) {
  const { m, box, rbox, cyl, mesh } = K;
  const Wz = new THREE.Group(); g.add(Wz); rbox(3.4, .5, 2, .2, "#3b4560", Wz, 0, .25, 0); box(.5, 4.6, .5, "#3b4560", Wz, 0, 2.4, -.3); const wheel = new THREE.Group(); wheel.position.set(0, 4.9, .1); Wz.add(wheel);
  const hub = cyl(.5, .5, .6, "#3b4560", wheel, 0, 0, .1, 40); hub.rotation.x = Math.PI / 2; const tip = mesh(new THREE.ConeGeometry(.42, .9, 3), m("#22203a"), Wz, 0, 7.8, .35); tip.rotation.x = Math.PI;
  return { root: Wz, wheel, tip };
}

export function benchAt(K, g, x, z, turn) {
  const { box } = K;
  const bench = new THREE.Group(); bench.position.set(x, .1, z); bench.rotation.y = turn; g.add(bench); for (const z of [-.4, 0, .4]) box(3.2, .16, .32, "#b98255", bench, 0, 1, z); for (const y of [1.5, 1.95]) box(3.2, .32, .14, "#b98255", bench, 0, y, -.7); for (const x of [-1.2, 1.2]) box(.2, 1, 1.1, "#3b4560", bench, x, .5, -.05);
}

export function gachaIsland(K, g) {
  const { m, base, mesh, slab } = K;
  base(g, 27, 25, "#b4574e", "#d57f6f", "#7b332f");
  mesh(slab(17, 15, .3, 3), m("#ece5d3", { top: "#f8f1e0" }), g, 0, 0, 2.4);
  const M = gachaMachine(K, g, 0, -1.6), { CY, GR, r, cols } = M;
  const N = 30, pos = Array.from({ length: N }, (_, i) => v(rnd() * 5 - 2.5, CY - 3 + i * .2, rnd() * 5 - 2.5)); const inR = GR - r - .12;
  for (let it = 0; it < 700; it++) { for (const a of pos) a.y -= .02; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = pos[j].clone().sub(pos[i]), l = d.length() || 1; if (l < r * 2) { d.multiplyScalar((r * 2 - l) / l / 2); pos[i].sub(d); pos[j].add(d); } } for (const a of pos) { const d = a.clone().sub(v(0, CY, 0)); if (d.length() > inR) a.copy(d.setLength(inR)).add(v(0, CY, 0)); a.y = Math.max(a.y, CY - 3.2); } }
  pos.sort((a, b) => a.y - b.y);
  const { IT, IB } = M.capsules(N);
  const caps = pos.map((p, i) => { IT.setColorAt(i, new THREE.Color(cols[i % 5])); return { p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), k: 0 }; });
  // 旁邊的小轉盤
  const { root: Wz, wheel } = wheelStand(K, g); Wz.position.set(9, .1, -1.6); Wz.rotation.y = -.35;
  for (let i = 0; i < 8; i++) mesh(new THREE.CylinderGeometry(2.7, 2.7, .36, 8, 1, false, i / 8 * Math.PI * 2, Math.PI / 4).rotateX(Math.PI / 2), m(["#f2b632", "#e2583a", "#fff3dc", "#4a86c9"][i % 4], { right: ["#f2b632", "#e2583a", "#fff3dc", "#4a86c9"][i % 4] }), wheel);
  for (const [x, z, s] of [[-10.4, -7.5, 1.3], [-8, -9.3, 1], [-11, -2.5, .95], [10.6, -8.2, 1.2], [7.4, -9.6, .95], [11, 5.5, .9], [-10.8, 8.6, .9]]) K.round(g, x, z, s); for (const [x, z, s] of [[-9.4, 4.6, .9], [10.8, 9, .8], [2, -10.4, .8]]) K.rock(g, x, z, s);
  benchAt(K, g, -9.2, .6, .5);
  K.bake(g, [...M.moving, wheel]); K.bake(wheel, []);
  let draw = null, spin = 0, ci = 0, shake = 0; const mm = new THREE.Matrix4(), one3 = v(1, 1, 1), dq = new THREE.Quaternion(), tmp = v(0, 0, 0);
  return {
    play: () => { if (draw) return; draw = { t: 0 }; const n = 1 + Math.floor(Math.random() * 30); M.write(`${n} 號`, { max: n > 9 ? 150 : 180 }); M.setLid(ci++ % 5); spin = 13; },
    tick: (t, dt, p, cam) => {
      const down = v(0, 0, 0);
      if (draw) {
        draw.t += dt; const s = draw.t; shake = s < 1 ? Math.sin(s * Math.PI) : 0; M.pose(s, smooth((s - 6.2) / .4), cam);
        if (s > 6.7) { draw = null; M.hide(); }
      }
      caps.forEach((c, i) => { const want = clamp(p * 26 + 9 - i); c.k += (want - c.k) * (1 - Math.exp(-dt * 5)); const k = c.k, drop = (1 - bounce(k)) * 13; tmp.copy(c.p); if (shake > 0) tmp.add(down.set(Math.sin(t * 31 + i * 2) * .14, Math.abs(Math.sin(t * 24 + i)) * .5, Math.cos(t * 27 + i * 3) * .14).multiplyScalar(shake)); tmp.y += drop; dq.setFromEuler(new THREE.Euler((1 - k) * 4, 0, (1 - k) * 3)).multiply(c.q); mm.compose(tmp, dq, k < .03 ? down.set(0, 0, 0) : one3); IT.setMatrixAt(i, mm); IB.setMatrixAt(i, mm); });
      IT.instanceMatrix.needsUpdate = IB.instanceMatrix.needsUpdate = true;
      spin *= Math.exp(-dt * .9); wheel.rotation.z -= (spin + .12) * dt;
      M.shineAt(cam);
    },
  };
}

/**
 * 開場右下角那塊地：構圖、軌道、骰子用 codex 在 Blender 排的 glb（scripts/home-art/plinth.py），
 * 地面、城堡、火車、山洞換成浮島原本的積木：浮島草地與土層、城堡戰的城堡、鋪軌島的火車與山洞。
 * 火車沿 TrackPath 慢慢從山洞開出來；play(name) 是點到的效果：骰子擲一次、火車加速。
 */
export function plinth(gltf, K, castle, reduced) {
  const { m, base } = K, root = new THREE.Group();
  const pick = (name) => gltf.getObjectByName(name);
  // codex 構圖用的鏡頭：開場就從這裡看（three 的相機朝自己的 -z 看）
  const eye = pick("HeroCamera");
  eye?.updateMatrixWorld(true);
  const view = eye && { at: eye.getWorldPosition(new V3()), dir: eye.getWorldDirection(new V3()) };
  const path = pick("TrackPath"), spot = pick("Castle").position.clone();
  for (const name of ["HeroCamera", "TrackPath", "Plinth", "Inlay", "Castle", "Flag", "Train0", "Train1", "Train2"]) pick(name)?.removeFromParent();
  gltf.traverse((o) => { if (o.isMesh) { o.material = m("#" + o.material.color.getHexString()); o.castShadow = o.receiveShadow = true; } });
  root.add(gltf);

  // 軌道中線，起點在山洞裡
  path.updateMatrixWorld(true);
  const pos = path.geometry.attributes.position, pts = [];
  for (let i = 0; i < pos.count; i++) pts.push(new V3().fromBufferAttribute(pos, i).applyMatrix4(path.matrix));
  const curve = new THREE.CatmullRomCurve3(pts), length = curve.getLength(), S = 5.6;
  // 樹石離軌道太近就不放，換軌道形狀時才不會長在鐵軌上
  const clear = (x, z, r) => pts.every((p) => Math.hypot(p.x - x, p.z - z) > r);
  base(root, 64, 44, "#a66a4a", "#c58a5f", "#74452f", "#5fb088", "#80cba7");
  // 草地跟鋪軌島一樣淡淡的棋盤格，再點綴池塘、樹叢、石頭
  const tiles = [];
  for (let x = -30; x < 30; x += 4) for (let z = -20; z < 20; z += 4) if (((x + z) / 4) % 2) tiles.push(new THREE.BoxGeometry(4, .04, 4).translate(x + 2, .02, z + 2));
  K.mesh(K.mergeGeos(tiles), m("#76c29e", { top: "#74c29d" }), root).castShadow = false;
  K.mesh(new THREE.CylinderGeometry(1, 1, .06, 32).scale(4.4, 1, 3), m("#ece5d3"), root, -23.5, .04, 16);
  K.mesh(new THREE.CylinderGeometry(1, 1, .08, 32).scale(3.7, 1, 2.4), m("#7fc4e8", { top: "#9fd6f2" }), root, -23.5, .06, 16);
  for (const [x, z, k] of [[20, -17, 2.4], [24.5, -12, 1.9], [27.5, -18.5, 2.1], [-12, -18.5, 2.2], [-8.5, -19.5, 1.6], [6, -18.5, 1.8], [28, 7, 2]]) if (clear(x, z, 3 + k)) K.pine(root, x, z, k);
  for (const [x, z, k] of [[-17, -12, 2], [-4, -18, 1.5], [12, -16, 1.8], [-14.5, 18, 1.5], [17, 13, 1.7]]) if (clear(x, z, 3 + k)) K.round(root, x, z, k);
  for (const [x, z, k] of [[14, 6, 1.6], [-17, 19, 1.2], [9, 19, 1.1], [-3, -10, 1]]) if (clear(x, z, 3 + k)) K.rock(root, x, z, k);
  const keep = castle.clone(); keep.position.copy(spot).add(new V3(1.5, 0, -3)); keep.rotation.set(0, -.5, 0); keep.scale.multiplyScalar(1.2); root.add(keep);

  const P = new V3(), T = new V3(), FWD = new V3(1, 0, 0);
  curve.getPointAt(0.035, P); curve.getTangentAt(0.035, T);
  const hole = tunnel(K, root); hole.scale.setScalar(S); hole.position.set(P.x, 0, P.z); hole.rotation.y = -Math.atan2(T.z, T.x);
  const cars = toyTrain(K, root), gap = 1.02 * S, wheel = 0.14 * S; // 輪子底在車身原點上方 0.14 格
  cars.forEach((car) => { car.scale.setScalar(S); car.traverse((o) => { if (o.isMesh) o.castShadow = true; }); });
  const die = pick("Die"), dieRest = die.quaternion.clone(), dieY = die.position.y;
  let head = 0.42, boost = 0, roll = null;
  const placeCars = () => cars.forEach((car, i) => {
    const u = head - (i * gap) / length, inside = u > 0.002 && u < 0.998;
    car.visible = inside;
    if (!inside) return;
    curve.getPointAt(u, P); curve.getTangentAt(u, T); T.y = 0;
    car.position.copy(P).setY(P.y - wheel); car.quaternion.setFromUnitVectors(FWD, T.normalize());
  });
  placeCars();
  // 不會動的零件依材質合併，跟浮島一樣
  K.bake(root, [...cars, die]);
  return {
    root,
    view,
    // 玩具群的中心：直式螢幕放不下整個構圖，鏡頭改對準這裡
    focus: spot.clone().lerp(cars[0].position, 0.5),
    meshes: { die, train: cars },
    play(name) {
      if (name === "train") boost = 1;
      if (name === "die" && !roll) {
        const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(...[0, 1, 2].map(() => (Math.floor(rnd() * 4) + 2) * Math.PI / 2)));
        roll = { t: 0, from: die.quaternion.clone(), to: dieRest.clone().premultiply(spin) };
      }
    },
    tick(t, dt) {
      if (reduced) return;
      boost = Math.max(0, boost - dt * 0.35);
      head += (dt * (2.2 + 9 * boost)) / length;
      if (head - (cars.length * gap) / length > 1) head = 0; // 整列開出地圖右緣，再從山洞出來
      placeCars();
      if (roll) {
        roll.t = Math.min(1, roll.t + dt / 0.9);
        const k = roll.t, e = 1 - (1 - k) ** 3;
        die.quaternion.slerpQuaternions(roll.from, roll.to, e);
        die.position.y = dieY + Math.sin(Math.PI * Math.min(1, k * 1.25)) * 3.2;
        if (k >= 1) { die.position.y = dieY; roll = null; }
      }
    },
  };
}
