// 城牆上的藤蔓：照 components/cannon/engine.js 的 ivyGeo 一樣的 seed 與亂數順序長出來，場景檔只存參數（省 1/3 頂點）。
// 形狀照 three.js：莖是一節一節的 BoxGeometry，葉子是 IcosahedronGeometry(r, 0)（平面法線），轉、縮、移的順序一樣。
import type { Geo } from "@/lib/gl/renderer";

type Arr = { pos: number[]; nor: number[] };
type Tf = (p: number[], n: number[]) => void;

const rotZ = (a: number): Tf => { const c = Math.cos(a), s = Math.sin(a); return (p, n) => { for (const v of [p, n]) { const x = v[0], y = v[1]; v[0] = c * x - s * y; v[1] = s * x + c * y; } }; };
const scale = (sx: number, sy: number, sz: number): Tf => (p, n) => {
  p[0] *= sx; p[1] *= sy; p[2] *= sz;
  // 法線照 normal matrix（縮放的反數）再單位化
  n[0] /= sx; n[1] /= sy; n[2] /= sz;
  const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l;
};
const move = (x: number, y: number, z: number): Tf => (p) => { p[0] += x; p[1] += y; p[2] += z; };

function push(out: Arr, tri: number[][], normal: number[], tfs: Tf[]) {
  for (const v of tri) {
    const p = [...v], n = [...normal];
    tfs.forEach((t) => t(p, n));
    out.pos.push(...p); out.nor.push(...n);
  }
}

/** three.js 的 BoxGeometry(w, h, d)：六面朝外、逆時針 */
function box(out: Arr, w: number, h: number, d: number, tfs: Tf[]) {
  const half = [w / 2, h / 2, d / 2];
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [1, -1]) {
      const n = [0, 0, 0]; n[axis] = sign;
      const u = [0, 0, 0], v = [0, 0, 0], a = (axis + 1) % 3, b = (axis + 2) % 3;
      u[a] = half[a]; v[b] = half[b];
      if (sign < 0) u[a] = -u[a]; // 反面：換方向，維持朝外的逆時針
      const c = n.map((x, i) => x * half[i]);
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => c.map((x, i) => x + s * u[i] + t * v[i]));
      push(out, [q[0], q[1], q[2]], n, tfs);
      push(out, [q[0], q[2], q[3]], n, tfs);
    }
}

const T = (1 + Math.sqrt(5)) / 2;
const ICO_V = [-1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, 0, 0, -1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, T, 0, -1, T, 0, 1, -T, 0, -1, -T, 0, 1];
const ICO_I = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
/** three.js 的 IcosahedronGeometry(r, 0)：每面三個頂點、平面法線 */
function ico(out: Arr, r: number, tfs: Tf[]) {
  for (let f = 0; f < 20; f++) {
    const tri = [0, 1, 2].map((k) => { const i = ICO_I[f * 3 + k] * 3, v = [ICO_V[i], ICO_V[i + 1], ICO_V[i + 2]], l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => (x / l) * r); });
    // 先套轉換再算法線（three.js 在建好幾何後 computeVertexNormals，之後的 rotate/scale/translate 會同時轉法線）
    const [a, b, c] = tri, cb = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], ab = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const n = [cb[1] * ab[2] - cb[2] * ab[1], cb[2] * ab[0] - cb[0] * ab[2], cb[0] * ab[1] - cb[1] * ab[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    push(out, tri, n.map((x) => x / l), tfs);
  }
}

const cache = new Map<number, Geo>();
export function ivyGeo([seed, h, w, lean = 0, fork = 0]: number[]): Geo {
  const hit = cache.get(seed);
  if (hit) return hit;
  const out: Arr = { pos: [], nor: [] };
  let s = seed * 7919;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  const bend = 0.05 + r() * 0.07, phase = r() * 6.28, waves = 2.2 + r() * 1.8;
  const stem = (k: number) => lean * k + bend * (Math.sin(k * waves + phase) - Math.sin(phase));
  function grow(x0: number, y0: number, tall: number, side: number, leaves: number) {
    const at = (k: number) => [x0 + (side ? side * k * w * 1.1 : stem(k)), y0 + k * tall];
    for (let i = 0; i < 5; i++) {
      const [x1, y1] = at(i / 5), [x2, y2] = at((i + 1) / 5);
      box(out, 0.04, Math.hypot(x2 - x1, y2 - y1) + 0.03, 0.03, [rotZ(Math.atan2(x1 - x2, y2 - y1)), move((x1 + x2) / 2, (y1 + y2) / 2, 0)]);
    }
    for (let i = 0; i < leaves; i++) {
      const k = side ? (i + r()) / leaves : ((i + r()) / leaves) ** 1.35, [x, y] = at(k), spread = side ? 0.12 : w * (1 - k * 0.65);
      const radius = (0.09 + r() * 0.1) * (1 - k * 0.3), spin = r() * 3, dx = (r() - 0.5) * 2 * spread;
      ico(out, radius, [rotZ(spin), scale(1, 0.9, 0.55), move(x + dx, y + 0.04, 0.02)]);
    }
  }
  grow(0, 0, h, 0, Math.round(7 + h * w * 26));
  if (fork) grow(stem(fork), h * fork, h * 0.3, lean > 0 ? -1 : 1, 5);
  const geo = quantize(out);
  cache.set(seed, geo);
  return geo;
}

/** 浮點的頂點換成引擎吃的格式（位置 16 位元、法線八面體 8 位元），跟場景檔一樣 */
function quantize({ pos, nor }: Arr): Geo {
  const v = pos.length / 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v; i++) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], pos[i * 3 + a]); max[a] = Math.max(max[a], pos[i * 3 + a]); }
  const q = new Uint16Array(v * 3), n = new Int8Array(v * 2), idx = new Uint16Array(v);
  for (let i = 0; i < v; i++) {
    for (let a = 0; a < 3; a++) q[i * 3 + a] = Math.round(((pos[i * 3 + a] - min[a]) / (max[a] - min[a] || 1)) * 65535);
    let x = nor[i * 3], y = nor[i * 3 + 1];
    const z = nor[i * 3 + 2], l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
    x /= l; y /= l;
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
    n[i * 2] = Math.round(x * 127); n[i * 2 + 1] = Math.round(y * 127);
    idx[i] = i;
  }
  return { v, i: v, min: min as Geo["min"], max: max as Geo["max"], big: false, pos: 0, nor: 0, idx: 0, arrays: { pos: q, nor: n, idx } };
}
