// 吃的、喝的
import * as THREE from "three";
import { C, disc, parts, rounded } from "./products-parts";

/** 沿著圓弧掃出來的一段麵皮，兩端封口。radius(k) 是走到 k 成時多粗，skew 讓接縫斜斜的 */
function roll(R, a0, a1, radius, skew, na = 8, np = 26) {
  const pos = [], idx = [], flip = a1 > a0;
  const ring = (a, r) => { for (let j = 0; j <= np; j++) { const p = (j / np) * Math.PI * 2, c = Math.cos(p) * r, b = a + skew * Math.cos(p + 0.8); pos.push(Math.sin(b) * (R + c), Math.cos(b) * (R + c), Math.sin(p) * r * 0.95); } };
  const join = (i) => { for (let j = 0; j < np; j++) { const a = i * (np + 1) + j, b = a + np + 1; idx.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); } };
  for (let i = 0; i <= na; i++) { ring(a0 + ((a1 - a0) * i) / na, radius(i / na)); if (i) join(i - 1); }
  // 封口另外開一圈點，邊才是硬的
  const rings = na + 1;
  ring(a1, radius(1)); ring(a1, 0.001); join(rings);
  ring(a0, 0.001); ring(a0, radius(0)); join(rings + 2);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

/** 一片洋芋片：微微捲起來的橢圓，bend 是貼在袋子上時壓平一點 */
function chip({ put, tube }, p, r, flat) {
  const n = 10, pos = [], idx = [], y = (u, w) => 0.34 * (1 - flat) * (u * u - 0.6 * w * w) * r;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= n * 2; j++) { const a = (j / (n * 2)) * Math.PI * 2, u = (Math.cos(a) * i) / 4, w = (Math.sin(a) * i) / 4; pos.push(u * r * 1.2, w * r * 0.92, y(u, w) + side * 0.03 * (1 - (i / 4) ** 6)); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < n * 2; j++) { const a = base + i * (n * 2 + 1) + j, b = a + n * 2 + 1; idx.push(...(side > 0 ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1])); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  put(geo, C.yellow, 0, 0, 0, p);
  for (const w of [-0.4, 0, 0.4]) tube([-0.6, -0.2, 0.2, 0.6].map((u, i) => [u * r * 1.2, (w + (i % 2 ? 0.07 : -0.07)) * r * 0.92, y(u, w) + 0.036]), 0.016, "#d08f22", p, { seg: 10, side: 4, caps: false });
}

export const FOOD = {
  croissant(K, g) {
    const { put, group } = parts(K, g), arch = group(0, 0, 0);
    // 一層一層捲起來的麵皮：中間那層最胖蓋在最外面，往兩端一階一階變細；深淺相間才看得出層次
    const R = 0.82, layers = [[-0.3, 0.3, 0.62], [0.24, 0.66, 0.56], [0.6, 0.98, 0.475], [0.92, 1.28, 0.38], [1.2, 1.72, 0.29]];
    layers.forEach(([a0, a1, r], i) => {
      for (const side of i ? [1, -1] : [1]) {
        const tip = i === 4 ? 0.12 : 0.86, end = (k) => (i ? 1 - (1 - tip) * k ** 2.2 : 1 - 0.14 * Math.abs(k * 2 - 1) ** 3);
        put(roll(R, a0 * side, a1 * side, (k) => r * end(k), i ? 0.07 * side : 0), i % 2 ? "#d5862f" : "#eead55", 0, 0, 0, arch);
      }
    });
    arch.position.y = 0.32; arch.rotation.x = -0.16;
  },
  lemon(K, g) {
    const { turned, group, plate, put } = parts(K, g);
    const whole = group(-0.22, 0.86, -0.3); whole.rotation.z = -Math.PI / 2 + 0.32; whole.rotation.x = 0.1;
    turned([[0, -1.2], [0.13, -1.17], [0.19, -1.04], [0.42, -0.86], [0.76, -0.4], [0.84, 0], [0.76, 0.4], [0.42, 0.84], [0.22, 1.0], [0, 1.04]], "#f7c62f", whole, { n: 26 });
    const leaf = plate((s) => { s.moveTo(0, 0); s.quadraticCurveTo(0.2, 0.34, 0.68, 0.3); s.quadraticCurveTo(0.54, -0.1, 0, 0); }, 0.07, C.leaf, -1.02, 1.36, -0.32, g, { bevel: 0.02 }); leaf.rotation.set(0.2, 0.3, 0.25);
    // 切開的半顆，切面朝前
    const half = group(0.66, 0.6, 0.46); half.rotation.set(-0.22, 0.12, 0);
    put(new THREE.SphereGeometry(0.62, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), "#f7c62f", 0, 0, 0, half);
    plate(disc(0.62), 0.05, "#f7c62f", 0, 0, 0, half, { seg: 24 }); plate(disc(0.54), 0.05, "#fff6d8", 0, 0, 0.025, half, { seg: 24 });
    for (let i = 0; i < 8; i++) { const w = plate((s) => { s.moveTo(0, 0.09); s.lineTo(0.15, 0.4); s.quadraticCurveTo(0, 0.52, -0.15, 0.4); s.lineTo(0, 0.09); }, 0.05, "#f7c62f", 0, 0, 0.05, half, { seg: 4 }); w.rotation.z = (i / 8) * Math.PI * 2; }
  },
  onion(K, g) {
    const { turned, group, tube, plate, put, pill } = parts(K, g);
    const line = [[0, 0.04], [0.42, 0.02], [0.86, 0.34], [0.98, 0.8], [0.84, 1.24], [0.44, 1.56], [0.17, 1.84], [0.12, 2.12], [0, 2.16]];
    const whole = group(-0.2, 0, -0.26); turned(line, "#c56a86", whole, { n: 24 });
    // 一條一條的紋路順著外皮走
    const curve = new THREE.SplineCurve(line.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(12).slice(2, 12);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; tube(curve.map((q) => [Math.sin(a) * (q.x + 0.004), q.y, Math.cos(a) * (q.x + 0.004)]), 0.022, "#9c4868", whole, { seg: 12, side: 4, caps: false }); }
    // 切開的半顆：一圈一圈
    const half = group(0.66, 0.62, 0.48); half.rotation.set(-0.2, 0.12, 0);
    put(new THREE.SphereGeometry(0.64, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), "#c56a86", 0, 0, 0, half);
    [[0.64, "#c56a86"], [0.57, "#fff3ea"], [0.45, "#e0a4b6"], [0.39, "#fff3ea"], [0.27, "#e0a4b6"], [0.21, "#fff3ea"], [0.1, "#e0a4b6"]].forEach(([r, c], i) => plate(disc(r), 0.04, c, 0, 0, i * 0.022, half, { seg: 20 }));
    for (const x of [-0.12, 0, 0.12]) pill(0.025, 0.08, "#c9a37a", x - 0.2, 0.0, -0.2, g, 6);
  },
  apple(K, g) {
    const { turned, tube, plate } = parts(K, g);
    turned([[0, 0.14], [0.3, 0.02], [0.62, 0.1], [0.98, 0.62], [1.1, 1.16], [0.96, 1.62], [0.62, 1.82], [0.3, 1.72], [0, 1.5]], C.red, g, { n: 30, seg: 40 });
    tube([[0, 1.5, 0], [0.03, 1.8, 0], [0.14, 2.14, 0.02]], 0.065, C.maroon, g, { seg: 10, side: 8 });
    const leaf = plate((s) => { s.moveTo(0, 0); s.bezierCurveTo(0.12, 0.42, 0.6, 0.5, 0.92, 0.34); s.bezierCurveTo(0.8, -0.04, 0.34, -0.18, 0, 0); }, 0.09, C.leaf, 0.08, 1.88, 0, g, { bevel: 0.025 }); leaf.rotation.set(-0.35, 0, 0.12);
  },
  coffee(K, g) {
    const { lathe, wrap, cyl, group, ball, tube } = parts(K, g);
    lathe([[0, 0], [0.56, 0], [0.56, 0.04], [0.8, 1.66]], C.cream, g, 40);
    wrap(0.67, 0.785, 0.78, 0.98, C.wood, { seg: 40 }); cyl(0.655, 0.655, 0.02, C.wood, 0, 0.6, 0);
    lathe([[0.79, 1.62], [0.88, 1.64], [0.88, 1.78], [0.82, 1.8]], C.maroon, g, 40); lathe([[0.8, 1.79], [0.72, 2.02]], C.maroon, g, 40); lathe([[0.72, 2.02], [0.64, 2.04], [0.62, 1.98], [0, 1.98]], C.maroon, g, 40);
    cyl(0.09, 0.09, 0.03, C.dark, 0, 1.985, 0.42, g, 16);
    // 杯套上一顆咖啡豆
    const bean = group(0, 0.98, 0.74); bean.rotation.set(-0.14, 0, -0.5);
    ball(0.27, C.cream, 0, 0, 0, [0.78, 1.08, 0.3], bean, 20); tube([[0.02, 0.26, 0.06], [0.05, 0.1, 0.085], [-0.05, -0.1, 0.085], [-0.02, -0.26, 0.06]], 0.028, C.maroon, bean, { seg: 12, side: 6 });
  },
  chips(K, g) {
    const { put, plate, group } = parts(K, g), W = 1.5, H = 2.06, D = 0.46;
    // 充了氣的袋子：中間鼓、四邊收
    const n = 14, bag = (dir) => {
      const pos = [], idx = [];
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = (i / n) * 2 - 1, w = (j / n) * 2 - 1, pinch = 1 - 0.07 * (1 - w * w); pos.push((u * W * pinch) / 2, H / 2 + (w * (H - 0.3)) / 2, dir * D * Math.sqrt((1 - u ** 4) * (1 - w ** 4))); }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(...(dir > 0 ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1])); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    };
    put(bag(1), C.leaf); put(bag(-1), C.leaf);
    // 上下壓平的封口，邊緣是鋸齒
    for (const top of [0, 1]) {
      const o = plate((s) => { const y = 0.2; s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, y); for (let i = 0; i < 12; i++) { const x = W / 2 - (i * W) / 12; s.lineTo(x - W / 24, y + 0.07); s.lineTo(x - W / 12, y); } }, 0.08, C.yellow, 0, top ? H - 0.2 : 0.2, top ? -0.04 : 0.04);
      if (!top) o.rotation.x = Math.PI;
    }
    plate(disc(0.52), 0.08, C.cream, 0, 1.12, D - 0.05, g, { seg: 24 });
    chip(parts(K, g), group(0, 1.12, D + 0.1), 0.36, 0.3);
    const a = group(0.62, 0.36, 0.74); a.rotation.set(-0.3, 0, 0.5); chip(parts(K, g), a, 0.38, 0);
    const b = group(0.18, 0.26, 0.92); b.rotation.set(-1.0, 0, -0.3); chip(parts(K, g), b, 0.34, 0);
  },
  bottle(K, g) {
    const { lathe, wrap, cyl, plate, put } = parts(K, g), water = "#7cc0de", air = "#b9e0ec";
    lathe([[0, 0.05], [0.42, 0], [0.54, 0.08], [0.55, 0.42], [0.49, 0.48], [0.55, 0.54], [0.55, 1.46]], water, g, 36);
    lathe([[0.55, 1.45], [0.52, 1.6], [0.36, 1.84], [0.24, 1.96], [0.24, 2.06]], air, g, 36);
    cyl(0.29, 0.29, 0.07, C.cream, 0, 2.05, 0); cyl(0.29, 0.31, 0.26, C.blue, 0, 2.21, 0);
    wrap(0.585, 0.585, 0.66, 0.98, C.blue, { seg: 36 }); for (const y of [0.65, 1.31]) put(new THREE.TorusGeometry(0.565, 0.035, 6, 36).rotateX(Math.PI / 2), C.cream, 0, y, 0);
    // 標籤上的雪山
    plate((s) => { s.moveTo(-0.4, 0); s.lineTo(-0.1, 0.4); s.lineTo(0.02, 0.24); s.lineTo(0.14, 0.36); s.lineTo(0.4, 0); }, 0.2, C.cream, 0, 0.78, 0.43, g);
  },
  hamburger(K, g) {
    const { lathe, turned, cyl, plate, put, ball, rbox } = parts(K, g), bun = "#e39a45";
    turned([[0, 0], [0.8, 0], [1.03, 0.12], [1.06, 0.3], [0.98, 0.4], [0, 0.4]], bun, g, { n: 14, seg: 36 });
    // 生菜：邊緣一波一波，比麵包大一圈
    const leaf = (r, y, amp, waves, color) => {
      const n = 72, pos = [0, y, 0], idx = [];
      for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, w = Math.sin(a * waves), R = k ? r + 0.05 * w : r * 0.8; pos.push(Math.sin(a) * R, y + (k ? amp * w - 0.06 : 0.02), Math.cos(a) * R); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + j, 1 + j, 1 + n + i, 1 + n + j); }
      const lower = idx.length; for (let i = 0; i < lower; i += 3) idx.push(idx[i], idx[i + 2], idx[i + 1]);
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); const flat = geo.toNonIndexed(); flat.computeVertexNormals(); return put(flat, color);
    };
    turned([[0, 0.4], [0.95, 0.4], [1.08, 0.5], [1.08, 0.64], [0.95, 0.74], [0, 0.74]], C.maroon, g, { n: 14, seg: 36 });
    const cheese = rbox(1.62, 0.07, 1.62, 0.03, C.yellow, 0, 0.77, 0); cheese.rotation.y = Math.PI / 4;
    for (let i = 0; i < 4; i++) { const c = plate((s) => { s.moveTo(-0.34, 0); s.lineTo(0.34, 0); s.quadraticCurveTo(0.06, -0.06, 0, -0.26); s.quadraticCurveTo(-0.06, -0.06, -0.34, 0); }, 0.06, C.yellow, 0, 0, 0); const a = (i * Math.PI) / 2; c.position.set(Math.sin(a) * 1.09, 0.8, Math.cos(a) * 1.09); c.rotation.y = a; }
    cyl(0.98, 0.98, 0.16, C.red, 0, 0.9, 0, g, 40);
    leaf(1.17, 1.05, 0.055, 9, C.green);
    lathe([[0, 1.06], [1.0, 1.06], [1.05, 1.1]], bun, g, 40); turned([[1.05, 1.1], [1.06, 1.24], [0.94, 1.58], [0.62, 1.86], [0.3, 1.97], [0, 2.0]], bun, g, { n: 14, seg: 36 });
    for (const [a, k] of [[0, 0.2], [0.5, 0.62], [-0.6, 0.6], [1.5, 0.5], [2.4, 0.6], [3.4, 0.5], [4.4, 0.62], [0.05, 0.86], [1.05, 0.84], [-0.95, 0.86], [2.0, 0.85], [5.0, 0.2]]) { const r = k * 0.98, y = 2.0 - 0.58 * k ** 2.6; const o = ball(0.085, C.cream, Math.sin(a) * r, y, Math.cos(a) * r, [0.6, 0.45, 1], g, 8); o.rotation.order = "YXZ"; o.rotation.set(k * 0.85, a, 0); }
  },
  cola(K, g) {
    const { lathe, wrap, dot, tube, put } = parts(K, g), R = 0.66;
    lathe([[0, 0.05], [0.5, 0], [0.54, 0.02], [R, 0.16]], C.silver, g, 40); lathe([[R, 0.15], [R, 1.62]], C.maroon, g, 40); lathe([[R, 1.61], [0.56, 1.82]], C.maroon, g, 40);
    lathe([[0.55, 1.8], [0.6, 1.84], [0.6, 1.9], [0.55, 1.92], [0.52, 1.85], [0, 1.85]], C.silver, g, 40);
    wrap(R + 0.022, R + 0.022, 0.36, 0.38, C.yellow, { seg: 40 });
    // 氣泡一路往上冒，越上面越小。別排成一大配四小，那會變成腳印
    for (const [a, y, r] of [[-0.62, 0.78, 0.13], [-0.12, 0.74, 0.17], [0.42, 0.86, 0.12], [-0.38, 1.04, 0.15], [0.16, 1.12, 0.12], [0.62, 1.2, 0.09], [-0.16, 1.32, 0.09], [-0.62, 1.34, 0.07], [0.3, 1.42, 0.075], [0.04, 1.52, 0.05], [0.95, 0.82, 0.1], [-1.05, 1.06, 0.1]]) dot(r, C.cream, a, R - 0.02, y, 0.09);
    const pull = put(new THREE.TorusGeometry(0.13, 0.04, 6, 18).rotateX(Math.PI / 2), C.navy, 0, 1.89, 0.1); pull.scale.set(0.85, 1, 1.2);
    tube([[-0.1, 1.5, -0.18], [-0.02, 2.12, -0.18], [0.03, 2.28, -0.18], [0.16, 2.34, -0.17], [0.56, 2.38, -0.14]], 0.075, C.yellow, g, { seg: 20, side: 10 });
  },
  noodles(K, g) {
    const { lathe, wrap, put, tube, group, cyl, ball, plate } = parts(K, g), H = 1.3, r = (y) => 0.68 + (0.3 * y) / H;
    lathe([[0, 0], [0.68, 0], [0.98, H]], C.red, g, 44); wrap(r(0.36) + 0.022, r(0.96) + 0.022, 0.6, 0.66, C.cream, { seg: 44 });
    put(new THREE.TorusGeometry(0.98, 0.055, 8, 44).rotateX(Math.PI / 2), C.cream, 0, H, 0);
    // 杯身上三條麵的波浪
    for (const y0 of [0.5, 0.66, 0.82]) tube(Array.from({ length: 19 }, (_, i) => { const a = -0.95 + (i / 18) * 1.9, y = y0 + Math.sin(i * 1.4) * 0.045, q = r(y) + 0.03; return [Math.sin(a) * q, y, Math.cos(a) * q]; }), 0.034, C.yellow, g, { seg: 40, side: 5, caps: false });
    // 杯口：湯、捲捲的麵、半顆蛋、蔥花
    cyl(0.95, 0.95, 0.04, C.orange, 0, H - 0.07, 0, g, 40);
    for (let i = 0; i < 5; i++) { const z = 0.62 - i * 0.3, w = Math.sqrt(0.78 - z * z); tube(Array.from({ length: 15 }, (_, k) => [-w + (k / 14) * w * 2, H - 0.01 + Math.sin(k * 1.9 + i) * 0.035, z + Math.cos(k * 1.9 + i) * 0.1]), 0.06, "#f7cf62", g, { seg: 30, side: 5, caps: false }); }
    const egg = group(0.42, H + 0.08, 0.34); egg.rotation.set(0.35, 0, -0.1); ball(0.29, "#fffaf0", 0, 0, 0, [1, 0.4, 0.82], egg, 18); ball(0.15, C.yellow, 0, 0.075, 0, [1, 0.5, 1], egg, 14);
    for (const [x, z] of [[-0.5, 0.46], [-0.16, 0.6], [-0.36, 0.14], [0.06, 0.2]]) cyl(0.07, 0.07, 0.07, C.green, x, H + 0.08, z, g, 10);
    // 撕開一半的蓋子往後掀
    const lid = group(0, H + 0.04, -0.5); lid.rotation.x = -0.95; plate((s) => { s.moveTo(-0.86, 0); s.bezierCurveTo(-0.95, 0.9, -0.5, 1.12, 0, 1.12); s.bezierCurveTo(0.5, 1.12, 0.95, 0.9, 0.86, 0); }, 0.05, C.red, 0, 0, 0.0, lid).rotation.x = 0.35; 
    // 筷子
    for (const x of [-0.62, -0.46]) { const c = cyl(0.045, 0.035, 1.7, C.wood, x, H + 0.52, 0.02, g, 8); c.rotation.set(-0.38, 0, 0.42); }
  },
  fries(K, g) {
    const { put, plate, group } = parts(K, g);
    const wall = (dip, z, color, h) => { const o = plate((s) => { s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.lineTo(0.92, h); s.quadraticCurveTo(0, h - dip, -0.92, h); }, 0.08, color, 0, 0, z, g, { bevel: 0.02, seg: 12 }); return o; };
    // 紙盒：前片中間凹下去，兩側往上收
    wall(-0.42, -0.44, C.blue, 1.2); wall(0.62, 0.36, C.blue, 1.28);
    for (const s of [-1, 1]) { const pos = [[0.62, 0], [0.92, 1.28]]; const geo = new THREE.BufferGeometry(); const [a, b] = pos, v = [[a[0] * s, 0, -0.42], [a[0] * s, 0, 0.42], [b[0] * s, 1.24, 0.42], [b[0] * s, 1.18, -0.42]]; geo.setAttribute("position", new THREE.Float32BufferAttribute((s > 0 ? [0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 2, 3] : [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]).flatMap((i) => v[i]), 3)); geo.computeVertexNormals(); put(geo, C.blue); }
    put(new THREE.BoxGeometry(1.24, 0.06, 0.84), C.blue, 0, 0.03, 0);
    plate(disc(0.27), 0.05, C.cream, 0, 0.42, 0.43, g, { seg: 20 });
    // 薯條：三排，高高低低往外張
    const tones = [C.yellow, "#f9cd62"];
    const row = (n, z, base, seed) => { for (let i = 0; i < n; i++) { const k = (i / (n - 1)) * 2 - 1, long = base + [0.16, 0.42, 0, 0.3, 0.08, 0.46, 0.2][(i * 3 + seed) % 7]; const o = group(k * 0.5, 0.3, z); o.rotation.set([0.03, -0.05, 0.06][(i + seed) % 3], [0.1, -0.2, 0.3][(i * 2 + seed) % 3], -k * 0.21); put(new THREE.BoxGeometry(0.19, long, 0.19), tones[(i + seed) % 2], 0, long / 2, 0, o); } };
    row(6, -0.22, 1.62, 0); row(6, 0.0, 1.38, 3); row(5, 0.2, 1.06, 5);
  },
  "milk-tea"(K, g) {
    const { lathe, cyl, dot, plate, group } = parts(K, g), H = 1.72, r = (y) => 0.56 + (0.2 * y) / H;
    lathe([[0, 0], [0.54, 0], [0.56, 0.03], [r(1.42), 1.42]], "#d9a06c", g, 40); lathe([[r(1.42), 1.42], [r(H), H]], "#f3dcb8", g, 40);
    // 沉在杯底的珍珠，貼著杯壁
    for (let row = 0; row < 3; row++) for (let i = 0; i < 12; i++) { if (row === 2 && i % 4 === 1) continue; const y = 0.17 + row * 0.235; dot(0.118, C.dark, ((i + row / 2) / 12) * Math.PI * 2, r(y) - 0.01, y, 0.09); }
    lathe([[r(H), H - 0.03], [0.84, H], [0.84, H + 0.09], [0.78, H + 0.11], [0, H + 0.11]], C.red, g, 40);
    const leaf = group(0, 1.06, r(1.06) - 0.03); leaf.rotation.x = 0.1; plate(disc(0.3), 0.07, C.cream, 0, 0, 0, leaf, { seg: 20 });
    plate((s) => { s.moveTo(-0.17, -0.15); s.bezierCurveTo(-0.2, 0.12, 0.02, 0.2, 0.18, 0.17); s.bezierCurveTo(0.2, -0.04, 0.06, -0.2, -0.17, -0.15); }, 0.06, C.leaf, 0, 0, 0.05, leaf);
    const straw = cyl(0.115, 0.115, 0.95, C.yellow, 0.18, H + 0.36, 0, g, 18); straw.rotation.z = -0.16; const tip = cyl(0.085, 0.085, 0.02, C.dark, 0.257, H + 0.832, 0, g, 16); tip.rotation.z = -0.16;
  },
  "ice-cream"(K, g) {
    const { lathe, turned, put, group } = parts(K, g), cone = "#e2a45a", line = "#c07f3c";
    // 平底甜筒：下半截細、上半截一圈寬邊
    lathe([[0, 0], [0.36, 0], [0.46, 0.74]], cone, g, 32); lathe([[0.46, 0.73], [0.64, 0.8]], cone, g, 32); lathe([[0.64, 0.8], [0.7, 1.1], [0.62, 1.1], [0, 1.04]], cone, g, 32);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, o = put(new THREE.BoxGeometry(0.045, 0.7, 0.045), line, Math.sin(a) * 0.412, 0.37, Math.cos(a) * 0.412); o.rotation.order = "YXZ"; o.rotation.set(0.135, a, 0); }
    put(new THREE.TorusGeometry(0.415, 0.028, 6, 32).rotateX(Math.PI / 2), line, 0, 0.37, 0); put(new THREE.TorusGeometry(0.7, 0.045, 6, 32).rotateX(Math.PI / 2), line, 0, 1.08, 0);
    // 霜淇淋一圈疊一圈，每圈歪向不同邊，最後彎一個小尖角
    const pink = [C.pink, { right: "#dd7f9d" }];
    [[0.7, 0.42, 1.02, 0.1, 0.2], [0.55, 0.38, 1.35, -0.13, 1.5], [0.38, 0.34, 1.65, 0.16, 2.6]].forEach(([R, h, y, lean, a]) => {
      const t = group(0, y, 0); t.rotation.set(0, a, lean);
      turned([[0, 0], [R * 0.72, 0.01], [R, h * 0.45], [R * 0.78, h * 0.92], [0, h * 1.05]], pink, t, { seg: 36, n: 14 });
    });
    const tip = turned([[0.2, 0], [0.2, 0.08], [0.1, 0.24], [0, 0.4]], pink, g, { seg: 18, n: 8 }); tip.position.set(0, 1.95, 0); tip.rotation.z = -0.22;
  },
  hotdog(K, g) {
    const { pill, tube, group, plate, rbox } = parts(K, g), t = group(0, 0, 0), bun = "#e8a552";
    // 紙托：前後兩片往外斜
    for (const s of [-1, 1]) { const w = plate(rounded(2.1, 0.5, 0.1), 0.06, C.red, 0, 0.27, s * 0.5 - 0.03, t); w.rotation.x = s * 0.28; for (const x of [-0.7, 0, 0.7]) { const c = plate(rounded(0.32, 0.5, 0.04), 0.03, C.cream, x, 0.27, s * 0.53 + (s > 0 ? 0.0 : -0.03), t); c.rotation.x = s * 0.28; } }
    rbox(2.1, 0.08, 0.86, 0.03, C.red, 0, 0.05, 0, t);
    for (const s of [-1, 1]) { const b = pill(0.37, 1.4, bun, 0, 0.55 + (s < 0 ? 0.1 : 0), s * 0.34, t, 18); b.rotation.z = Math.PI / 2; b.scale.z = 0.86; }
    // 香腸比麵包長，兩頭翹出來
    tube([[-1.04, 1.06, 0.02], [-0.6, 0.95, 0.02], [0, 0.91, 0.02], [0.6, 0.95, 0.02], [1.04, 1.06, 0.02]], 0.29, "#bf4a30", t, { seg: 20, side: 16 });
    // 芥末畫在香腸朝前上方的那一面
    tube(Array.from({ length: 23 }, (_, i) => { const x = -0.88 + (i / 22) * 1.76, a = 0.62 + [0, 0.46, 0, -0.46][i % 4]; return [x, 0.91 + 0.14 * x * x + Math.cos(a) * 0.3, 0.02 + Math.sin(a) * 0.3]; }), 0.055, C.yellow, t, { seg: 66, side: 6 });
    t.rotation.y = 0.32;
  },
  "candied-haws"(K, g) {
    const { ball, group, cyl, lathe, wrap } = parts(K, g);
    // 紙杯裡插兩串，往左右張開成 V 形；亮的那塊是外面的糖
    lathe([[0, 0], [0.4, 0], [0.52, 0.52]], C.cream, g, 28); wrap(0.47, 0.502, 0.14, 0.27, C.blue, { seg: 28 }); cyl(0.5, 0.5, 0.02, C.wood, 0, 0.49, 0, g, 28);
    for (const [lean, z, y0] of [[0.4, -0.08, 0.05], [-0.36, 0.08, 0.2]]) {
      const s = group(-lean * 0.35, 0.3, z); s.rotation.z = lean; cyl(0.04, 0.04, 2.34 - y0, C.wood, 0, 1.17 - y0 / 2, 0, s, 8);
      for (let i = 0; i < 4; i++) { const y = 0.72 + i * 0.4 - y0; ball(0.26, "#d8432f", 0, y, 0, [1, 0.88, 1], s, 18); ball(0.075, "#ffd9c7", -0.1, y + 0.08, 0.2, [1.2, 0.7, 0.5], s, 10); }
    }
  },
  pizza(K, g) {
    const { plate, group, cyl, ball, pill } = parts(K, g), t = group(0, 0.58, 0.12);
    // 尖端朝前朝下，整片斜靠在紙板座上
    const wedge = (w, top, tip) => (s) => { s.moveTo(-w, top); s.quadraticCurveTo(0, top + 0.18, w, top); s.quadraticCurveTo(w * 0.24, tip + 0.1, 0, tip); s.quadraticCurveTo(-w * 0.24, tip + 0.1, -w, top); };
    plate(wedge(1.02, 1.5, -0.5), 0.16, "#dc9a4e", 0, 0, 0, t, { bevel: 0.03 }); plate(wedge(0.93, 1.42, -0.4), 0.1, "#f8c64a", 0, 0, 0.13, t, { bevel: 0.03 });
    // 往下滴的起司
    for (const [x, y, l] of [[-0.42, 0.42, 0.2], [0.34, 0.24, 0.26]]) pill(0.075, l, "#f8c64a", x, y - l / 2, 0.16, t, 10);
    const crust = pill(0.2, 1.72, "#dc9a4e", 0, 1.56, 0.1, t, 16); crust.rotation.z = Math.PI / 2; crust.scale.y = 1;
    for (const [x, y, r] of [[-0.4, 1.08, 0.23], [0.36, 1.12, 0.21], [0.02, 0.58, 0.22], [0.02, -0.02, 0.12]]) { const p = cyl(r, r, 0.08, C.red, x, y, 0.25, t, 20); p.rotation.x = Math.PI / 2; }
    for (const [x, y, a] of [[-0.02, 1.02, 0.4], [-0.27, 0.62, -0.7], [0.3, 0.68, 1.2]]) { const o = ball(0.14, C.leaf, x, y, 0.25, [1, 0.5, 0.35], t, 12); o.rotation.z = a; }
    t.rotation.x = -0.5;
    // 靠著一塊楔形紙板，立在盤子上
    const wedgeBack = plate((s) => { s.moveTo(0, 0); s.lineTo(0.86, 0); s.lineTo(0.62, 0); s.lineTo(0, 1.12); }, 0.5, C.cream, 0.25, 0.1, -0.72); wedgeBack.rotation.y = -Math.PI / 2;
    cyl(1.0, 0.8, 0.12, C.blue, 0, 0.06, -0.1, g, 40); cyl(0.78, 0.78, 0.04, C.cream, 0, 0.12, -0.1, g, 36);
  },
};
