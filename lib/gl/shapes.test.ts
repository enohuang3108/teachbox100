import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { boxShape, cylinderShape, dodecahedronShape, extrudeShape, flatGeo, icosahedronShape, latheShape, sphereShape, tetrahedronShape, torusShape } from "./shapes";

const V = (p: ArrayLike<number>, i: number) => new THREE.Vector3(p[i], p[i + 1], p[i + 2]);
/** 三角形照平面分組：法線、離原點多遠、總面積。同一個平面切成哪幾個三角形不影響平面著色的畫面 */
function planes(pos: ArrayLike<number>) {
  const out: { n: THREE.Vector3; d: number; area: number }[] = [];
  for (let i = 0; i < pos.length; i += 9) {
    const [a, b, c] = [V(pos, i), V(pos, i + 3), V(pos, i + 6)], n = b.clone().sub(a).cross(c.clone().sub(a)), area = n.length() / 2;
    if (area < 1e-7) continue;
    n.normalize();
    const d = n.dot(a), hit = out.find((o) => o.n.distanceTo(n) < 1e-3 && Math.abs(o.d - d) < 1e-3);
    if (hit) hit.area += area; else out.push({ n, d, area });
  }
  return out;
}
const corners = (pos: ArrayLike<number>) => new Set(Array.from({ length: pos.length / 3 }, (_, i) => V(pos, i * 3).toArray().map((x) => (x + 0).toFixed(4).replace("-0.0000", "0.0000")).join()));
function same(mine: number[], g: THREE.BufferGeometry) {
  const ref = (g.index ? g.toNonIndexed() : g).attributes.position.array;
  expect(mine.length).toBe(ref.length);
  expect([...corners(mine)].sort()).toEqual([...corners(ref)].sort());
  const a = planes(mine), b = planes(ref);
  expect(a.length).toBe(b.length);
  for (const p of b) expect(a.find((o) => o.n.distanceTo(p.n) < 2e-3 && Math.abs(o.d - p.d) < 1e-3)?.area ?? 0).toBeCloseTo(p.area, 4);
}

describe("執行時做的形狀跟 three.js 一樣（頂點、每個面的方向與面積）", () => {
  it("方塊", () => same(boxShape(0.9, 0.16, 0.56), new THREE.BoxGeometry(0.9, 0.16, 0.56)));
  it("圓柱、上下不一樣粗的圓柱", () => {
    same(cylinderShape(0.13, 0.13, 0.09, 12), new THREE.CylinderGeometry(0.13, 0.13, 0.09, 12));
    same(cylinderShape(0.11, 0.08, 0.28, 12), new THREE.CylinderGeometry(0.11, 0.08, 0.28, 12));
  });
  it("圓錐", () => same(cylinderShape(0, 0.46, 0.65, 6), new THREE.ConeGeometry(0.46, 0.65, 6)));
  it("四面體、二十面體、十二面體", () => {
    same(tetrahedronShape(), new THREE.TetrahedronGeometry(1));
    same(icosahedronShape(), new THREE.IcosahedronGeometry(1, 0));
    same(dodecahedronShape(), new THREE.DodecahedronGeometry(1, 0));
  });
  it("球、只有上半的球殼", () => {
    same(sphereShape(0.4, 12, 9), new THREE.SphereGeometry(0.4, 12, 9));
    same(sphereShape(0.54, 24, 10, 0.46), new THREE.SphereGeometry(0.54, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.46));
  });
  it("轉一圈的外輪廓、圓環", () => {
    const outline = [[0, 0.66], [0.4, 0.68], [0.74, 1.1], [0, 1.2]] as [number, number][];
    same(latheShape(outline, 28), new THREE.LatheGeometry(outline.map((p) => new THREE.Vector2(...p)), 28));
    same(torusShape(0.33, 0.15, 8, 18), new THREE.TorusGeometry(0.33, 0.15, 8, 18));
  });
  it("往上長、帶倒角的多邊形（含凹進去的角）", () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < 60; t++) {
      const n = 5 + (t % 3), radius = 0.15 + rnd() * 0.4, turn = rnd() * 6.28;
      const points = Array.from({ length: n }, (_, i): [number, number] => { const a = turn + ((i + rnd() * 0.6) / n) * 6.28, r = radius * (0.82 + rnd() * 0.3); return [Math.cos(a) * r, -Math.sin(a) * r]; });
      same(
        extrudeShape(points, 0.2, 0.07, 0.05),
        new THREE.ExtrudeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))), { depth: 0.2, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 1 }).rotateX(-Math.PI / 2),
      );
    }
  });
  it("換成引擎的格式，還原的誤差在外框的 1/65535 以內", () => {
    const pos = extrudeShape([[1, 0], [0, 1], [-1, 0], [0, -1]], 0.5, 0.07, 0.05), g = flatGeo(pos);
    pos.forEach((x, i) => expect(g.min[i % 3] + (g.arrays!.pos[i] / 65535) * (g.max[i % 3] - g.min[i % 3])).toBeCloseTo(x, 4));
  });
});
