// 運鏡與姿勢用的最少量向量：API 照 three.js 的 Vector3，但不依賴 three.js，自己的引擎（components/rail-rush-lite）也用同一份
import { rotate, type Quat } from "@/lib/gl/quat";

type XYZ = { x: number; y: number; z: number };

export class Vec {
  constructor(public x = 0, public y = 0, public z = 0) {}
  set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; }
  setY(y: number) { this.y = y; return this; }
  clone() { return new Vec(this.x, this.y, this.z); }
  copy(v: XYZ) { return this.set(v.x, v.y, v.z); }
  add(v: XYZ) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); }
  sub(v: XYZ) { return this.set(this.x - v.x, this.y - v.y, this.z - v.z); }
  addScaledVector(v: XYZ, s: number) { return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s); }
  multiplyScalar(s: number) { return this.set(this.x * s, this.y * s, this.z * s); }
  lerp(v: XYZ, k: number) { return this.set(this.x + (v.x - this.x) * k, this.y + (v.y - this.y) * k, this.z + (v.z - this.z) * k); }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { return this.multiplyScalar(1 / (this.length() || 1)); }
  distanceTo(v: XYZ) { return Math.sqrt((this.x - v.x) ** 2 + (this.y - v.y) ** 2 + (this.z - v.z) ** 2); }
  applyQuaternion(q: Quat) { return this.set(...rotate([this.x, this.y, this.z], q)); }
  toArray(): [number, number, number] { return [this.x, this.y, this.z]; }
}
export const v3 = (x: number, y: number, z: number) => new Vec(x, y, z);
