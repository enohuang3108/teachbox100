// 自己引擎的場景樹：照 three.js 的 Object3D 寫法（position.set、rotation.y = …、scale.setScalar、visible、children），
// 搬 three.js 版的動畫程式時幾乎照抄。只做會動的物件：不會動的照舊在匯出時烘成一大批，不進這棵樹。
// 只重算改過的：position／rotation／scale 一改就標記，updateWorld 只乘有標記的那一支。
// 城堡戰模擬內部另有 obj.ts 的 Obj（四元數、整棵重算），不要混用：Node 給照抄 three.js 動畫的物件。
import type { Draw } from "./renderer";
import type { M4, V3 } from "./math";
import type { Quat } from "./quat";

type Listener = () => void;

/** three.js 的 Vector3（只留動畫用得到的）。改值會通知擁有它的節點 */
export class Vec3 {
  private _x: number; private _y: number; private _z: number;
  onChange: Listener = () => {};
  constructor(x = 0, y = 0, z = 0) { this._x = x; this._y = y; this._z = z; }
  get x() { return this._x; } set x(v) { this._x = v; this.onChange(); }
  get y() { return this._y; } set y(v) { this._y = v; this.onChange(); }
  get z() { return this._z; } set z(v) { this._z = v; this.onChange(); }
  set(x: number, y: number, z: number) { this._x = x; this._y = y; this._z = z; this.onChange(); return this; }
  setScalar(s: number) { return this.set(s, s, s); }
  copy(v: { x: number; y: number; z: number }) { return this.set(v.x, v.y, v.z); }
  multiplyScalar(s: number) { return this.set(this._x * s, this._y * s, this._z * s); }
  toArray(): V3 { return [this._x, this._y, this._z]; }
}

/** three.js 的 Euler，順序固定 XYZ（three.js 預設，首頁與城堡戰都沒改過） */
export class Euler extends Vec3 {}

let nextId = 1;

export class Node {
  readonly id = nextId++;
  name = "";
  readonly position = new Vec3();
  readonly rotation = new Euler();
  readonly scale = new Vec3(1, 1, 1);
  private _visible = true;
  /** 有設就用四元數轉（骰子翻滾），不看 rotation */
  private _quaternion: Quat | null = null;
  parent: Node | null = null;
  readonly children: Node[] = [];
  /** 掛在這個節點上的繪製（形狀在節點自己的座標裡） */
  readonly draws: Draw[] = [];
  /** 區域矩陣、世界矩陣（行優先，跟 three.js 一樣） */
  readonly matrix = new Float32Array(16) as M4;
  readonly matrixWorld = new Float32Array(16) as M4;
  /** 自己的 TRS 改了，區域矩陣要重算 */
  private local = true;
  /** 世界矩陣或可見性要往下更新 */
  private world = true;
  userData: Record<string, unknown> = {};

  constructor() {
    const mark = () => { this.local = true; this.world = true; };
    this.position.onChange = mark; this.rotation.onChange = mark; this.scale.onChange = mark;
  }
  get quaternion() { return this._quaternion; }
  /** three.js 的 quaternion.copy(q)：之後這個節點照四元數轉；null 換回 rotation */
  setQuaternion(q: Quat | null) { this._quaternion = q ? [...q] : null; this.local = true; this.world = true; }
  get visible() { return this._visible; }
  set visible(v: boolean) { if (v !== this._visible) { this._visible = v; this.world = true; } }

  add(...nodes: Node[]) {
    for (const n of nodes) { n.parent?.remove(n); n.parent = this; this.children.push(n); n.world = true; }
    return this;
  }
  remove(n: Node) {
    const i = this.children.indexOf(n);
    if (i >= 0) { this.children.splice(i, 1); n.parent = null; }
    return this;
  }
  /** three.js 的 clone()：整支複製，形狀與材質共用（GPU 上只有一份），繪製項目各自一份；新的繪製要自己交給渲染器 */
  clone(): Node {
    const n = new Node();
    n.name = this.name;
    n.position.copy(this.position); n.rotation.copy(this.rotation); n.scale.copy(this.scale);
    n.visible = this._visible; n.setQuaternion(this._quaternion);
    n.userData = { ...this.userData };
    for (const d of this.draws) n.draws.push({ ...d, model: n.matrixWorld, dirty: true });
    for (const c of this.children) n.add(c.clone());
    return n;
  }
  /** 這一支底下所有的繪製（交給渲染器用） */
  drawsDeep(out: Draw[] = []) { out.push(...this.draws); for (const c of this.children) c.drawsDeep(out); return out; }
  traverse(fn: (n: Node) => void) { fn(this); for (const c of this.children) c.traverse(fn); }
  getObjectByName(name: string): Node | undefined {
    if (this.name === name) return this;
    for (const c of this.children) { const hit = c.getObjectByName(name); if (hit) return hit; }
    return undefined;
  }

  /** 照 TRS 組區域矩陣（three.js 的 Matrix4.compose，旋轉是 XYZ 順序的 Euler） */
  private compose() {
    const [sx, sy, sz] = this.scale.toArray();
    if (this._quaternion) {
      // three.js 的 Matrix4.compose
      const [x, y, z, w] = this._quaternion, m = this.matrix, x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      m[0] = (1 - (yy + zz)) * sx; m[1] = (xy + wz) * sx; m[2] = (xz - wy) * sx; m[3] = 0;
      m[4] = (xy - wz) * sy; m[5] = (1 - (xx + zz)) * sy; m[6] = (yz + wx) * sy; m[7] = 0;
      m[8] = (xz + wy) * sz; m[9] = (yz - wx) * sz; m[10] = (1 - (xx + yy)) * sz; m[11] = 0;
      m[12] = this.position.x; m[13] = this.position.y; m[14] = this.position.z; m[15] = 1;
      return;
    }
    const [x, y, z] = this.rotation.toArray();
    const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
    const ae = a * e, af = a * f, be = b * e, bf = b * f, m = this.matrix;
    m[0] = c * e * sx; m[4] = -c * f * sy; m[8] = d * sz;
    m[1] = (af + be * d) * sx; m[5] = (ae - bf * d) * sy; m[9] = -b * c * sz;
    m[2] = (bf - ae * d) * sx; m[6] = (be + af * d) * sy; m[10] = a * c * sz;
    m[3] = 0; m[7] = 0; m[11] = 0;
    m[12] = this.position.x; m[13] = this.position.y; m[14] = this.position.z; m[15] = 1;
  }

  /**
   * 更新世界矩陣與繪製的可見性：只重算改過的那一支（自己或祖先改了才乘）。
   * 回傳這一支有沒有東西改了。parentMatrix 是樹根上面那層固定的世界矩陣（匯出時記下來的）。
   */
  updateWorld(parentMatrix: ArrayLike<number> | null = null, parentChanged = false, parentVisible = true): boolean {
    if (this.local) { this.compose(); this.local = false; }
    const changed = this.world || parentChanged;
    const shown = parentVisible && this._visible;
    if (changed) {
      if (this.parent) mul(this.matrixWorld, this.parent.matrixWorld, this.matrix);
      else if (parentMatrix) mul(this.matrixWorld, parentMatrix, this.matrix);
      else this.matrixWorld.set(this.matrix);
      for (const d of this.draws) { d.model = this.matrixWorld; d.visible = shown; }
      this.world = false;
    }
    let any = changed;
    for (const c of this.children) any = c.updateWorld(null, changed, shown) || any;
    return any;
  }
}

/** out = a × b（行優先 4×4） */
function mul(out: M4, a: ArrayLike<number>, b: ArrayLike<number>) {
  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    out[i * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[i * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[i * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[i * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
}
