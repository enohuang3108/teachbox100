// 商品模型共用的零件。每個零件都是一塊純色，位置與大小在外面給
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const C = {
  red: "#e2583a", cream: "#fff3dc", yellow: "#f2b632", blue: "#4a86c9", navy: "#3b4560", wood: "#b98255",
  green: "#57ad7b", leaf: "#3f9a6c", dark: "#22203a", maroon: "#7b332f", pink: "#f09ab4", silver: "#c9cbd8", orange: "#ee8b3c",
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** K 是首頁的 kit()，g 是這個商品 */
export function parts(K, g) {
  const { m, mesh } = K;
  const put = (geo, color, x = 0, y = 0, z = 0, p = g) => mesh(geo, m(...[color].flat()), p, x, y, z);
  /** 子群組：轉一整塊用 */
  const group = (x = 0, y = 0, z = 0, p = g) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; };
  const ball = (r, color, x, y, z, [sx, sy, sz] = [1, 1, 1], p = g, seg = 24) => put(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).scale(sx, sy, sz), color, x, y, z, p);
  /** 車床：points 是 [半徑, 高度]，由下往上。要硬邊就分兩次做 */
  const lathe = (points, color, p = g, seg = 32) => put(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg), color, 0, 0, 0, p);
  /** 車床，但輪廓先拉成圓滑的曲線（蘋果、洋蔥、檸檬） */
  const turned = (points, color, p = g, { seg = 32, n = 18 } = {}) => {
    const line = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n);
    return put(new THREE.LatheGeometry(line.map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), seg), color, 0, 0, 0, p);
  };
  /** 圓頭的棒子，直立、中心在 (x, y, z) */
  const pill = (r, long, color, x, y, z, p = g, seg = 12) => put(new THREE.CapsuleGeometry(r, long, 5, seg), color, x, y, z, p);
  /** 貼在圓柱上的小圓片，angle 0 是正面 */
  const dot = (r, color, angle, R, y, thick = 0.08, p = g) => {
    const o = put(new THREE.CylinderGeometry(r, r, thick, 20).rotateX(Math.PI / 2), color, Math.sin(angle) * R, y, Math.cos(angle) * R, p);
    o.rotation.y = angle; return o;
  };
  /** 沿著一串點彎的圓管，兩頭補圓；細紋路看不到兩頭，caps: false 省面數 */
  const tube = (points, r, color, p = g, { seg = 24, side = 8, closed = false, caps = !closed } = {}) => {
    const curve = new THREE.CatmullRomCurve3(points.map((q) => V(...q)), closed);
    const o = put(new THREE.TubeGeometry(curve, seg, r, side, closed), color, 0, 0, 0, p);
    if (caps) for (const t of [0, 1]) ball(r, color, ...curve.getPoint(t).toArray(), undefined, p, 10);
    return o;
  };
  /** 平板：把 draw 畫出來的外形擠出 depth 厚，正面朝 +z，背面在 z=0。bevel 是磨圓的邊 */
  const plate = (draw, depth, color, x = 0, y = 0, z = 0, p = g, { bevel = 0, seg = 8 } = {}) => {
    const s = new THREE.Shape(); draw(s);
    const geo = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, curveSegments: seg, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
    return put(geo.translate(0, 0, bevel), color, x, y, z, p);
  };
  /** 貼在圓柱外面的弧面，center 是正面朝哪（0 是 +z） */
  const wrap = (r0, r1, h, y, color, { center = 0, span = Math.PI * 2, p = g, seg = 32 } = {}) =>
    put(new THREE.CylinderGeometry(r1, r0, h, seg, 1, true, center - span / 2, span), color, 0, y, 0, p);
  return { put, group, ball, lathe, turned, pill, dot, tube, plate, wrap, rbox: (w, h, d, r, color, x, y, z, p = g) => put(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z, p), cyl: (a, b, h, color, x, y, z, p = g, seg = 32) => K.cyl(a, b, h, color, p, x, y, z, seg) };
}

/** 圓角矩形，中心在原點 */
export const rounded = (w, h, r) => (s) => {
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
};
export const disc = (r) => (s) => s.absarc(0, 0, r, 0, Math.PI * 2);

/** 球面上的一塊：f(u, v) 回傳方向，照半徑 r 推出去。排球一片一片的皮用 */
export function patch(f, r, nu, nv) {
  const pos = [], nor = [], idx = [], q = V(0, 0, 0);
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, w = j / nv, edge = Math.min(u, 1 - u, w, 1 - w) < 1e-6 ? 0.965 : 1; q.copy(f(u, w)).normalize(); nor.push(q.x, q.y, q.z); q.multiplyScalar(r * edge); pos.push(q.x, q.y, q.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  return geo;
}
