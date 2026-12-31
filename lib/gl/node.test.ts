import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { Draw } from "./renderer";
import { Node } from "./node";
import { quatAxisAngle, quatMul, quatSlerp } from "./quat";

// 場景樹的世界矩陣要跟 three.js 的 Object3D 一模一樣：首頁、城堡戰的動畫程式是從 three.js 版照抄的
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; })();
const draw = () => ({ visible: true }) as unknown as Draw;

describe("Node", () => {
  it("三層父子、任意位置旋轉縮放：世界矩陣跟 three.js 一樣", () => {
    const ours = [new Node(), new Node(), new Node()], theirs = [new THREE.Object3D(), new THREE.Object3D(), new THREE.Object3D()];
    ours[0].add(ours[1]); ours[1].add(ours[2]); theirs[0].add(theirs[1]); theirs[1].add(theirs[2]);
    for (let round = 0; round < 5; round++) {
      ours.forEach((n, i) => {
        const p = [rnd() * 9, rnd() * 9, rnd() * 9], r = [rnd() * 3, rnd() * 3, rnd() * 3], s = [1 + rnd() * 0.5, 1 + rnd() * 0.5, 1 + rnd() * 0.5];
        n.position.set(p[0], p[1], p[2]); n.rotation.set(r[0], r[1], r[2]); n.scale.set(s[0], s[1], s[2]);
        theirs[i].position.set(p[0], p[1], p[2]); theirs[i].rotation.set(r[0], r[1], r[2]); theirs[i].scale.set(s[0], s[1], s[2]);
      });
      ours[0].updateWorld();
      theirs[0].updateMatrixWorld(true);
      ours.forEach((n, i) => n.matrixWorld.forEach((v, k) => expect(v).toBeCloseTo(theirs[i].matrixWorld.elements[k], 4)));
    }
  });

  it("樹根上面那層固定的矩陣也乘進去", () => {
    const parent = new THREE.Object3D(), child = new THREE.Object3D();
    parent.position.set(3, -2, 5); parent.scale.setScalar(0.7); parent.add(child);
    child.position.set(1, 2, 3); child.rotation.y = 0.8;
    parent.updateMatrixWorld(true);
    const n = new Node();
    n.position.set(1, 2, 3); n.rotation.y = 0.8;
    n.updateWorld(parent.matrixWorld.elements);
    n.matrixWorld.forEach((v, k) => expect(v).toBeCloseTo(child.matrixWorld.elements[k], 4));
  });

  it("只改一個子節點：兄弟節點不重算；父節點藏起來，底下的繪製都不畫", () => {
    const root = new Node(), a = new Node(), b = new Node();
    root.add(a, b);
    const da = draw(), db = draw();
    a.draws.push(da); b.draws.push(db);
    root.updateWorld();
    const before = b.matrixWorld.slice();
    b.matrixWorld.fill(42); // 如果被重算，會被蓋回正確值
    a.position.x = 5;
    root.updateWorld();
    expect(a.matrixWorld[12]).toBe(5);
    expect(Array.from(b.matrixWorld)).toEqual(new Array(16).fill(42));
    b.matrixWorld.set(before);
    root.visible = false;
    root.updateWorld();
    expect(da.visible).toBe(false);
    expect(db.visible).toBe(false);
    root.visible = true;
    b.visible = false;
    root.updateWorld();
    expect(da.visible).toBe(true);
    expect(db.visible).toBe(false);
  });

  it("四元數：設了就照四元數轉，乘法與 slerp 跟 three.js 一樣", () => {
    const a = quatAxisAngle([0, 1, 0], 0.7), b = quatAxisAngle([0.6, 0, 0.8], 2.1);
    const ta = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7), tb = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.6, 0, 0.8), 2.1);
    quatMul(a, b).forEach((v, k) => expect(v).toBeCloseTo(ta.clone().multiply(tb).toArray()[k], 6));
    quatSlerp(a, b, 0.3).forEach((v, k) => expect(v).toBeCloseTo(ta.clone().slerp(tb, 0.3).toArray()[k], 6));
    const n = new Node(), o = new THREE.Object3D();
    n.position.set(1, 2, 3); n.scale.set(2, 1, 0.5); n.setQuaternion(quatMul(a, b));
    o.position.set(1, 2, 3); o.scale.set(2, 1, 0.5); o.quaternion.copy(ta.clone().multiply(tb));
    n.updateWorld(); o.updateMatrixWorld(true);
    n.matrixWorld.forEach((v, k) => expect(v).toBeCloseTo(o.matrixWorld.elements[k], 5));
  });
});
