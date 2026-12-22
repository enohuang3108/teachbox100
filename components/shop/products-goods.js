// 用品、玩具、球
import * as THREE from "three";
import { C, disc, parts, patch, rounded } from "./products-parts";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const GOODS = {
  cleaner(K, g) {
    const { rbox, cyl, plate, group, put } = parts(K, g);
    rbox(1.35, 1.25, 0.86, 0.22, C.blue, 0, 0.625, 0);
    // 肩膀往瓶口收
    put(new THREE.CylinderGeometry(0.24, 0.56, 0.36, 32).scale(1, 1, 0.72), C.blue, 0, 1.36, 0);
    cyl(0.25, 0.25, 0.18, C.cream, 0, 1.6, 0);
    const head = group(0, 1.95, 0);
    rbox(1.0, 0.42, 0.42, 0.13, C.red, -0.12, 0, 0, head);
    rbox(0.42, 0.24, 0.32, 0.08, C.red, 0.46, -0.06, 0, head);
    put(new THREE.CylinderGeometry(0.1, 0.15, 0.24, 20).rotateZ(Math.PI / 2), C.yellow, -0.73, 0.03, 0, head);
    // 扳機往前勾
    plate((s) => { s.moveTo(-0.1, 0); s.lineTo(0.14, 0); s.quadraticCurveTo(0.1, -0.3, -0.12, -0.56); s.quadraticCurveTo(-0.28, -0.6, -0.26, -0.48); s.quadraticCurveTo(-0.1, -0.24, -0.1, 0); }, 0.2, C.yellow, -0.3, -0.14, -0.1, head, { bevel: 0.03 });
    // 標籤：三個泡泡
    plate(rounded(0.98, 0.82, 0.16), 0.05, C.cream, 0, 0.6, 0.41);
    for (const [x, y, r, c] of [[-0.14, 0.52, 0.22, C.blue], [0.2, 0.7, 0.14, C.yellow], [0.17, 0.4, 0.09, C.red]]) plate(disc(r), 0.05, c, x, y, 0.44, g, { seg: 24 });
  },
  volleyball(K, g) {
    const { put, ball, group } = parts(K, g), R = 1.12, b = group(0, R, 0);
    ball(R * 0.95, C.navy, 0, 0, 0, undefined, b, 32);
    // 六面、每面三條，相鄰兩面的方向錯開
    const faces = [[V(1, 0, 0), V(0, 1, 0)], [V(-1, 0, 0), V(0, 1, 0)], [V(0, 1, 0), V(0, 0, 1)], [V(0, -1, 0), V(0, 0, 1)], [V(0, 0, 1), V(1, 0, 0)], [V(0, 0, -1), V(1, 0, 0)]];
    for (const [n, a] of faces) {
      const c = n.clone().cross(a);
      [C.blue, C.cream, C.yellow].forEach((color, i) => {
        const at = (u, w) => { const p = -1 + (i + 0.04 + u * 0.92) * (2 / 3), q = -0.975 + w * 1.95; return n.clone().addScaledVector(c, Math.tan(p * 0.785)).addScaledVector(a, Math.tan(q * 0.785)); };
        put(patch((u, w) => at(1 - u, w), R, 5, 12), color, 0, 0, 0, b);
      });
    }
    b.rotation.set(0.35, 0.5, 0.25);
  },
  baseball(K, g) {
    const { ball, group, tube, put } = parts(K, g), R = 1.1, b = group(0, R, 0);
    ball(R, C.cream, 0, 0, 0, undefined, b, 40);
    // 一條繞球兩圈的縫線，兩側斜斜的針腳
    const seam = (t) => { const A = Math.PI / 2 - (Math.PI / 2 - 0.44) * Math.cos(t), B = t / 2 + 0.44 * Math.sin(2 * t); return V(Math.sin(A) * Math.cos(B), Math.sin(A) * Math.sin(B), Math.cos(A)); };
    const N = 48, at = (i) => seam((i / N) * Math.PI * 4);
    tube(Array.from({ length: N }, (_, i) => at(i).multiplyScalar(R + 0.005).toArray()), 0.032, C.red, b, { seg: 96, side: 5, closed: true });
    for (let i = 0; i < N; i++) {
      const n = at(i), along = at(i + 0.5).sub(at(i - 0.5)).normalize(), across = along.clone().cross(n);
      for (const s of [-1, 1]) {
        const dir = across.clone().multiplyScalar(s).addScaledVector(along, 0.75).normalize();
        const o = put(new THREE.BoxGeometry(0.05, 0.2, 0.05), C.red, 0, 0, 0, b);
        o.position.copy(n).multiplyScalar(R + 0.004).addScaledVector(across, s * 0.09).addScaledVector(along, 0.05);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      }
    }
    b.rotation.set(0.5, -0.35, 0.5);
  },
  gamepad(K, g) {
    const { plate, group, rbox, cyl, ball } = parts(K, g), t = group(0, 0, 0);
    plate((s) => {
      s.moveTo(-0.62, 0.72); s.lineTo(0.62, 0.72); s.bezierCurveTo(1.05, 0.76, 1.12, 0.3, 1.2, -0.38); s.bezierCurveTo(1.24, -0.86, 0.86, -0.92, 0.66, -0.58);
      s.quadraticCurveTo(0.5, -0.3, 0.32, -0.3); s.lineTo(-0.32, -0.3); s.quadraticCurveTo(-0.5, -0.3, -0.66, -0.58);
      s.bezierCurveTo(-0.86, -0.92, -1.24, -0.86, -1.2, -0.38); s.bezierCurveTo(-1.12, 0.3, -1.05, 0.76, -0.62, 0.72);
    }, 0.62, C.navy, 0, 0, -0.31, t, { bevel: 0.12, seg: 10 });
    for (const s of [-1, 1]) rbox(0.52, 0.2, 0.34, 0.08, C.red, s * 0.62, 0.74, -0.06, t);
    const face = 0.31, button = (r, color, x, y) => { const o = cyl(r, r, 0.14, color, x, y, face + 0.05, t, 24); o.rotation.x = Math.PI / 2; };
    rbox(0.5, 0.17, 0.12, 0.05, C.cream, -0.64, 0.3, face + 0.04, t); rbox(0.17, 0.5, 0.12, 0.05, C.cream, -0.64, 0.3, face + 0.045, t);
    for (const [x, y, c] of [[0.64, 0.5, C.yellow], [0.64, 0.1, C.green], [0.44, 0.3, C.blue], [0.84, 0.3, C.red]]) button(0.115, c, x, y);
    for (const x of [-0.3, 0.3]) { button(0.2, C.dark, x, -0.06); ball(0.17, C.silver, x, -0.06, face + 0.14, [1, 1, 0.5], t, 18); }
    for (const x of [-0.1, 0.1]) button(0.05, C.cream, x, 0.42);
    t.rotation.x = -0.3;
  },
  gloves(K, g) {
    const { pill, rbox, group, cyl } = parts(K, g);
    const glove = (x, z, tilt, flip) => {
      // flip 只換拇指與手指的左右；整隻乘 -1 面會翻過來
      const h = group(x, 0, z); h.rotation.z = tilt; h.scale.setScalar(1.14);
      rbox(0.98, 0.42, 0.44, 0.12, C.leaf, 0, 0.22, 0, h); rbox(0.86, 0.12, 0.4, 0.05, C.cream, 0, 0.46, 0, h);
      rbox(0.92, 0.86, 0.38, 0.17, C.yellow, 0, 0.9, 0, h);
      [[-0.335, 0.4, 0.05], [-0.115, 0.56, 0.015], [0.115, 0.52, -0.015], [0.33, 0.34, -0.06]].forEach(([fx, long, lean]) => { const f = pill(0.135, long, C.yellow, fx * flip, 1.26 + long / 2, 0, h, 10); f.rotation.z = lean * flip; });
      const thumb = pill(0.15, 0.42, C.yellow, 0.62 * flip, 1.06, 0.02, h, 10); thumb.rotation.z = -0.75 * flip;
      // 手背上一朵小花
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; const o = cyl(0.12, 0.12, 0.08, C.cream, Math.cos(a) * 0.16, 0.9 + Math.sin(a) * 0.16, 0.2, h, 16); o.rotation.x = Math.PI / 2; }
      cyl(0.1, 0.1, 0.1, C.red, 0, 0.9, 0.22, h, 16).rotation.x = Math.PI / 2;
    };
    // 一前一後疊著，兩隻都夠大
    glove(-0.4, -0.34, 0.2, -1); glove(0.34, 0.28, -0.1, 1);
  },
  lightbulb(K, g) {
    const { lathe, turned, cyl, put } = parts(K, g), metal = "#a9aec4";
    cyl(0.22, 0.12, 0.12, C.dark, 0, 0.06, 0); cyl(0.36, 0.36, 0.46, metal, 0, 0.34, 0);
    for (const y of [0.2, 0.35, 0.5]) { const o = put(new THREE.TorusGeometry(0.37, 0.06, 8, 28).rotateX(Math.PI / 2), metal, 0, y, 0); o.rotation.z = 0.1; }
    // 深色的底座加一圈散熱縫，圓球往下收到底座：縮小了還是燈泡的外形
    lathe([[0.42, 0.58], [0.46, 0.62], [0.58, 0.98], [0.54, 1.02]], C.navy);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, o = put(new THREE.BoxGeometry(0.08, 0.24, 0.08), metal, Math.sin(a) * 0.515, 0.8, Math.cos(a) * 0.515); o.rotation.order = "YXZ"; o.rotation.set(0.32, a, 0); }
    turned([[0.52, 1.0], [0.66, 1.18], [0.86, 1.48], [0.86, 1.86], [0.64, 2.22], [0.32, 2.37], [0, 2.4]], ["#ffd257", { right: "#e6ad3c" }], g, { n: 20 });
  },
  "measuring-tape"(K, g) {
    const { plate, group, rbox, put } = parts(K, g), t = group(0, 0, 0);
    plate((s) => { s.moveTo(-0.5, 0); s.lineTo(0.72, 0); s.quadraticCurveTo(0.84, 0, 0.84, 0.12); s.lineTo(0.84, 0.7); s.bezierCurveTo(0.84, 1.5, 0.36, 1.66, -0.05, 1.66); s.bezierCurveTo(-0.56, 1.66, -0.84, 1.3, -0.84, 0.82); s.lineTo(-0.84, 0.34); s.quadraticCurveTo(-0.84, 0, -0.5, 0); }, 0.96, C.yellow, -0.36, 0, -0.48, t, { bevel: 0.1, seg: 10 });
    plate(disc(0.56), 0.08, C.navy, -0.4, 0.84, 0.46, t, { seg: 20 }); plate(disc(0.4), 0.06, C.cream, -0.4, 0.84, 0.52, t, { seg: 20 });
    plate(disc(0.15), 0.06, C.red, -0.4, 0.84, 0.56, t, { seg: 14 });
    rbox(0.42, 0.24, 0.5, 0.08, C.red, 0.02, 1.62, 0, t);
    // 拉出來的尺：朝上那面有刻度，尾端是鐵鉤
    rbox(1.0, 0.09, 0.62, 0.03, C.cream, 0.94, 0.2, 0, t);
    for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(0.055, 0.03, i % 2 ? 0.26 : 0.46), i % 2 ? C.dark : C.red, 0.6 + i * 0.145, 0.25, i % 2 ? 0.17 : 0.07, t);
    rbox(0.09, 0.36, 0.66, 0.03, C.silver, 1.45, 0.16, 0, t);
    t.rotation.y = -0.42;
  },
  robot(K, g) {
    const { rbox, cyl, ball, plate, group, tube, put } = parts(K, g);
    // 鐵皮玩具的語彙：方頭、方身體、胸前儀表、C 形夾子手、大腳、背後的發條
    for (const s of [-1, 1]) { rbox(0.5, 0.28, 0.72, 0.1, C.red, s * 0.32, 0.14, 0.06); cyl(0.15, 0.15, 0.26, C.silver, s * 0.32, 0.4, 0, g, 16); }
    rbox(1.24, 0.92, 0.8, 0.13, C.blue, 0, 0.94, 0);
    plate(rounded(0.86, 0.56, 0.1), 0.06, C.cream, 0, 0.95, 0.38);
    // 儀表：半圓刻度盤加一根指針，旁邊兩顆燈
    plate((s) => { s.absarc(0, 0, 0.2, 0, Math.PI); }, 0.05, C.navy, -0.16, 0.86, 0.42, g, { seg: 14 });
    plate((s) => { s.moveTo(-0.025, 0); s.lineTo(0.025, 0); s.lineTo(0.12, 0.15); s.lineTo(0.09, 0.17); }, 0.05, C.yellow, -0.16, 0.87, 0.45);
    for (const [y, c] of [[1.08, C.red], [0.86, C.green]]) ball(0.08, c, 0.24, y, 0.44, [1, 1, 0.6], g, 14);
    cyl(0.2, 0.24, 0.14, C.silver, 0, 1.46, 0, g, 20);
    rbox(1.06, 0.7, 0.74, 0.16, C.blue, 0, 1.82, 0);
    plate(rounded(0.82, 0.46, 0.14), 0.06, C.cream, 0, 1.8, 0.35);
    for (const s of [-1, 1]) { ball(0.062, C.dark, s * 0.19, 1.86, 0.415, [1, 1, 0.5], g, 14); const ear = cyl(0.17, 0.17, 0.14, C.red, s * 0.58, 1.82, 0, g, 24); ear.rotation.z = Math.PI / 2; }
    tube([[-0.13, 1.7, 0.415], [0, 1.665, 0.42], [0.13, 1.7, 0.415]], 0.022, C.dark, g, { seg: 10, side: 6 });
    cyl(0.035, 0.035, 0.14, C.silver, 0, 2.22, 0, g, 10); ball(0.09, C.yellow, 0, 2.31, 0, undefined, g, 16);
    for (const s of [-1, 1]) {
      const arm = group(s * 0.68, 1.22, 0); arm.rotation.z = s * 0.3; ball(0.16, C.silver, 0, 0, 0, undefined, arm, 12);
      rbox(0.24, 0.5, 0.26, 0.08, C.blue, 0, -0.3, 0, arm);
      const claw = put(new THREE.TorusGeometry(0.14, 0.062, 8, 16, Math.PI * 1.45), C.red, 0, -0.68, 0, arm); claw.rotation.z = -Math.PI / 2 + Math.PI * 0.275;
    }
    // 發條鑰匙在背後
    const key = group(0, 1.0, -0.46); cyl(0.05, 0.05, 0.3, C.silver, 0, 0, 0, key, 10).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) put(new THREE.TorusGeometry(0.13, 0.045, 6, 16), C.yellow, s * 0.15, 0, -0.16, key);
  },
  "toilet-paper"(K, g) {
    const { lathe, dot, put, cyl } = parts(K, g), R = 0.86, H = 1.75, paper = ["#fbf3e4", { top: "#ffffff", right: "#e9dcc6" }];
    lathe([[0.3, 0], [R, 0]], paper); lathe([[R, 0], [R, H - 0.06]], paper, g, 48); lathe([[R, H - 0.06], [R - 0.06, H], [0.32, H]], paper, g, 48);
    // 中間的紙筒
    cyl(0.33, 0.33, 0.06, C.wood, 0, H + 0.0, 0); cyl(0.25, 0.25, 0.08, C.dark, 0, H + 0.01, 0);
    // 拉出來的一張：從右前方離開紙捲，慢慢垂直往前
    const lift = (k) => V(Math.sin(0.62) * R + Math.cos(0.62) * k + 0.12 * k * k, 0, Math.cos(0.62) * R - Math.sin(0.62) * k + 0.75 * k * k);
    const n = 10, L = 0.86, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const { x, z } = lift((L * i) / n); for (const [o, y] of [[0.02, 0], [0.02, H - 0.05], [-0.03, H - 0.05], [-0.03, 0]]) pos.push(x + o * 0.6, y, z + o); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4), c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
    const e = n * 4; idx.push(e, e + 3, e + 2, e, e + 2, e + 1);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const flat = geo.toNonIndexed(); flat.computeVertexNormals(); put(flat, paper);
    // 印在紙上的小圓點，一排一排錯開
    for (let row = 0; row < 4; row++) {
      const y = 0.24 + row * 0.42;
      for (let i = 0; i < 6; i++) { const a = 0.42 - i * 0.42 - (row % 2) * 0.21; if (a < 0.45) dot(0.085, C.blue, a, R - 0.01, y, 0.07); }
      const p = lift(row % 2 ? 0.28 : 0.52), q = lift(row % 2 ? 0.3 : 0.54), o = put(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 16).rotateX(Math.PI / 2), C.blue, p.x + 0.02, y, p.z + 0.03);
      o.rotation.y = Math.atan2(q.z - p.z, p.x - q.x) + Math.PI;
    }
  },
  "magic-cube"(K, g) {
    const { put, group, plate } = parts(K, g), S = 0.62, H = S / 2, W = S * 3;
    const cols = { r: C.red, y: C.yellow, b: C.blue, g: C.leaf, c: C.cream, o: C.orange };
    // 每一面打散的貼紙，由下往上三排；最後一組是頂面
    const faces = ["rybgcobyr", "cbgyrogcy", "ygrcobrbg", "orcbgycor", "", "yrcgborcy"], pick = (face, i, j) => cols[faces[face][j * 3 + i]];
    [0, 1, 2].forEach((y) => {
      const layer = group(0, S * y + H, 0); layer.rotation.y = y === 2 ? 0.42 : 0;
      put(new THREE.BoxGeometry(W, S - 0.03, W), C.dark, 0, 0, 0, layer);
      for (let f = 0; f < 4; f++) for (let i = 0; i < 3; i++) { const side = group(0, 0, 0, layer); side.rotation.y = (f * Math.PI) / 2; plate(rounded(0.52, 0.5, 0.1), 0.04, pick(f, i, y), (i - 1) * S, 0, W / 2, side, { seg: 3 }); }
      if (y === 2) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const top = plate(rounded(0.52, 0.52, 0.1), 0.04, pick(5, i, j), (i - 1) * S, H - 0.015, (j - 1) * S, layer, { seg: 3 }); top.rotation.x = -Math.PI / 2; }
    });
  },
  recorder(K, g) {
    const { lathe, plate, group, cyl, ball, rbox } = parts(K, g);
    // 直笛細長，後面靠著它的束口布袋，縮小了還看得清楚
    const bag = group(0.26, 0, -0.3); bag.rotation.z = -0.1;
    plate((s) => {
      s.moveTo(-0.4, 0); s.lineTo(0.4, 0); s.bezierCurveTo(0.68, 0, 0.62, 0.5, 0.58, 0.9); s.bezierCurveTo(0.56, 1.3, 0.42, 1.42, 0.3, 1.58);
      s.quadraticCurveTo(0.36, 1.76, 0.52, 1.92); s.quadraticCurveTo(0.38, 2.04, 0.26, 1.94); s.quadraticCurveTo(0.12, 2.08, 0, 1.96); s.quadraticCurveTo(-0.12, 2.08, -0.26, 1.94); s.quadraticCurveTo(-0.38, 2.04, -0.52, 1.92);
      s.quadraticCurveTo(-0.36, 1.76, -0.3, 1.58); s.bezierCurveTo(-0.42, 1.42, -0.56, 1.3, -0.58, 0.9); s.bezierCurveTo(-0.62, 0.5, -0.68, 0, -0.4, 0);
    }, 0.46, C.blue, 0, 0, -0.23, bag, { bevel: 0.12, seg: 8 });
    rbox(0.74, 0.13, 0.52, 0.05, C.yellow, 0, 1.58, 0, bag);
    for (const [x, long, lean] of [[0.24, 0.42, 0.18], [0.36, 0.32, 0.42]]) { const o = cyl(0.035, 0.035, long, C.yellow, x, 1.56 - long / 2, 0.27, bag, 8); o.rotation.z = lean; ball(0.065, C.yellow, x + Math.sin(lean) * long * 0.5, 1.56 - long, 0.27, undefined, bag, 10); }
    const r = group(-0.2, 0, 0.3); r.rotation.z = 0.2;
    const cream = ["#ffeec9"];
    lathe([[0, 0], [0.24, 0], [0.27, 0.06], [0.2, 0.36], [0.2, 0.42]], C.maroon, r, 24); lathe([[0.18, 0.4], [0.185, 1.62]], cream, r, 24);
    lathe([[0.19, 1.58], [0.25, 1.64], [0.25, 1.8], [0.2, 1.88]], C.maroon, r, 24); lathe([[0.2, 1.86], [0.2, 2.12]], cream, r, 24);
    // 吹嘴斜削一邊
    plate((s) => { s.moveTo(-0.2, 0); s.lineTo(0.2, 0); s.quadraticCurveTo(0.16, 0.3, -0.06, 0.42); s.lineTo(-0.16, 0.42); s.quadraticCurveTo(-0.2, 0.2, -0.2, 0); }, 0.3, C.maroon, 0, 2.1, -0.15, r, { bevel: 0.06 });
    rbox(0.17, 0.12, 0.1, 0.02, C.dark, 0, 1.98, 0.17, r);
    for (let i = 0; i < 6; i++) { const o = cyl(0.058, 0.058, 0.05, C.dark, 0, 0.56 + i * 0.18, 0.175, r, 14); o.rotation.x = Math.PI / 2; }
  },
};
