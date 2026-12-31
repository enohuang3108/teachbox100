// 四元數（[x, y, z, w]，跟 three.js 的 Quaternion 一樣）：骰子翻滾這類要插值的旋轉用。歐拉角與單位向量轉換在 obj.ts
export type Quat = [number, number, number, number];
import { decompose } from "./obj";
export { quatFromEuler, quatFromUnitVectors } from "./obj";

/** three.js 的 setFromAxisAngle（axis 要是單位向量） */
export function quatAxisAngle([x, y, z]: [number, number, number], angle: number): Quat {
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
}
/** 矩陣的旋轉部分（沒有縮放的，例如鏡頭） */
export const quatFromMatrix = (m: ArrayLike<number>): Quat => decompose(m).q;
/** a × b（three.js 的 multiplyQuaternions：先轉 b 再轉 a） */
export function quatMul(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  return [ax * bw + aw * bx + ay * bz - az * by, ay * bw + aw * by + az * bx - ax * bz, az * bw + aw * bz + ax * by - ay * bx, aw * bw - ax * bx - ay * by - az * bz];
}
/** three.js 的 slerp（走短的那一邊） */
export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  if (t === 0) return [...a];
  if (t === 1) return [...b];
  let [x, y, z, w] = b, cos = a[0] * x + a[1] * y + a[2] * z + a[3] * w;
  if (cos < 0) { x = -x; y = -y; z = -z; w = -w; cos = -cos; }
  if (cos >= 1) return [...a];
  const sqr = 1 - cos * cos;
  if (sqr <= Number.EPSILON) { const s = 1 - t, q: Quat = [s * a[0] + t * x, s * a[1] + t * y, s * a[2] + t * z, s * a[3] + t * w]; const l = Math.hypot(...q); return q.map((v) => v / l) as Quat; }
  const sin = Math.sqrt(sqr), half = Math.atan2(sin, cos), ra = Math.sin((1 - t) * half) / sin, rb = Math.sin(t * half) / sin;
  return [a[0] * ra + x * rb, a[1] * ra + y * rb, a[2] * ra + z * rb, a[3] * ra + w * rb];
}
/** 向量照四元數轉（three.js 的 applyQuaternion） */
export function rotate([vx, vy, vz]: [number, number, number], [qx, qy, qz, qw]: Quat): [number, number, number] {
  const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
  return [vx + qw * tx + qy * tz - qz * ty, vy + qw * ty + qz * tx - qx * tz, vz + qw * tz + qx * ty - qy * tx];
}
