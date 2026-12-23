import { describe, expect, it } from "vitest";
import { createSlowWatch } from "./slow-watch";

/** 每格 ms 毫秒跑 seconds 秒，回傳出現過的決定 */
function run(watch: ReturnType<typeof createSlowWatch>, from: number, ms: number, seconds: number) {
  const out: string[] = [];
  let now = from;
  for (; now < from + seconds * 1000; now += ms) { const r = watch.step(now); if (r) out.push(r); }
  return { out, now };
}

describe("首頁太慢時的退路", () => {
  const make = () => createSlowWatch({ slow: 30, tooSlow: 45 });
  it("順的裝置什麼都不做", () => expect(run(make(), 1, 16.7, 20).out).toEqual([]));
  it("有點慢只降一次畫質", () => expect(run(make(), 1, 38, 20).out).toEqual(["low"]));
  it("降了還是很慢就放棄", () => expect(run(make(), 1, 60, 6).out.slice(0, 2)).toEqual(["low", "stop"]));
  it("降完變順就留在 3D", () => {
    const watch = make(), first = run(watch, 1, 60, 2.4);
    expect(first.out).toEqual(["low"]);
    expect(run(watch, first.now, 20, 20).out).toEqual([]);
  });
  it("分頁藏起來再回來不算慢", () => {
    const watch = make();
    let now = 1;
    for (let i = 0; i < 10; i++) { const r = run(watch, now, 16.7, 1); expect(r.out).toEqual([]); now = r.now + 30_000; }
  });
});
