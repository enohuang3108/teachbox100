// 教學單元的場景程式（components/<單元>/place.js）在自己引擎的 worker 裡用的 three.js 替身。
// 場景程式只有一份：開發用的 /three/<單元> 跑真的 three.js，worker 跑這一份（打包時把 three 換過來，scripts/launcher/build-worker.mjs）。
// 場景樹、矩陣、顏色照 three.js 算；形狀不真的做，只留指紋（hash.ts），頂點是打包時用真的 three.js 做好放在場景檔裡的。
// 沒有的功能就是場景用不到；新場景用到了再加，並在 three-lite.test.ts 補對照。
import { newCanvas } from "../canvas";
import type { TextureSlot } from "../renderer";
import { seed, turn } from "./hash";
import { CatmullRomCurve3, Color, Euler, Matrix4, Quaternion, Vector2, Vector3, clamp, type XYZ } from "./math";

export { CatmullRomCurve3, Color, Euler, Matrix4, Quaternion, Vector2, Vector3 };
export const SRGBColorSpace = "srgb", FrontSide = 0, BackSide = 1, DoubleSide = 2;
export const MathUtils = {
  clamp,
  smoothstep(x: number, min: number, max: number) { if (x <= min) return 0; if (x >= max) return 1; x = (x - min) / (max - min); return x * x * (3 - 2 * x); },
};

// ---------- 形狀：只有指紋 ----------
export class BufferGeometry {
  readonly isBufferGeometry = true; readonly isLite = true;
  /** 指紋；空的形狀（合併之後留下的殼）是 0，不畫 */
  a = 0; b = 0;
  /** 真的形狀有的有索引、有的沒有，做法一樣結果就一樣：一律當作沒有 */
  index = null;
  get attributes(): never { throw new Error("worker 裡的形狀沒有頂點：直接改頂點的要包在 made()（lib/gl/made.js）"); }
  private op(kind: string, args: ArrayLike<unknown>) { turn(this, kind, args); return this; }
  rotateX(a: number) { return this.op("rx", [a]); }
  rotateY(a: number) { return this.op("ry", [a]); }
  rotateZ(a: number) { return this.op("rz", [a]); }
  translate(x: number, y: number, z: number) { return this.op("t", [x, y, z]); }
  scale(x: number, y: number, z: number) { return this.op("s", [x, y, z]); }
  applyMatrix4(m: Matrix4) { return this.op("m", [m]); }
  applyQuaternion(q: Quaternion) { return this.op("q", [q]); }
  toNonIndexed() { return this; }
  clone() { const g = new BufferGeometry(); g.a = this.a; g.b = this.b; return g; }
  dispose() {}
}
/** 指紋的類別名要跟打包那一側一樣（scripts/launcher/practice/three-real.js） */
const shape = (kind: string) => class extends BufferGeometry { constructor(...args: unknown[]) { super(); seed(this, kind, args); } };
export const BoxGeometry = shape("Box"), SphereGeometry = shape("Sphere"), CylinderGeometry = shape("Cylinder"), ConeGeometry = shape("Cone"), TorusGeometry = shape("Torus"), PlaneGeometry = shape("Plane"), CircleGeometry = shape("Circle"),
  IcosahedronGeometry = shape("Icosahedron"), DodecahedronGeometry = shape("Dodecahedron"), CapsuleGeometry = shape("Capsule"), LatheGeometry = shape("Lathe"), TubeGeometry = shape("Tube"), ExtrudeGeometry = shape("Extrude"), RingGeometry = shape("Ring"), RoundedBoxGeometry = shape("RoundedBox");
export const mergeGeometries = (list: BufferGeometry[]) => { const g = new BufferGeometry(); seed(g, "merge", [list]); return g; };

/** 輪廓：只記下畫了哪些線，給 ExtrudeGeometry 算指紋 */
export class Path {
  steps: unknown[] = [];
  constructor(points?: Vector2[]) { if (points) this.steps.push("P", points); }
  private step(kind: string, args: unknown[]) { this.steps.push(kind, ...args); return this; }
  moveTo(...a: number[]) { return this.step("M", a); }
  lineTo(...a: number[]) { return this.step("L", a); }
  quadraticCurveTo(...a: number[]) { return this.step("Q", a); }
  bezierCurveTo(...a: number[]) { return this.step("C", a); }
  absarc(...a: unknown[]) { return this.step("A", a); }
  closePath() { return this.step("Z", []); }
}
export class Shape extends Path { holes: Path[] = []; }

// ---------- 場景樹 ----------
export class Object3D {
  readonly isObject3D = true;
  name = "";
  parent: Object3D | null = null;
  children: Object3D[] = [];
  position = new Vector3(); rotation = new Euler(); quaternion = new Quaternion(); scale = new Vector3(1, 1, 1);
  matrix = new Matrix4(); matrixWorld = new Matrix4();
  /** false：matrix 是別人給好的，不從 position、rotation、scale 算 */
  matrixAutoUpdate = true;
  visible = true; castShadow = false; receiveShadow = false; frustumCulled = true; renderOrder = 0;
  constructor() {
    let busy = false;
    const sync = (run: () => void) => () => { if (busy) return; busy = true; run(); busy = false; };
    this.rotation.changed = sync(() => this.quaternion.setFromEuler(this.rotation));
    this.quaternion.changed = sync(() => this.rotation.setFromQuaternion(this.quaternion));
  }
  add(...list: Object3D[]) { for (const o of list) { o.removeFromParent(); o.parent = this; this.children.push(o); } return this; }
  remove(...list: Object3D[]) { for (const o of list) { const i = this.children.indexOf(o); if (i >= 0) { this.children.splice(i, 1); o.parent = null; } } return this; }
  removeFromParent() { this.parent?.remove(this); return this; }
  traverse(visit: (o: Object3D) => void) { visit(this); for (const o of this.children) o.traverse(visit); }
  updateMatrix() { this.matrix.compose(this.position, this.quaternion, this.scale); }
  private place() { if (this.matrixAutoUpdate) this.updateMatrix(); if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix); }
  updateMatrixWorld(_force?: boolean) { this.place(); for (const o of this.children) o.updateMatrixWorld(); }
  updateWorldMatrix(up: boolean, down: boolean) { if (up) this.parent?.updateWorldMatrix(true, false); this.place(); if (down) for (const o of this.children) o.updateWorldMatrix(false, true); }
  localToWorld(v: Vector3) { this.updateWorldMatrix(true, false); return v.applyMatrix4(this.matrixWorld); }
  worldToLocal(v: Vector3) { this.updateWorldMatrix(true, false); return v.applyMatrix4(new Matrix4().copy(this.matrixWorld).invert()); }
  getWorldPosition(v: Vector3) { this.updateWorldMatrix(true, false); return v.setFromMatrixPosition(this.matrixWorld); }
  protected blank(): Object3D { return new Object3D(); }
  clone(): Object3D {
    const o = this.blank();
    o.name = this.name; o.position.copy(this.position); o.quaternion.copy(this.quaternion); o.scale.copy(this.scale);
    o.matrix.copy(this.matrix); o.matrixWorld.copy(this.matrixWorld); o.matrixAutoUpdate = this.matrixAutoUpdate;
    o.visible = this.visible; o.castShadow = this.castShadow; o.receiveShadow = this.receiveShadow; o.renderOrder = this.renderOrder;
    for (const c of this.children) o.add(c.clone());
    return o;
  }
}
export class Group extends Object3D { protected override blank() { return new Group(); } }
export class Scene extends Object3D { background: Color | null = null; }
/** 材質：平塗的是 toon.ts 做的，貼圖片的是 picture.ts 做的 */
export interface Material { side: number; transparent: boolean; dispose(): void }
export class Mesh extends Object3D {
  readonly isMesh = true;
  constructor(public geometry: BufferGeometry = new BufferGeometry(), public material: Material = new MeshBasicMaterial()) { super(); }
  protected override blank(): Mesh { return new Mesh(this.geometry, this.material); }
}
/** 改過就要重新上傳的陣列 */
class Uploaded { version = 1; constructor(public array: Float32Array) {} set needsUpdate(yes: boolean) { if (yes) this.version++; } }
export class InstancedMesh extends Mesh {
  readonly isInstancedMesh = true;
  instanceMatrix: Uploaded; instanceColor: Uploaded | null = null;
  constructor(geometry: BufferGeometry, material: Material, public count: number) {
    super(geometry, material);
    this.instanceMatrix = new Uploaded(new Float32Array(count * 16));
    for (let i = 0; i < count; i++) this.instanceMatrix.array.set(IDENTITY.elements, i * 16);
  }
  setMatrixAt(i: number, m: Matrix4) { this.instanceMatrix.array.set(m.elements, i * 16); }
  getMatrixAt(i: number, m: Matrix4) { m.fromArray(this.instanceMatrix.array, i * 16); }
  setColorAt(i: number, c: Color) { c.toArray((this.instanceColor ??= new Uploaded(new Float32Array(this.instanceMatrix.array.length / 16 * 3).fill(1))).array, i * 3); }
}
const IDENTITY = new Matrix4();

// ---------- 鏡頭與射線 ----------
export class PerspectiveCamera extends Object3D {
  matrixWorldInverse = new Matrix4(); projectionMatrix = new Matrix4(); projectionMatrixInverse = new Matrix4();
  constructor(public fov = 50, public aspect = 1, public near = 0.1, public far = 2000) { super(); }
  lookAt(target: XYZ) { this.quaternion.setFromRotationMatrix(new Matrix4().lookAt(this.position, target, UP)); }
  setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number) {
    this.aspect = fullWidth / fullHeight;
    let top = this.near * Math.tan((Math.PI / 180) * 0.5 * this.fov), h = 2 * top, w = this.aspect * h, left = -0.5 * w;
    left += (x * w) / fullWidth; top -= (y * h) / fullHeight; w *= width / fullWidth; h *= height / fullHeight;
    this.projectionMatrix.makePerspective(left, left + w, top, top - h, this.near, this.far);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
  override updateMatrixWorld() { super.updateMatrixWorld(); this.matrixWorldInverse.copy(this.matrixWorld).invert(); }
}
const UP = new Vector3(0, 1, 0);
export class Plane { constructor(public normal = new Vector3(1, 0, 0), public constant = 0) {} }
export class Raycaster {
  ray = {
    origin: new Vector3(), direction: new Vector3(),
    intersectPlane({ normal, constant }: Plane, out: Vector3) {
      const down = normal.dot(this.direction), t = down === 0 ? -1 : -(this.origin.dot(normal) + constant) / down;
      return t < 0 ? null : out.copy(this.origin).addScaledVector(this.direction, t);
    },
  };
  setFromCamera({ x, y }: { x: number; y: number }, cam: PerspectiveCamera) {
    this.ray.origin.setFromMatrixPosition(cam.matrixWorld);
    this.ray.direction.set(x, y, 0.5).unproject(cam).sub(this.ray.origin).normalize();
  }
}
export class Box3 {
  constructor(public min = new Vector3(Infinity, Infinity, Infinity), public max = new Vector3(-Infinity, -Infinity, -Infinity)) {}
  applyMatrix4(m: Matrix4) {
    const p = new Vector3(), { min, max } = this, lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(m);
      lo.set(Math.min(lo.x, p.x), Math.min(lo.y, p.y), Math.min(lo.z, p.z)); hi.set(Math.max(hi.x, p.x), Math.max(hi.y, p.y), Math.max(hi.z, p.z));
    }
    this.min = lo; this.max = hi;
    return this;
  }
}

// ---------- 貼圖 ----------
export class Texture {
  /** 渲染器認的是這個（renderer.setTexture） */
  readonly slot: TextureSlot = { slot: true };
  colorSpace = ""; anisotropy = 1;
  /** 內容換過幾次；0 是還沒有圖 */
  version = 0;
  constructor(public image: OffscreenCanvas | ImageBitmap | null = null) {}
  set needsUpdate(yes: boolean) { if (yes) this.version++; }
  dispose() {}
}
export class CanvasTexture extends Texture { constructor(image: OffscreenCanvas) { super(image); this.version = 1; } }
/** 圖從哪裡抓、什麼時候開始抓：滑到連結預熱時先不抓，才不會跟換頁要的 JS 搶頻寬（worker 的 practice-lite/world.ts 設定） */
export const loading = { origin: "", ready: Promise.resolve() as Promise<unknown> };
export class TextureLoader {
  load(url: string, done?: () => void) {
    const map = new Texture();
    void loading.ready.then(async () => {
      const res = await fetch(loading.origin + url, { priority: "low" } as RequestInit);
      if (!res.ok) return;
      map.image = await createImageBitmap(await res.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none" });
      map.version++; done?.();
    }).catch(() => {});
    return map;
  }
}
export class MeshBasicMaterial implements Material {
  readonly kind = "basic";
  color: Color; map: Texture | null; transparent: boolean; opacity: number; side: number; depthWrite: boolean;
  constructor({ color = "#ffffff", map = null, transparent = false, opacity = 1, side = FrontSide, depthWrite = true }: { color?: string | Color; map?: Texture | null; transparent?: boolean; opacity?: number; side?: number; depthWrite?: boolean } = {}) {
    this.color = new Color(color); this.map = map; this.transparent = transparent; this.opacity = opacity; this.side = side; this.depthWrite = depthWrite;
  }
  dispose() {}
}
export { newCanvas };
