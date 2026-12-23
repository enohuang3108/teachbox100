import { invert, multiply, transform, type V3 } from "@/lib/gl/math";

/** 一個形狀的三角形：頂點 xyz 一組，外面看是逆時針 */
export interface Triangles { pos: ArrayLike<number>; idx: ArrayLike<number> }

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * 同一個形狀擺了 count 份，這條視線最先碰到第幾份；沒碰到是 -1。
 * 跟 three.js 的 Raycaster 對 InstancedMesh 一樣逐個三角形算、背面不算（pick.test.ts 有對照）。
 */
export function hitInstance({ pos, idx }: Triangles, model: ArrayLike<number>, matrices: Float32Array, count: number, from: V3, dir: V3) {
  let best = -1, near = Infinity;
  const inverse = new Float32Array(16), point = (i: number): V3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let n = 0; n < count; n++) {
    invert(inverse, multiply(inverse, model, matrices.subarray(n * 16, n * 16 + 16)));
    // 方向不正規化：t 在每一份的座標裡都是同一個距離，可以直接比
    const o = transform(inverse, from), d = transform(inverse, dir, 0);
    for (let k = 0; k < idx.length; k += 3) {
      const a = point(idx[k]), b = point(idx[k + 1]), c = point(idx[k + 2]);
      const ab: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const p = cross(d, ac), det = dot(ab, p);
      if (det <= 0) continue;
      const s: V3 = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = dot(s, p);
      if (u < 0 || u > det) continue;
      const q = cross(s, ab), v = dot(d, q);
      if (v < 0 || u + v > det) continue;
      const t = dot(ac, q) / det;
      if (t >= 0 && t < near) { near = t; best = n; }
    }
  }
  return best;
}
