// three.js 的向量、四元數、尤拉角、矩陣、顏色、曲線：只留教學單元的場景用得到的，公式照抄 three r183，算出來每一位都一樣
// （three-lite.test.ts 逐項對照）。一律用雙精度，交給顯示卡時才轉單精度。

export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export interface XY { x: number; y: number }
export interface XYZ extends XY { z: number }

export class Vector2 {
  readonly isVector2 = true;
  constructor(public x = 0, public y = 0) {}
  set(x: number, y: number) { this.x = x; this.y = y; return this; }
  copy(v: XY) { return this.set(v.x, v.y); }
  clone() { return new Vector2(this.x, this.y); }
  toArray() { return [this.x, this.y]; }
}

export class Vector3 {
  readonly isVector3 = true;
  constructor(public x = 0, public y = 0, public z = 0) {}
  set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(s: number) { return this.set(s, s, s); }
  copy(v: XYZ) { return this.set(v.x, v.y, v.z); }
  clone() { return new Vector3(this.x, this.y, this.z); }
  toArray(): [number, number, number] { return [this.x, this.y, this.z]; }
  add(v: XYZ) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); }
  sub(v: XYZ) { return this.set(this.x - v.x, this.y - v.y, this.z - v.z); }
  addVectors(a: XYZ, b: XYZ) { return this.set(a.x + b.x, a.y + b.y, a.z + b.z); }
  subVectors(a: XYZ, b: XYZ) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
  addScaledVector(v: XYZ, s: number) { return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s); }
  multiplyScalar(s: number) { return this.set(this.x * s, this.y * s, this.z * s); }
  divideScalar(s: number) { return this.multiplyScalar(1 / s); }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { return this.divideScalar(this.length() || 1); }
  setLength(l: number) { return this.normalize().multiplyScalar(l); }
  dot(v: XYZ) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  distanceToSquared(v: XYZ) { const x = this.x - v.x, y = this.y - v.y, z = this.z - v.z; return x * x + y * y + z * z; }
  distanceTo(v: XYZ) { return Math.sqrt(this.distanceToSquared(v)); }
  crossVectors(a: XYZ, b: XYZ) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  lerp(v: XYZ, k: number) { return this.set(this.x + (v.x - this.x) * k, this.y + (v.y - this.y) * k, this.z + (v.z - this.z) * k); }
  lerpVectors(a: XYZ, b: XYZ, k: number) { return this.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); }
  setFromMatrixPosition(m: Matrix4) { const e = m.elements; return this.set(e[12], e[13], e[14]); }
  applyMatrix4(m: Matrix4) {
    const { x, y, z } = this, e = m.elements, w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    return this.set((e[0] * x + e[4] * y + e[8] * z + e[12]) * w, (e[1] * x + e[5] * y + e[9] * z + e[13]) * w, (e[2] * x + e[6] * y + e[10] * z + e[14]) * w);
  }
  applyQuaternion({ x: qx, y: qy, z: qz, w: qw }: Quaternion) {
    const { x, y, z } = this, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return this.set(x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx);
  }
  project(cam: Eye) { return this.applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); }
  unproject(cam: Eye) { return this.applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld); }
}
/** 投影用得到的相機矩陣 */
export interface Eye { matrixWorld: Matrix4; matrixWorldInverse: Matrix4; projectionMatrix: Matrix4; projectionMatrixInverse: Matrix4 }

const still = () => {};
export class Quaternion {
  /** 改了就通知（Object3D 用來同步 rotation） */
  changed = still;
  constructor(public x = 0, public y = 0, public z = 0, public w = 1) {}
  set(x: number, y: number, z: number, w: number) { this.x = x; this.y = y; this.z = z; this.w = w; this.changed(); return this; }
  copy(q: Quaternion) { return this.set(q.x, q.y, q.z, q.w); }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  setFromEuler({ x, y, z }: XYZ) {
    const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
    return this.set(s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3);
  }
  setFromAxisAngle(axis: XYZ, angle: number) { const s = Math.sin(angle / 2); return this.set(axis.x * s, axis.y * s, axis.z * s, Math.cos(angle / 2)); }
  setFromUnitVectors(a: Vector3, b: XYZ) {
    const r = a.dot(b) + 1;
    if (r < 1e-8) { if (Math.abs(a.x) > Math.abs(a.z)) this.set(-a.y, a.x, 0, 0); else this.set(0, -a.z, a.y, 0); }
    else this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x, r);
    return this.normalize();
  }
  setFromRotationMatrix({ elements: e }: Matrix4) {
    const [m11, m21, m31, , m12, m22, m32, , m13, m23, m33] = e, trace = m11 + m22 + m33;
    if (trace > 0) { const s = 0.5 / Math.sqrt(trace + 1); return this.set((m32 - m23) * s, (m13 - m31) * s, (m21 - m12) * s, 0.25 / s); }
    if (m11 > m22 && m11 > m33) { const s = 2 * Math.sqrt(1 + m11 - m22 - m33); return this.set(0.25 * s, (m12 + m21) / s, (m13 + m31) / s, (m32 - m23) / s); }
    if (m22 > m33) { const s = 2 * Math.sqrt(1 + m22 - m11 - m33); return this.set((m12 + m21) / s, 0.25 * s, (m23 + m32) / s, (m13 - m31) / s); }
    const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
    return this.set((m13 + m31) / s, (m23 + m32) / s, 0.25 * s, (m21 - m12) / s);
  }
  normalize() {
    const l = Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
    if (l === 0) return this.set(0, 0, 0, 1);
    const k = 1 / l;
    return this.set(this.x * k, this.y * k, this.z * k, this.w * k);
  }
  multiply(q: Quaternion) { return this.multiplyQuaternions(this, q); }
  premultiply(q: Quaternion) { return this.multiplyQuaternions(q, this); }
  multiplyQuaternions({ x: ax, y: ay, z: az, w: aw }: Quaternion, { x: bx, y: by, z: bz, w: bw }: Quaternion) {
    return this.set(ax * bw + aw * bx + ay * bz - az * by, ay * bw + aw * by + az * bx - ax * bz, az * bw + aw * bz + ax * by - ay * bx, aw * bw - ax * bx - ay * by - az * bz);
  }
}

/** 旋轉一律照 XYZ 的順序（three.js 的預設） */
export class Euler {
  changed = still;
  private _x: number; private _y: number; private _z: number;
  constructor(x = 0, y = 0, z = 0) { this._x = x; this._y = y; this._z = z; }
  get x() { return this._x; } set x(v) { this._x = v; this.changed(); }
  get y() { return this._y; } set y(v) { this._y = v; this.changed(); }
  get z() { return this._z; } set z(v) { this._z = v; this.changed(); }
  set(x: number, y: number, z: number) { this._x = x; this._y = y; this._z = z; this.changed(); return this; }
  copy(e: XYZ) { return this.set(e.x, e.y, e.z); }
  /** 四元數換回來的角度，不再通知（不然會來回一直改） */
  setFromQuaternion(q: Quaternion) {
    const { elements: e } = _m.makeRotationFromQuaternion(q), m13 = e[8];
    this._y = Math.asin(clamp(m13, -1, 1));
    if (Math.abs(m13) < 0.9999999) { this._x = Math.atan2(-e[9], e[10]); this._z = Math.atan2(-e[4], e[0]); } else { this._x = Math.atan2(e[6], e[5]); this._z = 0; }
    return this;
  }
}

export class Matrix4 {
  readonly isMatrix4 = true;
  elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  identity() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; return this; }
  copy(m: Matrix4) { for (let i = 0; i < 16; i++) this.elements[i] = m.elements[i]; return this; }
  clone() { return new Matrix4().copy(this); }
  fromArray(a: ArrayLike<number>, at = 0) { for (let i = 0; i < 16; i++) this.elements[i] = a[at + i]; return this; }
  compose(p: XYZ, { x, y, z, w }: Quaternion, { x: sx, y: sy, z: sz }: XYZ) {
    const e = this.elements, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    e[0] = (1 - (yy + zz)) * sx; e[1] = (xy + wz) * sx; e[2] = (xz - wy) * sx; e[3] = 0;
    e[4] = (xy - wz) * sy; e[5] = (1 - (xx + zz)) * sy; e[6] = (yz + wx) * sy; e[7] = 0;
    e[8] = (xz + wy) * sz; e[9] = (yz - wx) * sz; e[10] = (1 - (xx + yy)) * sz; e[11] = 0;
    e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1;
    return this;
  }
  makeRotationFromQuaternion(q: Quaternion) { return this.compose(ZERO, q, ONE); }
  makeRotationY(a: number) { const c = Math.cos(a), s = Math.sin(a); this.elements = [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; return this; }
  makeScale(x: number, y: number, z: number) { this.elements = [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]; return this; }
  makeTranslation(x: number, y: number, z: number) { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]; return this; }
  setPosition(x: number, y: number, z: number) { const e = this.elements; e[12] = x; e[13] = y; e[14] = z; return this; }
  scale({ x, y, z }: XYZ) { const e = this.elements; for (let i = 0; i < 4; i++) { e[i] *= x; e[4 + i] *= y; e[8 + i] *= z; } return this; }
  multiply(m: Matrix4) { return this.multiplyMatrices(this, m); }
  premultiply(m: Matrix4) { return this.multiplyMatrices(m, this); }
  multiplyMatrices({ elements: a }: Matrix4, { elements: b }: Matrix4) {
    const [a11, a21, a31, a41, a12, a22, a32, a42, a13, a23, a33, a43, a14, a24, a34, a44] = a, e = this.elements;
    for (let c = 0; c < 16; c += 4) {
      const b1 = b[c], b2 = b[c + 1], b3 = b[c + 2], b4 = b[c + 3];
      _t[c] = a11 * b1 + a12 * b2 + a13 * b3 + a14 * b4; _t[c + 1] = a21 * b1 + a22 * b2 + a23 * b3 + a24 * b4;
      _t[c + 2] = a31 * b1 + a32 * b2 + a33 * b3 + a34 * b4; _t[c + 3] = a41 * b1 + a42 * b2 + a43 * b3 + a44 * b4;
    }
    for (let i = 0; i < 16; i++) e[i] = _t[i];
    return this;
  }
  invert() {
    const [n11, n21, n31, n41, n12, n22, n32, n42, n13, n23, n33, n43, n14, n24, n34, n44] = this.elements;
    const t1 = n11 * n22 - n21 * n12, t2 = n11 * n32 - n31 * n12, t3 = n11 * n42 - n41 * n12, t4 = n21 * n32 - n31 * n22, t5 = n21 * n42 - n41 * n22, t6 = n31 * n42 - n41 * n32;
    const t7 = n13 * n24 - n23 * n14, t8 = n13 * n34 - n33 * n14, t9 = n13 * n44 - n43 * n14, t10 = n23 * n34 - n33 * n24, t11 = n23 * n44 - n43 * n24, t12 = n33 * n44 - n43 * n34;
    const det = t1 * t12 - t2 * t11 + t3 * t10 + t4 * t9 - t5 * t8 + t6 * t7;
    if (det === 0) { this.elements.fill(0); return this; }
    const k = 1 / det;
    this.elements = [
      (n22 * t12 - n32 * t11 + n42 * t10) * k, (n31 * t11 - n21 * t12 - n41 * t10) * k, (n24 * t6 - n34 * t5 + n44 * t4) * k, (n33 * t5 - n23 * t6 - n43 * t4) * k,
      (n32 * t9 - n12 * t12 - n42 * t8) * k, (n11 * t12 - n31 * t9 + n41 * t8) * k, (n34 * t3 - n14 * t6 - n44 * t2) * k, (n13 * t6 - n33 * t3 + n43 * t2) * k,
      (n12 * t11 - n22 * t9 + n42 * t7) * k, (n21 * t9 - n11 * t11 - n41 * t7) * k, (n14 * t5 - n24 * t3 + n44 * t1) * k, (n23 * t3 - n13 * t5 - n43 * t1) * k,
      (n22 * t8 - n12 * t10 - n32 * t7) * k, (n11 * t10 - n21 * t8 + n31 * t7) * k, (n24 * t2 - n14 * t4 - n34 * t1) * k, (n13 * t4 - n23 * t2 + n33 * t1) * k,
    ];
    return this;
  }
  /** 相機看向 target 的旋轉（位置不動） */
  lookAt(eye: XYZ, target: XYZ, up: XYZ) {
    const z = new Vector3().subVectors(eye, target); if (z.lengthSq() === 0) z.z = 1; z.normalize();
    const x = new Vector3().crossVectors(up, z);
    if (x.lengthSq() === 0) { if (Math.abs(up.z) === 1) z.x += 0.0001; else z.z += 0.0001; z.normalize(); x.crossVectors(up, z); }
    x.normalize(); const y = new Vector3().crossVectors(z, x), e = this.elements;
    e[0] = x.x; e[1] = x.y; e[2] = x.z; e[4] = y.x; e[5] = y.y; e[6] = y.z; e[8] = z.x; e[9] = z.y; e[10] = z.z;
    return this;
  }
  makePerspective(left: number, right: number, top: number, bottom: number, near: number, far: number) {
    this.elements = [(2 * near) / (right - left), 0, 0, 0, 0, (2 * near) / (top - bottom), 0, 0, (right + left) / (right - left), (top + bottom) / (top - bottom), -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0];
    return this;
  }
}
const _t = new Array<number>(16).fill(0), ZERO = new Vector3(), ONE = new Vector3(1, 1, 1), _m = new Matrix4();

// ---------- 顏色：存線性值，HSL 也在線性空間算（three.js 的 ColorManagement 開著時就是這樣） ----------
const toLinear = (c: number) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
const toSRGB = (c: number) => (c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 0.41666) - 0.055);
const hue = (p: number, q: number, t: number) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * 6 * (2 / 3 - t) : p; };
export class Color {
  readonly isColor = true;
  r = 1; g = 1; b = 1;
  constructor(r?: number | string | Color, g?: number, b?: number) { if (r !== undefined) { if (g === undefined) this.set(r as string | Color); else this.setRGB(r as number, g, b!); } }
  setRGB(r: number, g: number, b: number) { this.r = r; this.g = g; this.b = b; return this; }
  set(c: string | number | Color) {
    if (typeof c === "object") return this.copy(c);
    if (typeof c === "string") {
      const rgb = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(c);
      if (rgb) return this.setRGB(toLinear(+rgb[1] / 255), toLinear(+rgb[2] / 255), toLinear(+rgb[3] / 255));
      if (!/^#([\da-f]{3}|[\da-f]{6})$/i.test(c)) throw new Error(`不認得的顏色：${c}`);
      c = parseInt(c.length === 4 ? c.slice(1).replace(/./g, "$&$&") : c.slice(1), 16);
    }
    return this.setRGB(toLinear(((c >> 16) & 255) / 255), toLinear(((c >> 8) & 255) / 255), toLinear((c & 255) / 255));
  }
  copy({ r, g, b }: Color) { return this.setRGB(r, g, b); }
  clone() { return new Color().copy(this); }
  lerp(c: Color, k: number) { return this.setRGB(this.r + (c.r - this.r) * k, this.g + (c.g - this.g) * k, this.b + (c.b - this.b) * k); }
  multiplyScalar(s: number) { return this.setRGB(this.r * s, this.g * s, this.b * s); }
  offsetHSL(dh: number, ds: number, dl: number) {
    const { r, g, b } = this, max = Math.max(r, g, b), min = Math.min(r, g, b), mid = (min + max) / 2;
    let h = 0, s = 0;
    if (min !== max) { const d = max - min; s = mid <= 0.5 ? d / (max + min) : d / (2 - max - min); h = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6; }
    h = (((h + dh) % 1) + 1) % 1; s = clamp(s + ds, 0, 1); const l = clamp(mid + dl, 0, 1);
    if (s === 0) return this.setRGB(l, l, l);
    const p = l <= 0.5 ? l * (1 + s) : l + s - l * s, q = 2 * l - p;
    return this.setRGB(hue(q, p, h + 1 / 3), hue(q, p, h), hue(q, p, h - 1 / 3));
  }
  getStyle() { return `rgb(${[this.r, this.g, this.b].map((c) => Math.round(toSRGB(c) * 255)).join()})`; }
  getHexString() { return [this.r, this.g, this.b].map((c) => Math.round(clamp(toSRGB(c) * 255, 0, 255)).toString(16).padStart(2, "0")).join(""); }
  toArray(out: number[] | Float32Array = [], at = 0) { out[at] = this.r; out[at + 1] = this.g; out[at + 2] = this.b; return out; }
}

// ---------- 曲線：場景只拿它擺東西（吊旗、提把上的繩結），彎管本身是打包時做好的 ----------
const cubic = (x0: number, x1: number, x2: number, x3: number, d0: number, d1: number, d2: number) => {
  const t1 = ((x1 - x0) / d0 - (x2 - x0) / (d0 + d1) + (x2 - x1) / d1) * d1, t2 = ((x2 - x1) / d1 - (x3 - x1) / (d1 + d2) + (x3 - x2) / d2) * d1;
  const c2 = -3 * x1 + 3 * x2 - 2 * t1 - t2, c3 = 2 * x1 - 2 * x2 + t1 + t2;
  return (t: number) => { const s = t * t, u = s * t; return x1 + t1 * t + c2 * s + c3 * u; };
};
export class CatmullRomCurve3 {
  private lengths: number[] | null = null;
  constructor(public points: Vector3[] = [], public closed = false) {}
  getPoint(t: number, out = new Vector3()) {
    const { points: P, closed } = this, l = P.length, p = (l - (closed ? 0 : 1)) * t;
    let i = Math.floor(p), w = p - i;
    if (closed) i += i > 0 ? 0 : (Math.floor(Math.abs(i) / l) + 1) * l; else if (w === 0 && i === l - 1) { i = l - 2; w = 1; }
    const p0 = closed || i > 0 ? P[(i - 1) % l] : new Vector3().subVectors(P[0], P[1]).add(P[0]), p1 = P[i % l], p2 = P[(i + 1) % l];
    const p3 = closed || i + 2 < l ? P[(i + 2) % l] : new Vector3().subVectors(P[l - 1], P[l - 2]).add(P[l - 1]);
    let d0 = Math.pow(p0.distanceToSquared(p1), 0.25), d1 = Math.pow(p1.distanceToSquared(p2), 0.25), d2 = Math.pow(p2.distanceToSquared(p3), 0.25);
    if (d1 < 1e-4) d1 = 1; if (d0 < 1e-4) d0 = d1; if (d2 < 1e-4) d2 = d1;
    return out.set(cubic(p0.x, p1.x, p2.x, p3.x, d0, d1, d2)(w), cubic(p0.y, p1.y, p2.y, p3.y, d0, d1, d2)(w), cubic(p0.z, p1.z, p2.z, p3.z, d0, d1, d2)(w));
  }
  getTangent(t: number) { const d = 0.0001; return this.getPoint(Math.min(1, t + d)).sub(this.getPoint(Math.max(0, t - d))).normalize(); }
  /** 照長度走：u 是走了全長的幾成 */
  private even(u: number) {
    if (!this.lengths) { let last = this.getPoint(0), sum = 0; this.lengths = [0]; for (let p = 1; p <= 200; p++) { const next = this.getPoint(p / 200); sum += next.distanceTo(last); this.lengths.push(sum); last = next; } }
    const L = this.lengths, want = u * L[200]; let low = 0, high = 200;
    while (low <= high) { const i = Math.floor(low + (high - low) / 2), d = L[i] - want; if (d < 0) low = i + 1; else if (d > 0) high = i - 1; else { high = i; break; } }
    return L[high] === want ? high / 200 : (high + (want - L[high]) / (L[high + 1] - L[high])) / 200;
  }
  getPointAt(u: number, out?: Vector3) { return this.getPoint(this.even(u), out); }
  getTangentAt(u: number) { return this.getTangent(this.even(u)); }
}
