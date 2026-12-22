// 教學單元的場景在 worker 裡跑的是這一份，不是 three.js：同樣的動作做一遍，兩邊的數字要一樣
import * as REAL from "three";
import { describe, expect, test } from "vitest";
import * as LITE from ".";
import { made, joined } from "./made";
import { printOf } from "./hash";

type Kit = typeof REAL;
const both = <T>(run: (T: Kit) => T) => [run(REAL), run(LITE as unknown as Kit)] as const;
const flat = (v: unknown): number[] => (Array.isArray(v) || ArrayBuffer.isView(v) ? Array.from(v as ArrayLike<unknown>).flatMap(flat) : [typeof v === "boolean" ? +v : (v as number)]);
const same = (run: (T: Kit) => unknown) => {
  const [a, b] = both(run).map(flat);
  expect(b.length).toBe(a.length);
  a.forEach((x, i) => expect(b[i], `第 ${i} 個數字`).toBeCloseTo(x, 9));
};
/** 固定的亂數，兩邊拿到同一串 */
const dice = (n = 7) => () => (n = (n * 16807) % 2147483647) / 2147483647 - 0.5;
const wild = (T: Kit, r: () => number) => new T.Matrix4().compose(new T.Vector3(r() * 9, r() * 9, r() * 9), new T.Quaternion().setFromEuler(new T.Euler(r() * 6, r() * 3, r() * 6)), new T.Vector3(1 + r(), 1 + r(), 1 + r()));

describe("矩陣與向量", () => {
  test("合成、相乘、反矩陣、看向、投影", () => same((T) => {
    const r = dice(), out: unknown[] = [];
    for (let i = 0; i < 20; i++) {
      const a = wild(T, r), b = wild(T, r), v = new T.Vector3(r(), r(), r());
      out.push(a.elements, a.clone().multiply(b).elements, a.clone().premultiply(b).elements, a.clone().invert().elements, a.clone().scale(v).elements, v.clone().applyMatrix4(a).toArray());
      out.push(new T.Matrix4().lookAt(v, new T.Vector3(r(), r(), r()), new T.Vector3(0, 1, 0)).elements, new T.Matrix4().makeRotationY(r()).elements, new T.Matrix4().makeScale(r(), r(), r()).setPosition(1, 2, 3).elements);
    }
    return out;
  }));
  test("四元數：軸角、兩個方向、矩陣、相乘", () => same((T) => {
    const r = dice(11), out: number[] = [];
    const put = (q: REAL.Quaternion) => out.push(q.x, q.y, q.z, q.w);
    for (let i = 0; i < 30; i++) {
      const a = new T.Vector3(r(), r(), r()).normalize(), b = new T.Vector3(r(), r(), r()).normalize(), q = new T.Quaternion().setFromAxisAngle(a, r() * 6), p = new T.Quaternion().setFromUnitVectors(a, b);
      put(q); put(p); put(q.clone().multiply(p)); put(q.clone().premultiply(p)); put(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeRotationFromQuaternion(q)));
      out.push(...a.clone().applyQuaternion(q).toArray(), a.distanceTo(b), a.dot(b), ...a.clone().lerp(b, 0.3).setLength(2).toArray());
    }
    put(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(0, -1, 0)));
    return out;
  }));
  test("旋轉角度跟四元數互相同步", () => same((T) => {
    const o = new T.Object3D(), out: number[] = [];
    const put = () => out.push(o.rotation.x, o.rotation.y, o.rotation.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w);
    o.rotation.set(0.3, -0.8, 1.9); put(); o.rotation.y += 0.4; put();
    o.quaternion.setFromAxisAngle(new T.Vector3(0.6, 0, 0.8), 1.1); put(); o.quaternion.multiply(new T.Quaternion(0, 0.6, 0, 0.8)); put();
    o.rotation.set(0.2, Math.PI / 2, 0); o.quaternion.copy(o.quaternion.clone()); put();
    return out;
  }));
});

test("顏色：#hex、調整色相、換回字串", () => {
  const [a, b] = both((T) => ["#f4b942", "#1f7fa8", "#fff", "#000000", "#7f7f7f", "#b03a2e"].flatMap((hex) => {
    const c = new T.Color(hex), d = c.clone().offsetHSL(0.07, -0.1, 0.08), e = c.clone().lerp(d, 0.4).multiplyScalar(0.8);
    return [c, d, e].flatMap((x) => [x.r.toFixed(9), x.g.toFixed(9), x.b.toFixed(9), x.getStyle(), x.getHexString(), new T.Color(x.getStyle()).r.toFixed(9)]);
  }) as unknown as object) as unknown as [string[], string[]];
  expect(b).toEqual(a);
});

test("曲線上的位置與方向", () => same((T) => [false, true].flatMap((closed) => {
  const curve = new T.CatmullRomCurve3([[0, 0, 0], [1, 2, 0.5], [3, 1.5, -1], [4, 3, 0], [6, 0, 2]].map(([x, y, z]) => new T.Vector3(x, y, z)), closed);
  return [0, 0.1, 0.33, 0.5, 0.77, 1].flatMap((t) => [curve.getPoint(t), curve.getTangent(t), curve.getPointAt(t), curve.getTangentAt(t)].flatMap((v) => v.toArray()));
})));

test("場景樹：巢狀、複製、換爸爸、自己給矩陣", () => same((T) => {
  const root = new T.Group(), a = new T.Group(), b = new T.Mesh(), c = new T.Mesh(), out: unknown[] = [];
  root.position.set(1, 2, 3); root.rotation.y = 0.7; a.scale.set(2, 0.5, 1); a.rotation.set(0.2, 0, -0.4); b.position.x = 3; b.castShadow = true; b.renderOrder = 2; c.matrixAutoUpdate = false; c.matrix.makeRotationY(1).setPosition(0, 4, 0);
  root.add(a, c); a.add(b);
  const copy = a.clone(); copy.position.z = -5; root.add(copy);
  root.updateMatrixWorld(true);
  root.traverse((o) => out.push(o.matrixWorld.elements, o.castShadow, o.renderOrder, o.children.length));
  c.add(b); b.position.y = 1; out.push(b.localToWorld(new T.Vector3(1, 1, 1)).toArray(), b.worldToLocal(new T.Vector3(1, 1, 1)).toArray(), b.getWorldPosition(new T.Vector3()).toArray(), a.children.length);
  root.remove(c); out.push(root.children.length, c.parent === null);
  return out;
}));

test("一次畫很多個：矩陣、顏色", () => same((T) => {
  const m = new T.InstancedMesh(new T.BufferGeometry(), undefined, 3), r = dice(5), back = new T.Matrix4(), base = Array.from(m.instanceMatrix.array);
  for (let i = 0; i < 3; i++) { m.setMatrixAt(i, wild(T, r)); m.setColorAt(i, new T.Color("#f4b942")); }
  m.getMatrixAt(1, back);
  return [base, m.instanceMatrix.array, m.instanceColor!.array, back.elements];
}));

test("鏡頭：切一塊畫面、看向、射線打到地面、東西投影到畫面上的框", () => same((T) => {
  const cam = new T.PerspectiveCamera(26, 1, 4, 900), ray = new T.Raycaster(), out: unknown[] = [];
  cam.position.set(30, 40, 60); cam.lookAt(new T.Vector3(2, 1, -4)); cam.setViewOffset(900, 700, -120, 40, 1280, 800); cam.updateMatrixWorld();
  out.push(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements, new T.Vector3(3, 2, 1).project(cam).toArray());
  ray.setFromCamera(new T.Vector2(0.2, -0.3), cam);
  out.push(ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -2), new T.Vector3())!.toArray(), ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -200), new T.Vector3()) === null);
  const box = new T.Box3(new T.Vector3(-1, 0, -2), new T.Vector3(1, 3, 2)).applyMatrix4(wild(T, dice(3)));
  out.push(box.min.toArray(), box.max.toArray());
  return out;
}));

describe("形狀只記指紋", () => {
  const box = (...a: number[]) => new LITE.BoxGeometry(...a);
  const print = (g: LITE.BufferGeometry) => printOf(g);
  test("做法一樣指紋就一樣，差一點就不一樣", () => {
    expect(print(box(1, 2, 3).rotateX(0.5).translate(1, 0, 0))).toBe(print(box(1, 2, 3).rotateX(0.5).translate(1, 0, 0)));
    const all = [box(1, 2, 3), box(1, 3, 2), new LITE.SphereGeometry(1, 2, 3), box(1, 2, 3).rotateX(0.5), box(1, 2, 3).rotateY(0.5), box(1, 2, 3).scale(1, 1, 1.001), box(1, 2, 3).translate(1, 0, 0).rotateX(0.5), box(1, 2, 3).rotateX(0.5).translate(1, 0, 0), LITE.mergeGeometries([box(1, 2, 3)]), made("a", [1], () => 0), made("a", [2], () => 0), joined([{ geometry: box(1, 2, 3), matrix: new LITE.Matrix4() }]), new LITE.BufferGeometry()].map(print);
    expect(new Set(all).size).toBe(all.length);
    expect(all.at(-1)).toBe(0);
  });
  test("複製帶著指紋，原本的不變", () => { const g = box(1, 1, 1), was = print(g), copy = g.clone(); expect(print(copy)).toBe(was); copy.rotateZ(1); expect(print(g)).toBe(was); expect(print(copy)).not.toBe(was); });
  test("輪廓的每一筆、每一個洞都算", () => {
    const shape = (hole: number) => { const s = new LITE.Shape(); s.moveTo(0, 0); s.lineTo(1, 0); s.lineTo(1, 1); const h = new LITE.Path(); h.absarc(0.5, 0.3, hole, 0, 6, true); s.holes.push(h); return print(new LITE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })); };
    expect(shape(0.1)).toBe(shape(0.1)); expect(shape(0.1)).not.toBe(shape(0.11));
  });
  test("想讀頂點就講清楚怎麼改", () => expect(() => box(1, 1, 1).attributes).toThrow("made()"));
});
