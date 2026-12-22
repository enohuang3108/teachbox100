import { describe, expect, it } from "vitest";
import { ALERT_MS, FLEE_MS, MAX_ANIMALS, newHerd, REST_MS, stepHerd, waitFor, type Herd, type Zone } from "./herd";

const FRAME = 20;
/** 同一種音量維持 ms 毫秒 */
const run = (herd: Herd, zone: Zone, ms: number) => {
  let now = herd.at ?? 0;
  for (let t = 0; t < ms; t += FRAME) herd = stepHerd(herd, zone, (now += FRAME));
  return herd;
};
const start = () => stepHerd(newHerd(), "quiet", 0);

describe("安靜", () => {
  it("安靜滿一段時間來第一隻，還沒滿就沒有", () => {
    expect(run(start(), "quiet", waitFor(0) - 100).count).toBe(0);
    expect(run(start(), "quiet", waitFor(0) + 100).count).toBe(1);
  });

  it("越後面等越久，到上限就不再增加", () => {
    for (let i = 1; i < MAX_ANIMALS; i++) expect(waitFor(i)).toBeGreaterThan(waitFor(i - 1));
    const total = Array.from({ length: MAX_ANIMALS }, (_, i) => waitFor(i)).reduce((a, b) => a + b);
    expect(run(start(), "quiet", total + 60_000).count).toBe(MAX_ANIMALS);
  });

  it("分頁放在背景十分鐘，回來不會一次跑出一群", () => {
    expect(stepHerd(start(), "quiet", 600_000).count).toBe(0);
  });
});

describe("還可以", () => {
  it("不增不減，累積的安靜時間也留著", () => {
    const three = run(start(), "quiet", waitFor(0) + waitFor(1) + waitFor(2) + 100);
    expect(three.count).toBe(3);
    const after = run(three, "ok", 120_000);
    expect(after.count).toBe(3);
    expect(after.calm).toBe(three.calm);
  });
});

describe("太吵", () => {
  const three = () => run(start(), "quiet", waitFor(0) + waitFor(1) + waitFor(2) + 100);

  it("一聲咳嗽嚇不跑", () => {
    const herd = run(run(three(), "loud", 400), "quiet", 200);
    expect(herd).toMatchObject({ count: 3, scares: 0, alert: false });
  });

  it("連續幾聲咳嗽，中間有停就不累積", () => {
    let herd = three();
    for (let i = 0; i < 10; i++) herd = run(run(herd, "loud", 400), "ok", 600);
    expect(herd.count).toBe(3);
  });

  it("先抬頭，這時安靜下來就留著", () => {
    const warned = run(three(), "loud", ALERT_MS + 100);
    expect(warned).toMatchObject({ count: 3, alert: true });
    expect(run(warned, "quiet", 100)).toMatchObject({ count: 3, alert: false });
  });

  it("一直吵就全部跑掉，只算一次", () => {
    expect(run(three(), "loud", FLEE_MS + 5000)).toMatchObject({ count: 0, scares: 1, alert: false });
  });

  it("沒有動物時吵不算嚇跑", () => {
    expect(run(start(), "loud", FLEE_MS + 1000).scares).toBe(0);
  });

  it("嚇跑後要先安靜一段冷卻，再從第一隻開始等", () => {
    const empty = run(three(), "loud", FLEE_MS + 100);
    expect(run(empty, "quiet", REST_MS + waitFor(0) - 200).count).toBe(0);
    expect(run(empty, "quiet", REST_MS + waitFor(0) + 200).count).toBe(1);
  });
});
