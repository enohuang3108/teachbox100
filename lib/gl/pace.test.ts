import { describe, expect, it } from "vitest";
import { createPace } from "./pace";

/** 跑 seconds 秒，每格多久由畫質決定；回傳換過的階數 */
function play(msAt: (level: number) => number, { start = 0, seconds = 40, pace = createPace(start), from = 1 }: { start?: number; seconds?: number; pace?: ReturnType<typeof createPace>; from?: number } = {}) {
  const changes: number[] = [];
  let now = from, level = start;
  for (; now < from + seconds * 1000; now += msAt(level)) { const next = pace.step(now); if (next !== null) changes.push((level = next)); }
  return { changes, level, now, pace };
}

describe("跑不動就降畫質", () => {
  it("每秒 60、50 格的裝置不動", () => {
    expect(play(() => 16.7).changes).toEqual([]);
    expect(play(() => 20).changes).toEqual([]);
  });
  it("卡在每秒 30 格、降一階就順：5 秒內降，停在那一階", () => {
    const run = play((level) => [33, 17, 14][level]);
    expect(run.changes).toEqual([1]);
    expect(play((level) => [33, 17, 14][level], { seconds: 5 }).changes).toEqual([1]);
  });
  it("第 1 階沒差、第 2 階才順：停在第 2 階（1080p 白板第 1 階只縮陰影）", () => {
    expect(play((level) => [33, 33, 18][level]).changes).toEqual([1, 2]);
  });
  it("降一階有好一點但還是慢，再往下試；沒用就回到有用的那一階", () => {
    expect(play((level) => [40, 30, 22][level]).changes).toEqual([1, 2]);
    expect(play((level) => [40, 30, 30][level]).changes).toEqual([1, 2, 1]);
  });
  it("30 Hz 螢幕、卡在 CPU：試過沒用就升回原本的畫質，不再試", () => {
    expect(play(() => 33.3, { seconds: 120 }).changes).toEqual([1, 2, 0]);
    expect(play(() => 33.3, { start: 1, seconds: 120 }).changes).toEqual([2, 1]);
  });
  it("慢到每秒 20 格以下照舊一路降，不升回來", () => {
    expect(play(() => 50, { seconds: 120 }).changes).toEqual([1, 2]);
  });
  it("偶爾卡一下不算", () => {
    let n = 0;
    expect(play(() => (++n % 300 === 0 ? 400 : 16.7), { seconds: 60 }).changes).toEqual([]);
  });
  it("切走分頁再回來，好電腦不會被降", () => {
    const run = play(() => 16.7, { seconds: 10 });
    expect(play(() => 16.7, { pace: run.pace, from: run.now + 60_000 }).changes).toEqual([]);
  });
});
