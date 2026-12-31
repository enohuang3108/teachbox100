import { describe, expect, it } from "vitest";
import { createBalls } from "./balls";

const bowl = { GR: 4.9, CY: 12.1, r: 1.06, colors: 5 };
const DT = 1 / 60;
const fill = (n: number, seed?: number) => { const b = createBalls({ ...bowl, seed }); b.setTotal(n); b.setCount(n, true); return b; };
const outside = (b: ReturnType<typeof fill>) => Math.max(...b.balls.map(({ p }) => Math.hypot(...p) + b.radius));

describe("扭蛋機的球", () => {
  it.each([1, 8, 24, 60])("%i 顆：攪動時不出罩子，停手後會睡著", (n) => {
    const b = fill(n);
    for (let i = 0; i < 60; i++) { b.step(DT, 1); expect(outside(b)).toBeLessThanOrEqual(bowl.GR); expect(Math.min(...b.balls.map(({ p }) => p[1] - b.radius + bowl.CY))).toBeGreaterThanOrEqual(8.3 - 1e-9); }
    let steps = 0;
    while (b.step(DT, 0) && steps < 1200) steps++;
    expect(steps).toBeLessThan(1200);
  });

  it("同一個種子跑出來一樣，換種子不一樣", () => {
    const run = (seed: number) => { const b = fill(12, seed); for (let i = 0; i < 90; i++) b.step(DT, i < 30 ? 0.7 : 0); return JSON.stringify(b.balls); };
    expect(run(3)).toBe(run(3));
    expect(run(3)).not.toBe(run(4));
  });

  it("拿走一顆會醒來補位，擺放矩陣跟著球走", () => {
    const b = fill(8);
    for (let i = 0; i < 1200 && b.step(DT, 0); i++);
    const out = b.lowest()!;
    b.remove(out);
    expect(b.balls).not.toContain(out);
    expect(b.step(DT, 0)).toBe(true);
    const m = new Float32Array(16 * 7); b.write(m);
    expect(m[13]).toBeCloseTo(b.balls[0].p[1] + bowl.CY, 4);
  });
});
