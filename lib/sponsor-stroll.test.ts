import { SIP_TIME, stroll, type Step } from "@/lib/sponsor-stroll";
import { describe, expect, it } from "vitest";

/** 固定的亂數，每個 seed 一個人 */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const person = (i: number, sip = false) => stroll({ wide: 8, deep: 4, sip, first: i % 2 ? -1 : 1, rand: dice(i * 7919 + 13) });
const lap = (steps: Step[]) => steps.reduce((sum, s) => sum + s.time, 0);
const still = (s: Step) => s.from.x === s.to.x && s.from.y === s.to.y;
/** 第 t 秒正在走的那一段；站著是 null */
const walking = (steps: Step[], t: number) => {
  let left = t % lap(steps);
  for (const s of steps) if ((left -= s.time) <= 0) return still(s) ? null : s;
  return null;
};

describe("散步", () => {
  const crowd = Array.from({ length: 60 }, (_, i) => person(i));

  it("一段接一段、不走出自己那塊草地，走完回到原點", () => {
    for (const steps of crowd)
      steps.forEach((s, i) => {
        expect(s.from).toEqual(steps.at(i - 1)!.to);
        for (const v of [s.to.x, s.to.y]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
        expect(s.time).toBeGreaterThan(0);
      });
  });

  it("臉朝走的方向：往右不會朝左，往遠處走才看到背影，站著一律正面", () => {
    for (const s of crowd.flat()) {
      const right = (s.to.x - s.from.x) * 8, near = (s.to.y - s.from.y) * 4;
      if (still(s)) expect(s.back).toBeUndefined();
      else {
        if (Math.abs(right) > Math.abs(near)) expect(Math.sign(right)).toBe(s.face);
        if (near > 0) expect(s.back).toBeUndefined();
        if (near < -Math.abs(right)) expect(s.back).toBe(true);
      }
    }
  });

  it("前後左右都走，不是只走直線", () => {
    for (const steps of crowd) {
      const ys = steps.map((s) => s.to.y), xs = steps.map((s) => s.to.x);
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.25);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.25);
    }
  });

  it("不會大家同一個方向：兩分鐘裡任何一刻，15 個人看起來往同一邊走的不超過三分之二", () => {
    /** 畫面上主要往哪邊：斜著走的看左右還是前後走得多 */
    const side = (s: Step) => {
      const right = (s.to.x - s.from.x) * 8, near = (s.to.y - s.from.y) * 4;
      return Math.abs(right) > Math.abs(near) ? (right > 0 ? "右" : "左") : near > 0 ? "前" : "後";
    };
    const some = crowd.slice(0, 15);
    for (let t = 0; t < 120; t += 0.5) {
      // 跟頁面上一樣，每個人從自己路線的中途開始
      const now = some.map((steps, i) => walking(steps, t + dice(i + 5)() * 1e4)).filter((s) => s !== null).map(side);
      for (const way of ["右", "左", "前", "後"]) expect(now.filter((d) => d === way).length).toBeLessThanOrEqual(10);
    }
  });

  it("每個人一趟的長度都不同，不會走一走又對齊", () => {
    expect(new Set(crowd.map((s) => lap(s).toFixed(2))).size).toBeGreaterThan(55);
  });

  it("只有一杯的一趟至少喝一口，站著喝；其他人不喝", () => {
    for (let i = 0; i < 30; i++) {
      const sips = person(i, true).filter((s) => s.sip);
      expect(sips.length).toBeGreaterThan(0);
      for (const s of sips) expect([still(s), s.time]).toEqual([true, SIP_TIME]);
    }
    expect(crowd.flat().some((s) => s.sip)).toBe(false);
  });
});
