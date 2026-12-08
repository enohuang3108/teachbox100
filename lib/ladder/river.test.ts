import { describe, expect, it } from "vitest";
import { buildLadder, trace } from "./game";
import { along, carve, createStones } from "./river";

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const size = (n: number) => Math.min(20, Math.max(6, n * 1.8));
const valley = (n: number, seed: number) => {
  const ladder = buildLadder(n, seeded(seed));
  return { ladder, ...carve(ladder, size(n), 8, 1.2) };
};

describe("河道", () => {
  it.each([2, 6, 30])("%i 人：頭對齊名字、尾對齊格子算出來的終點，而且一路往下", (n) => {
    const { ladder, routes } = valley(n, 11 + n);
    const x = (c: number) => -size(n) / 2 + ((c + 0.5) / n) * size(n);
    routes.forEach(({ points }, player) => {
      expect(points[0][0]).toBeCloseTo(x(player), 5);
      expect(points.at(-1)![0]).toBeCloseTo(x(trace(ladder, player).end), 5);
      expect(points.at(-1)![1]).toBeCloseTo(1.2, 5);
      for (let i = 1; i < points.length; i++) expect(points[i][1]).toBeLessThanOrEqual(points[i - 1][1] + 1e-6);
    });
  });

  it("轉彎是圓的：相鄰兩小段不會突然轉超過 50 度", () => {
    for (const { points } of valley(6, 5).routes)
      for (let i = 2; i < points.length; i++) {
        const a = Math.atan2(points[i - 1][1] - points[i - 2][1], points[i - 1][0] - points[i - 2][0]);
        const b = Math.atan2(points[i][1] - points[i - 1][1], points[i][0] - points[i - 1][0]);
        expect(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))).toBeLessThan((50 * Math.PI) / 180);
      }
  });
});

describe("石頭", () => {
  it.each([2, 6, 12, 30])("%i 顆同時放下，都會到自己的終點", (n) => {
    for (let seed = 1; seed <= 5; seed++) {
      const v = valley(n, seed * 13);
      const run = createStones(v);
      v.routes.forEach((_, i) => run.release(i));
      const landed: number[] = [];
      let t = 0;
      for (; t < 12 && landed.length < n; t += 1 / 60) landed.push(...run.advance(1 / 60));
      expect(landed.toSorted((a, b) => a - b)).toEqual(v.routes.map((_, i) => i));
      run.stones.forEach((s, i) => expect(s.s).toBe(v.routes[i].length));
    }
  });

  it("兩顆在交錯的地方會撞到：速度被打亂，而且不會疊在一起", () => {
    const v = valley(2, 3);
    const alone = createStones(v);
    const both = createStones(v);
    alone.release(0);
    [0, 1].forEach((i) => both.release(i));
    let changed = 0;
    let closest = Infinity;
    for (let t = 0; t < 6; t += 1 / 120) {
      alone.advance(1 / 120);
      both.advance(1 / 120);
      const [a, b] = both.stones;
      if (!a.moving || !b.moving) break;
      changed = Math.max(changed, Math.abs(a.s - alone.stones[0].s));
      const [p, q] = [along(v.routes[0], a.s), along(v.routes[1], b.s)];
      closest = Math.min(closest, Math.hypot(p.x - p.ty * a.u - q.x + q.ty * b.u, p.y + p.tx * a.u - q.y - q.tx * b.u, a.z - b.z));
    }
    expect(changed).toBeGreaterThan(v.radius * 0.5);
    expect(closest).toBeGreaterThan(v.radius * 2 * 0.75);
  });

  it("沒放下的不會動，直接完成的停在終點", () => {
    const v = valley(3, 7);
    const run = createStones(v);
    run.finish(1);
    expect(run.advance(1)).toEqual([]);
    expect(run.stones.map((s) => s.s)).toEqual([0, v.routes[1].length, 0]);
  });
});
