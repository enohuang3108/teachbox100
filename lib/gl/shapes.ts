// 執行時才做的平面著色形狀：頂點跟 three.js 的 BoxGeometry、CylinderGeometry（含圓錐）、IcosahedronGeometry、DodecahedronGeometry、
// SphereGeometry、LatheGeometry、TorusGeometry、ExtrudeGeometry（一圈倒角）一樣，用在每局不同、不能先匯出的場景（鋪軌大作戰的樹石）。shapes.test.ts 對照 three.js。
// 回傳一個三角形三個頂點、不共用的座標；flatGeo 換成引擎吃的格式，法線由 shader 自己算。
import type { V3 } from "./math";
import type { Geo } from "./renderer";

type P = readonly [number, number, number];
const flat = (tris: P[]) => tris.flatMap((p) => [p[0], p[1], p[2]]);

export function boxShape(w: number, h: number, d: number) {
  const half = [w / 2, h / 2, d / 2], out: P[] = [];
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [1, -1]) {
      const a = (axis + 1) % 3, b = (axis + 2) % 3;
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => { const v = [0, 0, 0]; v[axis] = sign * half[axis]; v[a] = s * sign * half[a]; v[b] = t * half[b]; return v as unknown as P; });
      out.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  return flat(out);
}

/** top 是 0 就是圓錐 */
export function cylinderShape(top: number, bottom: number, h: number, seg: number) {
  const out: P[] = [];
  const ring = (r: number, y: number, x: number): P => { const a = (x / seg) * Math.PI * 2; return [r * Math.sin(a), y, r * Math.cos(a)]; };
  for (let x = 0; x < seg; x++) {
    const a = ring(top, h / 2, x), b = ring(bottom, -h / 2, x), c = ring(bottom, -h / 2, x + 1), d = ring(top, h / 2, x + 1);
    if (top > 0) out.push(a, b, d, a, d, [0, h / 2, 0]);
    if (bottom > 0) out.push(b, c, d, c, b, [0, -h / 2, 0]);
  }
  return flat(out);
}

/** 一格一格的面：at(i, j) 是第 i 欄、第 j 列的點，照 three.js 的順序切成兩個三角形 */
function grid(cols: number, rows: number, at: (i: number, j: number) => P, skip: (j: number) => [boolean, boolean] = () => [false, false]) {
  const out: P[] = [];
  for (let j = 0; j < rows; j++) {
    const [first, second] = skip(j);
    for (let i = 0; i < cols; i++) {
      const a = at(i + 1, j), b = at(i, j), c = at(i, j + 1), d = at(i + 1, j + 1);
      if (!first) out.push(a, b, d);
      if (!second) out.push(b, c, d);
    }
  }
  return flat(out);
}
/** SphereGeometry(r, w, h)；cap 是只留上面多少（0–1，1 是整顆），留下的還是切 h 列 */
export const sphereShape = (r: number, w: number, h: number, cap = 1) =>
  grid(w, h, (i, j) => { const u = (i / w) * Math.PI * 2, v = (j / h) * Math.PI * cap; return [-r * Math.cos(u) * Math.sin(v), r * Math.cos(v), r * Math.sin(u) * Math.sin(v)]; }, (j) => [j === 0, j === h - 1 && cap === 1]);
/** LatheGeometry：外輪廓 [半徑, 高]（由下往上）繞 y 軸轉一圈 */
export const latheShape = (points: readonly (readonly [number, number])[], seg: number) =>
  grid(seg, points.length - 1, (i, j) => { const a = (i / seg) * Math.PI * 2, [r, y] = points[points.length - 1 - j]; return [r * Math.sin(a), y, r * Math.cos(a)]; });
/** TorusGeometry(R, r, radial, tubular)：平躺在 xy 平面 */
export const torusShape = (R: number, r: number, radial: number, tubular: number) =>
  grid(tubular, radial, (i, j) => { const u = (i / tubular) * Math.PI * 2, v = (-j / radial) * Math.PI * 2, d = R + r * Math.cos(v); return [d * Math.cos(u), d * Math.sin(u), r * Math.sin(v)]; });

const T = (1 + Math.sqrt(5)) / 2, R = 1 / T;
const polyhedron = (vertices: number[][], indices: number[]) => flat(indices.map((i) => { const v = vertices[i], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l] as const; }));
/** 半徑 1 */
export const tetrahedronShape = () => polyhedron([[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], [2, 1, 0, 0, 3, 2, 1, 3, 0, 2, 3, 1]);
/** 半徑 1 */
export const icosahedronShape = () =>
  polyhedron(
    [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]],
    [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1],
  );
/** 半徑 1 */
export const dodecahedronShape = () =>
  polyhedron(
    [
      [-1, -1, -1], [-1, -1, 1], [-1, 1, -1], [-1, 1, 1], [1, -1, -1], [1, -1, 1], [1, 1, -1], [1, 1, 1], [0, -R, -T], [0, -R, T],
      [0, R, -T], [0, R, T], [-R, -T, 0], [-R, T, 0], [R, -T, 0], [R, T, 0], [-T, 0, -R], [T, 0, -R], [-T, 0, R], [T, 0, R],
    ],
    [
      3, 11, 7, 3, 7, 15, 3, 15, 13, 7, 19, 17, 7, 17, 6, 7, 6, 15, 17, 4, 8, 17, 8, 10, 17, 10, 6, 8, 0, 16, 8, 16, 2, 8, 2, 10, 0, 12, 1, 0, 1, 18, 0, 18, 16,
      6, 10, 2, 6, 2, 13, 6, 13, 15, 2, 16, 18, 2, 18, 3, 2, 3, 13, 18, 1, 9, 18, 9, 11, 18, 11, 3, 4, 14, 12, 4, 12, 0, 4, 0, 8, 11, 9, 5, 11, 5, 19, 11, 19, 7,
      19, 5, 14, 19, 14, 4, 19, 4, 17, 1, 12, 14, 1, 14, 5, 1, 5, 9,
    ],
  );

type P2 = [number, number];
/** three.js ExtrudeGeometry 的 getBevelVec：往外推一單位後兩條邊的交點，尖角限制在 √2 以內 */
function bevel([x, y]: P2, [px, py]: P2, [nx, ny]: P2): P2 {
  const ax = x - px, ay = y - py, bx = nx - x, by = ny - y, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by), turn = ax * by - ay * bx;
  if (Math.abs(turn) <= Number.EPSILON) return ax * bx + ay * by > 0 ? [-ay / la, ax / la] : [(ax / la) * Math.SQRT2, (ay / la) * Math.SQRT2];
  const sx = px - ay / la, sy = py + ax / la, ex = nx - by / lb, ey = ny + bx / lb;
  const k = ((ex - sx) * by - (ey - sy) * bx) / turn, tx = sx + ax * k - x, ty = sy + ay * k - y, l2 = tx * tx + ty * ty;
  const shrink = l2 <= 2 ? 1 : Math.sqrt(l2 / 2);
  return [tx / shrink, ty / shrink];
}
/** 簡單多邊形切三角形（逐個切耳朵；邊數很少）。points 是順時針 */
function triangulate(points: P2[]) {
  const cross = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const left = points.map((_, i) => i), out: number[][] = [];
  while (left.length > 3) {
    const at = left.findIndex((_, k) => {
      const [i, j, l] = [left.at(k - 1)!, left[k], left[(k + 1) % left.length]], [a, b, c] = [points[i], points[j], points[l]];
      return cross(a, b, c) < 0 && left.every((m) => m === i || m === j || m === l || !(cross(a, b, points[m]) <= 0 && cross(b, c, points[m]) <= 0 && cross(c, a, points[m]) <= 0));
    });
    const k = Math.max(0, at);
    out.push([left.at(k - 1)!, left[k], left[(k + 1) % left.length]]);
    left.splice(k, 1);
  }
  out.push(left);
  return out;
}
/**
 * three.js 的 ExtrudeGeometry(new Shape(points), { depth, bevelThickness, bevelSize, bevelSegments: 1 }).rotateX(-π/2)：
 * 平面多邊形躺平往上長，上下各縮一圈倒角。
 */
export function extrudeShape(points: P2[], depth: number, bevelThickness: number, bevelSize: number) {
  const area = points.reduce((sum, q, i) => { const p = points.at(i - 1)!; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
  const c = area < 0 ? points : [...points].reverse(), n = c.length; // 要順時針
  const wide = c.map((p, i): P2 => { const b = bevel(p, c[(i + n - 1) % n], c[(i + 1) % n]); return [p[0] + b[0] * bevelSize, p[1] + b[1] * bevelSize]; });
  const layers = ([[c, -bevelThickness], [wide, 0], [wide, depth], [c, depth + bevelThickness]] as const).map(([ring, z]) => ring.map(([x, y]): P => [x, z, -y]));
  const out: P[] = [];
  for (const [i, j, k] of triangulate(c)) out.push(layers[0][i], layers[0][j], layers[0][k], layers[3][k], layers[3][j], layers[3][i]);
  for (let s = 0; s < 3; s++)
    for (let i = 0; i < n; i++) {
      const k = (i + n - 1) % n, a = layers[s][i], b = layers[s][k], d = layers[s + 1][i];
      out.push(a, b, d, b, layers[s + 1][k], d);
    }
  return flat(out);
}

/** 座標換成引擎吃的格式：位置照外框量化成 16 位元，法線由 shader 照三角形算 */
export function flatGeo(pos: ArrayLike<number>): Geo {
  const v = pos.length / 3, min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { min[i % 3] = Math.min(min[i % 3], pos[i]); max[i % 3] = Math.max(max[i % 3], pos[i]); }
  const q = Uint16Array.from({ length: pos.length }, (_, i) => Math.round(((pos[i] - min[i % 3]) / (max[i % 3] - min[i % 3] || 1)) * 65535));
  return { v, i: v, min, max, big: false, flat: true, pos: 0, nor: -1, idx: 0, arrays: { pos: q, nor: null, idx: Uint16Array.from({ length: v }, (_, i) => i) } };
}
