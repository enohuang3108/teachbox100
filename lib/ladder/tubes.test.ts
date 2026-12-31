import { describe, expect, it } from "vitest";
import { buildLadder, trace } from "./game";
import { along, BALL, createMarbles, layTubes, shuffleUp, TUBE } from "./tubes";

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const size = (n: number) => n * 2;
const course = (n: number, seed: number) => {
  const ladder = buildLadder(n, seeded(seed));
  return { ladder, ...layTubes(ladder, 1.2) };
};

describe("管道", () => {
  it.each([2, 6, 20])("%i 人：頭對齊名字、尾對齊格子算出來的終點，而且一路往下", (n) => {
    const { ladder, routes } = course(n, 11 + n);
    const x = (c: number) => -size(n) / 2 + ((c + 0.5) / n) * size(n);
    routes.forEach(({ points: all, length, feed }, player) => {
      // 從發射管走到自己的名字，才開始往下
      const points = all.slice(Math.ceil((feed / length) * (all.length - 1)));
      expect(Math.abs(points[0][0] - x(player))).toBeLessThan(size(n) / n);
      expect(Math.min(...points.map(([px]) => Math.abs(px - x(player))))).toBeLessThan(0.01);
      expect(points.at(-1)![0]).toBeCloseTo(x(trace(ladder, player).end), 5);
      expect(points.at(-1)![1]).toBeCloseTo(1.2, 5);
      for (let i = 1; i < points.length; i++) expect(points[i][1]).toBeLessThanOrEqual(points[i - 1][1] + 1e-6);
    });
  });

  it("轉彎是圓的：相鄰兩小段不會突然轉超過 50 度", () => {
    for (const { points } of course(6, 5).routes)
      for (let i = 2; i < points.length; i++) {
        const a = Math.atan2(points[i - 1][1] - points[i - 2][1], points[i - 1][0] - points[i - 2][0]);
        const b = Math.atan2(points[i][1] - points[i - 1][1], points[i][0] - points[i - 1][0]);
        expect(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))).toBeLessThan((50 * Math.PI) / 180);
      }
  });
});

describe("排隊的管子", () => {
  it.each([2, 7, 12, 20])("%i 顆一顆一顆掉進去：都裝得下、不會疊在一起，第一顆停在發射的位置", (n) => {
    const { magazine } = course(n, 9);
    const line: { d: number; v: number }[] = [];
    let moving = true;
    for (let t = 0; t < 15 && (moving || line.length < n); t += 1 / 60) {
      if (line.length < n && t >= line.length * 0.22) line.push({ d: magazine.length, v: 3 });
      moving = shuffleUp(magazine, line, 1 / 60);
      for (let i = 1; i < line.length; i++) expect(line[i].d - line[i - 1].d).toBeGreaterThan(BALL);
    }
    expect(moving).toBe(false);
    expect(line[0].d).toBe(0);
    expect(line.at(-1)!.d).toBeLessThan(magazine.length);
    // 第二顆讓得開往上彈的那顆
    const [first, second] = [0, line[1].d].map((d) => along(magazine, magazine.length - d));
    expect(first.x - second.x).toBeGreaterThan(BALL * 2);
  });
});

describe("彈珠", () => {
  it.each([2, 6, 12, 20])("%i 顆同時發射，都會到自己的終點", (n) => {
    for (let seed = 1; seed <= 5; seed++) {
      const v = course(n, seed * 13);
      const run = createMarbles(v);
      v.routes.forEach((_, i) => run.release(i));
      const landed: number[] = [];
      let t = 0;
      for (; t < 25 && landed.length < n; t += 1 / 60) landed.push(...run.advance(1 / 60));
      expect(landed.toSorted((a, b) => a - b)).toEqual(v.routes.map((_, i) => i));
      run.marbles.forEach((s, i) => expect(s.s).toBe(v.routes[i].length));
    }
  });

  it("兩顆在交錯的地方會撞到：速度被打亂，而且不會疊在一起", () => {
    const v = course(2, 3);
    const alone = createMarbles(v);
    const both = createMarbles(v);
    alone.release(0);
    [0, 1].forEach((i) => both.release(i));
    let changed = 0;
    let closest = Infinity;
    for (let t = 0; t < 6; t += 1 / 120) {
      alone.advance(1 / 120);
      both.advance(1 / 120);
      const [a, b] = both.marbles;
      if (!a.moving || !b.moving) break;
      // 還在發射的管子裡
      if (a.s < v.routes[0].feed + TUBE * 3 || b.s < v.routes[1].feed + TUBE * 3) continue;
      changed = Math.max(changed, Math.abs(a.s - alone.marbles[0].s));
      const [p, q] = [along(v.routes[0], a.s), along(v.routes[1], b.s)];
      closest = Math.min(closest, Math.hypot(p.x - p.ty * a.u - q.x + q.ty * b.u, p.y + p.tx * a.u - q.y - q.tx * b.u, 0));
    }
    expect(changed).toBeGreaterThan(BALL * 0.5);
    expect(closest).toBeGreaterThan(BALL * 2 * 0.75);
  });

  it("拉得越用力上去越快，最輕也到得了", () => {
    const trip = (power: number) => {
      const v = course(6, 3);
      const run = createMarbles(v);
      run.release(5, power);
      let t = 0;
      for (; t < 5 && run.marbles[5].s < v.routes[5].feed; t += 1 / 120) run.advance(1 / 120);
      return t;
    };
    expect(trip(1)).toBeLessThan(trip(0.3));
    expect(trip(0)).toBeLessThan(3);
  });

  it("沒發射的不會動，直接完成的停在終點", () => {
    const v = course(3, 7);
    const run = createMarbles(v);
    run.finish(1);
    expect(run.advance(1)).toEqual([]);
    expect(run.marbles.map((s) => s.s)).toEqual([0, v.routes[1].length, 0]);
  });
});
