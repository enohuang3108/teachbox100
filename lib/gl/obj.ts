// 跟 node.ts 的分工：Obj 是城堡戰模擬（components/cannon-lite/game.ts）內部用的，旋轉存四元數、每格整棵重算，碎塊與大招要的運算都在這裡；
// 照抄 three.js 動畫程式的物件（首頁的火車、鋪軌，之後各單元）用 node.ts 的 Node，只重算改過的。
// 最少量的場景物件：位置、旋轉（XYZ 歐拉角或四元數）、縮放、父子關係，照 three.js 的 Object3D 算法。
// 只寫城堡戰的遊戲邏輯用得到的（碎塊、砲彈、火、小人、大招）。
import { identity, invert, multiply, type M4, type V3 } from "./math";
import type { Draw } from "./renderer";

export type Q = [number, number, number, number];

export function quatFromEuler([x, y, z]: V3): Q {
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}

/** three.js 的 Quaternion.setFromUnitVectors */
export function quatFromUnitVectors(from: V3, to: V3): Q {
  let r = from[0] * to[0] + from[1] * to[1] + from[2] * to[2] + 1;
  let q: Q;
  if (r < 1e-8) {
    r = 0;
    q = Math.abs(from[0]) > Math.abs(from[2]) ? [-from[1], from[0], 0, r] : [0, -from[2], from[1], r];
  } else q = [from[1] * to[2] - from[2] * to[1], from[2] * to[0] - from[0] * to[2], from[0] * to[1] - from[1] * to[0], r];
  const l = Math.hypot(...q);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

export function compose(out: M4, p: V3, q: Q, s: V3) {
  const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  out.set([
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    p[0], p[1], p[2], 1,
  ]);
  return out;
}

/** 拆回位置、四元數、縮放（three.js 的 Matrix4.decompose） */
export function decompose(m: ArrayLike<number>): { p: V3; q: Q; s: V3 } {
  let sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]), sz = Math.hypot(m[8], m[9], m[10]);
  const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
  if (det < 0) sx = -sx;
  const r = [m[0] / sx, m[1] / sx, m[2] / sx, m[4] / sy, m[5] / sy, m[6] / sy, m[8] / sz, m[9] / sz, m[10] / sz];
  const [m11, m21, m31, m12, m22, m32, m13, m23, m33] = r, trace = m11 + m22 + m33;
  let q: Q;
  if (trace > 0) { const s = 0.5 / Math.sqrt(trace + 1); q = [(m32 - m23) * s, (m13 - m31) * s, (m21 - m12) * s, 0.25 / s]; }
  else if (m11 > m22 && m11 > m33) { const s = 2 * Math.sqrt(1 + m11 - m22 - m33); q = [0.25 * s, (m12 + m21) / s, (m13 + m31) / s, (m32 - m23) / s]; }
  else if (m22 > m33) { const s = 2 * Math.sqrt(1 + m22 - m11 - m33); q = [(m12 + m21) / s, 0.25 * s, (m23 + m32) / s, (m13 - m31) / s]; }
  else { const s = 2 * Math.sqrt(1 + m33 - m11 - m22); q = [(m13 + m31) / s, (m23 + m32) / s, 0.25 * s, (m21 - m12) / s]; }
  return { p: [m[12], m[13], m[14]], q, s: [sx, sy, sz] };
}

/** 四元數換回 XYZ 歐拉角（three.js 的 Euler.setFromQuaternion） */
export function eulerFromQuat([x, y, z, w]: Q): V3 {
  const m11 = 1 - 2 * (y * y + z * z), m12 = 2 * (x * y - w * z), m13 = 2 * (x * z + w * y);
  const m22 = 1 - 2 * (x * x + z * z), m23 = 2 * (y * z - w * x), m32 = 2 * (y * z + w * x), m33 = 1 - 2 * (x * x + y * y);
  const ey = Math.asin(Math.max(-1, Math.min(1, m13)));
  return Math.abs(m13) < 0.9999999 ? [Math.atan2(-m23, m33), ey, Math.atan2(-m12, m11)] : [Math.atan2(m32, m22), ey, 0];
}

export class Obj {
  position: V3 = [0, 0, 0];
  /** 有值就照歐拉角轉（遊戲改 rotation 的物件用），沒有就照 quaternion */
  rotation: V3 | null = null;
  quaternion: Q = [0, 0, 0, 1];
  scale: V3 = [1, 1, 1];
  local = identity();
  world = identity();
  parent: Obj | null = null;
  children: Obj[] = [];
  visible = true;
  draw?: Draw;

  constructor(draw?: Draw, matrix?: ArrayLike<number>) {
    if (draw) { this.draw = draw; draw.model = this.world; }
    if (matrix) this.setMatrix(matrix);
  }
  setMatrix(m: ArrayLike<number>) {
    const { p, q, s } = decompose(m);
    this.position = p; this.quaternion = q; this.scale = s; this.rotation = null;
  }
  /** 改成用歐拉角轉（從目前的方向接著轉） */
  euler() {
    if (!this.rotation) this.rotation = eulerFromQuat(this.quaternion);
    return this.rotation;
  }
  add(...list: Obj[]) {
    for (const c of list) { c.parent?.remove(c); c.parent = this; this.children.push(c); }
    return this;
  }
  remove(c: Obj) {
    const i = this.children.indexOf(c);
    if (i >= 0) this.children.splice(i, 1);
    c.parent = null;
  }
  /** 換到 parent 底下，世界位置不變（three.js 的 attach） */
  attachTo(parent: Obj) {
    this.update(this.parent ? this.parent.world : identity());
    const rel = multiply(identity(), invert(identity(), parent.world), this.world);
    this.setMatrix(rel);
    parent.add(this);
  }
  /** 從 parentWorld 往下重算世界矩陣，順便把看不看得到交給繪製清單 */
  update(parentWorld: M4, parentVisible = true) {
    if (this.rotation) this.quaternion = quatFromEuler(this.rotation);
    compose(this.local, this.position, this.quaternion, this.scale);
    multiply(this.world, parentWorld, this.local);
    const shown = parentVisible && this.visible;
    if (this.draw) this.draw.visible = shown;
    for (const c of this.children) c.update(this.world, shown);
  }
  /** 物件自己座標的一點換到世界座標（先 update 過） */
  toWorld([x, y, z]: V3): V3 {
    const m = this.world;
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  }
  traverse(fn: (o: Obj) => void) {
    fn(this);
    this.children.forEach((c) => c.traverse(fn));
  }
}
