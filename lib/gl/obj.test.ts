import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { compose, decompose, eulerFromQuat, quatFromEuler, quatFromUnitVectors } from "./obj";

// 自己引擎的物件運算要跟 three.js 一樣，城堡戰的碎塊、大招才會長得跟原本一樣
const close = (a: ArrayLike<number>, b: ArrayLike<number>) => Array.from(a).forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

describe("自己引擎的物件運算跟 three.js 一樣", () => {
  it("歐拉角、四元數、矩陣", () => {
    for (const e of [[0.3, -1.2, 2.1], [Math.PI / 2, 0.1, -0.4], [0, 0, 0]] as [number, number, number][]) {
      const q = quatFromEuler(e), tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(...e));
      close(q, tq.toArray());
      close(eulerFromQuat(q), new THREE.Euler().setFromQuaternion(tq).toArray().slice(0, 3) as number[]);
      const m = compose(new Float32Array(16), [1, 2, 3], q, [2, 0.5, 1.5]);
      const tm = new THREE.Matrix4().compose(new THREE.Vector3(1, 2, 3), tq, new THREE.Vector3(2, 0.5, 1.5));
      close(m, tm.elements);
      const d = decompose(m);
      close(d.p, [1, 2, 3]);
      close(d.s, [2, 0.5, 1.5]);
      close(compose(new Float32Array(16), d.p, d.q, d.s), tm.elements);
    }
  });
  it("把向上的方向轉到任意方向", () => {
    for (const to of [[0, 1, 0], [1, 0, 0], [0, -1, 0], [0.6, 0.8, 0]] as [number, number, number][]) {
      close(quatFromUnitVectors([0, 1, 0], to), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...to)).toArray());
    }
  });
});
