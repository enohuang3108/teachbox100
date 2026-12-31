import { ArcCurve, CatmullRomCurve3, CurvePath as ThreePath, LineCurve, Vector2, Vector3 } from "three";
import { expect, it } from "vitest";
import { arc, CurvePath, line, loop } from "./curve";

const steps = Array.from({ length: 401 }, (_, i) => i / 400);

it("loop 跟 three.js 的 CatmullRomCurve3 一樣（getPoint、getPointAt、getLength）", () => {
  const points = [[-3, 7.3, 25], [6, 7.6, 22], [16, 9, 17.5], [15, 9, 7.5], [5, 8.5, 4.8], [-11, 10, 23]];
  const ours = loop(points, 0.42), theirs = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), true, "catmullrom", 0.42);
  expect(ours.getLength()).toBeCloseTo(theirs.getLength(), 9);
  for (const t of steps) {
    for (const [a, b] of [[ours.getPoint(t), theirs.getPoint(t)], [ours.getPointAt(t), theirs.getPointAt(t)]]) {
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-9);
    }
  }
});

it("CurvePath 跟 three.js 的一樣（直線接左轉、右轉的圓弧）", () => {
  const V = (x: number, y: number) => new Vector2(x, y), Q = Math.PI / 2;
  const ours = new CurvePath([line(V(0, 0), V(5, 0)), arc(5, 1.2, 1.2, -Q, Q), line(V(6.2, 1.2), V(6.2, 4)), arc(7.4, 4, 1.2, 2 * Q, -Q)]);
  const theirs = new ThreePath<Vector2>();
  for (const c of [new LineCurve(V(0, 0), V(5, 0)), new ArcCurve(5, 1.2, 1.2, -Q, 0, false), new LineCurve(V(6.2, 1.2), V(6.2, 4)), new ArcCurve(7.4, 4, 1.2, 2 * Q, Q, true)]) theirs.add(c);
  expect(ours.getLength()).toBeCloseTo(theirs.getLength(), 9);
  for (const t of steps) {
    for (const [a, b] of [[ours.getPoint(t), theirs.getPoint(t)], [ours.getTangent(t), theirs.getTangent(t)]]) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-6);
  }
});
