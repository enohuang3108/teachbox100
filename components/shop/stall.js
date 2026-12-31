// 市集小鋪的建築與佈景：石砌櫃台、木柱、紅白遮陽棚、紅瓦屋頂，旁邊堆木箱、木桶與推車。
// 單位跟首頁地景一樣（人約 4 高）。顏色一律寫首頁的原色色碼，換季由 K 去換。
import * as THREE from "three";

const WOOD = "#b98255", PLANK = "#c58a5f", TIMBER = "#a8744c", RED = "#e2583a", CREAM = "#fff3dc", GOLD = "#f2c14e", IRON = "#3b4560", LEAF = "#57ad7b";

/** 櫃台面的高度、櫃台前緣、棚子前緣的高度 */
export const COUNTER = 2.8, FRONT = 5.6, EAVE = 11;
/** 直立畫面的貨架有兩層，整個棚子要再高這麼多 */
export const LIFT = 4.1;
const W = 17;

const plate = (draw, depth, seg = 10) => { const s = new THREE.Shape(); draw(s); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg }); };

/** 木箱：四角木柱、三面橫板，裡面堆東西 */
export function crate(K, parent, [x, y, z], turn, [w, h, d], fill) {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = turn; parent.add(o);
  K.box(w - 0.2, 0.2, d - 0.2, TIMBER, o, 0, 0.2, 0);
  for (const i of [-1, 1]) for (const j of [-1, 1]) K.box(0.24, h, 0.24, TIMBER, o, i * (w / 2 - 0.16), h / 2, j * (d / 2 - 0.16));
  const rows = Math.max(2, Math.round(h / 0.62)), gap = h / rows;
  for (let i = 0; i < rows; i++) {
    const at = gap * (i + 0.5);
    for (const s of [-1, 1]) { K.box(w, gap * 0.72, 0.13, PLANK, o, 0, at, s * d / 2); K.box(0.13, gap * 0.72, d, PLANK, o, s * w / 2, at, 0); }
  }
  K.box(w - 0.24, 0.1, d - 0.24, TIMBER, o, 0, h * 0.72, 0);
  fill?.(o, h * 0.72 + 0.05);
  return o;
}

/** 木桶：中間胖、兩圈鐵箍 */
export function barrel(K, parent, [x, y, z], s, fill) {
  const o = new THREE.Group(); o.position.set(x, y, z); o.scale.setScalar(s); parent.add(o);
  const side = [[0.86, 0], [1.02, 0.5], [1.1, 1.15], [1.02, 1.8], [0.86, 2.3], [0.72, 2.3], [0.72, 2.05], [0, 2.05]];
  K.mesh(new THREE.LatheGeometry(side.map(([r, h]) => new THREE.Vector2(r, h)), 14).toNonIndexed(), K.m("#a8744c"), o);
  for (const [h, r] of [[0.5, 1.06], [1.8, 1.06]]) K.cyl(r, r, 0.2, IRON, o, 0, h, 0, 14);
  fill?.(o, 2.05);
  return o;
}

/** 一堆圓的東西：下面一圈、上面一顆 */
const heap = (K, color, r, n, R) => (o, y) => {
  const ball = (x, h, z) => K.mesh(new THREE.SphereGeometry(r, 14, 10), K.m(color), o, x, h, z);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ball(Math.cos(a) * R, y + r * 0.55, Math.sin(a) * R); }
  ball(0, y + r * 1.35, 0);
};
const rows = (K, color, r, nx, nz) => (o, y) => {
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.mesh(new THREE.SphereGeometry(r, 14, 10), K.m(color), o, (i - (nx - 1) / 2) * r * 1.95, y + r * (0.62 + ((i + j) % 2) * 0.16), (j - (nz - 1) / 2) * r * 1.95);
};

/**
 * @returns {{ root: THREE.Group, frame: THREE.Group, upper: THREE.Group, flags: THREE.Object3D[], raise(k: number): void }}
 * raise 把棚子拉高或放低，1 是直立畫面用的高度；awning 是遮陽棚跟米白相間的那個顏色
 */
export function buildStall(K, theme, { awning = RED } = {}) {
  const { box, rbox, cyl, mesh, m, slab } = K;
  const { stone, stoneTop, roof, roofTop, flag } = theme.teams.red;
  const brick = m(stone, { top: stoneTop, brick: true }), trim = m(stoneTop, { top: stoneTop }), tile = m(roof, { top: roofTop }), tileLight = m(roofTop, { top: roofTop });
  const root = new THREE.Group(), frame = new THREE.Group(), upper = new THREE.Group(), flags = [];
  root.add(frame, upper);

  // ---------- 石板地與櫃台 ----------
  const { sand, moss } = theme.ground;
  mesh(slab(24, 15.5, 0.3, 2), m(sand, { top: sand, checker: { color: moss, size: 2.2 } }), root, 0, 0, 1.6);
  mesh(new THREE.BoxGeometry(W, 2.2, 3.9), brick, root, 0, 1.4, 3.4);
  mesh(new THREE.BoxGeometry(W + 0.5, 0.55, 4.4), trim, root, 0, 0.57, 3.4);
  rbox(W + 0.9, 0.42, 4.9, 0.14, PLANK, root, 0, COUNTER - 0.21, 3.2);
  for (const x of [-8.1, -2.75, 2.75, 8.1]) { box(0.62, 1.75, 0.3, WOOD, root, x, 1.6, FRONT - 0.18); box(0.9, 0.26, 0.42, TIMBER, root, x, 2.3, FRONT - 0.16); }
  // 三塊木牌面，各嵌一枚金色圓章
  for (const x of [-5.42, 0, 5.42]) {
    rbox(3.5, 1.05, 0.2, 0.1, RED, root, x, 1.5, FRONT - 0.24);
    const seal = cyl(0.36, 0.36, 0.16, GOLD, root, x, 1.5, FRONT - 0.1, 20); seal.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) box(0.66, 0.14, 0.12, GOLD, root, x + s * 1, 1.5, FRONT - 0.12);
  }

  // ---------- 木柱與背牆（直立畫面會一起拉高） ----------
  mesh(new THREE.BoxGeometry(W + 0.2, EAVE - 0.3, 0.8), brick, frame, 0, (EAVE + 0.3) / 2, -3.7);
  box(W - 1.2, 8, 0.24, "#9cc4dc", frame, 0, 6.6, -3.24);
  for (const s of [-1, 1]) {
    box(0.36, 8.3, 0.4, WOOD, frame, s * (W / 2 - 0.55), 6.6, -3.16);
    // 柱子的影子會壓在價格上，前面兩根不投影
    cyl(0.36, 0.4, EAVE, WOOD, frame, s * 9, EAVE / 2, 4, 12).castShadow = false; cyl(0.3, 0.34, EAVE, TIMBER, frame, s * 9, EAVE / 2, -3.4, 10);
  }
  // 背牆的層架與罐子：跟牆同色系，只當底紋，不跟商品搶
  for (const y of [5.6, 8.1]) {
    box(W - 2, 0.2, 0.7, "#7fadc9", frame, 0, y, -2.9);
    for (let i = 0; i < 12; i++) {
      const x = -6.9 + i * 1.25, kind = (i * 5 + y * 2) % 3 | 0;
      if (kind === 0) { cyl(0.34, 0.34, 0.8, "#8ab8d3", frame, x, y + 0.5, -2.9, 12); cyl(0.38, 0.38, 0.16, "#78a7c4", frame, x, y + 0.96, -2.9, 12); }
      else if (kind === 1) box(0.72, 1.05, 0.5, "#8ab8d3", frame, x, y + 0.62, -2.9);
      else { box(0.8, 0.62, 0.5, "#92bfd8", frame, x, y + 0.41, -2.9); box(0.6, 0.42, 0.46, "#86b4cf", frame, x + 0.04, y + 0.93, -2.9); }
    }
  }

  // ---------- 遮陽棚 ----------
  const N = 12, sw = (W + 2.2) / N, z0 = -0.8, z1 = 4.75, y0 = 12.5, y1 = EAVE;
  const slope = plate((s) => { s.moveTo(z0, y0); s.quadraticCurveTo((z0 + z1) / 2, (y0 + y1) / 2 - 0.22, z1, y1); s.lineTo(z1, y1 + 0.22); s.quadraticCurveTo((z0 + z1) / 2, (y0 + y1) / 2, z0, y0 + 0.24); s.closePath(); }, sw).rotateY(-Math.PI / 2).translate(sw / 2, 0, 0);
  const flap = plate((s) => { const r = sw / 2; s.moveTo(-r, 0.2); s.lineTo(r, 0.2); s.lineTo(r, -0.3); s.bezierCurveTo(r, -1, -r, -1, -r, -0.3); s.closePath(); }, 0.18);
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * sw, mat = m(i % 2 ? CREAM : awning);
    mesh(slope, mat, upper, x); mesh(flap, mat, upper, x, y1, z1 - 0.1);
  }
  box(W + 2.2, 0.34, 0.34, TIMBER, upper, 0, y1 - 0.05, z1 - 0.62);

  // ---------- 屋頂：一片一片的瓦 ----------
  const ridge = 15.4, lip = 12.3, zr = -2.3, half = 3.6, len = Math.hypot(ridge - lip, half), lean = Math.atan2(ridge - lip, half);
  for (const s of [-1, 1]) {
    const side = new THREE.Group(); side.position.set(0, ridge, zr); side.rotation.y = s > 0 ? 0 : Math.PI; upper.add(side);
    const plane = new THREE.Group(); plane.rotation.x = lean; side.add(plane);
    mesh(new THREE.BoxGeometry(W + 1.4, 0.24, len), tile, plane, 0, -0.14, len / 2);
    const R = 4, cols = 13, tw = (W + 1.6) / cols, tl = len / R;
    const shingle = plate((q) => { const r = tw / 2 - 0.04; q.moveTo(-r, 0); q.lineTo(r, 0); q.lineTo(r, -tl * 0.8); q.bezierCurveTo(r, -tl * 1.25, -r, -tl * 1.25, -r, -tl * 0.8); q.closePath(); }, 0.2, 5).rotateX(-Math.PI / 2);
    // 單數排錯開半片，頭尾補半片
    for (let r = 0; r < R; r++) for (let c = 0; c < cols + (r % 2); c++) {
      const end = r % 2 && (c === 0 ? 1 : c === cols ? -1 : 0);
      const o = mesh(shingle, (r * 7 + c * 5) % 6 === 0 ? tileLight : tile, plane, (c - (cols - 1 + (r % 2)) / 2) * tw + (end || 0) * tw / 4, 0.02, r * tl);
      o.rotation.x = 0.07; if (end) o.scale.x = 0.5;
    }
  }
  cyl(0.34, 0.34, W + 1.9, TIMBER, upper, 0, ridge + 0.1, zr, 10).rotation.z = Math.PI / 2;
  const gable = plate((s) => { const e = half - 0.5; s.moveTo(-e, lip - 1.4); s.lineTo(e, lip - 1.4); s.lineTo(e, lip); s.lineTo(0, ridge - 0.5); s.lineTo(-e, lip); s.closePath(); }, 0.6).rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) {
    mesh(gable, brick, upper, s * (W / 2 - 0.1) + 0.3, 0, zr);
    const hole = cyl(0.62, 0.62, 0.7, "#4a3028", upper, s * (W / 2 - 0.1), 13.4, zr, 16); hole.rotation.z = Math.PI / 2;
    // 屋脊兩頭的旗子
    cyl(0.1, 0.12, 2.6, IRON, upper, s * 8.6, ridge + 1.3, zr, 8); mesh(new THREE.IcosahedronGeometry(0.26, 1), m(GOLD), upper, s * 8.6, ridge + 2.7, zr);
    const cloth = new THREE.Group(); cloth.position.set(s * 8.6, ridge + 2.35, zr); upper.add(cloth); flags.push(cloth);
    mesh(plate((q) => { q.moveTo(0, 0); q.bezierCurveTo(0.7, 0.25, 1.3, -0.2, 2.2, 0.05); q.lineTo(2.05, -1.1); q.bezierCurveTo(1.2, -1.3, 0.7, -0.9, 0, -1.15); q.closePath(); }, 0.1, 5), m(flag), cloth);
  }
  // 店招：木圓牌上一顆蘋果
  const sign = new THREE.Group(); sign.position.set(0, 13.7, 2.1); sign.rotation.x = -0.08; upper.add(sign);
  const disc = (r, d, c, z) => { const o = cyl(r, r, d, c, sign, 0, 0, z, 28); o.rotation.x = Math.PI / 2; return o; };
  disc(2.1, 0.44, WOOD, 0); disc(1.78, 0.2, CREAM, 0.2);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.72, 20, 14).scale(1, 1.12, 0.42), m(RED), sign, s * 0.38, -0.2, 0.34);
  const stem = cyl(0.08, 0.1, 0.62, TIMBER, sign, 0.05, 0.78, 0.4, 8); stem.rotation.z = -0.2;
  const leaf = mesh(new THREE.SphereGeometry(0.4, 14, 10).scale(1.15, 0.5, 0.4), m(LEAF), sign, 0.52, 0.92, 0.4); leaf.rotation.z = 0.45;
  for (const s of [-1, 1]) box(0.26, 2.2, 0.26, TIMBER, sign, s * 1.3, -1.7, -0.3);
  // 棚子在頭上，投影會讓底下的商品全暗掉
  upper.traverse((o) => { o.castShadow = false; });

  // ---------- 門口的貨 ----------
  crate(K, root, [-6.7, 0.3, 7.6], 0.16, [2.9, 1.5, 2], rows(K, RED, 0.44, 3, 2));
  crate(K, root, [-3.4, 0.3, 7.9], -0.1, [2.7, 1.3, 1.9], rows(K, GOLD, 0.42, 3, 2));
  crate(K, root, [6.6, 0.3, 7.7], -0.2, [2.9, 1.5, 2], rows(K, LEAF, 0.6, 2, 1));
  barrel(K, root, [11, 0.3, 5.2], 1.12, heap(K, RED, 0.36, 5, 0.42));
  barrel(K, root, [11.3, 0.3, 2.3], 1.2, heap(K, GOLD, 0.36, 5, 0.42));
  crate(K, root, [11.1, 0.3, -0.9], 0.1, [2.8, 1.9, 2.4]); crate(K, root, [11, 2.2, -0.9], -0.25, [2.2, 1.5, 1.9], rows(K, "#ee8b3c", 0.4, 2, 2));
  cart(K, root, [14.6, 0, 5.4], -0.5);
  for (const x of [-10.6, -10.4]) if (x === -10.6) barrel(K, root, [x, 0.3, -1.6], 1.25); else crate(K, root, [x, 0.3, 0.9], 0.2, [2.4, 1.6, 2]);

  K.bake(root, [frame, upper]); K.bake(frame, []); for (const f of flags) K.bake(f, []); K.bake(upper, flags);
  return {
    root, frame, upper, flags,
    raise(k) { upper.position.y = LIFT * k; frame.scale.y = 1 + (LIFT * k) / EAVE; },
  };
}

/** 推車：兩個輻條輪子，載著南瓜 */
function cart(K, parent, [x, y, z], turn) {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = turn; parent.add(o);
  K.box(4.2, 0.24, 2.4, TIMBER, o, 0, 1.7, 0);
  for (const s of [-1, 1]) {
    for (const h of [2.02, 2.52]) K.box(4.3, 0.38, 0.16, PLANK, o, 0, h, s * 1.2);
    K.box(3, 0.2, 0.2, WOOD, o, -3.2, 1.75, s * 0.8);
    const wheel = new THREE.Group(); wheel.position.set(0.5, 1.25, s * 1.5); o.add(wheel);
    K.mesh(new THREE.TorusGeometry(1.1, 0.14, 8, 22), K.m(IRON), wheel);
    for (let i = 0; i < 4; i++) K.box(2.1, 0.15, 0.14, WOOD, wheel, 0, 0, 0).rotation.z = (i * Math.PI) / 4;
    K.cyl(0.24, 0.24, 0.34, GOLD, wheel, 0, 0, 0, 12).rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1]) for (const h of [2.02, 2.52]) K.box(0.16, 0.38, 2.4, PLANK, o, s * 2.1, h, 0);
  K.box(0.2, 1.7, 0.2, TIMBER, o, -1.8, 0.85, 0);
  const pumpkin = (px, pz, r) => {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; K.mesh(new THREE.SphereGeometry(r * 0.62, 12, 9).scale(0.85, 1, 0.85), K.m("#ee8b3c"), o, px + Math.cos(a) * r * 0.48, 1.85 + r * 0.7, pz + Math.sin(a) * r * 0.48); }
    K.cyl(0.08, 0.12, 0.4, LEAF, o, px, 1.85 + r * 1.42, pz, 7);
  };
  pumpkin(-1.1, 0, 1); pumpkin(0.6, -0.35, 1.15); pumpkin(1.4, 0.6, 0.72);
}
