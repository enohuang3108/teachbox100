import { expect, it } from "vitest";
import { identity, type V3 } from "@/lib/gl/math";
import { createFolk, crowds, type FolkFile } from "./folk";

const spot = (root: number, home: V3, to: V3 | null = null) => ({ root, body: root, top: -1, neck: root, legs: [], arms: [], home, turn: 0, phase: 0, to, pose: null, sheep: true, duck: false }) as FolkFile["actors"][number];
const joint = (p: V3) => ({ parent: 0, p, r: [0, 0, 0] as V3, s: [1, 1, 1] as V3 });

it("照鐵軌的方向分群，外框包住走得到的地方", () => {
  const groups = crowds({ actors: [spot(3, [0, 0, 40]), spot(1, [0, 0, 0], [10, 0, 0]), spot(2, [0, 0, 5])] }, identity());
  expect(groups.map((g) => [...g.roots])).toEqual([[1, 2], [3]]);
  const { c, r } = groups[0].bounds;
  for (const p of [[0, 0, 0], [10, 0, 0], [0, 0, 5]]) expect(Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])).toBeLessThan(r - 5);
});

it("每一個關節都畫到一次，顏色跟著原本那一份", () => {
  const F = {
    parent: [...identity()], joints: [{ parent: -1, p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] }, joint([0, 0, 0]), joint([0, 0, 40]), joint([2, 0, 0])],
    sets: [{ geo: {}, m: 0, cast: true, colors: 0, joints: [1, 2, 3] }], actors: [spot(1, [0, 0, 0]), spot(2, [0, 0, 40]), spot(3, [2, 0, 0])], end: 0,
  } as unknown as FolkFile;
  const { draws } = createFolk(F, [], (g) => g, () => new Float32Array([1, 1, 1, 2, 2, 2, 3, 3, 3]));
  expect(draws.map((d) => d.instances!.count)).toEqual([2, 1]);
  expect(draws.map((d) => [...d.instances!.colors!])).toEqual([[1, 1, 1, 3, 3, 3], [2, 2, 2]]);
  expect(draws.map((d) => d.instances!.matrices[14])).toEqual([0, 40]);
});
