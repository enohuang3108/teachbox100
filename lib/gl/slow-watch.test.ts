import { describe, expect, it } from "vitest";
import { createSlowWatch } from "./slow-watch";

/** 每格 ms 毫秒跑 seconds 秒，回傳出現過的決定 */
function run(watch: ReturnType<typeof createSlowWatch>, from: number, ms: number, seconds: number) {
  const out: (number | string)[] = [];
  let now = from;
  for (; now < from + seconds * 1000; now += ms) { const r = watch.step(now); if (r !== null) out.push(r); }
  return { out, now };
}

describe("首頁太慢時的退路", () => {
  const make = () => createSlowWatch({ tooSlow: 45 });
  it("順的裝置什麼都不做", () => expect(run(make(), 1, 16.7, 20).out).toEqual([]));
  it("有點慢：試降兩階都沒用就回到原本的畫質，不放棄", () => expect(run(make(), 1, 38, 30).out).toEqual([1, 2, 0]));
  it("降到底還是很慢就放棄", () => expect(run(make(), 1, 60, 12).out.slice(0, 3)).toEqual([1, 2, "stop"]));
  it("降完變順就留在 3D", () => {
    const watch = make(), first = run(watch, 1, 60, 3.6);
    expect(first.out).toEqual([1]);
    expect(run(watch, first.now, 20, 20).out).toEqual([]);
  });
  it("只是電腦一時在忙：順了 30 秒就升回來", () => {
    const watch = make(), first = run(watch, 1, 60, 3.6);
    expect(run(watch, first.now, 16.7, 40).out).toEqual([0]);
  });
  it("分頁藏起來再回來不算慢", () => {
    const watch = make();
    let now = 1;
    for (let i = 0; i < 10; i++) { const r = run(watch, now, 16.7, 1); expect(r.out).toEqual([]); now = r.now + 30_000; }
  });
});
